"use client";

import { useMemo, useState } from "react";
import { ArrowRight, BookmarkPlus, Check, Trash2 } from "lucide-react";
import { BEHAVIORAL_QUESTIONS } from "@/data/behavioral";
import { AIError, postJSON, useAIStatus } from "@/lib/ai/client";
import { useLocalJSON } from "@/lib/use-local";
import { progressActions } from "@/lib/progress";
import { Badge, Button, Card, Eyebrow } from "@/components/ui";
import { cn, titleize } from "@/lib/utils";
import { AIErrorNote, AIUnavailable, Thinking } from "./AINotice";
import ChatMarkdown from "./ChatMarkdown";

interface Coaching {
  score: number;
  summary: string;
  star: { situation: string; task: string; action: string; result: string };
  ownership: string;
  metrics: string;
  buzzwords: string[];
  probes: string[];
  outline: string;
  fitsQuestions: string[];
}

type SavedStory = { id: string; title: string; questionId?: string; competency?: string; draft: string; score?: number; updated: number };

const KEY = "forge-stories";
const SCORE_LABEL = ["", "Would hurt you", "Weak", "Solid", "Memorable"];

const EMPTY_STORIES: SavedStory[] = [];

function isStoryList(value: unknown): value is SavedStory[] {
  return Array.isArray(value) && value.every(s => s && typeof s.id === "string" &&
    typeof s.title === "string" && typeof s.draft === "string" &&
    (s.competency === undefined || typeof s.competency === "string"));
}

const PLACEHOLDER = `Situation: Our checkout service started timing out during a sale…
Task: I owned the payments integration and had to…
Action: I profiled…, proposed…, convinced…, rolled out…
Result: p99 dropped from … to …, and we…`;

