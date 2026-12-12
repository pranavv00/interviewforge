"use client";

import { ArrowLeftRight, ArrowRight, Copy, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import { KINDS, KIND_GROUPS, NODE_KINDS, hasHitRatio, type NodeKind } from "./kinds";
import { KindIcon } from "./icons";
import { LIMITS, fmtPct, fmtRps, type DesignEdge, type DesignNode, type Doc, type NodeLoad } from "./model";

export const field =
  "w-full rounded-md border border-line bg-bg px-2.5 text-[13px] text-fg outline-none transition-colors placeholder:text-fg-subtle focus:border-fg-subtle";
export const fieldLabel = "mb-1 block text-[12px] font-medium text-fg-muted";

export const EDGE_LABELS = ["reads", "writes", "async", "publishes", "consumes", "HTTPS", "gRPC", "WebSocket", "cache miss", "fan-out", "replicates", "webhook"];

export function KindSelect({ value, onChange, id, className, label = "Type" }: { value: NodeKind; onChange: (k: NodeKind) => void; id: string; className?: string; label?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className={fieldLabel}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as NodeKind)} className={cn(field, "h-8")}>
        {KIND_GROUPS.map((g) => (
          <optgroup key={g} label={g}>
            {NODE_KINDS.filter((k) => KINDS[k].group === g).map((k) => (
              <option key={k} value={k}>{KINDS[k].label}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

export interface NodeFormProps {
  node: DesignNode;
  doc: Doc;
  load?: NodeLoad;
  idPrefix: string;
  onChange: (patch: Partial<DesignNode>, field: string) => void;
  onConnect: (from: string, to: string) => void;
  onRemoveEdge: (id: string) => void;
  onReverseEdge: (id: string) => void;
  onDuplicate?: () => void;
  onDelete: () => void;
}

export function NodeForm({ node, doc, load, idPrefix, onChange, onConnect, onRemoveEdge, onReverseEdge, onDuplicate, onDelete }: NodeFormProps) {
  const spec = KINDS[node.kind];
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const outgoing = doc.edges.filter((e) => e.from === node.id);
  const incoming = doc.edges.filter((e) => e.to === node.id);
  const targets = doc.nodes.filter((n) => n.id !== node.id && !outgoing.some((e) => e.to === n.id));
  const id = (s: string) => `${idPrefix}-${s}`;
  const numberFrom = (v: string, lo: number, hi: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
  };

  return (
    <div className="space-y-3.5">
      <div className="grid gap-3">
        <div>
          <label htmlFor={id("name")} className={fieldLabel}>Name</label>
          <input
            id={id("name")}
            value={node.name}
            maxLength={LIMITS.name}
            onChange={(e) => onChange({ name: e.target.value }, "name")}
            onBlur={(e) => !e.target.value.trim() && onChange({ name: spec.label }, "name")}
            className={cn(field, "h-8")}
          />
        </div>
        <KindSelect
          id={id("kind")}
          value={node.kind}
          onChange={(kind) => onChange({ kind, capacity: KINDS[kind].capacity, hitRatio: KINDS[kind].hitRatio ?? 0, name: node.name === spec.label ? KINDS[kind].label : node.name }, "kind")}
        />
        <div>
          <label htmlFor={id("note")} className={fieldLabel}>Note <span className="font-normal text-fg-subtle">(technology, policy)</span></label>
          <input
            id={id("note")}
            value={node.note}
            maxLength={LIMITS.note}
            placeholder={spec.notePlaceholder}
            onChange={(e) => onChange({ note: e.target.value }, "note")}
            className={cn(field, "h-8")}
          />
        </div>
      </div>

      {!spec.source && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={id("cap")} className={fieldLabel}>{spec.limiter ? "Limit, req/s" : "Capacity, req/s"}</label>
            <input
              id={id("cap")}
              type="number"
              inputMode="numeric"
              min={0}
              max={LIMITS.maxCapacity}
              value={node.capacity}
              onChange={(e) => onChange({ capacity: numberFrom(e.target.value, 0, LIMITS.maxCapacity) }, "capacity")}
              className={cn(field, "h-8 font-mono")}
              aria-describedby={id("cap-hint")}
            />
          </div>
          <div>
            <label htmlFor={id("rep")} className={fieldLabel}>Instances</label>
            <input
              id={id("rep")}
              type="number"
              inputMode="numeric"
              min={1}
              max={LIMITS.maxReplicas}
              value={node.replicas}
              onChange={(e) => onChange({ replicas: numberFrom(e.target.value, 1, LIMITS.maxReplicas) }, "replicas")}
              className={cn(field, "h-8 font-mono")}
            />
          </div>
          <p id={id("cap-hint")} className="col-span-2 -mt-1.5 text-[11.5px] text-fg-subtle">
            Per instance. Default for {spec.label.toLowerCase()}: {fmtRps(spec.capacity)} req/s. Total {fmtRps(node.capacity * node.replicas)} req/s.
          </p>
        </div>
      )}

      {hasHitRatio(node.kind) && (
        <div>
          <label htmlFor={id("hit")} className={cn(fieldLabel, "flex justify-between")}>
            <span>Hit ratio</span>
            <span className="font-mono text-fg">{Math.round(node.hitRatio * 100)}%</span>
          </label>
          <input
            id={id("hit")}
            type="range"
            min={0}
            max={99}
            value={Math.round(node.hitRatio * 100)}
            onChange={(e) => onChange({ hitRatio: Number(e.target.value) / 100 }, "hitRatio")}
            className="w-full accent-accent"
          />
          <p className="text-[11.5px] text-fg-subtle">Share of requests answered here. Only misses go downstream.</p>
        </div>
      )}

      {outgoing.length > 1 && (
        <fieldset>
          <legend className={fieldLabel}>Outgoing traffic</legend>
          <div className="grid grid-cols-2 gap-1 rounded-md border border-line bg-bg p-0.5">
            {([["split", "Split evenly"], ["all", "Send to each"]] as const).map(([v, l]) => (
              <label key={v} className={cn("flex h-7 cursor-pointer items-center justify-center rounded-md text-[12px] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent", node.fanout === v ? "bg-surface-2 text-fg" : "text-fg-muted hover:text-fg")}>
                <input type="radio" name={id("fanout")} value={v} checked={node.fanout === v} onChange={() => onChange({ fanout: v }, "fanout")} className="sr-only" />
                {l}
              </label>
            ))}
          </div>
          <p className="mt-1 text-[11.5px] text-fg-subtle">
            {node.fanout === "all" ? "Every connection gets the full load (e.g. write to a DB and publish an event)." : "Load is divided across connections (e.g. a load balancer)."}
          </p>
        </fieldset>
      )}

      {load && !spec.source && (
        <p className="rounded-md border border-line bg-bg px-2.5 py-2 font-mono text-[11.5px] text-fg-muted">
          {fmtRps(load.load)} of {fmtRps(load.capacity)} req/s ({fmtPct(load.util)})
          {load.absorbed > 0 && <>, answers {fmtRps(load.absorbed)}</>}
          {load.dropped > 0 && <>, rejects {fmtRps(load.dropped)}</>}
        </p>
      )}

      <div>
        <p className={fieldLabel}>Connections</p>
        {outgoing.length + incoming.length === 0 ? (
          <p className="text-[12px] text-fg-subtle">None yet.</p>
        ) : (
          <ul className="space-y-1">
            {[...incoming, ...outgoing].map((e) => {
              const other = byId.get(e.from === node.id ? e.to : e.from);
              const out = e.from === node.id;
              return (
                <li key={e.id} className="flex items-center gap-1.5 text-[12.5px]">
                  <span className="font-mono text-[11px] text-fg-subtle">{out ? "to" : "from"}</span>
                  <span className="min-w-0 flex-1 truncate text-fg">
                    {other?.name}
                    {e.label && <span className="text-fg-subtle"> · {e.label}</span>}
                  </span>
                  <IconBtn label={`Reverse connection with ${other?.name}`} onClick={() => onReverseEdge(e.id)}><ArrowLeftRight className="h-3.5 w-3.5" /></IconBtn>
                  <IconBtn label={`Remove connection with ${other?.name}`} onClick={() => onRemoveEdge(e.id)}><X className="h-3.5 w-3.5" /></IconBtn>
                </li>
              );
            })}
          </ul>
        )}
        {targets.length > 0 && (
          <div className="mt-2">
            <label htmlFor={id("connect")} className="sr-only">Add a connection from {node.name} to</label>
            <select
              id={id("connect")}
              value=""
              onChange={(e) => e.target.value && onConnect(node.id, e.target.value)}
              className={cn(field, "h-8 text-fg-muted")}
            >
              <option value="">Connect to…</option>
              {targets.map((t) => (
                <option key={t.id} value={t.id}>{t.name} ({KINDS[t.kind].label})</option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex gap-2 pt-1">
        {onDuplicate && (
          <Button variant="secondary" size="sm" onClick={onDuplicate}><Copy className="h-3.5 w-3.5" /> Duplicate</Button>
        )}
        <Button variant="ghost" size="sm" onClick={onDelete} className="hover:text-danger"><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
      </div>
    </div>
  );
}

export function EdgeForm({ edge, doc, load, idPrefix, onChange, onReverse, onDelete }: {
  edge: DesignEdge;
  doc: Doc;
  load?: number;
  idPrefix: string;
  onChange: (patch: Partial<DesignEdge>) => void;
  onReverse: () => void;
  onDelete: () => void;
}) {
  const from = doc.nodes.find((n) => n.id === edge.from);
  const to = doc.nodes.find((n) => n.id === edge.to);
  if (!from || !to) return null;
  return (
    <div className="space-y-3.5">
      <p className="flex items-center gap-2 text-[13px] text-fg">
        <KindIcon kind={from.kind} className="h-3.5 w-3.5 text-fg-subtle" />
        <span className="truncate">{from.name}</span>
        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-fg-subtle" aria-label="to" />
        <KindIcon kind={to.kind} className="h-3.5 w-3.5 text-fg-subtle" />
        <span className="truncate">{to.name}</span>
      </p>
      <div>
        <label htmlFor={`${idPrefix}-label`} className={fieldLabel}>Label</label>
        <input
          id={`${idPrefix}-label`}
          list={`${idPrefix}-labels`}
          value={edge.label}
          maxLength={LIMITS.edgeLabel}
          placeholder="reads, async, writes 2k/s…"
          onChange={(e) => onChange({ label: e.target.value })}
          className={cn(field, "h-8")}
        />
        <datalist id={`${idPrefix}-labels`}>
          {EDGE_LABELS.map((l) => <option key={l} value={l} />)}
        </datalist>
      </div>
      {load !== undefined && <p className="font-mono text-[11.5px] text-fg-muted">Carries {fmtRps(load)} req/s in the simulation.</p>}
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" onClick={onReverse}><ArrowLeftRight className="h-3.5 w-3.5" /> Reverse</Button>
        <Button variant="ghost" size="sm" onClick={onDelete} className="hover:text-danger"><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
      </div>
    </div>
  );
}

export function IconBtn({ label, onClick, children, className, disabled }: { label: string; onClick: () => void; children: React.ReactNode; className?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:pointer-events-none disabled:opacity-40", className)}
    >
      {children}
    </button>
  );
}
