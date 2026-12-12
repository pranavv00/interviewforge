"use client";

import { useEffect, useId, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Hand, Maximize, MousePointer2, Plus, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { KINDS, isKind, type NodeKind } from "./kinds";
import { KindIcon } from "./icons";
import {
  GRID,
  MAX_ZOOM,
  MIN_ZOOM,
  NODE_H,
  NODE_W,
  bounds,
  edgeGeometry,
  fmtPct,
  fmtRps,
  nodeAt,
  pendingGeometry,
  snap,
  twoWayEdges,
  type Doc,
  type DesignNode,
  type LoadStatus,
  type NodeLoad,
  type Pt,
  type Side,
  type SimResult,
} from "./model";

export interface View { x: number; y: number; k: number }
export interface Selection { nodes: string[]; edges: string[] }
export type Tool = "select" | "hand";

export const KIND_MIME = "application/x-forge-kind";
export const EMPTY_SELECTION: Selection = { nodes: [], edges: [] };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function zoomAt(v: View, factor: number, px: number, py: number): View {
  const k = clamp(v.k * factor, MIN_ZOOM, MAX_ZOOM);
  const r = k / v.k;
  return { k, x: px - (px - v.x) * r, y: py - (py - v.y) * r };
}

export function fitView(nodes: Pick<DesignNode, "x" | "y">[], w: number, h: number, pad = 64, maxK = 1.15): View {
  const b = bounds(nodes);
  if (!b || w <= 0 || h <= 0) return { x: w / 2 - NODE_W / 2, y: h / 2 - NODE_H / 2, k: 1 };
  const k = clamp(Math.min((w - pad * 2) / b.w, (h - pad * 2) / b.h, maxK), MIN_ZOOM, MAX_ZOOM);
  return { k, x: (w - b.w * k) / 2 - b.minX * k, y: (h - b.h * k) / 2 - b.minY * k };
}

const STATUS_BORDER: Record<LoadStatus, string> = {
  idle: "border-line-strong",
  ok: "border-success/60",
  warn: "border-warn",
  danger: "border-danger",
};
const STATUS_BAR: Record<LoadStatus, string> = {
  idle: "bg-line-strong",
  ok: "bg-success",
  warn: "bg-warn",
  danger: "bg-danger",
};
const STATUS_TEXT: Record<LoadStatus, string> = {
  idle: "text-fg-subtle",
  ok: "text-success",
  warn: "text-warn",
  danger: "text-danger",
};
const PARTICLE_FILL: Record<LoadStatus, string> = {
  idle: "fill-fg-subtle",
  ok: "fill-accent",
  warn: "fill-warn",
  danger: "fill-danger",
};

type Marker = "base" | "selected" | "warn" | "danger" | "muted";
const MARKER_FILL: Record<Marker, string> = {
  base: "fill-fg-subtle",
  selected: "fill-accent",
  warn: "fill-warn",
  danger: "fill-danger",
  muted: "fill-line-strong",
};

/**
 * One gesture at a time. Single-pointer gestures remember the pointer that
 * started them (`pointerId`) and the document epoch they started in: only that
 * pointer's pointerup commits; pointercancel, lost capture or a document reload
 * (new epoch) discard the draft.
 */
type Gesture = { pointerId: number; epoch: number } & (
  | { type: "pan"; sx: number; sy: number; vx: number; vy: number }
  | { type: "move"; start: Pt; origin: Doc; starts: Map<string, Pt>; draft: Doc | null; free: boolean; clickSelect: string | null }
  | { type: "marquee"; x0: number; y0: number; base: string[]; prev: Selection }
  | { type: "connect"; from: string; side: Side }
  | { type: "pinch"; d0: number; mid0: Pt; view0: View }
);

export interface CanvasProps {
  doc: Doc;
  view: View;
  setView: Dispatch<SetStateAction<View>>;
  selection: Selection;
  onSelect: (s: Selection) => void;
  /** Show a drag draft (never saved). */
  onPreview: (doc: Doc) => void;
  /** Drop the drag draft. */
  onCancelPreview: () => void;
  onCommit: (doc: Doc, before: Doc) => void;
  /** Bumped when the document is replaced from outside (reload); in-flight gestures are discarded. */
  epoch: number;
  onDropKind: (kind: NodeKind, at: Pt) => void;
  onConnect: (from: string, to: string) => void;
  onOpenInspector: () => void;
  onFit: () => void;
  tool: Tool;
  setTool: (t: Tool) => void;
  spaceDown: boolean;
  sim: SimResult | null;
  highlight: Set<string>;
  motion: boolean;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

export default function Canvas(props: CanvasProps) {
  const {
    doc, view, setView, selection, onSelect, onPreview, onCancelPreview, onCommit, epoch, onDropKind, onConnect, onOpenInspector, onFit,
    tool, setTool, spaceDown, sim, highlight, motion, containerRef,
  } = props;
  const uidPrefix = useId().replace(/:/g, "");
  const gesture = useRef<Gesture | null>(null);
  const touches = useRef(new Map<number, Pt>());
  const pointerOnNode = useRef(false);
  const lastDown = useRef<{ id: string; t: number }>({ id: "", t: 0 });

  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [pending, setPending] = useState<{ from: string; side: Side; p: Pt; over: string | null } | null>(null);
  const [panning, setPanning] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const selNodes = new Set(selection.nodes);
  const selEdges = new Set(selection.edges);
  const twoWay = twoWayEdges(doc.edges);
  const dim = highlight.size > 0;

  /* ---------- wheel (needs a non-passive native listener) ---------- */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? rect.height : 1;
      if (e.ctrlKey || e.metaKey) {
        const factor = Math.pow(2, -clamp(e.deltaY * unit, -60, 60) * 0.01);
        setView((v) => zoomAt(v, factor, e.clientX - rect.left, e.clientY - rect.top));
      } else {
        const dx = (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * unit;
        const dy = (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * unit;
        setView((v) => ({ ...v, x: v.x - dx, y: v.y - dy }));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [containerRef, setView]);

  /* ---------- container size (minimap + tooltips) ---------- */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [containerRef]);

  const local = (e: { clientX: number; clientY: number }): Pt => {
    const rect = containerRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const toWorld = (p: Pt): Pt => ({ x: (p.x - view.x) / view.k, y: (p.y - view.y) / view.k });

  const capture = (e: React.PointerEvent) => {
    try {
      containerRef.current?.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already released */
    }
  };

  /** Abandon the current gesture without committing anything. */
  const cancelGesture = () => {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    switch (g.type) {
      case "pan":
        setPanning(false);
        break;
      case "move":
        if (g.draft) onCancelPreview();
        break;
      case "marquee":
        setMarquee(null);
        onSelect(g.prev);
        break;
      case "connect":
        setPending(null);
        break;
    }
  };

  const startPan = (e: React.PointerEvent) => {
    gesture.current = { type: "pan", pointerId: e.pointerId, epoch, sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y };
    setPanning(true);
    capture(e);
  };

  const startPinch = () => {
    const [a, b] = [...touches.current.values()];
    gesture.current = { type: "pinch", pointerId: -1, epoch, d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, mid0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, view0: view };
  };

  const trackTouch = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return false;
    touches.current.set(e.pointerId, local(e));
    if (touches.current.size === 2) {
      // A second finger turns any gesture into a pinch; the first finger's draft is discarded, not committed.
      if (gesture.current?.type !== "pinch") cancelGesture();
      startPinch();
      capture(e);
      return true;
    }
    return false;
  };

  const onBackgroundDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (trackTouch(e)) return;
    if (e.pointerType === "touch" || e.button === 1 || tool === "hand" || spaceDown) {
      if (e.button === 1) e.preventDefault();
      startPan(e);
      return;
    }
    if (e.button !== 0) return;
    const p = local(e);
    const additive = e.shiftKey || e.metaKey || e.ctrlKey;
    gesture.current = { type: "marquee", pointerId: e.pointerId, epoch, x0: p.x, y0: p.y, base: additive ? selection.nodes : [], prev: selection };
    if (!additive) onSelect(EMPTY_SELECTION);
    capture(e);
  };

  const onNodeDown = (e: React.PointerEvent<HTMLDivElement>, n: DesignNode) => {
    if (trackTouch(e)) {
      e.stopPropagation();
      return;
    }
    if (e.button === 1 || tool === "hand" || spaceDown) return; // bubble up: pan
    if (e.button !== 0) return;
    e.stopPropagation();
    pointerOnNode.current = true;
    const now = e.timeStamp;
    const isDouble = lastDown.current.id === n.id && now - lastDown.current.t < 350;
    lastDown.current = { id: n.id, t: now };
    let ids = selection.nodes;
    let clickSelect: string | null = null;
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      if (selNodes.has(n.id)) {
        onSelect({ nodes: ids.filter((id) => id !== n.id), edges: selection.edges });
        return;
      }
      ids = [...ids, n.id];
      onSelect({ nodes: ids, edges: selection.edges });
    } else if (!selNodes.has(n.id)) {
      ids = [n.id];
      onSelect({ nodes: ids, edges: [] });
    } else {
      clickSelect = n.id; // a click without a drag on a multi-selection narrows it to this node
    }
    if (isDouble) {
      onSelect({ nodes: [n.id], edges: [] });
      onOpenInspector();
      return;
    }
    const starts = new Map<string, Pt>();
    for (const id of ids) {
      const m = byId.get(id);
      if (m) starts.set(id, { x: m.x, y: m.y });
    }
    gesture.current = { type: "move", pointerId: e.pointerId, epoch, start: toWorld(local(e)), origin: doc, starts, draft: null, free: e.altKey, clickSelect };
    capture(e);
  };

  const onHandleDown = (e: React.PointerEvent, n: DesignNode, side: Side) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    gesture.current = { type: "connect", pointerId: e.pointerId, epoch, from: n.id, side };
    setPending({ from: n.id, side, p: toWorld(local(e)), over: null });
    capture(e);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch" && touches.current.has(e.pointerId)) touches.current.set(e.pointerId, local(e));
    const g = gesture.current;
    if (!g) return;
    if (g.type !== "pinch" && e.pointerId !== g.pointerId) return;
    if (g.epoch !== epoch) {
      cancelGesture();
      return;
    }
    switch (g.type) {
      case "pan":
        setView((v) => ({ ...v, x: g.vx + (e.clientX - g.sx), y: g.vy + (e.clientY - g.sy) }));
        break;
      case "pinch": {
        if (touches.current.size < 2) break;
        const [a, b] = [...touches.current.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const k = clamp((g.view0.k * d) / g.d0, MIN_ZOOM, MAX_ZOOM);
        const wx = (g.mid0.x - g.view0.x) / g.view0.k;
        const wy = (g.mid0.y - g.view0.y) / g.view0.k;
        setView({ k, x: mid.x - wx * k, y: mid.y - wy * k });
        break;
      }
      case "move": {
        const w = toWorld(local(e));
        const dx = w.x - g.start.x;
        const dy = w.y - g.start.y;
        if (!g.draft && Math.hypot(dx * view.k, dy * view.k) < 3) return;
        const free = g.free || e.altKey;
        const nodes = g.origin.nodes.map((n) => {
          const s = g.starts.get(n.id);
          if (!s) return n;
          return { ...n, x: free ? Math.round(s.x + dx) : snap(s.x + dx), y: free ? Math.round(s.y + dy) : snap(s.y + dy) };
        });
        g.draft = { ...g.origin, nodes };
        onPreview(g.draft);
        break;
      }
      case "marquee": {
        const p = local(e);
        setMarquee({ x0: g.x0, y0: g.y0, x1: p.x, y1: p.y });
        const a = toWorld({ x: Math.min(g.x0, p.x), y: Math.min(g.y0, p.y) });
        const b = toWorld({ x: Math.max(g.x0, p.x), y: Math.max(g.y0, p.y) });
        const hit = doc.nodes.filter((n) => n.x + NODE_W >= a.x && n.x <= b.x && n.y + NODE_H >= a.y && n.y <= b.y).map((n) => n.id);
        onSelect({ nodes: [...new Set([...g.base, ...hit])], edges: [] });
        break;
      }
      case "connect": {
        const p = toWorld(local(e));
        setPending({ from: g.from, side: g.side, p, over: nodeAt(doc.nodes, p, g.from)?.id ?? null });
        break;
      }
    }
  };

  /** pointercancel / lostpointercapture: discard the draft of the pointer's gesture. */
  const abort = (e: React.PointerEvent<HTMLDivElement>) => {
    touches.current.delete(e.pointerId);
    pointerOnNode.current = false;
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pinch") {
      if (touches.current.size < 2) gesture.current = null;
      return;
    }
    if (e.pointerId === g.pointerId) cancelGesture();
  };

  /** pointerup: only the pointer that started the gesture commits it. */
  const finish = (e: React.PointerEvent<HTMLDivElement>) => {
    touches.current.delete(e.pointerId);
    pointerOnNode.current = false;
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pinch") {
      if (touches.current.size < 2) gesture.current = null;
      return;
    }
    if (e.pointerId !== g.pointerId) return;
    if (g.epoch !== epoch) {
      cancelGesture();
      return;
    }
    gesture.current = null;
    switch (g.type) {
      case "pan":
        setPanning(false);
        break;
      case "move":
        if (g.draft) onCommit(g.draft, g.origin);
        else if (g.clickSelect && !e.shiftKey) onSelect({ nodes: [g.clickSelect], edges: [] });
        break;
      case "marquee":
        setMarquee(null);
        break;
      case "connect": {
        const p = toWorld(local(e));
        const target = nodeAt(doc.nodes, p, g.from);
        if (target) onConnect(g.from, target.id);
        setPending(null);
        break;
      }
    }
  };

  const onEdgeDown = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0 || tool === "hand" || spaceDown || e.pointerType === "touch") return;
    e.stopPropagation();
    const now = e.timeStamp;
    const isDouble = lastDown.current.id === id && now - lastDown.current.t < 350;
    lastDown.current = { id, t: now };
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      onSelect({
        nodes: selection.nodes,
        edges: selEdges.has(id) ? selection.edges.filter((x) => x !== id) : [...selection.edges, id],
      });
      return;
    }
    onSelect({ nodes: [], edges: [id] });
    if (isDouble) onOpenInspector();
  };

  /* ---------- palette drag & drop ---------- */
  const onDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes(KIND_MIME)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    }
  };
  const onDrop = (e: React.DragEvent) => {
    const kind = e.dataTransfer.getData(KIND_MIME);
    if (!isKind(kind)) return;
    e.preventDefault();
    const w = toWorld(local(e));
    onDropKind(kind, { x: w.x - NODE_W / 2, y: w.y - NODE_H / 2 });
  };

  /* ---------- rendering helpers ---------- */
  const gridStep = GRID * 2 * view.k < 14 ? GRID * 8 : GRID * 2;
  const dotSize = gridStep * view.k;
  const transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`;
  const cursor = panning ? "cursor-grabbing" : tool === "hand" || spaceDown ? "cursor-grab" : pending ? "cursor-crosshair" : "cursor-default";

  const edgeStatus = (to: string): LoadStatus => sim?.nodes[to]?.status ?? "idle";
  const markerFor = (selected: boolean, ignored: boolean, status: LoadStatus): Marker =>
    selected ? "selected" : ignored ? "muted" : status === "warn" ? "warn" : status === "danger" ? "danger" : "base";

  const tipNode = sim ? byId.get(hovered ?? "") ?? (selection.nodes.length === 1 ? byId.get(selection.nodes[0]) : undefined) : undefined;

  return (
    <div
      ref={containerRef}
      className={cn("relative h-full w-full touch-none select-none overflow-hidden bg-bg outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent/60", cursor)}
      tabIndex={0}
      data-canvas-surface=""
      onPointerDown={onBackgroundDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={abort}
      onLostPointerCapture={abort}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onContextMenu={(e) => e.preventDefault()}
      role="region"
      aria-label="Design canvas. Drag to select, hold space and drag to pan, Ctrl or Cmd plus scroll to zoom. Press question mark for shortcuts."
      aria-roledescription="canvas"
    >
      {/* Dotted grid */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <pattern id={`${uidPrefix}-grid`} width={dotSize} height={dotSize} x={view.x} y={view.y} patternUnits="userSpaceOnUse">
            <circle cx={1} cy={1} r={view.k < 0.5 ? 0.75 : 1} className="fill-line-strong" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${uidPrefix}-grid)`} />
      </svg>

      {/* Edges, pending connection, particles */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <defs>
          {(Object.keys(MARKER_FILL) as Marker[]).map((m) => (
            <marker key={m} id={`${uidPrefix}-arrow-${m}`} viewBox="0 0 10 10" refX={9} refY={5} markerWidth={9} markerHeight={9} markerUnits="userSpaceOnUse" orient="auto">
              <path d="M 1 1.5 L 9 5 L 1 8.5 z" className={MARKER_FILL[m]} />
            </marker>
          ))}
        </defs>
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {doc.edges.map((e) => {
            const a = byId.get(e.from);
            const b = byId.get(e.to);
            if (!a || !b) return null;
            const geo = edgeGeometry(a, b, twoWay.has(e.id));
            const selected = selEdges.has(e.id);
            const ignored = Boolean(sim?.ignored.has(e.id));
            const status = edgeStatus(e.to);
            const load = sim?.edges[e.id] ?? 0;
            const width = sim && load > 0 ? 1.25 + Math.min(3, Math.log10(load + 1) * 0.55) : 1.25;
            const faded = dim && !(highlight.has(e.from) && highlight.has(e.to));
            return (
              <g key={e.id} className={cn("transition-opacity", faded && "opacity-30")}>
                <path
                  d={geo.d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14 / Math.max(view.k, 0.5)}
                  style={{ pointerEvents: "stroke" }}
                  className={tool === "select" && !spaceDown ? "cursor-pointer" : undefined}
                  onPointerDown={(ev) => onEdgeDown(ev, e.id)}
                />
                <path
                  d={geo.d}
                  fill="none"
                  strokeWidth={selected ? width + 0.75 : width}
                  strokeDasharray={ignored ? "4 4" : undefined}
                  strokeLinecap="round"
                  markerEnd={`url(#${uidPrefix}-arrow-${markerFor(selected, ignored, status)})`}
                  className={cn(
                    "transition-[stroke] duration-300",
                    selected ? "stroke-accent" : ignored ? "stroke-line-strong" : status === "warn" ? "stroke-warn/70" : status === "danger" ? "stroke-danger/80" : "stroke-fg-subtle/70",
                  )}
                />
              </g>
            );
          })}

          {pending && byId.get(pending.from) && (() => {
            const a = byId.get(pending.from)!;
            const over = pending.over ? byId.get(pending.over) : undefined;
            const geo = over ? edgeGeometry(a, over) : pendingGeometry(a, pending.p, pending.side);
            return (
              <path d={geo.d} fill="none" strokeWidth={1.5} strokeDasharray="5 4" className="stroke-accent" markerEnd={`url(#${uidPrefix}-arrow-selected)`} />
            );
          })()}

          {sim && motion &&
            doc.edges.map((e) => {
              const load = sim.edges[e.id] ?? 0;
              const a = byId.get(e.from);
              const b = byId.get(e.to);
              if (!a || !b || load <= 0) return null;
              const geo = edgeGeometry(a, b, twoWay.has(e.id));
              const count = clamp(Math.round(Math.log10(load + 1) * 1.3), 1, 8);
              const speed = 80 + 45 * Math.log10(load + 1);
              const dur = clamp(geo.length / speed, 0.5, 6);
              const status = edgeStatus(e.to);
              return (
                <g key={`${e.id}:${geo.d}:${count}`} className={cn(PARTICLE_FILL[status === "idle" ? "ok" : status], dim && !(highlight.has(e.from) && highlight.has(e.to)) && "opacity-30")}>
                  {Array.from({ length: count }, (_, i) => (
                    <circle key={i} r={2.25}>
                      <animateMotion dur={`${dur.toFixed(2)}s`} begin={`${(-(dur * i) / count).toFixed(2)}s`} repeatCount="indefinite" path={geo.d} />
                    </circle>
                  ))}
                </g>
              );
            })}
        </g>
      </svg>

      {/* Nodes + edge labels (HTML, transformed with the view) */}
      <div className="absolute left-0 top-0 h-0 w-0 origin-top-left" style={{ transform }}>
        {doc.edges.map((e) => {
          const a = byId.get(e.from);
          const b = byId.get(e.to);
          if (!a || !b) return null;
          const { mid } = edgeGeometry(a, b, twoWay.has(e.id));
          const selected = selEdges.has(e.id);
          const load = sim?.edges[e.id];
          const showRate = sim && load !== undefined && load > 0;
          const hasText = Boolean(e.label) || showRate;
          const faded = dim && !(highlight.has(e.from) && highlight.has(e.to));
          return (
            <button
              key={e.id}
              type="button"
              tabIndex={0}
              aria-label={`Connection ${a.name} to ${b.name}${e.label ? `, ${e.label}` : ""}${showRate ? `, ${fmtRps(load)} requests per second` : ""}`}
              aria-pressed={selected}
              onPointerDown={(ev) => onEdgeDown(ev, e.id)}
              onFocus={() => !selected && onSelect({ nodes: [], edges: [e.id] })}
              onKeyDown={(ev) => {
                if (ev.key === "Enter") {
                  ev.preventDefault();
                  onOpenInspector();
                }
              }}
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md border font-mono text-[10.5px] leading-none transition-[opacity,border-color]",
                hasText ? "bg-bg px-1.5 py-1" : "h-2.5 w-2.5 rounded-full p-0 opacity-0 hover:opacity-100 focus-visible:opacity-100",
                selected ? "border-accent text-accent opacity-100" : "border-line text-fg-muted",
                faded && "opacity-30",
              )}
              style={{ left: mid.x, top: mid.y }}
            >
              {hasText && (
                <>
                  {e.label}
                  {e.label && showRate && <span className="text-fg-subtle"> · </span>}
                  {showRate && <span className={STATUS_TEXT[edgeStatus(e.to)]}>{fmtRps(load)}/s</span>}
                </>
              )}
            </button>
          );
        })}

        {doc.nodes.map((n) => {
          const spec = KINDS[n.kind];
          const selected = selNodes.has(n.id);
          const load = sim?.nodes[n.id];
          const status: LoadStatus = load ? load.status : "idle";
          const isTarget = pending?.over === n.id;
          const faded = dim && !highlight.has(n.id);
          const showHandles = !sim && tool === "select" && !spaceDown && (selected || hovered === n.id || isTarget || pending?.from === n.id);
          return (
            <div
              key={n.id}
              className={cn("absolute transition-opacity", faded && "opacity-35")}
              style={{ left: n.x, top: n.y, width: NODE_W, height: NODE_H }}
              onPointerEnter={() => setHovered(n.id)}
              onPointerLeave={() => setHovered((h) => (h === n.id ? null : h))}
            >
              {n.replicas > 1 && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 translate-x-[5px] translate-y-[5px] rounded-lg border border-line-strong bg-surface-2" />
              )}
              <div
                data-node-id={n.id}
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                aria-label={`${spec.label}: ${n.name}${n.note ? `. ${n.note}` : ""}${load && !spec.source ? `. Load ${fmtRps(load.load)} of ${fmtRps(load.capacity)} requests per second, ${fmtPct(load.util)}` : ""}`}
                onPointerDown={(e) => onNodeDown(e, n)}
                onFocus={() => {
                  if (!pointerOnNode.current && !selected) onSelect({ nodes: [n.id], edges: [] });
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onOpenInspector();
                  }
                }}
                className={cn(
                  "relative flex h-full items-center gap-2.5 rounded-lg border bg-surface px-3 transition-[border-color,box-shadow] duration-200",
                  sim ? STATUS_BORDER[status] : "border-line-strong hover:border-fg-subtle",
                  selected && (sim ? "ring-2 ring-accent/70 ring-offset-2 ring-offset-bg" : "border-accent ring-1 ring-accent"),
                  isTarget && "border-accent ring-2 ring-accent/50",
                  highlight.has(n.id) && !selected && "ring-2 ring-accent/60",
                  tool === "select" && !spaceDown ? "cursor-move" : undefined,
                )}
              >
                <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-surface-2", selected ? "text-accent" : "text-fg-muted")}>
                  <KindIcon kind={n.kind} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium leading-5 text-fg">{n.name}</span>
                  <span className={cn("block truncate font-mono text-[10.5px] leading-4", load && !spec.source ? STATUS_TEXT[status] : "text-fg-subtle")}>
                    {load
                      ? spec.source
                        ? `sends ${fmtRps(load.load)}/s`
                        : `${fmtRps(load.load)} / ${fmtRps(load.capacity)} · ${fmtPct(load.util)}`
                      : n.note || spec.label}
                  </span>
                </span>
                {n.replicas > 1 && (
                  <span className="absolute -right-2 -top-2 rounded-md border border-line-strong bg-bg px-1 font-mono text-[10px] leading-4 text-fg-muted">×{n.replicas}</span>
                )}
                {load && !spec.source && (
                  <span aria-hidden="true" className="absolute inset-x-3 bottom-1 h-[2px] overflow-hidden rounded-full bg-surface-2">
                    <span
                      className={cn("block h-full rounded-full transition-[width] duration-300", STATUS_BAR[status], status === "danger" && motion && "animate-pulse")}
                      style={{ width: `${Math.min(100, Number.isFinite(load.util) ? load.util * 100 : 100)}%` }}
                    />
                  </span>
                )}
              </div>
              {showHandles &&
                (["top", "right", "bottom", "left"] as Side[]).map((side) => (
                  <span
                    key={side}
                    aria-hidden="true"
                    title="Drag to connect"
                    onPointerDown={(e) => onHandleDown(e, n, side)}
                    className={cn(
                      "absolute z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 cursor-crosshair rounded-full border-[1.5px] border-accent bg-bg transition-transform hover:scale-125",
                    )}
                    style={{
                      left: side === "left" ? 0 : side === "right" ? NODE_W : NODE_W / 2,
                      top: side === "top" ? 0 : side === "bottom" ? NODE_H : NODE_H / 2,
                    }}
                  />
                ))}
            </div>
          );
        })}
      </div>

      {/* Screen-space overlays */}
      {marquee && (
        <div
          className="pointer-events-none absolute rounded-md border border-accent bg-accent-soft"
          style={{ left: Math.min(marquee.x0, marquee.x1), top: Math.min(marquee.y0, marquee.y1), width: Math.abs(marquee.x1 - marquee.x0), height: Math.abs(marquee.y1 - marquee.y0) }}
        />
      )}

      {tipNode && sim?.nodes[tipNode.id] && !marquee && !pending && !panning && (
        <LoadTip
          node={tipNode}
          load={sim.nodes[tipNode.id]}
          x={clamp(tipNode.x * view.k + view.x + (NODE_W * view.k) / 2, 120, Math.max(120, size.w - 120))}
          top={tipNode.y * view.k + view.y}
          bottom={(tipNode.y + NODE_H) * view.k + view.y}
        />
      )}

      {doc.nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center p-6">
          <div className="max-w-xs text-center">
            <Plus className="mx-auto mb-3 h-5 w-5 text-fg-subtle" aria-hidden="true" />
            <p className="text-sm font-medium text-fg">Empty canvas</p>
            <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">Drag components here from the palette, or click one to add it. Connect them by dragging from a node&apos;s edge dots.</p>
          </div>
        </div>
      )}

      <Minimap doc={doc} view={view} size={size} setView={setView} />

      <div className="absolute bottom-3 right-3 flex items-center gap-0.5 rounded-lg border border-line bg-surface p-0.5" onPointerDown={(e) => e.stopPropagation()}>
        <ToolButton label="Select tool (V)" active={tool === "select"} onClick={() => setTool("select")}><MousePointer2 className="h-3.5 w-3.5" /></ToolButton>
        <ToolButton label="Hand tool (H)" active={tool === "hand"} onClick={() => setTool("hand")}><Hand className="h-3.5 w-3.5" /></ToolButton>
        <span className="mx-0.5 h-4 w-px bg-line" aria-hidden="true" />
        <ToolButton label="Zoom out (-)" onClick={() => setView((v) => zoomAt(v, 1 / 1.25, size.w / 2, size.h / 2))}><ZoomOut className="h-3.5 w-3.5" /></ToolButton>
        <button
          type="button"
          onClick={() => setView((v) => zoomAt(v, 1 / v.k, size.w / 2, size.h / 2))}
          className="h-7 min-w-12 rounded-md px-1 font-mono text-[11px] text-fg-muted hover:bg-surface-2 hover:text-fg"
          aria-label={`Zoom ${Math.round(view.k * 100)} percent. Reset to 100 percent`}
        >
          {Math.round(view.k * 100)}%
        </button>
        <ToolButton label="Zoom in (+)" onClick={() => setView((v) => zoomAt(v, 1.25, size.w / 2, size.h / 2))}><ZoomIn className="h-3.5 w-3.5" /></ToolButton>
        <ToolButton label="Fit to view (F)" onClick={onFit}><Maximize className="h-3.5 w-3.5" /></ToolButton>
      </div>
    </div>
  );
}

