"use client";

/**
 * Learner progress, stored locally (no account).
 *
 * - Completion + activity heatmap + streaks
 * - Spaced repetition (SM-2-lite) scheduling for completed topics and patterns
 * - Study plan settings (interview date, role, weekly hours)
 * - Recently viewed topics ("continue where you left off")
 *
 * Usage in client components:
 *   const progress = useProgress();          // full snapshot, re-renders on change
 *   progressActions.toggleComplete("dsa/arrays/two-pointer.md", "Two Pointer");
 *
 * Topic ids are repo-relative markdown paths WITH the .md extension
 * (e.g. "dsa/arrays/two-pointer.md"), matching the legacy store.
 */

import { useSyncExternalStore } from "react";
import { localDateKey } from "@/lib/utils";

const KEY = "forge-progress-v2";
const LEGACY_KEY = "interview-forge-progress";

export type Rating = "again" | "hard" | "good" | "easy";

export interface ReviewCard {
  /** Topic path ("dsa/arrays/two-pointer.md") or "pattern:<id>" */
  id: string;
  title: string;
  /** Days between reviews */
  interval: number;
  ease: number;
  /** YYYY-MM-DD when next due */
  due: string;
  reps: number;
  lapses: number;
  lastReviewed?: string;
}

export interface StudyPlanSettings {
  interviewDate?: string; // YYYY-MM-DD
  role?: string; // e.g. "Backend SDE-2"
  hoursPerWeek?: number;
  focus?: string[]; // section ids, e.g. ["dsa", "system-design"]
}

export interface RecentItem {
  path: string; // topic path with .md
  title: string;
  href: string;
  at: number; // epoch ms
}

export interface ProgressState {
  version: 2;
  completed: Record<string, { title: string; at: number }>;
  /** YYYY-MM-DD -> count of meaningful actions (completions, reviews, drills) */
  activity: Record<string, number>;
  lastActiveDate: string | null;
  lastDebugDate?: string;
  currentStreak: number;
  maxStreak: number;
  reviews: Record<string, ReviewCard>;
  /** Pattern trainer accuracy: pattern id -> { right, total } */
  patternStats: Record<string, { right: number; total: number }>;
  plan: StudyPlanSettings;
  recent: RecentItem[];
}

const EMPTY: ProgressState = {
  version: 2,
  completed: {},
  activity: {},
  lastActiveDate: null,
  lastDebugDate: undefined,
  currentStreak: 0,
  maxStreak: 0,
  reviews: {},
  patternStats: {},
  plan: {},
  recent: [],
};

/* ------------------------------------------------------------------ */
/* Storage + subscription                                              */
/* ------------------------------------------------------------------ */

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function date(value: unknown) {
  return typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) &&
    localDateKey(new Date(value + "T12:00:00")) === value;
}

export function validBackup(value: unknown): value is ProgressState {
  if (!record(value) || value.version !== 2) return false;
  const { completed, activity, reviews, patternStats, plan, recent } = value;
  return count(value.currentStreak) && count(value.maxStreak) &&
    (value.lastActiveDate === null || date(value.lastActiveDate)) &&
    (value.lastDebugDate === undefined || date(value.lastDebugDate)) &&
    record(plan) && (plan.role === undefined || typeof plan.role === "string") &&
    (plan.hoursPerWeek === undefined || (typeof plan.hoursPerWeek === "number" && Number.isFinite(plan.hoursPerWeek))) &&
    (plan.interviewDate === undefined || date(plan.interviewDate)) &&
    (plan.focus === undefined || (Array.isArray(plan.focus) && plan.focus.every(f => typeof f === "string"))) &&
    record(completed) && Object.values(completed).every(c => record(c) && typeof c.title === "string" && count(c.at)) &&
    record(activity) && Object.entries(activity).every(([key, n]) => date(key) && count(n)) &&
    record(patternStats) && Object.values(patternStats).every(s => record(s) && count(s.right) && count(s.total) && s.right <= s.total) &&
    record(reviews) && Object.entries(reviews).every(([id, r]) => record(r) && r.id === id && typeof r.title === "string" &&
      date(r.due) && (r.lastReviewed === undefined || date(r.lastReviewed)) &&
      count(r.interval) && count(r.reps) && count(r.lapses) && typeof r.ease === "number" && Number.isFinite(r.ease)) &&
    Array.isArray(recent) && recent.every(r => record(r) && typeof r.title === "string" && typeof r.path === "string" &&
      count(r.at) && typeof r.href === "string" && /^\/[a-z0-9]/i.test(r.href) && !r.href.includes("\\"));
}

