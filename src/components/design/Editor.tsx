"use client";

import { useEffect, useEffectEvent, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import {
  ClipboardCopy,
  Download,
  FileJson,
  FilePlus2,
  FolderOpen,
  ImageDown,
  Keyboard,
  LayoutGrid,
  ListTree,
  Map as MapIcon,
  Pause,
  Play,
  Redo2,
  Sparkles,
  Undo2,
} from "lucide-react";
import { Button, Kbd } from "@/components/ui";
import { cn } from "@/lib/utils";
import { KINDS, type NodeKind } from "./kinds";
import { KindIcon } from "./icons";
import Canvas, { EMPTY_SELECTION, fitView, zoomAt, type Selection, type Tool, type View } from "./Canvas";
import Palette, { PaletteStrip } from "./Palette";
import Outline from "./Outline";
import BriefPanel from "./BriefPanel";
import LoadPanel from "./LoadPanel";
import CritiquePanel from "./CritiquePanel";
import { EdgeForm, IconBtn, NodeForm } from "./forms";
import { DesignsDialog, NewDesignDialog, ShortcutsDialog } from "./dialogs";
import { copyOutline, exportJSON, exportPNG, importJSON } from "./exporters";
import { designActions, subscribeExternal, withDesignLock } from "./store";
import { historyReducer, initHistory } from "./history";
import {
  GRID,
  LIMITS,
  NODE_H,
  NODE_W,
  bounds,
  freeSpot,
  hasEdge,
  makeEdge,
  makeNode,
  simulate,
  snap,
  thresholds,
  tidyLayout,
  uid,
  type Critique,
  type Design,
  type DesignEdge,
  type DesignNode,
  type Doc,
  type Pt,
  type SimSettings,
} from "./model";

type Mode = "canvas" | "outline";
type Tab = "inspect" | "brief" | "load" | "critique";
type Meta = Pick<Design, "name" | "problemId" | "notes" | "sim" | "critique" | "critiqueInvalid">;

const metaOf = (d: Design): Meta => ({ name: d.name, problemId: d.problemId, notes: d.notes, sim: d.sim, critique: d.critique, critiqueInvalid: d.critiqueInvalid });

/** Everything that is saved, minus bookkeeping (id, timestamps, revision). Equal keys mean nothing to save. */
function contentKey(d: Pick<Design, keyof Meta | "nodes" | "edges">) {
  return JSON.stringify([d.name, d.problemId, d.notes, d.sim, d.critique, d.critiqueInvalid === true, d.nodes, d.edges]);
}

const TABS: { id: Tab; label: string }[] = [
  { id: "inspect", label: "Inspect" },
  { id: "brief", label: "Brief" },
  { id: "load", label: "Load" },
  { id: "critique", label: "Critique" },
];

const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeMotion(cb: () => void) {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, () => window.matchMedia(REDUCED).matches, () => false);
}

function isTyping(el: Element | null) {
  return Boolean(el?.closest("input, textarea, select, [contenteditable='true']"));
}

/** The canvas surface itself, or a component card on it (cards have no native key behaviour). */
function isCanvasSurface(el: Element | null, canvas: HTMLElement | null) {
  if (!el || !canvas || !canvas.contains(el)) return false;
  return el === canvas || el.hasAttribute("data-node-id");
}