function ToolButton({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn("grid h-7 w-7 place-items-center rounded-md transition-colors", active ? "bg-surface-2 text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg")}
    >
      {children}
    </button>
  );
}

function LoadTip({ node, load, x, top, bottom }: { node: DesignNode; load: NodeLoad; x: number; top: number; bottom: number }) {
  const spec = KINDS[node.kind];
  const below = top < 130; // not enough room above: show under the node instead
  return (
    <div
      role="tooltip"
      className={cn(
        "pointer-events-none absolute z-20 w-56 -translate-x-1/2 rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-[12px] animate-fade-in",
        !below && "-translate-y-full",
      )}
      style={{ left: x, top: below ? bottom + 10 : top - 10 }}
    >
      <p className="truncate font-medium text-fg">{node.name}</p>
      {spec.source ? (
        <p className="mt-1 font-mono text-fg-muted">sends {fmtRps(load.load)} req/s</p>
      ) : (
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 font-mono text-[11px]">
          <dt className="text-fg-subtle">load</dt>
          <dd className="text-right text-fg">{fmtRps(load.load)} req/s</dd>
          <dt className="text-fg-subtle">capacity</dt>
          <dd className="text-right text-fg">
            {fmtRps(load.capacity)}
            {node.replicas > 1 && <span className="text-fg-subtle"> ({node.replicas} × {fmtRps(node.capacity)})</span>}
          </dd>
          <dt className="text-fg-subtle">utilization</dt>
          <dd className={cn("text-right", STATUS_TEXT[load.status])}>{fmtPct(load.util)}</dd>
          {load.absorbed > 0 && (
            <>
              <dt className="text-fg-subtle">answered</dt>
              <dd className="text-right text-fg-muted">{fmtRps(load.absorbed)} req/s</dd>
            </>
          )}
          {load.dropped > 0 && (
            <>
              <dt className="text-fg-subtle">rejected</dt>
              <dd className="text-right text-warn">{fmtRps(load.dropped)} req/s</dd>
            </>
          )}
        </dl>
      )}
    </div>
  );
}

