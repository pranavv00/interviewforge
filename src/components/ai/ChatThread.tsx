"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Square } from "lucide-react";
import type { Msg } from "@/lib/ai/client";
import { cn } from "@/lib/utils";
import ChatMarkdown from "./ChatMarkdown";
import { Thinking } from "./AINotice";

export function MessageList({
  messages,
  streaming,
  userLabel = "You",
  assistantLabel = "Forge",
  hideFirstUser = false,
  className,
}: {
  messages: Msg[];
  streaming: boolean;
  userLabel?: string;
  assistantLabel?: string;
  hideFirstUser?: boolean;
  className?: string;
}) {
  const endRef = useRef<HTMLDivElement>(null);
  const last = messages[messages.length - 1];
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages.length, last?.content.length]);

  return (
    <div className={cn("space-y-6", className)} aria-live="polite">
      {messages.map((m, i) => {
        if (hideFirstUser && i === 0 && m.role === "user") return null;
        const isUser = m.role === "user";
        return (
          <div key={i} className={cn("flex flex-col gap-1.5", isUser && "items-end")}>
            <p className="font-mono text-[11px] uppercase tracking-wider text-fg-subtle">{isUser ? userLabel : assistantLabel}</p>
            {isUser ? (
              <div className="max-w-[88%] whitespace-pre-wrap rounded-xl rounded-tr-sm bg-surface-2 px-3.5 py-2.5 text-[14.5px] leading-relaxed text-fg">
                {m.content}
              </div>
            ) : m.content ? (
              <ChatMarkdown text={m.content} className="max-w-full" />
            ) : (
              streaming && <Thinking />
            )}
          </div>
        );
      })}
      <div ref={endRef} />
    </div>
  );
}

export function Composer({
  onSend,
  onStop,
  streaming,
  disabled,
  placeholder = "Type your answer…",
  hint,
  autoFocus,
}: {
  onSend: (text: string) => void;
  onStop?: () => void;
  streaming: boolean;
  disabled?: boolean;
  placeholder?: string;
  hint?: React.ReactNode;
  autoFocus?: boolean;
}) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 240) + "px";
  }, [value]);

  const submit = () => {
    if (!value.trim() || streaming || disabled) return;
    onSend(value);
    setValue("");
  };

  return (
    <div className="rounded-xl border border-line-strong bg-surface focus-within:border-fg-subtle">
      <textarea
        ref={ref}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        rows={1}
        disabled={disabled}
        placeholder={placeholder}
        aria-label={placeholder}
        className="block max-h-60 w-full resize-none bg-transparent px-3.5 pt-3 text-[14.5px] leading-relaxed text-fg outline-none placeholder:text-fg-subtle disabled:opacity-60"
      />
      <div className="flex items-center justify-between gap-3 px-2.5 pb-2.5 pt-1">
        <p className="truncate pl-1 text-[11.5px] text-fg-subtle">{hint ?? "Enter to send · Shift+Enter for a new line"}</p>
        {streaming && onStop ? (
          <button type="button" onClick={onStop} aria-label="Stop generating" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-surface-2 text-fg hover:bg-line-strong">
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={!value.trim() || disabled}
            aria-label="Send"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-fg text-bg transition-opacity disabled:opacity-30"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
