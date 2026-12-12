import { useSyncExternalStore } from "react";
import { localDateKey } from "@/lib/utils";

// Checklist overrides are local to a day. Checking a box never changes a
// lesson's completion, review schedule or activity count.
const key = "forge-practice-day";
let unsaved: string | undefined;
type DailyChecks = Partial<Record<string, boolean>>;

function snapshot() {
  if (unsaved !== undefined) return unsaved;
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function parse(raw: string): DailyChecks {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw);
    if (value?.date === localDateKey() && value.checks) return value.checks;
  } catch {
    // Ignore invalid or stale checklists.
  }
  return {};
}

function subscribe(listener: () => void) {
  const changed = (e: StorageEvent) => {
    if (!e.key || e.key === key) listener();
  };
  window.addEventListener("storage", changed);
  window.addEventListener(key, listener);
  return () => {
    window.removeEventListener("storage", changed);
    window.removeEventListener(key, listener);
  };
}

export function useDailyChecks() {
  return parse(useSyncExternalStore(subscribe, snapshot, () => ""));
}

function write(value: string) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
    unsaved = undefined;
  } catch {
    unsaved = value;
  }
  window.dispatchEvent(new Event(key));
}

export function setCheck(task: string, checked: boolean) {
  const checks = { ...parse(snapshot()), [task]: checked };
  write(JSON.stringify({ date: localDateKey(), checks }));
}

export function clearChecks() {
  write("");
}
