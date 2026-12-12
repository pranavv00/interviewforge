"use client";

import { useState } from "react";
import { AlertTriangle, ArrowRight, Bug, CheckCircle2, Gauge, MessageSquareQuote, Wrench } from "lucide-react";
import { AIError, postJSON, useAIStatus } from "@/lib/ai/client";
import { progressActions } from "@/lib/progress";
import { Badge, Button, Card, Eyebrow } from "@/components/ui";
import { cn } from "@/lib/utils";
import { AIErrorNote, AIUnavailable, Thinking } from "./AINotice";
import ChatMarkdown from "./ChatMarkdown";

interface Review {
  verdict: "correct_optimal" | "correct_suboptimal" | "partially_correct" | "incorrect" | "unclear";
  summary: string;
  correctness: { issue: string; line: string; failingInput: string; fix: string }[];
  complexity: { time: string; space: string; claimedMatches: boolean; note: string };
  edgeCases: string[];
  languagePitfalls: string[];
  readability: string[];
  followUps: string[];
  betterApproach: string;
}

const VERDICTS: Record<Review["verdict"], { label: string; tone: "success" | "accent" | "danger" | "neutral" }> = {
  correct_optimal: { label: "Correct & optimal", tone: "success" },
  correct_suboptimal: { label: "Correct, not optimal", tone: "accent" },
  partially_correct: { label: "Partially correct", tone: "accent" },
  incorrect: { label: "Incorrect", tone: "danger" },
  unclear: { label: "Unclear", tone: "neutral" },
};

const LANGUAGES = [
  ["python", "Python"], ["javascript", "JavaScript"], ["typescript", "TypeScript"], ["java", "Java"],
  ["cpp", "C++"], ["go", "Go"], ["csharp", "C#"], ["kotlin", "Kotlin"], ["rust", "Rust"], ["sql", "SQL"],
] as const;

const SAMPLE = {
  problem: "Given an array of integers and a target k, return the length of the longest contiguous subarray whose sum equals k.",
  code: `def longest_subarray(nums, k):
    best = 0
    left = 0
    total = 0
    for right in range(len(nums)):
        total += nums[right]
        while total > k:
            total -= nums[left]
            left += 1
        if total == k:
            best = max(best, right - left + 1)
    return best`,
  claimed: "O(n) time, O(1) space",
};

function Section({ icon: Icon, title, children }: { icon: typeof Bug; title: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-medium text-fg"><Icon className="h-4 w-4 text-fg-subtle" aria-hidden="true" />{title}</h3>
      {children}
    </Card>
  );
}

