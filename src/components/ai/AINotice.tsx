"use client";

import { AlertCircle, KeyRound } from "lucide-react";
import type { AIError } from "@/lib/ai/client";
import { AISettings } from "./AISettings";
import { cn } from "@/lib/utils";

/** Shown when AI isn't configured on this deployment. */
export function AIUnavailable({ className }: { className?: string }) {
  return (
    <div className={cn("flex gap-3 rounded-lg border border-line bg-bg-subtle p-4 text-sm", className)}>
      <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-fg-subtle" aria-hidden="true" />
      <div>
        <p className="font-medium text-fg">Use your own key for AI practice</p>
        <p className="mt-1 text-fg-muted">
          This site has no shared AI key. Add an Anthropic key to practice here. Lessons, drills and reviews work without one.
        </p>
        <AISettings className="mt-3" />
      </div>
    </div>
  );
}

export function AIErrorNote({ error, className }: { error: AIError; className?: string }) {
  return (
    <div role="alert" className={cn("flex gap-2.5 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-fg", className)}>
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
      <div>
        <p>{error.message}</p>
        {["rate_limited", "budget_exhausted", "not_configured", "invalid_key", "ai_unavailable", "key_changed"].includes(error.code) && (
          <AISettings className="mt-2" />
        )}
      </div>
    </div>
  );
}

/** Animated "thinking" dots. */
export function Thinking({ label = "Thinking" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-fg-muted" role="status">
      <span className="flex gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-md bg-fg-muted" style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </span>
      {label}
    </span>
  );
}
