"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, Eye, EyeOff, PencilLine } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { AIError, postJSON, useAIStatus } from "@/lib/ai/client";
import type { ApproachResult } from "@/lib/ai/prompts-extra";
import { cn } from "@/lib/utils";
import { AIErrorNote, Thinking } from "./AINotice";

const fields = [
  { key: "idea", label: "Pattern or idea", hint: "What would you try first, and why?" },
  { key: "invariant", label: "Key invariant or data structure", hint: "What must stay true at each step?" },
  { key: "complexity", label: "Time and space complexity", hint: "Include any extra storage." },
] as const;

const verdicts = { on_track: "On track", partially: "Partly there", off_track: "Revisit the idea" };

export default function ApproachCheck({ topicPath, children }: { topicPath: string; children: ReactNode }) {
  const configured = useAIStatus();
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [answer, setAnswer] = useState({ idea: "", invariant: "", complexity: "" });
  const [result, setResult] = useState<ApproachResult | null>(null);
  const [error, setError] = useState<AIError | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const content = useRef<HTMLDivElement>(null);
  const hidden = open && !revealed;

  useEffect(() => {
    if (!hidden) return;
    // Include the renderer's copy toolbar and focusable pre in the same inert region.
    const blocks = content.current?.querySelectorAll<HTMLElement>(".prose-forge div:has(> pre)");
    blocks?.forEach(block => { block.inert = true; });
    return () => blocks?.forEach(block => { block.inert = false; });
  }, [hidden]);

  async function check(event: FormEvent) {
    event.preventDefault();
    if (!configured || busy || fields.some(({ key }) => !answer[key].trim())) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await postJSON<ApproachResult>("/api/ai/approach", { topicPath, ...answer }));
    } catch (err) {
      setError(err instanceof AIError ? err : new AIError("network", "Couldn’t check your answer. Try again or compare it with the code."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Card className="mb-7 rounded-lg text-sm">
        <button type="button" className="flex w-full items-center gap-3 rounded-lg p-4 text-left hover:bg-surface-2"
          aria-expanded={open} aria-controls={id} onClick={() => { setOpen(!open); setRevealed(false); }}>
          <PencilLine aria-hidden className="size-4 shrink-0 text-accent" />
          <span className="text-fg-muted"><span className="font-medium text-fg">Practice mode:</span> hide the code and explain your approach first</span>
          <ChevronDown aria-hidden className={cn("ml-auto size-4 shrink-0 transition-transform", open && "rotate-180")} />
        </button>
        <form id={id} hidden={!open} onSubmit={check} className="space-y-4 border-t border-line p-4">
          {configured === false && (
            <p className="text-fg-muted">AI feedback is unavailable. Write your reasoning, then compare it with the lesson.</p>
          )}
          {fields.map(({ key, label, hint }) => (
            <label key={key} className="block">
              {label}
              <textarea required maxLength={1000} rows={key === "complexity" ? 1 : 2} placeholder={hint}
                className="mt-1.5 block w-full rounded-md border border-line-strong bg-bg-subtle px-3 py-2 text-[15px]"
                readOnly={busy} value={answer[key]} onChange={e => {
                  setAnswer({ ...answer, [key]: e.target.value });
                  setResult(null);
                  setError(null);
                }} />
            </label>
          ))}
          {error && <AIErrorNote error={error} />}
          {result && (
            <div role="status" className="animate-fade-in space-y-2 border-t border-line pt-4 leading-relaxed text-fg-muted [overflow-wrap:anywhere]">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={result.verdict === "on_track" ? "success" : "accent"}>{verdicts[result.verdict]}</Badge>
                <span>{result.complexityCorrect ? "Complexity checks out" : "Recheck complexity"}</span>
              </div>
              <p className="text-fg">{result.feedback}</p>
              {result.counterexample && <p><span className="font-medium text-fg">Test case · </span>{result.counterexample}</p>}
              <p><span className="font-medium text-fg">Next hint · </span>{result.nextHint}</p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {configured && (busy ? <Thinking label="Checking your approach" /> : (
              <Button type="submit" disabled={fields.some(({ key }) => !answer[key].trim())}>Check my approach</Button>
            ))}
            <Button variant="secondary" aria-expanded={revealed} onClick={() => setRevealed(!revealed)}>
              {revealed ? <EyeOff aria-hidden size={16} /> : <Eye aria-hidden size={16} />}
              {revealed ? "Hide code" : "Reveal code"}
            </Button>
          </div>
        </form>
      </Card>
      <div data-practice={hidden ? "hidden" : undefined} ref={content}>
        <style>{`
          [data-practice="hidden"] .prose-forge div:has(> pre) {
            position: relative;
            pointer-events: none;
            user-select: none;
          }
          [data-practice="hidden"] .prose-forge div:has(> pre) > * {
            filter: blur(8px);
          }
          [data-practice="hidden"] .prose-forge div:has(> pre)::after {
            content: "Hidden in practice mode";
            position: absolute;
            inset: 0;
            display: grid;
            place-items: center;
            background: color-mix(in srgb, var(--surface) 70%, transparent);
            color: var(--fg);
            font-size: 14px;
          }
        `}</style>
        {children}
      </div>
    </>
  );
}