export default function Editor({ initial, designs, saveFailed }: { initial: Design; designs: Design[]; saveFailed: boolean }) {
  // `initial` changes on every save; only its first value matters (the editor is keyed by design id).
  const [base] = useState(initial);
  const [hist, dispatch] = useReducer(historyReducer, initial, (d) => initHistory({ nodes: d.nodes, edges: d.edges }));
  /** Committed graph: what edits build on and what gets saved. */
  const doc = hist.doc;
  /** What the canvas draws: a live drag draft if there is one. Never saved. */
  const shown = hist.preview ?? hist.doc;
  const [meta, setMeta] = useState<Meta>(() => metaOf(initial));
  /** Bumped when the design is reloaded from another tab, so the canvas drops in-flight gestures. */
  const [epoch, setEpoch] = useState(0);
  const [selection, setSelection] = useState<Selection>(EMPTY_SELECTION);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const [tool, setTool] = useState<Tool>("select");
  const [spaceDown, setSpaceDown] = useState(false);
  const [simOn, setSimOn] = useState(false);
  const [tab, setTab] = useState<Tab>("inspect");
  const [mode, setMode] = useState<Mode>(() => (window.matchMedia("(min-width: 768px)").matches ? "canvas" : "outline"));
  const [highlight, setHighlight] = useState<Set<string>>(() => new Set());
  const [dialog, setDialog] = useState<"shortcuts" | "designs" | "new" | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const reducedMotion = useReducedMotion();

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const clipboard = useRef<Doc | null>(null);
  const pasteCount = useRef(0);
  const anim = useRef(0);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pendingSave = useRef<Design | null>(null);
  /** Revision and content of what this tab last loaded or saved. */
  const savedRev = useRef(initial.rev);
  const savedKey = useRef<string | null>(null);
  const fitted = useRef(false);

  const byId = useMemo(() => new Map(doc.nodes.map((n) => [n.id, n])), [doc.nodes]);
  const edgeById = useMemo(() => new Map(doc.edges.map((e) => [e.id, e])), [doc.edges]);
  const selNodes = selection.nodes.filter((id) => byId.has(id));
  const selEdges = selection.edges.filter((id) => edgeById.has(id));
  const design: Design = { ...base, ...meta, nodes: doc.nodes, edges: doc.edges };

  const total = meta.sim.baseRps * meta.sim.multiplier;
  const sim = useMemo(() => (simOn ? simulate(doc, total) : null), [simOn, doc, total]);
  const limits = useMemo(
    () => (simOn || tab === "load" ? thresholds(doc, meta.sim.baseRps) : null),
    [simOn, tab, doc, meta.sim.baseRps],
  );

  /* ---------- small helpers ---------- */
  const say = (msg: string, ms = 2_600) => {
    setNotice(msg);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), ms);
  };

  /* ---------- persistence ---------- */
  // Only committed documents are saved: drag drafts live in `hist.preview` and never reach this path.
  const saveNow = useEffectEvent((d: Design) => {
    if (pendingSave.current === d) pendingSave.current = null;
    const key = contentKey(d);
    if (key === savedKey.current) return;
    const r = designActions.save(d, savedRev.current);
    savedRev.current = r.rev;
    savedKey.current = key;
    if (r.copiedAs) say(`Another tab also changed this design. Its version is kept as “${r.copiedAs}”.`, 6_000);
  });
  useEffect(() => {
    const d: Design = { ...base, ...meta, nodes: doc.nodes, edges: doc.edges };
    savedKey.current ??= contentKey(d); // first run: what we loaded is what's saved
    if (contentKey(d) === savedKey.current) {
      pendingSave.current = null;
      return;
    }
    pendingSave.current = d;
    const t = setTimeout(() => {
      void withDesignLock(() => {
        if (pendingSave.current === d) saveNow(d);
      });
    }, 400);
    return () => clearTimeout(t);
  }, [base, meta, doc]);
  useEffect(() => {
    const flush = () => {
      if (pendingSave.current) saveNow(pendingSave.current);
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  // Keep a pending edit until its save can compare revisions under the lock.
  const onExternalChange = useEffectEvent(() => {
    const remote = designActions.get(base.id);
    if (!remote || remote.rev === savedRev.current) return;
    const current: Design = { ...base, ...meta, nodes: doc.nodes, edges: doc.edges };
    if (contentKey(current) !== savedKey.current) return;
    dispatch({ type: "reset", doc: { nodes: remote.nodes, edges: remote.edges } });
    setMeta(metaOf(remote));
    setEpoch((n) => n + 1);
    savedRev.current = remote.rev;
    savedKey.current = contentKey(remote);
    pendingSave.current = null;
    say("Loaded changes saved in another tab.");
  });
  useEffect(() => subscribeExternal(() => onExternalChange()), []);

  const commit = (next: Doc, key?: string, before?: Doc) => dispatch({ type: "commit", doc: next, key, before, at: Date.now() });

  const canvasSize = () => {
    const r = canvasRef.current?.getBoundingClientRect();
    return r ? { w: r.width, h: r.height } : null;
  };

  const animateTo = (target: View) => {
    cancelAnimationFrame(anim.current);
    if (reducedMotion) {
      setView(target);
      return;
    }
    const from = view;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 320);
      const e = 1 - Math.pow(1 - p, 3);
      setView({ x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, k: from.k + (target.k - from.k) * e });
      if (p < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };

  const fit = (ids?: string[], animate = true, nodes: DesignNode[] = doc.nodes) => {
    const size = canvasSize();
    if (!size) return;
    const subset = ids?.length ? nodes.filter((n) => ids.includes(n.id)) : nodes;
    const target = fitView(subset, size.w, size.h, ids?.length ? 96 : 56, ids?.length ? 1 : 1.1);
    if (animate) animateTo(target);
    else setView(target);
  };

  const fitOnShow = useEffectEvent(() => {
    if (fitted.current) return;
    fitted.current = true;
    fit(undefined, false);
  });
  useEffect(() => {
    if (mode !== "canvas") return;
    const id = requestAnimationFrame(() => fitOnShow());
    return () => cancelAnimationFrame(id);
  }, [mode]);

  const focusNode = (id: string) => {
    const n = byId.get(id);
    if (!n) return;
    setSelection({ nodes: [id], edges: [] });
    const size = canvasSize();
    if (mode === "canvas" && size) {
      const k = Math.max(view.k, 0.8);
      animateTo({ k, x: size.w / 2 - (n.x + NODE_W / 2) * k, y: size.h / 2 - (n.y + NODE_H / 2) * k });
    }
  };

  const openInspector = () => {
    setTab("inspect");
    requestAnimationFrame(() => {
      const el = document.getElementById("dz-i-name") ?? document.getElementById("dz-i-label");
      el?.focus();
      if (el instanceof HTMLInputElement) el.select();
    });
  };

  /* ---------- graph edits ---------- */
  const viewCenter = (): Pt | null => {
    const size = canvasSize();
    if (mode !== "canvas" || !size) return null;
    return { x: (size.w / 2 - view.x) / view.k - NODE_W / 2, y: (size.h / 2 - view.y) / view.k - NODE_H / 2 };
  };

  const addNode = (kind: NodeKind, at?: Pt, name?: string) => {
    if (doc.nodes.length >= LIMITS.nodes) {
      say(`A design can have up to ${LIMITS.nodes} components.`);
      return;
    }
    let pos = at ? { x: snap(at.x), y: snap(at.y) } : viewCenter();
    if (!pos) {
      const b = bounds(doc.nodes);
      pos = b ? { x: b.maxX + GRID * 4, y: b.minY } : { x: 0, y: 0 };
    }
    if (!at) pos = freeSpot(doc.nodes, pos);
    const node = makeNode(kind, pos.x, pos.y, name || undefined);
    commit({ ...doc, nodes: [...doc.nodes, node] });
    setSelection({ nodes: [node.id], edges: [] });
    say(`Added ${node.name}.`);
  };

  const updateNode = (id: string, patch: Partial<DesignNode>, field: string) => {
    commit({ ...doc, nodes: doc.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }, `${id}:${field}`);
  };

  const removeNodes = (ids: string[], edgeIds: string[] = []) => {
    if (!ids.length && !edgeIds.length) return;
    const gone = new Set(ids);
    const goneEdges = new Set(edgeIds);
    commit({
      nodes: doc.nodes.filter((n) => !gone.has(n.id)),
      edges: doc.edges.filter((e) => !gone.has(e.from) && !gone.has(e.to) && !goneEdges.has(e.id)),
    });
    setSelection(EMPTY_SELECTION);
    setHighlight((h) => (h.size ? new Set([...h].filter((id) => !gone.has(id))) : h));
    const parts = [ids.length && `${ids.length} component${ids.length > 1 ? "s" : ""}`, edgeIds.length && `${edgeIds.length} connection${edgeIds.length > 1 ? "s" : ""}`].filter(Boolean);
    say(`Deleted ${parts.join(" and ")}. ⌘/Ctrl+Z to undo.`);
  };

  /** Clone nodes (and the connections among them) with an offset. */
  const insertCopies = (src: Doc, offset: number) => {
    const room = LIMITS.nodes - doc.nodes.length;
    if (room <= 0) {
      say(`A design can have up to ${LIMITS.nodes} components.`);
      return;
    }
    const map = new Map<string, string>();
    const nodes = src.nodes.slice(0, room).map((n) => {
      const id = uid("n");
      map.set(n.id, id);
      return { ...n, id, x: snap(n.x + offset), y: snap(n.y + offset) };
    });
    const edges = src.edges
      .filter((e) => map.has(e.from) && map.has(e.to))
      .map((e) => ({ ...e, id: uid("e"), from: map.get(e.from)!, to: map.get(e.to)! }))
      .slice(0, Math.max(0, LIMITS.edges - doc.edges.length));
    commit({ nodes: [...doc.nodes, ...nodes], edges: [...doc.edges, ...edges] });
    setSelection({ nodes: nodes.map((n) => n.id), edges: [] });
  };

  const selectedDoc = (): Doc => {
    const ids = new Set(selNodes);
    return { nodes: doc.nodes.filter((n) => ids.has(n.id)), edges: doc.edges.filter((e) => ids.has(e.from) && ids.has(e.to)) };
  };
  const duplicate = (ids = selNodes) => {
    if (!ids.length) return;
    const set = new Set(ids);
    insertCopies({ nodes: doc.nodes.filter((n) => set.has(n.id)), edges: doc.edges.filter((e) => set.has(e.from) && set.has(e.to)) }, GRID * 2);
  };

  const connect = (from: string, to: string, label = "") => {
    if (from === to) return;
    if (hasEdge(doc, from, to)) {
      say("Those two are already connected.");
      return;
    }
    if (doc.edges.length >= LIMITS.edges) {
      say(`A design can have up to ${LIMITS.edges} connections.`);
      return;
    }
    const e = makeEdge(from, to, label.slice(0, LIMITS.edgeLabel));
    commit({ ...doc, edges: [...doc.edges, e] });
    setSelection({ nodes: [], edges: [e.id] });
    say(`Connected ${byId.get(from)?.name} to ${byId.get(to)?.name}.`);
  };

  const updateEdge = (id: string, patch: Partial<DesignEdge>) => {
    commit({ ...doc, edges: doc.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)) }, `${id}:edge`);
  };

  const reverseEdge = (id: string) => {
    const e = edgeById.get(id);
    if (!e) return;
    if (hasEdge(doc, e.to, e.from)) {
      say("A connection already runs the other way.");
      return;
    }
    updateEdge(id, { from: e.to, to: e.from });
  };

  const removeEdge = (id: string) => removeNodes([], [id]);

  const nudge = (dx: number, dy: number) => {
    if (!selNodes.length) return;
    const ids = new Set(selNodes);
    commit({ ...doc, nodes: doc.nodes.map((n) => (ids.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n)) }, `nudge:${selNodes.join(",")}`);
  };

  const tidy = () => {
    if (!doc.nodes.length) return;
    const next = tidyLayout(doc);
    commit(next);
    say("Tidied the layout. ⌘/Ctrl+Z to undo.");
    requestAnimationFrame(() => fit(undefined, true, next.nodes));
  };

  const undo = () => dispatch({ type: "undo" });
  const redo = () => dispatch({ type: "redo" });

  const toggleSim = () => {
    if (!simOn && !doc.nodes.some((n) => n.kind === "client")) {
      setTab("load");
      say("Add a Client first: traffic starts there.");
      return;
    }
    setSimOn((v) => !v);
    setTab("load");
  };

  const setSim = (sim: SimSettings) => setMeta((m) => ({ ...m, sim }));

  const highlightNodes = (ids: string[]) => {
    setHighlight(new Set(ids));
    if (ids.length) {
      setSelection(EMPTY_SELECTION);
      if (mode === "canvas") fit(ids);
    }
  };

  const zoomBy = (f: number) => {
    const size = canvasSize();
    if (size) setView((v) => zoomAt(v, f, size.w / 2, size.h / 2));
  };

  /* ---------- export ---------- */
  const doExport = async (kind: "png" | "json" | "text") => {
    setExportOpen(false);
    try {
      if (kind === "json") {
        exportJSON(design);
        say("Downloaded JSON.");
      } else if (kind === "png") {
        if (!doc.nodes.length) {
          say("Add a component before exporting an image.");
          return;
        }
        await exportPNG(design, sim);
        say("Downloaded PNG.");
      } else {
        await copyOutline(design);
        say("Copied the outline as text.");
      }
    } catch {
      say(kind === "text" ? "Couldn't access the clipboard." : "Export failed. Try again.");
    }
  };

  useEffect(() => {
    if (!exportOpen) return;
    const onDown = (e: PointerEvent) => !exportRef.current?.contains(e.target as Node) && setExportOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExportOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [exportOpen]);

  /* ---------- keyboard ---------- */
  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    const root = rootRef.current;
    const target = e.target instanceof Element ? e.target : null;
    if (!root || document.querySelector("dialog[open]")) return;
    const onBody = !target || target === document.body;
    if (!onBody && !root.contains(target)) return;
    if (isTyping(target) || e.isComposing || exportOpen) return;
    // Selection edits only make sense where the selection is visible: the canvas (or nothing focused while it shows).
    const onCanvas = mode === "canvas" && (onBody || Boolean(canvasRef.current?.contains(target)));
    // Printable single-key shortcuts and Space-to-pan: only on the canvas surface (or with nothing focused),
    // never on buttons, inputs or other controls, so their native keys (Space, Enter, letters) keep working.
    const onSurface = onBody || (mode === "canvas" && isCanvasSurface(target, canvasRef.current));
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();

    if (mod) {
      if (key === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (key === "y") {
        e.preventDefault();
        redo();
      } else if (key === "d" && selNodes.length && onCanvas) {
        e.preventDefault();
        duplicate();
      } else if (key === "c" && selNodes.length && onCanvas) {
        e.preventDefault();
        clipboard.current = selectedDoc();
        pasteCount.current = 0;
        say(`Copied ${selNodes.length} component${selNodes.length > 1 ? "s" : ""}.`);
      } else if (key === "v" && clipboard.current && onCanvas) {
        e.preventDefault();
        pasteCount.current += 1;
        insertCopies(clipboard.current, GRID * 2 * pasteCount.current);
      } else if (key === "a" && onCanvas) {
        e.preventDefault();
        setSelection({ nodes: doc.nodes.map((n) => n.id), edges: [] });
      }
      return;
    }
    if (e.altKey) return;

    if (e.key === " " && mode === "canvas" && onSurface) {
      e.preventDefault();
      if (!spaceDown) setSpaceDown(true);
      return;
    }
    if ((e.key === "Backspace" || e.key === "Delete") && onCanvas && (selNodes.length || selEdges.length)) {
      e.preventDefault();
      removeNodes(selNodes, selEdges);
      return;
    }
    if (e.key.startsWith("Arrow") && onCanvas && selNodes.length) {
      e.preventDefault();
      const step = GRID * (e.shiftKey ? 4 : 1);
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key as "ArrowLeft"];
      if (d) nudge(d[0], d[1]);
      return;
    }
    if (e.key === "Escape") {
      setSelection(EMPTY_SELECTION);
      setHighlight(new Set());
      return;
    }
    if (!onSurface) return;
    if (e.key === "?") {
      e.preventDefault();
      setDialog("shortcuts");
      return;
    }
    if (e.shiftKey && e.key !== "+") return;
    switch (key) {
      case "v": setTool("select"); break;
      case "h": setTool("hand"); break;
      case "f": if (mode === "canvas") fit(); break;
      case "l": tidy(); break;
      case "s": toggleSim(); break;
      case "o": setMode((m) => (m === "canvas" ? "outline" : "canvas")); break;
      case "=":
      case "+": if (mode === "canvas") zoomBy(1.25); break;
      case "-": if (mode === "canvas") zoomBy(1 / 1.25); break;
      case "0": if (mode === "canvas") zoomBy(1 / view.k); break;
      default: return;
    }
    e.preventDefault();
  });
  const onKeyUp = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === " ") setSpaceDown(false);
  });
  useEffect(() => {
    const down = (e: KeyboardEvent) => onKeyDown(e);
    const up = (e: KeyboardEvent) => onKeyUp(e);
    const blur = () => setSpaceDown(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  /* ---------- render ---------- */
  const oneNode = selNodes.length === 1 && !selEdges.length ? byId.get(selNodes[0]) : undefined;
  const oneEdge = selEdges.length === 1 && !selNodes.length ? edgeById.get(selEdges[0]) : undefined;

  const inspector = oneNode ? (
    <div key={oneNode.id}>
      <p className="mb-3 flex items-center gap-2 text-[12px] text-fg-muted">
        <KindIcon kind={oneNode.kind} className="h-3.5 w-3.5 text-accent" />
        {KINDS[oneNode.kind].blurb}
      </p>
      <NodeForm
        node={oneNode}
        doc={doc}
        load={sim?.nodes[oneNode.id]}
        idPrefix="dz-i"
        onChange={(patch, f) => updateNode(oneNode.id, patch, f)}
        onConnect={(a, b) => connect(a, b)}
        onRemoveEdge={removeEdge}
        onReverseEdge={reverseEdge}
        onDuplicate={() => duplicate([oneNode.id])}
        onDelete={() => removeNodes([oneNode.id])}
      />
    </div>
  ) : oneEdge ? (
    <EdgeForm
      key={oneEdge.id}
      edge={oneEdge}
      doc={doc}
      load={sim?.edges[oneEdge.id]}
      idPrefix="dz-i"
      onChange={(patch) => updateEdge(oneEdge.id, patch)}
      onReverse={() => reverseEdge(oneEdge.id)}
      onDelete={() => removeEdge(oneEdge.id)}
    />
  ) : selNodes.length + selEdges.length > 1 ? (
    <div className="space-y-4">
      <p className="text-[13px] text-fg">
        {selNodes.length > 0 && `${selNodes.length} components`}
        {selNodes.length > 0 && selEdges.length > 0 && " and "}
        {selEdges.length > 0 && `${selEdges.length} connections`} selected
      </p>
      <ul className="space-y-1">
        {selNodes.map((id) => {
          const n = byId.get(id)!;
          return (
            <li key={id} className="flex items-center gap-2 text-[12.5px] text-fg-muted">
              <KindIcon kind={n.kind} className="h-3.5 w-3.5 text-fg-subtle" /> {n.name}
            </li>
          );
        })}
      </ul>
      <div className="flex gap-2">
        {selNodes.length > 0 && <Button variant="secondary" size="sm" onClick={() => duplicate()}>Duplicate</Button>}
        <Button variant="ghost" size="sm" className="hover:text-danger" onClick={() => removeNodes(selNodes, selEdges)}>Delete</Button>
      </div>
    </div>
  ) : (
    <div className="space-y-4 text-[13px] text-fg-muted">
      <p>Select a component or connection to edit it. Double-click or press <Kbd>Enter</Kbd> on one to jump here.</p>
      <ul className="space-y-2 text-[12.5px]">
        <li>Drag components from the palette, or click one to drop it in the middle of the view.</li>
        <li>Drag from the dots on a component&apos;s edge to connect it. Direction is the way requests travel.</li>
        <li>Give each component a note (“Redis, LRU, 5 min TTL”): the critique reads them.</li>
        <li>Run <span className="text-fg">Simulate traffic</span> to see what saturates first.</li>
      </ul>
      <Button variant="secondary" size="sm" onClick={() => setDialog("shortcuts")}><Keyboard className="h-3.5 w-3.5" /> Keyboard shortcuts</Button>
      <p className="font-mono text-[11.5px] text-fg-subtle">{doc.nodes.length} components · {doc.edges.length} connections</p>
    </div>
  );

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length;
    setTab(TABS[next].id);
    document.getElementById(`dz-tab-${TABS[next].id}`)?.focus();
  };

  return (
    <div ref={rootRef} className="flex flex-col lg:h-[calc(100dvh-3.5rem)]">
      {saveFailed && (
        <p role="alert" className="bg-danger-soft px-4 py-2 text-sm text-danger">
          Not saved to this browser. Export your design as JSON before leaving.
        </p>
      )}
      {/* Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-2 border-b border-line bg-bg px-3 py-2 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <h1 className="hidden shrink-0 text-[13px] font-semibold tracking-[-0.01em] text-fg sm:block">Design canvas</h1>
          <span className="hidden text-fg-subtle sm:block" aria-hidden="true">/</span>
          <label htmlFor="dz-design-name" className="sr-only">Design name</label>
          <input
            id="dz-design-name"
            value={meta.name}
            maxLength={LIMITS.designName}
            onChange={(e) => setMeta((m) => ({ ...m, name: e.target.value }))}
            onBlur={(e) => !e.target.value.trim() && setMeta((m) => ({ ...m, name: "Untitled design" }))}
            className="h-8 min-w-0 max-w-64 flex-1 truncate rounded-md border border-transparent bg-transparent px-2 text-[13px] text-fg outline-none hover:border-line focus:border-fg-subtle"
          />
          <IconBtn label="Your designs" onClick={() => setDialog("designs")}><FolderOpen className="h-4 w-4" /></IconBtn>
          <IconBtn label="New design" onClick={() => setDialog("new")}><FilePlus2 className="h-4 w-4" /></IconBtn>
          {!saveFailed && <span className="hidden font-mono text-[11px] text-fg-subtle md:inline">Local autosave</span>}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <IconBtn label="Undo (⌘/Ctrl+Z)" onClick={undo} disabled={!hist.past.length}><Undo2 className="h-4 w-4" /></IconBtn>
          <IconBtn label="Redo (⌘/Ctrl+Shift+Z)" onClick={redo} disabled={!hist.future.length}><Redo2 className="h-4 w-4" /></IconBtn>
          <IconBtn label="Tidy layout (L)" onClick={tidy} disabled={!doc.nodes.length}><LayoutGrid className="h-4 w-4" /></IconBtn>
          <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
          <div role="group" aria-label="View" className="flex rounded-md border border-line bg-surface p-0.5">
            {([["canvas", "Canvas", MapIcon], ["outline", "Outline", ListTree]] as const).map(([m, label, Icon]) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={cn("flex h-7 items-center gap-1.5 rounded-md px-2 text-[12.5px] transition-colors", mode === m ? "bg-surface-2 text-fg" : "text-fg-muted hover:text-fg")}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
          <Button size="sm" variant={simOn ? "accent" : "secondary"} onClick={toggleSim} aria-pressed={simOn}>
            {simOn ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{simOn ? "Simulating" : "Simulate traffic"}</span>
            <span className="sm:hidden">{simOn ? "Stop" : "Simulate"}</span>
          </Button>
          <Button
            size="sm"
            variant="secondary"
            aria-label="Critique"
            onClick={() => {
              setTab("critique");
              if (!window.matchMedia("(min-width: 1024px)").matches) {
                requestAnimationFrame(() => document.getElementById("dz-tabpanel")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" }));
              }
            }}
          >
            <Sparkles className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Critique</span>
          </Button>
          <div ref={exportRef} className="relative">
            <IconBtn label="Export" onClick={() => setExportOpen((o) => !o)}><Download className="h-4 w-4" /></IconBtn>
            {exportOpen && (
              <div className="absolute right-0 top-9 z-30 w-52 rounded-lg border border-line-strong bg-surface p-1 animate-fade-in" role="group" aria-label="Export">
                {([["png", "Download PNG", ImageDown], ["json", "Download JSON", FileJson], ["text", "Copy as text outline", ClipboardCopy]] as const).map(([k, label, Icon]) => (
                  <button
                    key={k}
                    type="button"
                    autoFocus={k === "png"}
                    onClick={() => doExport(k)}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] text-fg-muted hover:bg-surface-2 hover:text-fg"
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <IconBtn label="Keyboard shortcuts (?)" onClick={() => setDialog("shortcuts")} className="hidden sm:grid"><Keyboard className="h-4 w-4" /></IconBtn>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {mode === "canvas" && (
          <aside className="hidden w-52 shrink-0 border-r border-line bg-bg-subtle lg:flex lg:flex-col">
            <Palette onAdd={(k) => addNode(k)} className="min-h-0 flex-1" />
          </aside>
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {mode === "canvas" ? (
            <>
              <div className="lg:hidden"><PaletteStrip onAdd={(k) => addNode(k)} /></div>
              <div className="h-[62dvh] min-h-[360px] lg:h-auto lg:min-h-0 lg:flex-1">
                <Canvas
                  doc={shown}
                  view={view}
                  setView={setView}
                  selection={selection}
                  onSelect={setSelection}
                  onPreview={(d) => dispatch({ type: "preview", doc: d })}
                  onCancelPreview={() => dispatch({ type: "cancel" })}
                  onCommit={(d, before) => commit(d, undefined, before)}
                  epoch={epoch}
                  onDropKind={(k, at) => addNode(k, at)}
                  onConnect={(a, b) => connect(a, b)}
                  onOpenInspector={openInspector}
                  onFit={() => fit()}
                  tool={tool}
                  setTool={setTool}
                  spaceDown={spaceDown}
                  sim={sim}
                  highlight={highlight}
                  motion={!reducedMotion}
                  containerRef={canvasRef}
                />
              </div>
            </>
          ) : (
            <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
              <Outline
                doc={doc}
                sim={sim}
                highlight={highlight}
                onAdd={(k, name) => addNode(k, undefined, name)}
                onNodeChange={updateNode}
                onDeleteNode={(id) => removeNodes([id])}
                onDuplicateNode={(id) => duplicate([id])}
                onConnect={connect}
                onEdgeChange={updateEdge}
                onReverseEdge={reverseEdge}
                onRemoveEdge={removeEdge}
              />
            </div>
          )}
        </div>

        <aside aria-label="Design panel" className="flex w-full flex-col border-t border-line bg-bg-subtle lg:min-h-0 lg:w-[340px] lg:shrink-0 lg:border-l lg:border-t-0">
          <div role="tablist" aria-label="Panels" className="flex shrink-0 gap-1 border-b border-line px-2 pt-2">
            {TABS.map((t, i) => (
              <button
                key={t.id}
                id={`dz-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls="dz-tabpanel"
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
                className={cn(
                  "-mb-px flex items-center gap-1.5 border-b-2 px-2.5 pb-2 pt-1 text-[13px] transition-colors",
                  tab === t.id ? "border-accent text-fg" : "border-transparent text-fg-muted hover:text-fg",
                )}
              >
                {t.label}
                {t.id === "load" && simOn && (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                    <span className="sr-only">(running)</span>
                  </>
                )}
                {t.id === "critique" && meta.critique && (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-fg-subtle" aria-hidden="true" />
                    <span className="sr-only">(has results)</span>
                  </>
                )}
              </button>
            ))}
          </div>
          <div id="dz-tabpanel" role="tabpanel" aria-labelledby={`dz-tab-${tab}`} className="min-h-0 flex-1 overflow-y-auto p-4">
            {tab === "inspect" && inspector}
            {tab === "brief" && (
              <BriefPanel
                problemId={meta.problemId}
                onProblem={(problemId) => setMeta((m) => ({ ...m, problemId }))}
                notes={meta.notes}
                onNotes={(notes) => setMeta((m) => ({ ...m, notes }))}
                baseRps={meta.sim.baseRps}
                onBaseRps={(baseRps) => setSim({ ...meta.sim, baseRps })}
              />
            )}
            {tab === "load" && (
              <LoadPanel
                doc={doc}
                on={simOn}
                onToggle={toggleSim}
                settings={meta.sim}
                onSettings={setSim}
                result={sim}
                limits={limits}
                onFocusNode={focusNode}
                reducedMotion={reducedMotion}
              />
            )}
            {tab === "critique" && (
              <CritiquePanel
                design={design}
                critique={meta.critique}
                critiqueInvalid={meta.critiqueInvalid === true}
                onCritique={(critique: Critique) => setMeta((m) => ({ ...m, critique, critiqueInvalid: undefined }))}
                onDiscardCritique={() => setMeta((m) => ({ ...m, critique: null, critiqueInvalid: undefined }))}
                highlight={highlight}
                onHighlight={highlightNodes}
                onAddKind={(k, name) => addNode(k, undefined, name)}
              />
            )}
          </div>
        </aside>
      </div>

      <p role="status" aria-live="polite" className={cn("pointer-events-none fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-[13px] text-fg transition-opacity", notice ? "opacity-100" : "opacity-0")}>
        {notice}
      </p>

      <ShortcutsDialog open={dialog === "shortcuts"} onClose={() => setDialog(null)} />
      <NewDesignDialog
        open={dialog === "new"}
        onClose={() => setDialog(null)}
        onCreate={async (problemId) => {
          const r = await withDesignLock(() => designActions.create(problemId));
          if (r.ok) {
            setDialog(null);
          } else {
            // Show the list so a design can be deleted to make room.
            setImportError(r.message);
            setDialog("designs");
          }
        }}
      />
      <DesignsDialog
        open={dialog === "designs"}
        onClose={() => {
          setDialog(null);
          setImportError(null);
        }}
        designs={designs}
        activeId={base.id}
        onOpen={(id) => {
          setDialog(null);
          if (id !== base.id) void withDesignLock(() => designActions.open(id));
        }}
        onRename={(id, name) => {
          if (id === base.id) setMeta((m) => ({ ...m, name }));
          else void withDesignLock(() => designActions.rename(id, name));
        }}
        onDelete={(id) => {
          void withDesignLock(() => {
            if (id === base.id) pendingSave.current = null;
            designActions.remove(id);
          });
        }}
        onNew={() => {
          setImportError(null);
          setDialog("new");
        }}
        onImport={async (file) => {
          const d = await importJSON(file);
          if (!d) {
            setImportError("That file isn't a design export from this site.");
            return;
          }
          const r = await withDesignLock(() => designActions.add(d));
          if (!r.ok) {
            setImportError(r.message);
            return;
          }
          setImportError(null);
          setDialog(null);
        }}
        importError={importError}
      />
    </div>
  );
}