export default function StoryBuilder() {
  const configured = useAIStatus();
  const competencies = useMemo(() => Array.from(new Set(BEHAVIORAL_QUESTIONS.map((q) => q.competency))), []);
  const [competency, setCompetency] = useState<string>(competencies[0] ?? "");
  const [questionId, setQuestionId] = useState<string>("");
  const [draft, setDraft] = useState("");
  const [level, setLevel] = useState("mid-level");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AIError | null>(null);
  const [result, setResult] = useState<Coaching | null>(null);
  const [stored, setStories] = useLocalJSON(KEY, EMPTY_STORIES);
  const stories = isStoryList(stored) ? stored : EMPTY_STORIES;
  const [activeStory, setActiveStory] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const question = BEHAVIORAL_QUESTIONS.find((q) => q.id === questionId);
  const visibleQs = BEHAVIORAL_QUESTIONS.filter((q) => q.competency === competency);
  const covered = new Set(stories.map((s) => s.competency).filter(Boolean));

  const persist = async (update: (prev: SavedStory[]) => SavedStory[]) => {
    const write = () => {
      const current: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      return isStoryList(current) && setStories(update(current));
    };
    try {
      const success = navigator.locks ? await navigator.locks.request(KEY, write) : write();
      if (success) {
        setError(null);
        return true;
      }
    } catch {
      // Leave the original story bank intact if it cannot be read.
    }
    setError(new AIError("storage", "Could not update the story bank. Copy your draft before leaving this page."));
    return false;
  };

  const save = async (score?: number) => {
    const id = activeStory ?? crypto.randomUUID();
    const title = draft.trim().split("\n")[0].replace(/^situation:\s*/i, "").slice(0, 70) || "Untitled story";
    const story: SavedStory = { id, title, questionId: questionId || undefined, competency: question?.competency, draft, score, updated: Date.now() };
    if (!await persist((prev) => [story, ...prev.filter((s) => s.id !== id)])) return;
    setActiveStory(id);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const coach = async () => {
    const submittedId = activeStory;
    const submittedDraft = draft;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await postJSON<Coaching>("/api/ai/story", { draft, question: question?.question ?? "", level });
      setResult(r);
      progressActions.logActivity();
      // Attach the score only to the story that was coached, and only if it still exists unchanged.
      if (submittedId) {
        await persist((prev) => prev.map((s) => (s.id === submittedId && s.draft === submittedDraft ? { ...s, score: r.score, updated: Date.now() } : s)));
      }
      requestAnimationFrame(() => document.getElementById("story-result")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setError(e instanceof AIError ? e : new AIError("error", "Coaching failed."));
    } finally {
      setLoading(false);
    }
  };

  const openStory = (s: SavedStory) => {
    setActiveStory(s.id);
    setDraft(s.draft);
    setQuestionId(s.questionId ?? "");
    if (s.competency) setCompetency(s.competency);
    setResult(null);
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-8">
        {configured === false && <AIUnavailable />}

        <section>
          <h2 className="mb-3 text-sm font-medium text-fg">1. Pick a question</h2>
          <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Competency">
            {competencies.map((c) => (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={competency === c}
                onClick={() => setCompetency(c)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] transition-colors",
                  competency === c ? "border-fg bg-surface text-fg" : "border-line text-fg-muted hover:text-fg",
                )}
              >
                {covered.has(c) && <Check className="h-3 w-3 text-success" aria-label="You have a story" />}
                {titleize(c)}
              </button>
            ))}
          </div>
          <div className="grid gap-2">
            {visibleQs.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setQuestionId(q.id === questionId ? "" : q.id)}
                aria-pressed={q.id === questionId}
                className={cn(
                  "rounded-lg border px-3.5 py-2.5 text-left text-[13.5px] leading-relaxed transition-colors",
                  q.id === questionId ? "border-fg bg-surface text-fg" : "border-line text-fg-muted hover:border-line-strong hover:text-fg",
                )}
              >
                {q.question}
                {q.id === questionId && <span className="mt-1.5 block text-xs text-fg-subtle">What they&apos;re probing: {q.probing}</span>}
              </button>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-fg">2. Write your real story, rough is fine</h2>
            <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Target level" className="h-8 rounded-md border border-line bg-surface px-2 text-[13px] text-fg">
              <option value="new-grad">New grad</option>
              <option value="mid-level">Mid-level</option>
              <option value="senior">Senior</option>
              <option value="staff">Staff</option>
            </select>
          </div>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={11}
            maxLength={6000}
            aria-label="Your story draft"
            placeholder={PLACEHOLDER}
            className="w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-3 text-[14.5px] leading-relaxed text-fg outline-none placeholder:text-fg-subtle focus:border-fg-subtle"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={coach} disabled={loading || draft.trim().length < 40 || configured === false}>
              {loading ? "Coaching…" : <>Coach my story <ArrowRight className="h-4 w-4" /></>}
            </Button>
            <Button variant="secondary" onClick={() => save(result?.score)} disabled={draft.trim().length < 10}>
              {saved ? <><Check className="h-4 w-4" /> Saved</> : <><BookmarkPlus className="h-4 w-4" /> Save to story bank</>}
            </Button>
            <p className="text-[12.5px] text-fg-subtle">The coach never invents facts. Gaps are marked [fill in].</p>
          </div>
        </section>

        {error && <AIErrorNote error={error} />}
        {loading && <Card className="flex justify-center p-8"><Thinking label="Reading it like a bar-raiser" /></Card>}

        {result && (
          <section id="story-result" className="scroll-mt-20 space-y-4 animate-fade-up">
            <Card className="p-6">
              <div className="mb-2 flex items-center gap-3">
                <Eyebrow>Verdict</Eyebrow>
                <div className="flex gap-1" aria-label={`${result.score} out of 4`}>
                  {[1, 2, 3, 4].map((i) => <span key={i} className={cn("h-1.5 w-6 rounded-full", i <= result.score ? (result.score >= 3 ? "bg-success" : "bg-accent") : "bg-surface-2")} />)}
                </div>
                <Badge tone={result.score >= 3 ? "success" : "accent"}>{SCORE_LABEL[result.score] ?? ""}</Badge>
              </div>
              <p className="text-[15px] leading-relaxed text-fg-muted">{result.summary}</p>
            </Card>

            <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
              {(["situation", "task", "action", "result"] as const).map((k) => (
                <div key={k} className="bg-surface p-4">
                  <p className="mb-1 font-mono text-[11px] uppercase tracking-wider text-fg-subtle">{k}</p>
                  <p className="text-[13px] leading-relaxed text-fg-muted">{result.star[k]}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Card className="p-4"><h3 className="mb-2 text-sm font-medium text-fg">Ownership</h3><p className="text-[13.5px] leading-relaxed text-fg-muted">{result.ownership}</p></Card>
              <Card className="p-4"><h3 className="mb-2 text-sm font-medium text-fg">Measurable impact</h3><p className="text-[13.5px] leading-relaxed text-fg-muted">{result.metrics}</p></Card>
            </div>

            {result.buzzwords.length > 0 && (
              <Card className="p-4">
                <h3 className="mb-2 text-sm font-medium text-fg">Vague phrases to replace</h3>
                <ul className="list-disc space-y-1.5 pl-5 text-[13.5px] text-fg-muted">{result.buzzwords.map((b, i) => <li key={i}>{b}</li>)}</ul>
              </Card>
            )}

            <Card className="p-4">
              <h3 className="mb-2 text-sm font-medium text-fg">They will push on</h3>
              <ul className="list-disc space-y-1.5 pl-5 text-[13.5px] text-fg-muted">{result.probes.map((b, i) => <li key={i}>{b}</li>)}</ul>
            </Card>

            <Card className="p-5">
              <h3 className="mb-3 text-sm font-medium text-fg">Tightened outline</h3>
              <ChatMarkdown text={result.outline} />
            </Card>

            {result.fitsQuestions.length > 0 && (
              <p className="text-[13px] text-fg-muted"><span className="text-fg-subtle">This story also answers: </span>{result.fitsQuestions.join(" · ")}</p>
            )}
          </section>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <Card className="p-4">
          <Eyebrow className="mb-3">Coverage</Eyebrow>
          <p className="mb-3 text-[13px] text-fg-muted">Aim for one strong story per competency. Most questions are variations.</p>
          <ul className="grid grid-cols-2 gap-1.5">
            {competencies.map((c) => (
              <li key={c} className={cn("flex items-center gap-1.5 text-[12.5px]", covered.has(c) ? "text-fg" : "text-fg-subtle")}>
                <span className={cn("h-1.5 w-1.5 rounded-full", covered.has(c) ? "bg-success" : "bg-line-strong")} />
                {titleize(c)}
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-4">
          <Eyebrow className="mb-3">Story bank</Eyebrow>
          {stories.length === 0 ? (
            <p className="text-[13px] text-fg-subtle">Saved stories live in this browser.</p>
          ) : (
            <ul className="space-y-1">
              {stories.map((s) => (
                <li key={s.id} className={cn("group flex items-center gap-2 rounded-md px-2 py-1.5", activeStory === s.id && "bg-surface-2")}>
                  <button type="button" onClick={() => openStory(s)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[13px] text-fg">{s.title}</span>
                    <span className="block text-[11.5px] text-fg-subtle">{s.competency ? titleize(s.competency) : "General"}{s.score ? ` · ${SCORE_LABEL[s.score]}` : ""}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${s.title}`}
                    onClick={async () => {
                      if (await persist(prev => prev.filter(x => x.id !== s.id))) {
                        setActiveStory(current => current === s.id ? null : current);
                      }
                    }}
                    className="rounded p-1 text-fg-subtle opacity-0 hover:text-danger focus:opacity-100 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {activeStory && (
            <button type="button" onClick={() => { setActiveStory(null); setDraft(""); setResult(null); }} className="mt-3 text-[12.5px] text-fg-muted underline underline-offset-2 hover:text-fg">
              Start a new story
            </button>
          )}
        </Card>
      </aside>
    </div>
  );
}
