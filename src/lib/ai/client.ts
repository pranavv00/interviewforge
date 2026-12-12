"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type Msg = { role: "user" | "assistant"; content: string };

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

let statusPromise: Promise<boolean> | null = null;

/** Whether the server has AI configured. null while loading. */
export function useAIStatus() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  useEffect(() => {
    statusPromise ??= fetch("/api/ai/status")
      .then((r) => r.json())
      .then((j) => Boolean(j.configured))
      .catch(() => false);
    let alive = true;
    statusPromise.then((v) => alive && setConfigured(v));
    return () => {
      alive = false;
    };
  }, []);
  return configured;
}

/** POST JSON and parse a JSON response, throwing AIError on failure. */
export async function postJSON<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw await readError(res);
  return res.json() as Promise<T>;
}

/**
 * Streaming chat against one of our /api/ai/* text-stream endpoints.
 * `extra` is merged into every request body (e.g. { topicPath } or { track, level }).
 */
export function useStreamingChat(endpoint: string, extra: Record<string, unknown>) {
  const [messages, setMessages] = useState<Msg[]>([]);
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
      if (!content || streaming) return;
      const base = history ?? messages;
      const turns: Msg[] = [...base, { role: "user", content }];
      setMessages([...turns, { role: "assistant", content: "" }]);
      setError(null);
      setStreaming(true);
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const id = ++reqId.current;
      const current = () => id === reqId.current;
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...extraRef.current, turns }),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) throw await readError(res);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let acc = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += decoder.decode(value, { stream: true });
          if (current()) setMessages([...turns, { role: "assistant", content: acc }]);
        }
        if (!acc.trim()) throw new AIError("empty", "The AI returned an empty reply. Try again.");
      } catch (e) {
        if (!current()) return;
        if ((e as Error).name === "AbortError") {
          // Keep a partial reply; with no reply at all, roll back the user turn too so roles keep alternating.
          setMessages((m) => (m[m.length - 1]?.content ? m : base));
        } else {
          setError(e instanceof AIError ? e : new AIError("network", "Network error. Check your connection."));
          setMessages(base); // roll back the failed turn
        }
      } finally {
        if (current()) {
          setStreaming(false);
          abortRef.current = null;
        }
      }
    },
    [endpoint, messages, streaming],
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

  return { messages, setMessages, send, stop, reset, streaming, error };
}
