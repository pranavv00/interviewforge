import type { Doc } from "./model";

/**
 * Bounded undo/redo over the graph (nodes + edges). Notes and settings are not part of history.
 * `doc` is the committed document (what gets saved). `preview` is a live drag
 * draft shown on the canvas only; it is never saved and is dropped on cancel.
 */
export const HISTORY_LIMIT = 100;
/** Edits with the same key inside this window merge into one undo step (typing in a field). */
const COALESCE_MS = 1_200;

export interface HistoryState {
  doc: Doc;
  preview: Doc | null;
  past: Doc[];
  future: Doc[];
  lastKey: string | null;
  lastAt: number;
}

export type HistoryAction =
  /** Replace the doc and record an undo step. `before` overrides the state to return to (used after drags). */
  | { type: "commit"; doc: Doc; before?: Doc; key?: string; at: number }
  /** Show a draft without committing it (live drag preview). */
  | { type: "preview"; doc: Doc }
  /** Drop the draft (cancelled gesture). */
  | { type: "cancel" }
  /** Replace everything, clearing history (the design was reloaded from storage). */
  | { type: "reset"; doc: Doc }
  | { type: "undo" }
  | { type: "redo" };

export function initHistory(doc: Doc): HistoryState {
  return { doc, preview: null, past: [], future: [], lastKey: null, lastAt: 0 };
}

export function historyReducer(s: HistoryState, a: HistoryAction): HistoryState {
  switch (a.type) {
    case "preview":
      return { ...s, preview: a.doc };
    case "cancel":
      return s.preview ? { ...s, preview: null } : s;
    case "reset":
      return initHistory(a.doc);
    case "commit": {
      const before = a.before ?? s.doc;
      if (before === a.doc) return s.preview ? { ...s, preview: null } : s;
      if (a.key && a.key === s.lastKey && a.at - s.lastAt < COALESCE_MS) {
        return { ...s, doc: a.doc, preview: null, future: [], lastAt: a.at };
      }
      return {
        doc: a.doc,
        preview: null,
        past: [...s.past, before].slice(-HISTORY_LIMIT),
        future: [],
        lastKey: a.key ?? null,
        lastAt: a.at,
      };
    }
    case "undo": {
      const prev = s.past[s.past.length - 1];
      if (!prev) return s;
      return { doc: prev, preview: null, past: s.past.slice(0, -1), future: [s.doc, ...s.future].slice(0, HISTORY_LIMIT), lastKey: null, lastAt: 0 };
    }
    case "redo": {
      const next = s.future[0];
      if (!next) return s;
      return { doc: next, preview: null, past: [...s.past, s.doc].slice(-HISTORY_LIMIT), future: s.future.slice(1), lastKey: null, lastAt: 0 };
    }
  }
}
