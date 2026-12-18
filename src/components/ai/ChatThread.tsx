"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Mic, MicOff, Square } from "lucide-react";
import type { Msg } from "@/lib/ai/client";
import { useMounted } from "@/lib/use-local";
import { cn } from "@/lib/utils";
import ChatMarkdown from "./ChatMarkdown";
import { Thinking } from "./AINotice";

interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: (event: { results: SpeechRecognitionResultList; resultIndex: number }) => void;
  onend: () => void;
  onerror: (event: { error: string }) => void;
  start(): void;
  stop(): void;
}

type Recognizer = new () => Recognition;

export function speechRecognizer() {
  if (typeof window === "undefined") return;
  const browser = window as Window & { SpeechRecognition?: Recognizer; webkitSpeechRecognition?: Recognizer };
  return browser.SpeechRecognition || browser.webkitSpeechRecognition;
}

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
    endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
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
              <div className="max-w-[88%] whitespace-pre-wrap rounded-xl rounded-tr-md bg-surface-2 px-3.5 py-2.5 text-[14.5px] leading-relaxed text-fg [overflow-wrap:anywhere]">
                {m.content}
              </div>
            ) : m.content ? (
              <ChatMarkdown text={m.content} className="max-w-full" />
            ) : (
              streaming && !m.note && <Thinking />
            )}
            {m.note && (
              <p className="text-sm text-fg-muted">
                {m.note === "refusal" ? "Try rephrasing that as an interview prep question." : "Reply cut short. Ask me to continue."}
              </p>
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
  maxChars,
  remainingTurns,
  onStop,
  streaming,
  disabled,
  placeholder = "Type your answer…",
  hint,
  autoFocus,
  onMicStart,
}: {
  onSend: (text: string) => Promise<boolean>;
  maxChars: number;
  remainingTurns: number;
  onStop?: () => void;
  streaming: boolean;
  disabled?: boolean;
  placeholder?: string;
  hint?: React.ReactNode;
  autoFocus?: boolean;
  onMicStart?: () => void;
}) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const mounted = useMounted();
  const active = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [micError, setMicError] = useState("");
  const [finalizing, setFinalizing] = useState(false);
  const draft = useRef("");
  const pendingPhrase = useRef("");
  const pendingSend = useRef<ReturnType<typeof setTimeout> | null>(null);

  function edit(text: string) {
    draft.current = text;
    setValue(text);
  }

  function append(phrase: string) {
    const previous = draft.current;
    edit(previous + (previous && !/\s$/.test(previous) ? " " : "") + phrase);
  }

  const tooLong = value.trim().length > maxChars;
  async function sendDraft() {
    const submitted = draft.current;
    if (!submitted.trim() || submitted.trim().length > maxChars) return;
    edit("");
    if (!await onSend(submitted)) {
      edit(draft.current ? submitted + "\n" + draft.current : submitted);
    }
  }

  useEffect(() => () => {
    const mic = active.current;
    active.current = null;
    if (pendingSend.current !== null) clearTimeout(pendingSend.current);
    pendingSend.current = null;
    mic?.stop();
  }, []);

  useEffect(() => {
    const mic = active.current;
    if ((streaming || disabled) && mic) {
      if (pendingSend.current !== null) {
        clearTimeout(pendingSend.current);
        pendingSend.current = null;
        mic.onend();
      } else {
        mic.stop();
      }
    }
  }, [streaming, disabled]);

  function toggleMic() {
    if (active.current) {
      // Let recognition flush the last phrase on a manual stop.
      active.current.stop();
      return;
    }
    const Recognizer = speechRecognizer();
    if (!Recognizer) return;
    setMicError("");
    try {
      onMicStart?.();
      const mic = new Recognizer();
      active.current = mic;
      mic.continuous = true;
      mic.interimResults = true;
      mic.lang = document.documentElement.lang || "en";
      mic.onresult = ({ results, resultIndex }) => {
        if (active.current !== mic) return;
        const pending: string[] = [];
        for (let i = 0; i < results.length; i++) {
          const text = results[i][0]?.transcript.trim();
          if (!text) continue;
          if (!results[i].isFinal) pending.push(text);
          else if (i >= resultIndex) append(text);
        }
        pendingPhrase.current = pending.join(" ");
        setInterim(pendingPhrase.current);
      };
      mic.onend = () => {
        if (active.current !== mic) return;
        active.current = null;
        setListening(false);
        setFinalizing(false);
        // If the browser ended without a final event, preserve the last
        // visible interim phrase. Late callbacks cannot change the next draft.
        if (pendingPhrase.current) append(pendingPhrase.current);
        pendingPhrase.current = "";
        setInterim("");
        if (pendingSend.current !== null) {
          clearTimeout(pendingSend.current);
          pendingSend.current = null;
          sendDraft();
        }
      };
      mic.onerror = ({ error }) => {
        if (active.current !== mic) return;
        setMicError(error === "not-allowed" || error === "service-not-allowed"
          ? "Microphone access was blocked. Allow it in your browser or keep typing."
          : "Dictation stopped. Try again or keep typing.");
        mic.onend();
      };
      setListening(true);
      mic.start();
    } catch {
      active.current = null;
      setListening(false);
      setMicError("Couldn’t start dictation. Check microphone access or keep typing.");
    }
  }

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 240) + "px";
  }, [value]);

  const submit = () => {
    if (streaming || disabled || pendingSend.current !== null) return;
    setMicError("");
    const mic = active.current;
    if (!mic) return sendDraft();
    setFinalizing(true);
    pendingSend.current = setTimeout(() => mic.onend(), 800);
    try {
      mic.stop();
    } catch {
      mic.onend();
    }
  };

  return (
    <div className="rounded-xl border border-line-strong bg-surface focus-within:border-fg-subtle">
      <textarea
        ref={ref}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => edit(e.target.value)}
        readOnly={finalizing}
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
        className="block max-h-60 w-full resize-none bg-transparent px-3.5 pt-3 text-[14.5px] leading-relaxed text-fg placeholder:text-fg-subtle disabled:opacity-60"
      />
      {!streaming && maxChars > 0 && (
        <p role="status" className={cn("px-3 py-1 text-xs", tooLong ? "text-danger" : "text-fg-subtle")}>
          {tooLong ? `Shorten your answer by ${value.trim().length - maxChars} characters.` :
            `${maxChars - value.trim().length} characters remaining · ${remainingTurns} messages left`}
        </p>
      )}
      {interim && <p className="truncate px-3.5 pt-1 text-[13px] text-fg-muted">{interim}</p>}
      {micError && <p role="alert" className="px-3.5 py-1 text-xs text-fg-muted">{micError}</p>}
      <div className="flex items-center gap-2 px-2.5 pb-2.5 pt-1">
        <p role="status" className={cn("min-w-0 flex-1 truncate pl-1 text-xs", listening ? "text-accent" : "text-fg-muted")}>
          {finalizing ? "Finishing dictation…" : listening ? "Listening…" : hint ?? "Enter to send · Shift+Enter for a new line"}
        </p>
        {mounted && speechRecognizer() && (
          <button type="button" onClick={toggleMic} aria-label="Dictate answer" title={listening ? "Stop dictation" : "Dictate answer"}
            aria-pressed={listening} disabled={streaming || disabled || finalizing}
            className={cn("grid size-9 shrink-0 place-items-center rounded-lg disabled:opacity-50",
              listening ? "bg-accent-soft text-accent" : "text-fg-muted hover:bg-surface-2 hover:text-fg")}>
            {listening ? <MicOff size={17} aria-hidden /> : <Mic size={17} aria-hidden />}
          </button>
        )}
        {streaming && onStop ? (
          <button type="button" onClick={onStop} aria-label="Stop generating" className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-surface-2 text-fg hover:bg-line-strong">
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={tooLong || (!value.trim() && !interim.trim()) || disabled || streaming || finalizing}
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
