"use client";

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { Check, Timer, X } from "lucide-react";
import { Card, Container, Kbd, Progress } from "@/components/ui";
import { cn } from "@/lib/utils";

export function PracticeColumn({ children }: { children: ReactNode }) {
  return (
    <Container className="py-8 sm:py-12">
      <div className="mx-auto max-w-2xl [overflow-wrap:anywhere]">{children}</div>
    </Container>
  );
}

export function LoadingPractice() {
  return (
    <Card role="status" className="space-y-5 p-6 sm:p-8">
      <span className="sr-only">Loading your progress…</span>
      <div className="h-5 w-2/3 rounded-md bg-surface-2" />
      <div className="h-28 rounded-lg bg-surface-2" />
      <div className="h-8 w-1/3 rounded-md bg-surface-2" />
    </Card>
  );
}

export const fieldClass = "mt-1.5 block w-full min-w-0 rounded-md border border-line-strong bg-bg-subtle px-3 py-2 text-[15px] text-fg";

export function shuffled<T>(values: readonly T[]): T[] {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function usePracticeKeys({ choose, next, reveal }: {
  choose?: (index: number) => void;
  next?: () => void;
  reveal?: () => void;
}) {
  const handle = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    const target = e.target;
    if (!(target instanceof HTMLElement) || target.isContentEditable ||
        target.closest("input, textarea, select, [role=dialog], nav") || document.querySelector('[aria-modal="true"]')) return;
    if (/^[1-4]$/.test(e.key) && choose) {
      e.preventDefault();
      choose(Number(e.key) - 1);
    } else if (!target.closest("a, button:enabled, summary")) {
      const action = e.key === "Enter" ? next : e.key === " " ? reveal : undefined;
      if (action) {
        e.preventDefault();
        action();
      }
    }
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => handle(event);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

// Keep a new prompt visible after advancing from a long explanation. Don't
// move the viewport when the prompt or feedback is already in view.
export function showPrompt(node: HTMLElement | null) {
  if (node && node.getBoundingClientRect().top < 64) {
    node.scrollIntoView({ block: "start", behavior: "instant" });
  }
}

export function showFeedback(node: HTMLElement | null) {
  if (node && node.getBoundingClientRect().top > window.innerHeight - 140) {
    node.scrollIntoView({ block: "start" });
  }
}

export function Choices({ options, answer, chosen, onChoose }: {
  options: string[];
  answer: number;
  chosen?: number;
  onChoose: (index: number) => void;
}) {
  return (
    <div className="mt-6 grid gap-2">
      {options.map((option, i) => {
        const correct = chosen !== undefined && i === answer;
        const wrong = chosen === i && !correct;
        return (
          <button
            key={i}
            type="button"
            disabled={chosen !== undefined}
            aria-keyshortcuts={String(i + 1)}
            onClick={() => onChoose(i)}
            className={cn(
              "flex min-h-13 items-center gap-3 rounded-md border border-line-strong px-3 py-3 text-left text-[15px] transition-colors sm:px-4",
              chosen === undefined && "hover:bg-surface-2",
              correct && "border-success/40 bg-success-soft text-success",
              wrong && "border-danger/40 bg-danger-soft text-danger",
              chosen !== undefined && !correct && !wrong && "text-fg-muted",
            )}
          >
            <Kbd>{i + 1}</Kbd>
            <span className="flex-1">{option}</span>
            {correct && <><Check size={18} /><span className="sr-only">Correct answer</span></>}
            {wrong && <><X size={18} /><span className="sr-only">Your incorrect answer</span></>}
          </button>
        );
      })}
    </div>
  );
}

// Sample the clock instead of counting ticks so background tabs stay accurate.
export function Countdown({ started, duration, budget, onExpire }: {
  started: number;
  duration: number;
  budget: number;
  onExpire?: () => void;
}) {
  const [left, setLeft] = useState(duration);
  const expire = useEffectEvent(() => onExpire?.());
  useEffect(() => {
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, duration - (performance.now() - started));
      setLeft(remaining);
      if (!remaining) {
        window.clearInterval(timer);
        expire();
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [started, duration]);

  return (
    <div className="flex items-center gap-3">
      <Progress value={100 * left / budget} className="h-1" />
      <span role="timer" className={cn("flex shrink-0 items-center gap-1.5 font-mono text-xs text-fg-muted", left < 10000 && "text-warn")}>
        <Timer size={14} />{!left && !onExpire ? "Take your time" : Math.ceil(left / 1000) + "s"}
      </span>
    </div>
  );
}
