"use client";

import { useEffect, useRef, useState } from "react";
import { Check, FilePlus2, Pencil, Trash2, Upload, X } from "lucide-react";
import { Badge, Button, Kbd } from "@/components/ui";
import { cn } from "@/lib/utils";
import { IconBtn, field } from "./forms";
import { LIMITS, type Design } from "./model";
import { PROBLEMS, getProblem } from "./problems";

function Modal({ open, onClose, title, children, className }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="dz-dialog-title"
      className={cn(
        "m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-xl border border-line-strong bg-surface p-0 text-fg backdrop:bg-bg/70",
        className,
      )}
    >
      {open && (
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <h2 id="dz-dialog-title" className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
            <IconBtn label="Close" onClick={onClose}><X className="h-4 w-4" /></IconBtn>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}

const SHORTCUTS: [string[], string][] = [
  [["Drag"], "Move selected components (hold Alt to skip snapping)"],
  [["Shift", "Click"], "Add to or remove from the selection"],
  [["Drag", "empty space"], "Box-select components"],
  [["Space", "Drag"], "Pan (or middle-drag, or the hand tool)"],
  [["⌘/Ctrl", "Scroll"], "Zoom at the pointer (pinch on a trackpad or touch screen)"],
  [["Arrows"], "Nudge selection by one grid step (Shift for four)"],
  [["Tab"], "Move focus between components and connections"],
  [["Enter"], "Edit the focused component or connection"],
  [["⌘/Ctrl", "Z"], "Undo"],
  [["⌘/Ctrl", "Shift", "Z"], "Redo"],
  [["⌘/Ctrl", "D"], "Duplicate selection"],
  [["⌘/Ctrl", "C / V"], "Copy and paste components"],
  [["⌘/Ctrl", "A"], "Select everything"],
  [["Backspace"], "Delete selection"],
  [["Esc"], "Clear selection and highlights"],
  [["V / H"], "Select tool / hand tool"],
  [["+ / −"], "Zoom in / out"],
  [["F"], "Fit everything in view"],
  [["L"], "Tidy layout"],
  [["S"], "Start or stop the traffic simulation"],
  [["O"], "Switch between canvas and outline"],
  [["?"], "Show these shortcuts"],
];

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts">
      <dl className="divide-y divide-line">
        {SHORTCUTS.map(([keys, what]) => (
          <div key={what} className="flex items-center justify-between gap-4 py-2">
            <dt className="text-[13px] text-fg-muted">{what}</dt>
            <dd className="flex shrink-0 items-center gap-1">
              {keys.map((k) => <Kbd key={k}>{k}</Kbd>)}
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}

export function NewDesignDialog({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (problemId: string | null) => void }) {
  return (
    <Modal open={open} onClose={onClose} title="New design">
      <ul className="grid gap-2 sm:grid-cols-2">
        <li>
          <button type="button" onClick={() => onCreate(null)} className="h-full w-full rounded-lg border border-dashed border-line-strong p-3 text-left transition-colors hover:border-fg-subtle hover:bg-surface-2">
            <span className="flex items-center gap-2 text-[13.5px] font-medium text-fg"><FilePlus2 className="h-4 w-4 text-fg-subtle" aria-hidden="true" /> Blank canvas</span>
            <span className="mt-1 block text-[12.5px] text-fg-muted">Bring your own problem and requirements.</span>
          </button>
        </li>
        {PROBLEMS.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onCreate(p.id)} className="h-full w-full rounded-lg border border-line p-3 text-left transition-colors hover:border-line-strong hover:bg-surface-2">
              <span className="block text-[13.5px] font-medium text-fg">{p.title}</span>
              <span className="mt-1 block text-[12.5px] leading-relaxed text-fg-muted">{p.summary}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

export function DesignsDialog({ open, onClose, designs, activeId, onOpen, onRename, onDelete, onNew, onImport, importError }: {
  open: boolean;
  onClose: () => void;
  designs: Design[];
  activeId: string;
  onOpen: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
  onImport: (file: File) => void;
  importError: string | null;
}) {
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const fmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const sorted = [...designs].sort((a, b) => b.updatedAt - a.updatedAt);

  const commitRename = () => {
    if (editing && editing.name.trim()) onRename(editing.id, editing.name.trim());
    setEditing(null);
  };

  return (
    <Modal open={open} onClose={onClose} title="Your designs">
      <div className="mb-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={onNew}><FilePlus2 className="h-3.5 w-3.5" /> New design</Button>
        <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}><Upload className="h-3.5 w-3.5" /> Import JSON</Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImport(f);
            e.target.value = "";
          }}
        />
      </div>
      {importError && <p role="alert" className="mb-3 rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[12.5px] text-fg">{importError}</p>}
      <p className="mb-2 text-[12px] text-fg-subtle">Saved in this browser only. Export JSON to keep a copy or move it to another device.</p>
      <ul className="divide-y divide-line rounded-lg border border-line">
        {sorted.map((d) => {
          const active = d.id === activeId;
          const isEditing = editing?.id === d.id;
          return (
            <li key={d.id} className={cn("flex items-center gap-2 px-3 py-2.5", active && "bg-surface-2/60")}>
              {isEditing ? (
                <form
                  className="flex min-w-0 flex-1 items-center gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitRename();
                  }}
                >
                  <label htmlFor={`dz-rename-${d.id}`} className="sr-only">Design name</label>
                  <input
                    id={`dz-rename-${d.id}`}
                    autoFocus
                    value={editing.name}
                    maxLength={LIMITS.designName}
                    onChange={(e) => setEditing({ id: d.id, name: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.preventDefault();
                        e.stopPropagation();
                        setEditing(null);
                      }
                    }}
                    className={cn(field, "h-8")}
                  />
                  <IconBtn label="Save name" onClick={commitRename}><Check className="h-4 w-4" /></IconBtn>
                </form>
              ) : (
                <button type="button" onClick={() => onOpen(d.id)} className="min-w-0 flex-1 text-left" aria-current={active ? "true" : undefined}>
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[13.5px] font-medium text-fg">{d.name}</span>
                    {active && <Badge tone="accent">Open</Badge>}
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-[11px] text-fg-subtle">
                    {getProblem(d.problemId)?.title ?? "Open design"} · {d.nodes.length} components · {fmt.format(d.updatedAt)}
                  </span>
                </button>
              )}
              {!isEditing && (
                confirm === d.id ? (
                  <span className="flex items-center gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>Keep</Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="text-danger"
                      onClick={() => {
                        onDelete(d.id);
                        setConfirm(null);
                      }}
                    >
                      Delete
                    </Button>
                  </span>
                ) : (
                  <>
                    <IconBtn label={`Rename ${d.name}`} onClick={() => setEditing({ id: d.id, name: d.name })}><Pencil className="h-3.5 w-3.5" /></IconBtn>
                    <IconBtn label={`Delete ${d.name}`} onClick={() => setConfirm(d.id)} className="hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></IconBtn>
                  </>
                )
              )}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
