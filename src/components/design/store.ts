"use client";

/**
 * Saved designs, kept in localStorage under `forge-designs-v1`.
 * A tiny external store so the list, the switcher and the editor stay in sync,
 * including across tabs via the `storage` event.
 *
 * Nothing is ever dropped silently:
 * - Creating or importing past MAX_DESIGNS is refused with a message.
 * - Every design carries a saved revision (`rev`). A save that finds a newer
 *   revision in storage (another tab saved first) keeps that version as a
 *   separate "(other tab copy)" design before writing its own.
 */
import { useSyncExternalStore } from "react";
import { LIMITS, createDesign, exampleDesign, sanitizeDesign, uid, type Design } from "./model";

const KEY = "forge-designs-v1";
const MAX_DESIGNS = 50;
export const MAX_SAVED_DESIGNS = MAX_DESIGNS;
export const LIMIT_MESSAGE = `You have ${MAX_DESIGNS} designs; delete one to add more.`;

export interface DesignsFile {
  activeId: string;
  designs: Design[];
  /** Last write failed (storage full or blocked). Work continues in memory. */
  saveFailed: boolean;
}

export type SaveResult = { rev: number; copiedAs: string | null };
export type AddResult = { ok: true; id: string } | { ok: false; message: string };

let cache: DesignsFile | null = null;
let failedBase: string | null | undefined;
const listeners = new Set<() => void>();
const externalListeners = new Set<() => void>();

/** Parsed designs from storage, or null if there is nothing usable (missing, unreadable or corrupt). */
function readStored(): { designs: Design[]; activeId: string } | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { activeId?: unknown; designs?: unknown };
    const designs = (Array.isArray(parsed.designs) ? parsed.designs : [])
      .map((d) => sanitizeDesign(d, { keepCritique: true }))
      .filter((d): d is Design => d !== null);
    return { designs, activeId: typeof parsed.activeId === "string" ? parsed.activeId : "" };
  } catch {
    return null;
  }
}

function read(): DesignsFile {
  const stored = readStored();
  const designs = stored?.designs.length ? stored.designs : [exampleDesign()];
  const activeId = designs.some((d) => d.id === stored?.activeId) ? stored!.activeId : designs[0].id;
  return { activeId, designs, saveFailed: false };
}

function emit() {
  listeners.forEach((l) => l());
}

function write(next: DesignsFile) {
  let saveFailed = false;
  try {
    // Do not replace newer edits from another tab with a stale in-memory file.
    if (next.saveFailed && localStorage.getItem(KEY) !== failedBase) {
      saveFailed = true;
    } else {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, activeId: next.activeId, designs: next.designs }));
      failedBase = undefined;
    }
  } catch {
    saveFailed = true;
    if (!next.saveFailed) {
      try { failedBase = localStorage.getItem(KEY); } catch { failedBase = undefined; }
    }
  }
  cache = { ...next, saveFailed };
  emit();
}

function snapshot() {
  cache ??= read();
  return cache;
}

/**
 * Latest state before a write. Re-reads storage so a save never races an
 * unprocessed `storage` event from another tab. Keeps this tab's open design.
 * If our last write failed, storage is behind memory, so memory wins.
 */
function latest(): DesignsFile {
  const s = snapshot();
  if (s.saveFailed) return s;
  const stored = readStored();
  if (!stored?.designs.length) return s;
  const activeId = stored.designs.some((d) => d.id === s.activeId) ? s.activeId : stored.designs[0].id;
  return { activeId, designs: stored.designs, saveFailed: false };
}

function onStorage(e: StorageEvent) {
  if (e.key !== KEY && e.key !== null) return;
  const prev = cache;
  if (prev?.saveFailed) return;
  const next = read();
  // The open design is per tab: another tab opening a design must not switch this one.
  if (prev && next.designs.some((d) => d.id === prev.activeId)) next.activeId = prev.activeId;
  cache = next;
  emit();
  externalListeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}

/** Called after another tab changed saved designs (the store is already updated). */
export function subscribeExternal(listener: () => void) {
  externalListeners.add(listener);
  return () => {
    externalListeners.delete(listener);
  };
}

/** null during SSR and the first client render. */
export function useDesigns(): DesignsFile | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

function copyName(name: string) {
  const suffix = " (other tab copy)";
  return `${name.slice(0, LIMITS.designName - suffix.length)}${suffix}`;
}

/** Normal read-modify-write operations share one file across tabs. Page exit must flush synchronously. */
export async function withDesignLock<T>(change: () => T): Promise<T> {
  try {
    if (navigator.locks) return await navigator.locks.request(KEY, change);
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "SecurityError")) throw error;
  }
  return change();
}

export const designActions = {
  get(id: string): Design | undefined {
    return snapshot().designs.find((d) => d.id === id);
  },

  /**
   * Save the open design. `baseRev` is the revision the editor last loaded or saved.
   * If storage holds a different revision, another tab saved in between: keep
   * that version as a copy, then write ours. A design deleted meanwhile stays deleted.
   */
  save(design: Design, baseRev: number): SaveResult {
    const s = latest();
    const current = s.designs.find((d) => d.id === design.id);
    if (!current) {
      const copy = { ...design, id: uid("d"), name: copyName(design.name), rev: 0, updatedAt: Date.now() };
      write({ ...s, designs: [copy, ...s.designs] });
      return { rev: copy.rev, copiedAs: copy.name };
    }
    let designs = s.designs;
    let copiedAs: string | null = null;
    if (current.rev !== baseRev) {
      // Conflict copies may go past the cap: losing work is worse than one extra design.
      copiedAs = copyName(current.name);
      const copy: Design = { ...current, id: uid("d"), name: copiedAs, rev: 0, updatedAt: Date.now() };
      const at = designs.indexOf(current);
      designs = [...designs.slice(0, at + 1), copy, ...designs.slice(at + 1)];
    }
    const rev = current.rev + 1;
    const saved: Design = { ...design, rev, updatedAt: Date.now() };
    write({ ...s, designs: designs.map((d) => (d.id === design.id ? saved : d)) });
    return { rev, copiedAs };
  },

  open(id: string) {
    const s = latest();
    if (s.designs.some((d) => d.id === id)) write({ ...s, activeId: id });
  },

  create(problemId: string | null): AddResult {
    return designActions.add(createDesign(problemId));
  },

  /** Add and open a design. Refused at the cap: nothing is ever pushed out. */
  add(design: Design): AddResult {
    const s = latest();
    if (s.designs.length >= MAX_DESIGNS) return { ok: false, message: LIMIT_MESSAGE };
    const d: Design = { ...design, rev: 0 };
    write({ ...s, activeId: d.id, designs: [d, ...s.designs] });
    return { ok: true, id: d.id };
  },

  rename(id: string, name: string) {
    const s = latest();
    write({ ...s, designs: s.designs.map((d) => (d.id === id ? { ...d, name, rev: d.rev + 1, updatedAt: Date.now() } : d)) });
  },

  remove(id: string) {
    const s = latest();
    let designs = s.designs.filter((d) => d.id !== id);
    if (!designs.length) designs = [createDesign(null)];
    const activeId = s.activeId === id || !designs.some((d) => d.id === s.activeId) ? designs[0].id : s.activeId;
    write({ ...s, activeId, designs });
  },
};
