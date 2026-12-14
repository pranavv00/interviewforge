"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, Shuffle } from "lucide-react";
import { AIErrorNote, Thinking } from "@/components/ai/AINotice";
import { AIError, postJSON, useAIStatus } from "@/lib/ai/client";
import type { TwistResult } from "@/lib/ai/prompts-extra";
import { Badge, Button, ButtonLink, Card, EmptyState, Kbd, PageHeader, Progress } from "@/components/ui";
import { fieldClass, LoadingPractice, PracticeColumn, showFeedback, showPrompt, usePracticeKeys } from "@/components/practice/session";
import { LessonLink, PatternNotes } from "@/components/practice/PatternNotes";
import { PATTERNS } from "@/data/patterns";
import { dueReviews, previewInterval, progressActions, useHydrated, useProgress, type Rating, type ReviewCard } from "@/lib/progress";
import { localDateKey, titleize } from "@/lib/utils";

export type Lesson = { title: string; href: string; description: string; headings: string[] };

const ratings: Rating[] = ["again", "hard", "good", "easy"];

export const previewDays = previewInterval;

export default function ReviewQueue({ lessons }: { lessons: Record<string, Lesson> }) {
  const progress = useProgress();
  const hydrated = useHydrated();
  const [graded, setGraded] = useState<Rating[]>([]);
  const [today, setToday] = useState(() => localDateKey());
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      const now = new Date();
      setToday(localDateKey(now));
      const midnight = new Date(now).setHours(24, 0, 0, 0);
      timer = window.setTimeout(refresh, midnight - now.getTime());
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const queue = dueReviews(progress, today);
  const card = queue[0];
  const week = new Date(today + "T12:00:00");
  week.setDate(week.getDate() + 7);
  const end = localDateKey(week);
  const upcoming = Object.values(progress.reviews).filter(({ due }) => today < due && due <= end).length;

  function grade(rating: Rating) {
    progressActions.review(card.id, card.title, rating);
    setGraded(previous => [...previous, rating]);
  }

  return (
    <PracticeColumn>
      <PageHeader eyebrow="Spaced repetition" title="Review queue" className="pb-7" />
      {!hydrated ? <LoadingPractice /> : card ? (
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            <span className="shrink-0 font-mono text-xs text-fg-muted">Card {graded.length + 1} / {graded.length + queue.length}</span>
            <Progress value={100 * graded.length / (graded.length + queue.length)} />
          </div>
          <Recall key={card.id} card={card} lesson={lessons[card.id]} grade={grade} />
        </div>
      ) : (
        <div ref={showPrompt} className="space-y-5 text-center">
          {graded.length ? (
            <Card role="status" className="p-6 sm:p-8">
              <Badge tone="success">Session complete</Badge>
              <h2 className="mt-4 text-2xl font-semibold tracking-[-0.02em]">
                {graded.length} {graded.length === 1 ? "card" : "cards"} reviewed
              </h2>
              <dl className="my-7 grid grid-cols-4 divide-x divide-line">
                {ratings.map(rating => (
                  <div key={rating}>
                    <dt className="text-sm text-fg-muted">{titleize(rating)}</dt>
                    <dd className="mt-1 font-mono">{graded.filter(value => value === rating).length}</dd>
                  </div>
                ))}
              </dl>
              <ButtonLink href="/dashboard">Back to today</ButtonLink>
            </Card>
          ) : (
            <EmptyState icon={<CalendarCheck />} title="Nothing due." description="Complete a topic or miss a pattern and it shows up here."
              action={<ButtonLink href="/patterns">Spot the pattern</ButtonLink>} />
          )}
          <p className="text-sm text-fg-muted">{upcoming} {upcoming === 1 ? "review" : "reviews"} in the next 7 days</p>
        </div>
      )}
    </PracticeColumn>
  );
}