function readProgress(value: unknown): ProgressState {
  if (validBackup(value)) return value;
  if (!record(value) || value.version !== 2) return EMPTY;

  const recovered = { ...EMPTY };
  for (const key of Object.keys(EMPTY)) {
    if (Object.hasOwn(value, key) && validBackup({ ...EMPTY, [key]: value[key] })) {
      Object.assign(recovered, { [key]: value[key] });
    }
  }
  return recovered;
}

let state: ProgressState = EMPTY;
let stored: string | null | undefined;
let unsaved = false;
const listeners = new Set<() => void>();

function addDays(dateKey: string, days: number) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return localDateKey(dt);
}

function migrateLegacy(): ProgressState | null {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const legacy = JSON.parse(raw) as {
      completedTopics?: string[];
      activity?: Record<string, number>;
      currentStreak?: number;
      maxStreak?: number;
      lastActivityDate?: string | null;
    };
    const completed: ProgressState["completed"] = {};
    for (const p of legacy.completedTopics ?? []) {
      const title = p.split("/").pop()!.replace(/\.md$/, "").replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
      completed[p] = { title, at: Date.now() };
    }
    return {
      ...EMPTY,
      completed,
      activity: legacy.activity ?? {},
      currentStreak: legacy.currentStreak ?? 0,
      maxStreak: legacy.maxStreak ?? 0,
      lastActiveDate: legacy.lastActivityDate ?? null,
    };
  } catch {
    return null;
  }
}

function load() {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === stored) return;
    const firstLoad = stored === undefined;
    stored = raw;
    unsaved = false;
    if (raw !== null) {
      state = readProgress(JSON.parse(raw));
      return;
    }
    const migrated = firstLoad && migrateLegacy();
    state = migrated ? readProgress(migrated) : EMPTY;
    if (migrated) unsaved = !persist(state);
  } catch (error) {
    if (error instanceof SyntaxError) state = EMPTY;
  }
}

function persist(next: ProgressState) {
  try {
    const raw = JSON.stringify(next);
    localStorage.setItem(KEY, raw);
    stored = raw;
    return true;
  } catch {
    return false;
  }
}

function set(updater: (s: ProgressState) => ProgressState) {
  load();
  state = updater(state);
  unsaved = !persist(state);
  listeners.forEach(listener => listener());
}

function replaceProgress(next: ProgressState) {
  if (!persist(next)) return false;
  state = next;
  unsaved = false;
  listeners.forEach(listener => listener());
  return true;
}

function onStorage(event: StorageEvent) {
  if (event.key !== KEY && event.key !== null) return;
  load();
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  if (!listeners.size) {
    window.addEventListener("storage", onStorage);
    load();
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  if (stored === undefined) load();
  return state;
}

function getServerSnapshot() {
  return EMPTY;
}

/** Subscribe to the full progress state. Returns EMPTY during SSR / first paint. */
export function useProgress(): ProgressState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useUnsavedProgress() {
  return useSyncExternalStore(subscribe, () => unsaved, () => false);
}

/** True once the client store has hydrated (use to avoid flashing empty states). */
export function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/* ------------------------------------------------------------------ */
/* Pure helpers                                                        */
/* ------------------------------------------------------------------ */

function bumpActivity(s: ProgressState, amount = 1): ProgressState {
  const today = localDateKey();
  const activity = { ...s.activity, [today]: (s.activity[today] ?? 0) + amount };
  let streak = s.currentStreak;
  if (s.lastActiveDate === today) {
    // same day, streak unchanged
  } else if (s.lastActiveDate === addDays(today, -1)) {
    streak += 1;
  } else {
    streak = 1;
  }
  return { ...s, activity, lastActiveDate: today, currentStreak: streak, maxStreak: Math.max(s.maxStreak, streak) };
}

/** Streak shown to the user: 0 if they missed yesterday and haven't acted today. */
export function effectiveStreak(s: ProgressState) {
  const today = localDateKey();
  if (s.lastActiveDate === today || s.lastActiveDate === addDays(today, -1)) return s.currentStreak;
  return 0;
}

export function dueReviews(s: ProgressState, on = localDateKey()) {
  return Object.values(s.reviews)
    .filter((c) => c.due <= on)
    .sort((a, b) => a.due.localeCompare(b.due));
}

export function isCompleted(s: ProgressState, topicPath: string) {
  return Boolean(s.completed[topicPath]);
}

/** Days until interview, or null. */
export function daysUntilInterview(s: ProgressState) {
  if (!s.plan.interviewDate) return null;
  const [y, m, d] = s.plan.interviewDate.split("-").map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86_400_000);
}

