"use client";

import { useSyncExternalStore } from "react";

// Reading marks and the starting level are preferences, independent of lesson progress.
export function localPreference(key: string) {
  let unsaved: string | undefined;

  function read() {
    try {
      return unsaved ?? localStorage.getItem(key) ?? "";
    } catch {
      return unsaved ?? "";
    }
  }

  function subscribe(update: () => void) {
    function onStorage(event: StorageEvent) {
      if (event.key === key || event.key === null) update();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener(key, update);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(key, update);
    };
  }

  function write(value: string) {
    try {
      localStorage.setItem(key, value);
      unsaved = undefined;
    } catch {
      unsaved = value;
    }
    window.dispatchEvent(new Event(key));
  }

  function useValue() {
    const value = useSyncExternalStore(subscribe, read, () => "");
    return { value, temporary: unsaved !== undefined };
  }

  return { useValue, write };
}

export const readingMarks = localPreference("forge-reading-done");

export function parseReadingMarks(raw: string) {
  try {
    const saved: unknown = JSON.parse(raw || "[]");
    return new Set<string>(Array.isArray(saved) ? saved.filter(id => typeof id === "string") : []);
  } catch {
    return new Set<string>();
  }
}
