"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { KINDS, KIND_GROUPS, NODE_KINDS, type NodeKind } from "./kinds";
import { KindIcon } from "./icons";
import { KIND_MIME } from "./Canvas";

/** Component palette. Drag onto the canvas, or click (or press Enter) to add at the centre of the view. */
export default function Palette({ onAdd, className }: { onAdd: (kind: NodeKind) => void; className?: string }) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const matches = (k: NodeKind) => !query || KINDS[k].label.toLowerCase().includes(query) || KINDS[k].blurb.toLowerCase().includes(query);

  return (
    <nav aria-label="Components" className={cn("flex min-h-0 flex-col", className)}>
      <div className="relative px-3 pb-2 pt-3">
        <Search className="pointer-events-none absolute left-5 top-1/2 mt-0.5 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
        <label htmlFor="dz-palette-filter" className="sr-only">Filter components</label>
        <input
          id="dz-palette-filter"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter components"
          className="h-8 w-full rounded-md border border-line bg-bg pl-7 pr-2 text-[12.5px] text-fg outline-none placeholder:text-fg-subtle focus:border-fg-subtle"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {KIND_GROUPS.map((g) => {
          const kinds = NODE_KINDS.filter((k) => KINDS[k].group === g && matches(k));
          if (!kinds.length) return null;
          return (
            <section key={g} className="mt-2" aria-labelledby={`dz-pal-${g}`}>
              <h2 id={`dz-pal-${g}`} className="px-2 pb-1 font-mono text-[10.5px] uppercase tracking-[0.1em] text-fg-subtle">{g}</h2>
              <ul>
                {kinds.map((k) => (
                  <li key={k}>
                    <button
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(KIND_MIME, k);
                        e.dataTransfer.setData("text/plain", KINDS[k].label);
                        e.dataTransfer.effectAllowed = "copy";
                      }}
                      onClick={() => onAdd(k)}
                      title={`${KINDS[k].blurb}. Drag onto the canvas or click to add.`}
                      aria-label={`Add ${KINDS[k].label}`}
                      className="group flex w-full cursor-grab items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px] text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg active:cursor-grabbing"
                    >
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-line bg-surface text-fg-subtle transition-colors group-hover:text-accent">
                        <KindIcon kind={k} className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">{KINDS[k].label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {!NODE_KINDS.some(matches) && <p className="px-2 py-4 text-[12.5px] text-fg-subtle">No component matches “{q}”.</p>}
      </div>
    </nav>
  );
}

/** Compact horizontal strip for narrow screens (tap to add). */
export function PaletteStrip({ onAdd }: { onAdd: (kind: NodeKind) => void }) {
  return (
    <nav aria-label="Components" className="scrollbar-none flex gap-1.5 overflow-x-auto border-b border-line px-3 py-2">
      {NODE_KINDS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onAdd(k)}
          aria-label={`Add ${KINDS[k].label}`}
          className="flex shrink-0 items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 text-[12px] text-fg-muted hover:text-fg"
        >
          <KindIcon kind={k} className="h-3.5 w-3.5 text-fg-subtle" />
          {KINDS[k].label}
        </button>
      ))}
    </nav>
  );
}
