"use client";

import { useState } from "react";
import { ArrowLeftRight, ArrowRight, ChevronDown, Plus, X } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import { KINDS, type NodeKind } from "./kinds";
import { KindIcon } from "./icons";
import { EDGE_LABELS, IconBtn, KindSelect, NodeForm, field, fieldLabel } from "./forms";
import { LIMITS, fmtPct, fmtRps, type DesignEdge, type DesignNode, type Doc, type LoadStatus, type SimResult } from "./model";

const STATUS_TONE: Record<LoadStatus, "neutral" | "success" | "accent" | "danger"> = { idle: "neutral", ok: "success", warn: "neutral", danger: "danger" };
const STATUS_WORD: Record<LoadStatus, string> = { idle: "idle", ok: "ok", warn: "near limit", danger: "overloaded" };

export interface OutlineProps {
  doc: Doc;
  sim: SimResult | null;
  highlight: Set<string>;
  onAdd: (kind: NodeKind, name: string) => void;
  onNodeChange: (id: string, patch: Partial<DesignNode>, field: string) => void;
  onDeleteNode: (id: string) => void;
  onDuplicateNode: (id: string) => void;
  onConnect: (from: string, to: string, label?: string) => void;
  onEdgeChange: (id: string, patch: Partial<DesignEdge>) => void;
  onReverseEdge: (id: string) => void;
  onRemoveEdge: (id: string) => void;
}

