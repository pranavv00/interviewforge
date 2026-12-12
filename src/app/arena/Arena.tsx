"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Binary, ChevronRight, Code2, Network, RotateCcw, Trophy } from "lucide-react";
import { Badge, Button, Card, EmptyState, Kbd, PageHeader } from "@/components/ui";
import { Choices, Countdown, PracticeColumn, showPrompt, shuffled, usePracticeKeys } from "@/components/practice/session";
import { ARENA_QUESTIONS, type Question } from "@/data/arena-questions";
import { progressActions, useHydrated } from "@/lib/progress";
import { cn } from "@/lib/utils";

const BEST_KEY = "forge-arena-best";
const LIMIT = 60_000;
const categories = [...new Set(ARENA_QUESTIONS.map(q => q.subCategory ?? q.category))];

function bestScores(): Record<string, number> {
  try {
    const parsed = JSON.parse(localStorage.getItem(BEST_KEY) ?? "{}");
    return Object.fromEntries(categories.filter(key => Number.isInteger(parsed?.[key])).map(key => [key, parsed[key]]));
  } catch {
    return {};
  }
}

function makeRound(category: string): Round {
  const questions = shuffled(ARENA_QUESTIONS.filter(q => (q.subCategory ?? q.category) === category))
    .slice(0, 15)
    .map(q => {
      const indices = shuffled(q.options.map((_, i) => i));
      return { ...q, options: indices.map(i => q.options[i]), answer: indices.indexOf(q.answer) };
    });
  return { category, questions, answers: [], started: performance.now(), remaining: LIMIT, feedback: false, finished: false };
}

type Round = {
  category: string;
  questions: Question[];
  answers: number[];
  started: number;
  remaining: number;
  feedback: boolean;
  finished: boolean;
};

function points(round: Round) {
  return 10 * round.answers.filter((a, i) => a === round.questions[i].answer).length;
}

export default function Arena() {
  const hydrated = useHydrated();
  const [round, setRound] = useState<Round | null>(null);
  const best = hydrated ? bestScores() : {};

  function start(category: string) {
    setRound(makeRound(category));
  }

  function finish(current: Round) {
    const scores = bestScores();
    scores[current.category] = Math.max(scores[current.category] ?? 0, points(current));
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify(scores));
    } catch {
      // Storage is optional. The round summary still works.
    }
    if (current.answers.length) progressActions.logActivity();
    setRound({ ...current, finished: true });
  }

  return (
    <PracticeColumn>
      <PageHeader
        eyebrow="Practice"
        title="Arena"
        description={!round && "Pick a category. You have 60 seconds for 15 questions, with 10 points for each correct answer. The clock pauses for feedback."}
        className="pb-7"
      />
      {!round ? (
        categories.length ? (
          <Card className="divide-y divide-line">
            {categories.map(category => {
              const Icon = category === "DSA" ? Binary : category === "System Design" ? Network : Code2;
              return (
                <button key={category} onClick={() => start(category)} className="flex w-full items-center gap-4 px-5 py-5 text-left transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-surface-2 sm:px-6">
                  <Icon className="text-fg-muted" size={20} />
                  <span className="flex-1 text-[15px] font-medium">
                    {Icon === Code2 && <span className="block font-mono text-xs text-fg-muted">Languages</span>}
                    {category}
                  </span>
                  {best[category] !== undefined && <Badge>Best {best[category]}</Badge>}
                  <ChevronRight className="text-fg-muted" size={17} />
                </button>
              );
            })}
          </Card>
        ) : <EmptyState title="No questions available" />
      ) : round.finished ? (
        <Results round={round} best={best[round.category]} retry={() => start(round.category)} reset={() => setRound(null)} />
      ) : (
        <QuestionCard round={round} update={setRound} finish={finish} />
      )}
    </PracticeColumn>
  );
}

function QuestionCard({ round, update, finish }: {
  round: Round;
  update: (round: Round) => void;
  finish: (round: Round) => void;
}) {
  const { questions, answers, feedback, remaining, started } = round;
  const index = answers.length - Number(feedback);
  const question = questions[index];
  const chosen = answers[index];

  function choose(option: number) {
    if (feedback) return;
    const left = remaining - (performance.now() - started);
    if (left <= 0) return finish(round);
    update({ ...round, remaining: left, answers: [...answers, option], feedback: true });
  }

  function next() {
    if (answers.length === questions.length) finish(round);
    else update({ ...round, started: performance.now(), feedback: false });
  }

  usePracticeKeys(feedback ? { next } : { choose });
  const advance = useEffectEvent(next);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => advance(), 1200);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  return (
    <Card className="p-5 sm:p-8">
      <div key={index} ref={showPrompt} className="flex items-center justify-between gap-2 text-sm">
        <Badge>{round.category}</Badge>
        <span className="font-mono text-xs text-fg-muted">{index + 1} / {questions.length} · {points(round)} pts</span>
      </div>
      <div className="my-5">
        {feedback ? (
          <p role="status" className={cn("text-xs", chosen === question.answer ? "text-success" : "text-danger")}>
            {chosen === question.answer ? "Correct · +10" : "Incorrect · " + question.options[question.answer]}
          </p>
        ) : <Countdown started={started} duration={remaining} budget={LIMIT} onExpire={() => finish(round)} />}
      </div>
      <h2 aria-live="polite" className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">{question.question}</h2>
      <Choices options={question.options} answer={question.answer} chosen={chosen} onChoose={choose} />
      <div className="mt-5 flex h-8 items-center justify-end text-sm text-fg-muted">
        {feedback ? <Button size="sm" variant="ghost" onClick={next}>Continue <Kbd>Enter</Kbd></Button>
          : <span>Answer with <Kbd>1</Kbd> – <Kbd>4</Kbd></span>}
      </div>
    </Card>
  );
}

function Results({ round, best, retry, reset }: { round: Round; best?: number; retry: () => void; reset: () => void }) {
  const { questions, answers, category } = round;
  return (
    <div ref={showPrompt} className="space-y-7">
      <Card className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge>{category}</Badge>
          {best !== undefined && <Badge tone="accent"><Trophy size={13} /> Best {best}</Badge>}
        </div>
        <h2 role="status" className="mt-5 text-3xl font-semibold tracking-[-0.03em]">{points(round)} points</h2>
        <p className="mt-2 text-sm text-fg-muted">
          {answers.length < questions.length ? "Time’s up." : "Round complete."} {points(round) / 10} correct out of {questions.length} · {questions.length - answers.length} unanswered
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button onClick={retry}><RotateCcw size={15} /> Try again</Button>
          <Button variant="secondary" onClick={reset}>Categories</Button>
        </div>
      </Card>
      <h2 className="text-xl font-semibold tracking-[-0.02em]">Answer review</h2>
      <ol className="divide-y divide-line">
        {questions.map((q, i) => (
          <li key={q.id} className="space-y-1.5 py-5 first:pt-0">
            <p className="mb-3 text-[15px] font-medium">{i + 1}. {q.question}</p>
            <p className={cn("text-sm", answers[i] === undefined ? "text-fg-muted" : answers[i] === q.answer ? "text-success" : "text-danger")}>
              Your answer · {q.options[answers[i]] ?? "Unanswered"}
            </p>
            <p className="text-sm">Correct answer · {q.options[q.answer]}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