function Recall({ card, lesson, grade }: { card: ReviewCard; lesson?: Lesson; grade: (rating: Rating) => void }) {
  const [revealed, setRevealed] = useState(false);
  const isPattern = card.id.startsWith("pattern:");
  const pattern = isPattern ? PATTERNS.find(p => p.id === card.id.slice(8)) : undefined;
  const reveal = () => setRevealed(true);
  usePracticeKeys(revealed ? { choose: i => grade(ratings[i]) } : { reveal });

  return (
    <Card className="space-y-5 p-5 sm:p-8">
      <Badge>{isPattern ? "Pattern" : "Lesson"}</Badge>
      <h2 ref={showPrompt} aria-live="polite" className="text-2xl font-semibold tracking-[-0.02em]">{pattern?.name ?? lesson?.title ?? card.title}</h2>
      <p className="text-[15px] leading-relaxed text-fg-muted">
        {isPattern
          ? "Which cues would make you choose this pattern? Recall its signal and typical complexity."
          : "Recall: explain the core idea, when to use it, and its complexity, out loud or in the box."}
      </p>
      <label className="block text-sm">
        Your answer <span className="text-fg-muted">(optional)</span>
        <textarea className={fieldClass} rows={3} />
      </label>
      {!isPattern && lesson && <Twist topicPath={card.id} />}
      {!revealed ? (
        <Button onClick={reveal} aria-keyshortcuts="Space" aria-expanded={false}>Reveal notes <Kbd>Space</Kbd></Button>
      ) : (
        <div ref={showFeedback} className="animate-fade-in space-y-6 border-t border-line pt-5">
          {pattern ? <PatternNotes pattern={pattern} /> : lesson ? (
            <div className="space-y-4 text-sm leading-relaxed">
              <p>{lesson.description}</p>
              {lesson.headings.length > 0 && <ul className="list-disc space-y-1 pl-5 text-fg-muted">
                {lesson.headings.map((heading, i) => <li key={i}>{heading}</li>)}
              </ul>}
              <LessonLink href={lesson.href} />
            </div>
          ) : <p className="text-sm text-fg-muted">These notes are no longer available. Rate what you recalled.</p>}
          <fieldset className="min-w-0">
            <legend className="mb-3 text-sm font-medium">How well did you remember?</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ratings.map((rating, i) => {
                const days = previewDays(card, rating);
                return (
                  <Button key={rating} variant="secondary" className="h-auto flex-col gap-1 py-3" aria-keyshortcuts={String(i + 1)} onClick={() => grade(rating)}>
                    <span>{titleize(rating)} <Kbd>{i + 1}</Kbd></span>
                    <span className="text-xs text-fg-muted">{days} {days === 1 ? "day" : "days"}</span>
                  </Button>
                );
              })}
            </div>
          </fieldset>
        </div>
      )}
    </Card>
  );
}

function Twist({ topicPath }: { topicPath: string }) {
  const configured = useAIStatus();
  const [result, setResult] = useState<TwistResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AIError | null>(null);
  const [answer, setAnswer] = useState("");
  const [show, setShow] = useState(false);

  async function getTwist() {
    setBusy(true);
    setError(null);
    try {
      setResult(await postJSON<TwistResult>("/api/ai/twist", { topicPath }));
    } catch (err) {
      setError(err instanceof AIError ? err : new AIError("network", "Couldn’t load a twist. Try again or continue your review."));
    } finally {
      setBusy(false);
    }
  }

  if (!configured && !result) return null;
  if (!result) return (
    <div className="space-y-3">
      <Button variant="secondary" size="sm" disabled={busy} onClick={getTwist}>
        {busy ? <Thinking label="Changing one constraint" /> : <><Shuffle aria-hidden size={14} /> Get a twist</>}
      </Button>
      {error && <AIErrorNote error={error} />}
    </div>
  );

  return (
    <section ref={showFeedback} className="animate-fade-in space-y-3 rounded-lg border border-line bg-bg-subtle p-4 text-sm leading-relaxed">
      <h3 className="flex items-center gap-2 font-semibold tracking-[-0.02em]">
        <Shuffle aria-hidden className="size-4 text-accent" /> One constraint changes
      </h3>
      <p role="status">{result.twist}</p>
      <details className="text-fg-muted">
        <summary className="cursor-pointer hover:text-fg">Hint</summary>
        <p className="mt-2">{result.hint}</p>
      </details>
      <label className="block">How would you adapt?
        <textarea rows={3} value={answer} onChange={e => setAnswer(e.target.value)} className={fieldClass} />
      </label>
      <Button variant="secondary" size="sm" aria-expanded={show} onClick={() => setShow(!show)} disabled={!answer.trim() && !show}>
        {show ? "Hide model answer" : "Show model answer"}
      </Button>
      {show && <p ref={showFeedback} role="status" className="border-t border-line pt-3 text-fg-muted">{result.modelAnswer}</p>}
    </section>
  );
}