/** SM-2-lite scheduling. */
function schedule(card: ReviewCard, rating: Rating): ReviewCard {
  const today = localDateKey();
  let { interval, ease, reps, lapses } = card;
  if (rating === "again") {
    lapses += 1;
    reps = 0;
    interval = 1;
    ease = Math.max(1.3, ease - 0.2);
  } else {
    reps += 1;
    const q = rating === "hard" ? 3 : rating === "good" ? 4 : 5;
    ease = Math.max(1.3, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
    if (reps === 1) interval = rating === "easy" ? 4 : rating === "hard" ? 1 : 2;
    else if (reps === 2) interval = rating === "easy" ? 8 : rating === "hard" ? 3 : 6;
    else interval = Math.round(interval * (rating === "hard" ? 1.2 : rating === "easy" ? ease * 1.3 : ease));
  }
  return { ...card, interval, ease, reps, lapses, due: addDays(today, interval), lastReviewed: today };
}

/** Days until the next review if the card were graded `rating` now (single source of truth for UI previews). */
export function previewInterval(card: ReviewCard, rating: Rating) {
  return schedule(card, rating).interval;
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

export const progressActions = {
  /** Mark a topic complete (or undo). Completing also schedules its first review for tomorrow. */
  toggleComplete(topicPath: string, title: string) {
    set((s) => {
      if (s.completed[topicPath]) {
        const completed = { ...s.completed };
        delete completed[topicPath];
        const reviews = { ...s.reviews };
        delete reviews[topicPath];
        return { ...s, completed, reviews };
      }
      const next = bumpActivity({ ...s, completed: { ...s.completed, [topicPath]: { title, at: Date.now() } } });
      const reviews = next.reviews[topicPath]
        ? next.reviews
        : {
            ...next.reviews,
            [topicPath]: { id: topicPath, title, interval: 1, ease: 2.5, due: addDays(localDateKey(), 1), reps: 0, lapses: 0 },
          };
      return { ...next, reviews };
    });
  },

  /** Record a spaced-repetition review result. Creates the card if missing. */
  review(id: string, title: string, rating: Rating) {
    set((s) => {
      const existing: ReviewCard = s.reviews[id] ?? { id, title, interval: 0, ease: 2.5, due: localDateKey(), reps: 0, lapses: 0 };
      const next = bumpActivity(s);
      return { ...next, reviews: { ...next.reviews, [id]: schedule(existing, rating) } };
    });
  },

  /** Record a pattern trainer answer. Wrong answers enqueue the pattern for review. */
  recordPatternAttempt(patternId: string, patternName: string, correct: boolean) {
    set((s) => {
      const prev = s.patternStats[patternId] ?? { right: 0, total: 0 };
      const next = bumpActivity({
        ...s,
        patternStats: { ...s.patternStats, [patternId]: { right: prev.right + (correct ? 1 : 0), total: prev.total + 1 } },
      });
      if (correct) return next;
      const id = `pattern:${patternId}`;
      const existing = next.reviews[id];
      const due = addDays(localDateKey(), 1);
      if (existing && existing.due <= due) return next;
      const card = existing
        ? { ...schedule(existing, "again"), lastReviewed: existing.lastReviewed }
        : { id, title: patternName, interval: 1, ease: 2.5, due, reps: 0, lapses: 0 };
      return { ...next, reviews: { ...next.reviews, [id]: card } };
    });
  },

  logDebug() {
    set(s => ({ ...bumpActivity(s), lastDebugDate: localDateKey() }));
  },

  /** Count a practice action (arena round, mock interview, drill) toward streak + heatmap. */
  logActivity(amount = 1) {
    set((s) => bumpActivity(s, amount));
  },

  /** Remember a viewed topic for "continue where you left off". */
  visit(path: string, title: string, href: string) {
    set((s) => {
      const recent = [{ path, title, href, at: Date.now() }, ...s.recent.filter((r) => r.path !== path)].slice(0, 12);
      return { ...s, recent };
    });
  },

  updatePlan(patch: Partial<StudyPlanSettings>) {
    set((s) => ({ ...s, plan: { ...s.plan, ...patch } }));
  },

  /** Export as JSON string (for backup). */
  exportJSON() {
    load();
    return JSON.stringify(state, null, 2);
  },

  restore(backup: ProgressState) {
    return replaceProgress(backup);
  },

  reset() {
    return replaceProgress(EMPTY);
  },
};
