"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { MOCK, TUTOR } from "./chat";

export type Msg = { role: "user" | "assistant"; content: string; note?: "refusal" | "max_tokens" };

export class AIError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

async function readError(res: Response) {
  try {
    const j = await res.json();
    return new AIError(j?.error?.code ?? "error", j?.error?.message ?? "Something went wrong.");
  } catch {
    return new AIError("error", `Request failed (${res.status}).`);
  }
}

const KEY = "forge-byok";
const REMEMBERED = "forge-byok-remembered";
const KEY_CHANGE = "forge-byok-change";

function readKey() {
  try {
    const tabKey = sessionStorage.getItem(KEY);
    if (tabKey) return tabKey;
  } catch { /* tab storage disabled */ }
  try {
    return localStorage.getItem(REMEMBERED);
  } catch {
    return null;
  }
}

export function saveAIKey(key: string | null, remember = false) {
  if (key && remember) {
    localStorage.setItem(REMEMBERED, key);
    sessionStorage.removeItem(KEY);
  } else {
    if (key) sessionStorage.setItem(KEY, key);
    else sessionStorage.removeItem(KEY);
    localStorage.removeItem(REMEMBERED);
  }
  window.dispatchEvent(new Event(KEY_CHANGE));
}

function subscribeKey(listener: () => void) {
  // Previous releases persisted keys without explicit consent. Never reuse them.
  try { localStorage.removeItem(KEY); } catch { /* storage disabled */ }
  window.addEventListener("storage", listener);
  window.addEventListener(KEY_CHANGE, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(KEY_CHANGE, listener);
  };
}

export function useHasAIKey() {
  return useSyncExternalStore(subscribeKey, () => Boolean(readKey()), () => false);
}

type Status = { configured: boolean; serverKey: boolean; byokAllowed: boolean };
let statusPromise: Promise<Status> | null = null;

/** Can this browser start a request? null while checking the deployment. */
export function useAIStatus() {
  const hasKey = useHasAIKey();
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    if (!hasKey) return;
    let active = true;
    let cleanup: (() => void) | undefined;
    void import("@/components/ai/AISettings").then(({ showActiveKey }) => {
      if (active) cleanup = showActiveKey();
    });
    return () => {
      active = false;
      cleanup?.();
    };
  }, [hasKey]);

  useEffect(() => {
    statusPromise ??= fetch("/api/ai/status")
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .catch(() => {
        statusPromise = null;
        return { configured: false, serverKey: false, byokAllowed: true };
      });
    let alive = true;
    statusPromise.then((v) => {
      if (alive) setStatus(v);
    });
    return () => {
      alive = false;
    };
  }, []);
  if (!status) return null;
  return Boolean((status.serverKey ?? status.configured) || (status.byokAllowed && hasKey));
}

/** Share verification, cancellation and retry behavior for JSON and streams. */
async function requestAI(url: string, data: unknown, signal?: AbortSignal) {
  const target = new URL(url, window.location.origin);
  if (target.origin !== window.location.origin || !target.pathname.startsWith("/api/ai/")) {
    throw new AIError("forbidden", "Invalid AI endpoint.");
  }
  const key = readKey();
  const body = JSON.stringify(data);
  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted();
    if (attempt && readKey() !== key) {
      throw new AIError("key_changed", "Your AI key changed during verification. Check AI settings and send again.");
    }
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(key ? { "x-forge-byok": key } : {}) },
      body,
      signal,
      mode: "same-origin",
      redirect: "error",
    });
    if (res.ok) return res;
    const error = await readError(res);
    signal?.throwIfAborted();
    if (error.code !== "verify_required") throw error;
    if (attempt > 0) {
      throw new AIError(error.code, "Your verification didn’t persist. Allow cookies for this site and try again.");
    }
    const { humanCheck } = await import("@/components/ai/HumanCheck");
    if (!(await humanCheck(signal))) {
      throw new AIError("verification_cancelled", "Verification cancelled. Try again when you’re ready.");
    }
  }
}

/** POST JSON and parse a JSON response, throwing AIError on failure. */
export async function postJSON<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await requestAI(url, body, signal);
  return res.json() as Promise<T>;
}

