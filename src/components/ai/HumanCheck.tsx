"use client";

import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "@/components/ui";

type Turnstile = {
  render: (el: HTMLElement, options: {
    sitekey: string;
    action: "forge-ai";
    theme: "dark" | "light";
    size: "flexible" | "compact";
    callback: (token: string) => void;
    "error-callback": () => void;
    "expired-callback": () => void;
    "timeout-callback": () => void;
    retry: "never";
  }) => string;
  remove: (id: string) => void;
};

let loading: Promise<Turnstile> | undefined;

function loadWidget() {
  const browser = window as Window & { turnstile?: Turnstile };
  if (browser.turnstile) return Promise.resolve(browser.turnstile);
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    const timeout = window.setTimeout(fail, 15000);
    function fail() {
      clearTimeout(timeout);
      script.remove();
      loading = undefined;
      reject(new Error("Turnstile unavailable"));
    }
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timeout);
      if (browser.turnstile) resolve(browser.turnstile);
      else fail();
    };
    document.head.appendChild(script);
  });
  return loading;
}

// Concurrent requests share one widget. Aborting one waiting request should
// only dismiss it if there are no other callers left.
const waiters = new Set<(verified: boolean) => void>();
let dismiss: (() => void) | undefined;

export function humanCheck(signal?: AbortSignal): Promise<boolean> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    function finish(verified: boolean) {
      signal?.removeEventListener("abort", abort);
      waiters.delete(finish);
      if (!waiters.size) dismiss?.();
      if (signal?.aborted) reject(signal.reason);
      else resolve(verified);
    }
    function abort() {
      finish(false);
    }
    waiters.add(finish);
    signal?.addEventListener("abort", abort, { once: true });
    if (dismiss) return;
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    dismiss = () => {
      dismiss = undefined;
      queueMicrotask(() => {
        root.unmount();
        host.remove();
      });
    };
    root.render(<HumanCheck onDone={(verified) => waiters.forEach((done) => done(verified))} />);
  });
}

export function HumanCheck({ onDone }: { onDone: (verified: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const widget = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Loading check…");

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  useEffect(() => {
    const target = widget.current!;
    const controller = new AbortController();
    const { signal } = controller;
    let remove: (() => void) | undefined;

    function failed() {
      if (!signal.aborted) setError("Couldn’t complete the check. Please try again.");
    }

    async function verify(token: string) {
      if (signal.aborted) return;
      setStatus("Verifying…");
      try {
        const res = await fetch("/api/ai/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
          signal,
          redirect: "error",
        });
        if (!res.ok || (await res.json()).verified !== true) return failed();
        if (!signal.aborted) onDone(true);
      } catch {
        failed();
      }
    }

    loadWidget().then((api) => {
      if (signal.aborted) return;
      setStatus("");
      const id = api.render(target, {
        action: "forge-ai",
        sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!,
        theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
        size: target.clientWidth >= 300 ? "flexible" : "compact",
        callback: verify,
        "error-callback": failed,
        "expired-callback": failed,
        "timeout-callback": failed,
        retry: "never",
      });
      remove = () => api.remove(id);
    }).catch(failed);

    return () => {
      controller.abort();
      remove?.();
    };
  }, [attempt, onDone]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="forge-check-title"
      onCancel={() => onDone(false)}
      onKeyDown={(event) => event.stopPropagation()}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-line-strong bg-surface p-5 text-sm text-fg backdrop:bg-bg/80"
    >
      <h2 id="forge-check-title" className="text-lg font-semibold tracking-[-0.02em]">Quick human check</h2>
      <p className="mt-2 leading-relaxed text-fg-muted">
        This helps keep AI practice free. Your request will continue automatically.
      </p>
      <div ref={widget} hidden={Boolean(error)} className="mt-4" />
      {error ? (
        <p role="alert" className="mt-4 text-danger">{error}</p>
      ) : status && <p role="status" className="mt-2 text-fg-muted">{status}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => onDone(false)}>Cancel</Button>
        {error && (
          <Button size="sm" onClick={() => {
            setError("");
            setStatus("Loading check…");
            setAttempt((n) => n + 1);
          }}>
            Try again
          </Button>
        )}
      </div>
    </dialog>
  );
}
