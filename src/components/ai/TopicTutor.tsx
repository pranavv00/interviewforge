"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { MessageCircleQuestion, RotateCcw, Shuffle, Sparkles, Target, X, Lightbulb, Baby, Layers } from "lucide-react";
import { useAIStatus, useStreamingChat } from "@/lib/ai/client";
import { progressActions } from "@/lib/progress";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useMounted } from "@/lib/use-local";
import { AIErrorNote, AIUnavailable } from "./AINotice";
import { Composer, MessageList } from "./ChatThread";

const MODES = [
  { id: "eli5", label: "Explain like I'm new", icon: Baby, desc: "Plain English, analogy, tiny example", prompt: "Explain this lesson like I'm a beginner: plain English, one everyday analogy, a tiny worked example, and define any jargon. Keep it short, then ask me one easy check question." },
  { id: "explain", label: "Explain it back", icon: Target, desc: "You explain, it finds the gaps", prompt: "I want to explain this topic back to you in my own words so you can check my understanding. Ask me to go ahead, telling me what to cover (the core idea, when to use it, complexity) in one short message." },
  { id: "quiz", label: "Quiz me", icon: MessageCircleQuestion, desc: "One question at a time, graded", prompt: "Quiz me on this lesson. One question at a time." },
  { id: "twist", label: "Give me a twist", icon: Shuffle, desc: "Change a constraint, defend it", prompt: "Give me a twist: change one constraint of this technique and ask me whether it still works." },
  { id: "followups", label: "Interview follow-ups", icon: Lightbulb, desc: "What they ask next", prompt: "What follow-up questions would an interviewer ask after this topic? Give short answers." },
  { id: "deeper", label: "Go deeper (senior)", icon: Layers, desc: "Trade-offs, internals, production", prompt: "Take me deeper, senior/staff level: internals, trade-offs, failure modes and how this shows up in production systems. Then ask me one hard question." },
] as const;

export default function TopicTutor({ topicPath, title }: { topicPath: string; title: string; content: string }) {
  const configured = useAIStatus();
  const [open, setOpen] = useState(false);
  const mounted = useMounted();
  const chat = useStreamingChat("/api/ai/tutor", { topicPath, title });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const start = (prompt: string) => {
    setOpen(true);
    chat.reset();
    chat.send(prompt, []);
    progressActions.logActivity();
  };

  return (
    <>
      <section aria-label="AI tutor" className="rounded-xl border border-line bg-surface p-4">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="text-sm font-medium text-fg">Practice with AI</h2>
          <Badge tone="accent" className="ml-auto">Free</Badge>
        </div>
        <p className="mb-3 text-[13px] leading-relaxed text-fg-muted">Reading isn&apos;t knowing. Prove it to a tutor that only knows this lesson.</p>
        <div className="grid gap-1.5">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={configured === false}
              onClick={() => start(m.prompt)}
              className="group flex items-center gap-2.5 rounded-lg border border-line px-3 py-2 text-left transition-colors hover:border-line-strong hover:bg-surface-2 disabled:opacity-50"
            >
              <m.icon className="h-3.5 w-3.5 shrink-0 text-fg-subtle group-hover:text-accent" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-[13px] font-medium text-fg">{m.label}</span>
                <span className="block truncate text-[11.5px] text-fg-subtle">{m.desc}</span>
              </span>
            </button>
          ))}
        </div>
        {configured === false && <AIUnavailable className="mt-3 p-3 text-xs" />}
      </section>

      {mounted &&
        open &&
        createPortal(
          <div className="fixed inset-0 z-[90]">
            <div className="absolute inset-0 bg-bg/70 backdrop-blur-[2px] animate-fade-in" onClick={() => setOpen(false)} aria-hidden="true" />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label={`AI tutor for ${title}`}
              className="absolute inset-y-0 right-0 flex w-full max-w-[460px] flex-col border-l border-line-strong bg-bg shadow-2xl animate-fade-in"
            >
              <header className="flex items-center gap-3 border-b border-line px-5 py-3.5">
                <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-fg">Tutor</p>
                  <p className="truncate text-xs text-fg-subtle">Grounded in “{title}”</p>
                </div>
                <button type="button" onClick={() => chat.reset()} aria-label="Start over" className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-2 hover:text-fg">
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close tutor" className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-2 hover:text-fg">
                  <X className="h-4 w-4" />
                </button>
              </header>
              <div className="flex-1 overflow-y-auto px-5 py-5">
                {chat.messages.length === 0 ? (
                  <div className="grid gap-2">
                    <p className="mb-2 text-sm text-fg-muted">Pick a mode or ask anything about this lesson.</p>
                    {MODES.map((m) => (
                      <button key={m.id} type="button" onClick={() => start(m.prompt)} className="flex items-center gap-2.5 rounded-lg border border-line px-3 py-2.5 text-left text-sm text-fg hover:bg-surface-2">
                        <m.icon className="h-4 w-4 text-fg-subtle" aria-hidden="true" /> {m.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <MessageList messages={chat.messages} streaming={chat.streaming} assistantLabel="Tutor" />
                )}
                {chat.error && <AIErrorNote error={chat.error} className="mt-4" />}
              </div>
              <div className={cn("border-t border-line p-4")}>
                {!chat.maxChars && !chat.streaming && <p role="status">Conversation limit reached. Use Start over to continue.</p>}
                <Composer
                  maxChars={chat.maxChars}
                  remainingTurns={chat.remainingTurns}
                  onSend={(t) => chat.send(t)}
                  onStop={chat.stop}
                  streaming={chat.streaming}
                  disabled={configured === false || !chat.maxChars}
                  placeholder="Ask, answer, or explain…"
                  autoFocus
                />
              </div>
            </aside>
          </div>,
          document.body,
        )}
    </>
  );
}