export default function CodeReview() {
  const configured = useAIStatus();
  const [problem, setProblem] = useState("");
  const [language, setLanguage] = useState("python");
  const [claimed, setClaimed] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AIError | null>(null);
  const [review, setReview] = useState<Review | null>(null);

  const canSubmit = !loading && code.trim().length >= 10 && configured !== false;
  const submit = async () => {
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    setReview(null);
    try {
      const r = await postJSON<Review>("/api/ai/code-review", { problem, language, claimed, code });
      setReview(r);
      progressActions.logActivity();
      requestAnimationFrame(() => document.getElementById("review-result")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setError(e instanceof AIError ? e : new AIError("error", "Review failed."));
    } finally {
      setLoading(false);
    }
  };

  const field = "w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg outline-none placeholder:text-fg-subtle focus:border-fg-subtle";

  return (
    <div className="space-y-10">
      {configured === false && <AIUnavailable />}
      <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-fg">Problem <span className="font-normal text-fg-subtle">(optional, but sharper feedback)</span></span>
            <textarea value={problem} onChange={(e) => setProblem(e.target.value)} rows={6} maxLength={4000} placeholder="Paste or describe the problem statement…" className={cn(field, "resize-y py-2.5 leading-relaxed")} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-fg">Language</span>
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className={cn(field, "h-10")}>
                {LANGUAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-fg">Your complexity</span>
              <input value={claimed} onChange={(e) => setClaimed(e.target.value)} maxLength={200} placeholder="O(n) time, O(1) space" className={cn(field, "h-10")} />
            </label>
          </div>
          <button
            type="button"
            onClick={() => { setProblem(SAMPLE.problem); setCode(SAMPLE.code); setClaimed(SAMPLE.claimed); setLanguage("python"); }}
            className="text-[13px] text-fg-muted underline decoration-line-strong underline-offset-2 hover:text-fg"
          >
            Load a sample with a subtle bug
          </button>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-fg">Your solution</span>
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            spellCheck={false}
            rows={16}
            maxLength={12000}
            placeholder="Paste your code…"
            className={cn(field, "min-h-[320px] resize-y bg-[var(--code-bg)] py-3 font-mono text-[13px] leading-relaxed")}
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Button size="lg" onClick={submit} disabled={!canSubmit}>
          {loading ? "Reviewing…" : <>Review my solution <ArrowRight className="h-4 w-4" /></>}
        </Button>
        <p className="text-[13px] text-fg-subtle">⌘/Ctrl + Enter. Bugs are only reported with a concrete failing input.</p>
      </div>

      {error && <AIErrorNote error={error} />}
      {loading && <Card className="flex justify-center p-8"><Thinking label="Tracing your code on edge cases" /></Card>}

      {review && (
        <div id="review-result" className="scroll-mt-20 space-y-4 animate-fade-up">
          <Card className="p-6">
            <Eyebrow className="mb-2">Interviewer debrief</Eyebrow>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge tone={VERDICTS[review.verdict].tone}>{VERDICTS[review.verdict].label}</Badge>
              <Badge tone="outline">Time {review.complexity.time}</Badge>
              <Badge tone="outline">Space {review.complexity.space}</Badge>
              {!review.complexity.claimedMatches && <Badge tone="danger">Your stated complexity is off</Badge>}
            </div>
            <p className="text-[15px] leading-relaxed text-fg-muted">{review.summary}</p>
            {review.complexity.note && <p className="mt-2 text-[13.5px] text-fg-subtle">{review.complexity.note}</p>}
          </Card>

          <Section icon={Bug} title={review.correctness.length ? `Bugs (${review.correctness.length})` : "Bugs"}>
            {review.correctness.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-success"><CheckCircle2 className="h-4 w-4" /> No bugs found after tracing edge cases.</p>
            ) : (
              <ul className="space-y-4">
                {review.correctness.map((b, i) => (
                  <li key={i} className="border-l-2 border-danger pl-3.5 text-[13.5px] leading-relaxed">
                    <p className="font-medium text-fg">{b.issue}{b.line && <span className="ml-2 font-mono text-xs text-fg-subtle">{b.line}</span>}</p>
                    <p className="mt-1 text-fg-muted"><span className="text-fg-subtle">Fails on: </span><code className="font-mono text-[12.5px] text-fg">{b.failingInput}</code></p>
                    <p className="mt-1 text-fg-muted"><span className="text-fg-subtle">Fix: </span>{b.fix}</p>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <div className="grid gap-4 md:grid-cols-2">
            <Section icon={AlertTriangle} title="Edge cases to test">
              <ul className="list-disc space-y-1.5 pl-5 text-[13.5px] text-fg-muted">{review.edgeCases.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </Section>
            <Section icon={MessageSquareQuote} title="Follow-ups they'll ask">
              <ul className="list-disc space-y-1.5 pl-5 text-[13.5px] text-fg-muted">{review.followUps.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </Section>
          </div>

          {(review.languagePitfalls.length > 0 || review.readability.length > 0) && (
            <Section icon={Gauge} title="Language & readability">
              <ul className="list-disc space-y-1.5 pl-5 text-[13.5px] text-fg-muted">
                {[...review.languagePitfalls, ...review.readability].map((x, i) => <li key={i}>{x}</li>)}
              </ul>
            </Section>
          )}

          {review.betterApproach && (
            <Section icon={Wrench} title="Better approach">
              <ChatMarkdown text={review.betterApproach} />
            </Section>
          )}
        </div>
      )}
    </div>
  );
}