/** Everything the canvas can do, as a form. Used on narrow screens and by keyboard/screen-reader users. */
export default function Outline(p: OutlineProps) {
  const { doc, sim, highlight } = p;
  const [kind, setKind] = useState<NodeKind>("service");
  const [name, setName] = useState("");
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [label, setLabel] = useState("");
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const fromId = byId.has(from) ? from : "";
  const toId = byId.has(to) ? to : "";
  const duplicate = Boolean(fromId && toId && doc.edges.some((e) => e.from === fromId && e.to === toId));
  const canConnect = Boolean(fromId && toId && fromId !== toId && !duplicate && doc.edges.length < LIMITS.edges);

  const toggle = (id: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-6 sm:px-6">
      <section aria-labelledby="dz-outline-components">
        <h2 id="dz-outline-components" className="text-[15px] font-semibold tracking-[-0.01em] text-fg">
          Components <span className="font-mono text-[12px] font-normal text-fg-subtle">{doc.nodes.length}</span>
        </h2>
        <form
          className="mt-3 grid gap-2 rounded-lg border border-line bg-surface p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            p.onAdd(kind, name.trim());
            setName("");
          }}
        >
          <KindSelect id="dz-outline-kind" value={kind} onChange={setKind} label="Component type" />
          <div>
            <label htmlFor="dz-outline-name" className={fieldLabel}>Name <span className="font-normal text-fg-subtle">(optional)</span></label>
            <input id="dz-outline-name" value={name} maxLength={LIMITS.name} onChange={(e) => setName(e.target.value)} placeholder={KINDS[kind].label} className={cn(field, "h-8")} />
          </div>
          <Button type="submit" size="sm" disabled={doc.nodes.length >= LIMITS.nodes}><Plus className="h-3.5 w-3.5" /> Add</Button>
        </form>

        {doc.nodes.length === 0 ? (
          <p className="mt-4 text-[13px] text-fg-muted">No components yet. Start with a Client so the load model has a traffic source.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
            {doc.nodes.map((n) => {
              const load = sim?.nodes[n.id];
              const expanded = open.has(n.id);
              const panelId = `dz-outline-node-${n.id}`;
              return (
                <li key={n.id} className={cn(highlight.has(n.id) && "bg-accent-soft")}>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    onClick={() => toggle(n.id)}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-surface-2/60"
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line bg-surface text-fg-muted">
                      <KindIcon kind={n.kind} className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-fg">{n.name}</span>
                      <span className="block truncate text-[12px] text-fg-subtle">
                        {KINDS[n.kind].label}
                        {n.note && ` · ${n.note}`}
                      </span>
                    </span>
                    {load && !KINDS[n.kind].source && (
                      <Badge tone={STATUS_TONE[load.status]} className={cn("font-mono", load.status === "warn" && "bg-warn/10 text-warn")}>
                        {fmtPct(load.util)} <span className="sr-only">{STATUS_WORD[load.status]}</span>
                      </Badge>
                    )}
                    {load && KINDS[n.kind].source && <Badge tone="outline" className="font-mono">{fmtRps(load.load)}/s</Badge>}
                    <ChevronDown className={cn("h-4 w-4 shrink-0 text-fg-subtle transition-transform", expanded && "rotate-180")} aria-hidden="true" />
                  </button>
                  {expanded && (
                    <div id={panelId} className="border-t border-line bg-bg-subtle px-3 py-3">
                      <NodeForm
                        node={n}
                        doc={doc}
                        load={load}
                        idPrefix={`dz-o-${n.id}`}
                        onChange={(patch, f) => p.onNodeChange(n.id, patch, f)}
                        onConnect={(a, b) => p.onConnect(a, b)}
                        onRemoveEdge={p.onRemoveEdge}
                        onReverseEdge={p.onReverseEdge}
                        onDuplicate={() => p.onDuplicateNode(n.id)}
                        onDelete={() => p.onDeleteNode(n.id)}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="dz-outline-edges">
        <h2 id="dz-outline-edges" className="text-[15px] font-semibold tracking-[-0.01em] text-fg">
          Connections <span className="font-mono text-[12px] font-normal text-fg-subtle">{doc.edges.length}</span>
        </h2>
        <p className="mt-1 text-[12.5px] text-fg-muted">Direction is the way requests travel.</p>
        {doc.nodes.length >= 2 && (
          <form
            className="mt-3 grid gap-2 rounded-lg border border-line bg-surface p-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (!canConnect) return;
              p.onConnect(fromId, toId, label.trim());
              setLabel("");
              setTo("");
            }}
          >
            <div>
              <label htmlFor="dz-outline-from" className={fieldLabel}>From</label>
              <select id="dz-outline-from" value={fromId} onChange={(e) => setFrom(e.target.value)} className={cn(field, "h-8")}>
                <option value="">Choose…</option>
                {doc.nodes.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="dz-outline-to" className={fieldLabel}>To</label>
              <select id="dz-outline-to" value={toId} onChange={(e) => setTo(e.target.value)} className={cn(field, "h-8")}>
                <option value="">Choose…</option>
                {doc.nodes.filter((n) => n.id !== fromId).map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="dz-outline-label" className={fieldLabel}>Label <span className="font-normal text-fg-subtle">(optional)</span></label>
              <input id="dz-outline-label" list="dz-outline-labels" value={label} maxLength={LIMITS.edgeLabel} onChange={(e) => setLabel(e.target.value)} placeholder="reads" className={cn(field, "h-8")} />
              <datalist id="dz-outline-labels">{EDGE_LABELS.map((l) => <option key={l} value={l} />)}</datalist>
            </div>
            <Button type="submit" size="sm" disabled={!canConnect}><Plus className="h-3.5 w-3.5" /> Connect</Button>
            {duplicate && <p className="text-[12px] text-fg-muted sm:col-span-4" role="status">These two are already connected.</p>}
          </form>
        )}
        {doc.edges.length > 0 && (
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
            {doc.edges.map((e) => {
              const a = byId.get(e.from);
              const b = byId.get(e.to);
              if (!a || !b) return null;
              const load = sim?.edges[e.id];
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] text-fg">
                    <span className="truncate">{a.name}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-fg-subtle" aria-label="to" />
                    <span className="truncate">{b.name}</span>
                    {load !== undefined && <span className="ml-1 font-mono text-[11px] text-fg-subtle">{fmtRps(load)}/s</span>}
                  </span>
                  <label htmlFor={`dz-outline-edge-${e.id}`} className="sr-only">Label for {a.name} to {b.name}</label>
                  <input
                    id={`dz-outline-edge-${e.id}`}
                    list="dz-outline-labels"
                    value={e.label}
                    maxLength={LIMITS.edgeLabel}
                    placeholder="label"
                    onChange={(ev) => p.onEdgeChange(e.id, { label: ev.target.value })}
                    className={cn(field, "h-7 w-36")}
                  />
                  <IconBtn label={`Reverse ${a.name} to ${b.name}`} onClick={() => p.onReverseEdge(e.id)}><ArrowLeftRight className="h-3.5 w-3.5" /></IconBtn>
                  <IconBtn label={`Remove ${a.name} to ${b.name}`} onClick={() => p.onRemoveEdge(e.id)}><X className="h-3.5 w-3.5" /></IconBtn>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