function Minimap({ doc, view, size, setView }: { doc: Doc; view: View; size: { w: number; h: number }; setView: Dispatch<SetStateAction<View>> }) {
  const W = 168;
  const H = 104;
  const b = bounds(doc.nodes);
  if (!b || size.w < 640) return null;
  // World rect that should be visible: nodes plus the current viewport.
  const vx0 = -view.x / view.k;
  const vy0 = -view.y / view.k;
  const vx1 = vx0 + size.w / view.k;
  const vy1 = vy0 + size.h / view.k;
  const minX = Math.min(b.minX, vx0) - 40;
  const minY = Math.min(b.minY, vy0) - 40;
  const maxX = Math.max(b.maxX, vx1) + 40;
  const maxY = Math.max(b.maxY, vy1) + 40;
  const s = Math.min(W / (maxX - minX), H / (maxY - minY));
  const ox = (W - (maxX - minX) * s) / 2;
  const oy = (H - (maxY - minY) * s) / 2;
  const mx = (x: number) => ox + (x - minX) * s;
  const my = (y: number) => oy + (y - minY) * s;

  const centerOn = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const wx = (e.clientX - rect.left - ox) / s + minX;
    const wy = (e.clientY - rect.top - oy) / s + minY;
    setView((v) => ({ ...v, x: size.w / 2 - wx * v.k, y: size.h / 2 - wy * v.k }));
  };

  return (
    <svg
      width={W}
      height={H}
      className="absolute bottom-3 left-3 cursor-pointer rounded-lg border border-line bg-surface"
      aria-hidden="true"
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        centerOn(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons & 1) centerOn(e);
      }}
    >
      {doc.nodes.map((n) => (
        <rect key={n.id} x={mx(n.x)} y={my(n.y)} width={Math.max(2, NODE_W * s)} height={Math.max(2, NODE_H * s)} rx={1.5} className="fill-fg-subtle/50" />
      ))}
      <rect x={mx(vx0)} y={my(vy0)} width={(vx1 - vx0) * s} height={(vy1 - vy0) * s} rx={2} fill="none" strokeWidth={1} className="stroke-accent" />
    </svg>
  );
}