/** A NUL introduces a terminal control record, even when split across chunks. */
export async function readReply(body: ReadableStream<Uint8Array>, onText: (text: string) => void): Promise<Msg> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let raw = "";
  for (;;) {
    const { done, value } = await reader.read();
    raw += decoder.decode(value, { stream: !done });
    if (done) break;
    if (!raw.includes("\0")) onText(raw);
  }
  const marker = raw.indexOf("\0");
  if (marker >= 0) {
    const trailer = raw.slice(marker + 1);
    const content = raw.slice(0, marker).replace(/\n$/, "");
    if (trailer === "FORGE_NOTE:refusal") return { role: "assistant", content, note: "refusal" };
    if (trailer === "FORGE_NOTE:max_tokens") return { role: "assistant", content, note: "max_tokens" };
    if (trailer === "FORGE_ERROR:invalid_key") throw new AIError("invalid_key", "Anthropic rejected your key. Check AI settings.");
    throw new AIError("upstream", "Connection to the AI dropped. Please try again.");
  }
  if (!raw.trim()) throw new AIError("empty", "The AI returned an empty reply. Try again.");
  return { role: "assistant", content: raw };
}

/**
 * Streaming chat against one of our /api/ai/* text-stream endpoints.
 * `extra` is merged into every request body (e.g. { topicPath } or { track, level }).
 */
export function useStreamingChat(endpoint: "/api/ai/mock" | "/api/ai/tutor", extra: Record<string, unknown>) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const limits = endpoint === "/api/ai/mock" ? MOCK : TUTOR;
  const remainingTurns = Math.max(0, Math.floor((limits.maxTurns - messages.length) / 2));
  const usedChars = messages.reduce((sum, m) => sum + Math.min(m.content.trim().length, limits.maxChars), 0);
  const maxChars = remainingTurns ? Math.max(0, Math.min(limits.maxChars, limits.maxTotal - usedChars)) : 0;
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<AIError | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const reqId = useRef(0);
  const extraRef = useRef(extra);
  useEffect(() => {
    extraRef.current = extra;
  });
  useEffect(() => () => abortRef.current?.abort(), []);

  const send = useCallback(
    async (text: string, history?: Msg[]) => {
      const content = text.trim();
      if (!content || streaming || (!history && content.length > maxChars)) return false;
      const base = history ?? messages;
      const turns: Msg[] = [...base, { role: "user", content }];
      setMessages([...turns, { role: "assistant", content: "" }]);
      setError(null);
      setStreaming(true);
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const id = ++reqId.current;
      const current = () => id === reqId.current;
      let hasReply = false;
      try {
        // Keep visible notes out of the next prompt. Skip a pair if there
        // was no assistant text, preserving the alternating transcript.
        const promptTurns = turns.filter((m, i) => m.content.trim() && !(
          m.role === "user" && turns[i + 1]?.note && !turns[i + 1].content.trim()
        )).map(({ role, content }) => ({ role, content: content.trim().slice(0, limits.maxChars) }));
        const res = await requestAI(endpoint, { ...extraRef.current, turns: promptTurns }, ctrl.signal);
        if (!res.body) throw await readError(res);
        const reply = await readReply(res.body, content => {
          hasReply = !!content;
          if (current()) setMessages([...turns, { role: "assistant", content }]);
        });
        if (current()) setMessages([...turns, reply]);
        return true;
      } catch (e) {
        if (!current() || (ctrl.signal.aborted && hasReply)) return true;
        if (!ctrl.signal.aborted) {
          setError(e instanceof AIError ? e : new AIError("network", "Network error. Check your connection."));
        }
        setMessages(base);
        return false;
      } finally {
        if (current()) {
          setStreaming(false);
          abortRef.current = null;
        }
      }
    },
    [endpoint, limits.maxChars, maxChars, messages, streaming],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);
  const reset = useCallback((next: Msg[] = []) => {
    reqId.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setMessages(next);
    setError(null);
  }, []);

  return { messages, send, stop, reset, streaming, error, maxChars, remainingTurns };
}
