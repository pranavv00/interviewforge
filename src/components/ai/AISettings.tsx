"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { KeyRound, X } from "lucide-react";
import { Button } from "@/components/ui";
import { saveAIKey, useHasAIKey } from "@/lib/ai/client";
import { cn } from "@/lib/utils";

// The setup notice disappears once a key is saved. Keep one way to manage
// that key on the page, even if several AI features are mounted together.
let activePages = 0;
let removeSettings: (() => void) | undefined;

export function showActiveKey() {
  activePages++;
  if (!removeSettings) {
    const host = document.createElement("div");
    const main = document.getElementById("main");
    if (main) main.after(host);
    else document.body.appendChild(host);
    const root = createRoot(host);
    root.render(
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3 px-5 text-sm text-fg-muted">
        Using your Anthropic key
        <AISettings />
      </div>,
    );
    removeSettings = () => {
      root.unmount();
      host.remove();
    };
  }
  return () => {
    activePages--;
    queueMicrotask(() => {
      if (!activePages) {
        removeSettings?.();
        removeSettings = undefined;
      }
    });
  };
}

/** Standalone trigger for notices and other AI surfaces. */
export function AISettings({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className={cn("inline-flex items-center gap-1.5 text-[13px] font-medium text-fg underline underline-offset-4 hover:text-accent", className)}
        onClick={() => setOpen(true)}
      >
        <KeyRound className="size-3.5" aria-hidden="true" />
        AI settings
      </button>
      {open && createPortal(<SettingsDialog close={() => setOpen(false)} />, document.body)}
    </>
  );
}

function SettingsDialog({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const hasKey = useHasAIKey();
  const [error, setError] = useState("");
  const [remember, setRemember] = useState(false);

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    input.current?.focus();
    return () => el.close();
  }, []);

  function update(key: string | null) {
    if (key !== null && !/^sk-ant-[A-Za-z0-9_-]{13,249}$/.test(key)) {
      setError("Paste a complete Anthropic key starting with sk-ant-.");
      input.current?.focus();
      return;
    }
    try {
      saveAIKey(key, remember);
      close();
    } catch {
      setError("Couldn’t update the key. Allow local storage for this site and try again.");
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onCancel={close}
      onKeyDown={(event) => event.stopPropagation()}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-line-strong bg-surface p-5 text-sm text-fg backdrop:bg-bg/80 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-lg font-semibold tracking-[-0.02em]">AI settings</h2>
        <Button variant="ghost" size="sm" className="px-2" aria-label="Close AI settings" onClick={close}>
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
      <p className="mt-2 leading-relaxed text-fg-muted">
        {hasKey ? "Your own key is active in this browser." : "You can use your own key for AI practice."}
        {" "}Anthropic bills usage to your account when you use your key.
      </p>
      <form
        className="mt-5"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          update(input.current?.value.trim() ?? "");
        }}
      >
        <label className="font-medium" htmlFor={`${id}-key`}>{hasKey ? "Replace Anthropic API key" : "Anthropic API key"}</label>
        <input
          id={`${id}-key`}
          ref={input}
          type="password"
          placeholder="sk-ant-…"
          autoComplete="off"
          spellCheck={false}
          aria-describedby={`${id}-privacy`}
          className="mt-2 w-full rounded-md border border-line-strong bg-bg px-3 py-2.5 font-mono text-sm text-fg"
        />
        <label className="mt-3 flex items-center gap-2">
          <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="size-4 accent-accent" />
          Remember on this device
        </label>
        <p id={`${id}-privacy`} className="mt-2 text-[13px] leading-relaxed text-fg-muted">
          {remember ? "Anyone using this browser profile can use the saved key until you remove it." : "Your new key stays in this tab until you close it."}
          {" "}Our server forwards it to Anthropic with each AI request and never saves or logs it.
        </p>
        {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          {hasKey && <Button variant="ghost" className="mr-auto text-danger" onClick={() => update(null)}>Remove key</Button>}
          <Button type="submit">{hasKey ? "Replace key" : "Save key"}</Button>
        </div>
      </form>
    </dialog>
  );
}
