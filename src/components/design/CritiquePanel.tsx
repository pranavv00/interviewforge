"use client";

import { useEffect, useRef, useState } from "react";
import { Crosshair, MessageSquareQuote, Plus, Sparkles, TriangleAlert } from "lucide-react";
import { AIError, postJSON, useAIStatus } from "@/lib/ai/client";
import { progressActions } from "@/lib/progress";
import { AIErrorNote, AIUnavailable, Thinking } from "@/components/ai/AINotice";
import { Badge, Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import { KINDS, type NodeKind } from "./kinds";
import { KindIcon } from "./icons";
import { fieldLabel } from "./forms";
import { designSignature, reviewPayload, validateCritique, type Critique, type Design, type Severity } from "./model";

const VERDICT: Record<Critique["verdict"], { label: string; tone: "success" | "accent" | "danger" }> = {
  strong: { label: "Strong", tone: "success" },
  adequate: { label: "Adequate", tone: "accent" },
  weak: { label: "Weak", tone: "danger" },
};
const SEVERITY: Record<Severity, string> = {
  critical: "border-danger text-danger",
  major: "border-warn text-warn",
  minor: "border-line-strong text-fg-muted",
};

export default function CritiquePanel({ design, critique, critiqueInvalid, onCritique, onDiscardCritique, highlight, onHighlight, onAddKind }: {
  design: Design;
  critique: Critique | null;
  /** A saved critique failed validation when the design was loaded. */
  critiqueInvalid: boolean;
  onCritique: (c: Critique) => void;
  onDiscardCritique: () => void;
  highlight: Set<string>;
  onHighlight: (ids: string[]) => void;
  onAddKind: (kind: NodeKind, name: string) => void;
}) {
  const configured = useAIStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AIError | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const byId = new Map(design.nodes.map((n) => [n.id, n]));
  const tooSmall = design.nodes.length < 3 || design.edges.length < 2;
  const stale = critique ? critique.sig !== designSignature(design) : false;

  const run = async () => {
    if (loading || tooSmall) return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      const raw = await postJSON<unknown>("/api/ai/design-review", reviewPayload(design), ctrl.signal);
      const check = raw && typeof raw === "object" ? validateCritique({ ...raw, at: Date.now(), sig: designSignature(design) }, new Set(design.nodes.map((n) => n.id))) : null;
      if (!check?.ok) throw new AIError("bad_response", "The review came back malformed. Try again.");
      onCritique(check.critique);
      onHighlight([]);
      progressActions.logActivity();
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError(e instanceof AIError ? e : new AIError("network", "Network error. Check your connection."));
    } finally {
      if (abort.current === ctrl) {
        setLoading(false);
        abort.current = null;
      }
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-fg">Critique</h2>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">
          A skeptical staff engineer reads your components, connections, notes and load numbers, then tells you what breaks. Click an issue to see it on the canvas.
        </p>
      </div>

      {configured === false && <AIUnavailable />}

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={run} disabled={loading || tooSmall || configured === false}>
          <Sparkles className="h-4 w-4" /> {loading ? "Reviewing…" : critique ? "Critique again" : "Critique my design"}
        </Button>
        {loading && (
          <Button variant="ghost" size="sm" onClick={() => abort.current?.abort()}>
            Cancel
          </Button>
        )}
      </div>
      {tooSmall && <p className="text-[12.5px] text-fg-subtle">Add at least 3 components and 2 connections first.</p>}
      {error && <AIErrorNote error={error} />}
      {loading && <Thinking label="Reading your design" />}

      {critiqueInvalid && !critique && !loading && (
        <div role="alert" className="space-y-2 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5">
          <p className="text-[13px] text-fg">The saved critique for this design couldn&apos;t be read. It may be damaged or from an older version of the site.</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={onDiscardCritique}>Discard it</Button>
            {!tooSmall && configured !== false && <Button size="sm" variant="ghost" onClick={run}>Critique again</Button>}
          </div>
        </div>
      )}

      {critique && !loading && (
        <div className="space-y-5 animate-fade-in">
          {stale && <p className="rounded-md border border-line bg-bg px-3 py-2 text-[12px] text-fg-muted">You changed the design after this critique. Run it again for fresh feedback.</p>}
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge tone={VERDICT[critique.verdict].tone}>{VERDICT[critique.verdict].label}</Badge>
              {critique.insufficientEvidence && <Badge tone="outline">Too little to judge fully</Badge>}
            </div>
            <p className="text-[13.5px] leading-relaxed text-fg">{critique.summary}</p>
          </div>

          {critique.scores.length > 0 && (
            <div>
              <p className={fieldLabel}>Scores</p>
              <ul className="space-y-2.5">
                {critique.scores.map((s) => (
                  <li key={s.dimension}>
                    <div className="flex items-center justify-between gap-2 text-[12.5px]">
                      <span className="text-fg">{s.dimension}</span>
                      <span className="flex items-center gap-1" aria-label={`${s.score} out of 4`}>
                        {[1, 2, 3, 4].map((i) => (
                          <span key={i} aria-hidden="true" className={cn("h-1.5 w-4 rounded-full", i <= s.score ? (s.score >= 3 ? "bg-success" : s.score === 2 ? "bg-warn" : "bg-danger") : "bg-surface-2")} />
                        ))}
                      </span>
                    </div>
                    {s.evidence && <p className="mt-0.5 text-[12px] leading-relaxed text-fg-muted">{s.evidence}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {critique.issues.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <p className={cn(fieldLabel, "mb-0")}>Issues</p>
                {highlight.size > 0 && (
                  <button type="button" onClick={() => onHighlight([])} className="text-[12px] text-fg-muted underline decoration-line-strong underline-offset-2 hover:text-fg">
                    Clear highlight
                  </button>
                )}
              </div>
              <ul className="space-y-2">
                {critique.issues.map((issue, i) => {
                  const nodes = issue.nodeIds.map((id) => byId.get(id)).filter((n) => n !== undefined);
                  const active = nodes.length > 0 && nodes.every((n) => highlight.has(n.id)) && highlight.size === nodes.length;
                  return (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => onHighlight(active ? [] : nodes.map((n) => n.id))}
                        disabled={!nodes.length}
                        aria-pressed={nodes.length ? active : undefined}
                        className={cn(
                          "w-full rounded-lg border-l-2 bg-bg px-3 py-2.5 text-left transition-colors enabled:hover:bg-surface-2",
                          SEVERITY[issue.severity],
                          active && "bg-accent-soft",
                        )}
                      >
                        <span className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em]">
                          {issue.severity}
                          {nodes.length > 0 && (
                            <span className="flex min-w-0 items-center gap-1 normal-case tracking-normal text-fg-subtle">
                              <Crosshair className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{nodes.map((n) => n.name).join(", ")}</span>
                            </span>
                          )}
                        </span>
                        <span className="mt-1 block text-[13px] leading-relaxed text-fg">{issue.problem}</span>
                        {issue.fix && <span className="mt-1 block text-[12.5px] leading-relaxed text-fg-muted"><span className="text-fg-subtle">Fix: </span>{issue.fix}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {critique.breaksFirst && (
            <div className="rounded-lg border border-line bg-bg px-3 py-2.5">
              <p className={cn(fieldLabel, "flex items-center gap-1.5")}><TriangleAlert className="h-3.5 w-3.5 text-warn" aria-hidden="true" /> What breaks first at 10×</p>
              <p className="text-[13px] leading-relaxed text-fg">{critique.breaksFirst}</p>
            </div>
          )}

          {critique.missingComponents.length > 0 && (
            <div>
              <p className={fieldLabel}>Missing pieces</p>
              <ul className="space-y-2">
                {critique.missingComponents.map((m, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border border-line bg-surface text-fg-subtle">
                      {m.kind !== "other" ? <KindIcon kind={m.kind} className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-fg">{m.name}</p>
                      <p className="text-[12px] leading-relaxed text-fg-muted">{m.why}</p>
                    </div>
                    {m.kind !== "other" && (
                      <Button variant="secondary" size="sm" className="h-7 px-2 text-[12px]" onClick={() => onAddKind(m.kind as NodeKind, m.name || KINDS[m.kind as NodeKind].label)} aria-label={`Add ${m.name} to the canvas`}>
                        Add
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {critique.followUps.length > 0 && (
            <div>
              <p className={cn(fieldLabel, "flex items-center gap-1.5")}><MessageSquareQuote className="h-3.5 w-3.5 text-fg-subtle" aria-hidden="true" /> They will ask next</p>
              <ol className="list-decimal space-y-1.5 pl-4 text-[13px] leading-relaxed text-fg-muted marker:text-fg-subtle">
                {critique.followUps.map((q, i) => <li key={i}>{q}</li>)}
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
