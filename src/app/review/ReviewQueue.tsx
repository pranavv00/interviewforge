"use client";

import { useState } from "react";
import { CalendarCheck } from "lucide-react";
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
  const queue = dueReviews(progress);
  const card = queue[0];
  const week = new Date();
  week.setDate(week.getDate() + 7);
  const upcoming = dueReviews(progress, localDateKey(week)).length - queue.length;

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
