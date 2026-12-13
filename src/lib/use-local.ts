"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "forge-local-change";
const cache = new Map<string, { raw: string | null; value: unknown }>();

/** JSON value in localStorage, shared across components and tabs, SSR-safe (server snapshot = fallback). */
export function useLocalJSON<T>(key: string, fallback: T): [T, (next: T) => boolean] {
  const subscribe = useCallback(
    (cb: () => void) => {
      const on = (e: Event) => {
        if (e instanceof StorageEvent ? e.key === null || e.key === key : (e as CustomEvent).detail === key) cb();
      };
      window.addEventListener("storage", on);
      window.addEventListener(EVENT, on);
      return () => {
        window.removeEventListener("storage", on);
        window.removeEventListener(EVENT, on);
      };
    },
    [key],
  );
  const getSnapshot = () => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {}
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.value as T;
    let value: T = fallback;
    try {
      if (raw) value = JSON.parse(raw) as T;
    } catch {}
    cache.set(key, { raw, value });
    return value;
  };
  const value = useSyncExternalStore(subscribe, getSnapshot, () => fallback);
  const set = useCallback(
    (next: T) => {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        return false;
      }
      window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
      return true;
    },
    [key],
  );
  return [value, set];
}

const noop = () => () => {};
/** true on the client after hydration, false during SSR. */
export function useMounted() {
  return useSyncExternalStore(noop, () => true, () => false);
}
