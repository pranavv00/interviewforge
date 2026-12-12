"use client";

import { useState } from "react";
import { ArrowRight, BookOpen, RotateCcw } from "lucide-react";
import { Badge, Button, ButtonLink, Card, EmptyState, Kbd, PageHeader } from "@/components/ui";
import { Choices, Countdown, fieldClass, PracticeColumn, showFeedback, showPrompt, shuffled, usePracticeKeys } from "@/components/practice/session";
import { setCheck } from "@/components/practice/daily";
import { PatternNotes } from "@/components/practice/PatternNotes";
import { PATTERNS } from "@/data/patterns";
import { PATTERN_PROBLEMS } from "@/data/pattern-problems";
import type { Pattern, PatternProblem } from "@/data/types";
import { progressActions, useHydrated, useProgress } from "@/lib/progress";
import { titleize } from "@/lib/utils";

const byId = new Map(PATTERNS.map(pattern => [pattern.id, pattern]));
const problems = PATTERN_PROBLEMS.filter(problem => byId.has(problem.pattern));
const limit = 10;
type Question = { problem: PatternProblem; pattern: Pattern; options: Pattern[]; answer: number };
type Attempt = { pattern: Pattern; correct: boolean; seconds: number; chosen: number };

function buildRound(pool: PatternProblem[], focus?: string) {
  const preferred = shuffled(pool.filter(p => p.pattern === focus));
  const rest = shuffled(pool.filter(p => p.pattern !== focus));
  const questions = shuffled([...preferred, ...rest].slice(0, limit)).map(problem => {
    const pattern = byId.get(problem.pattern)!;
    const ids = new Set([pattern.id, ...problem.decoys.filter(id => byId.has(id)), ...shuffled([...byId.keys()])]);
    const options = shuffled([...ids].slice(0, 4).map(id => byId.get(id)!));
    return { problem, pattern, options, answer: options.indexOf(pattern) };
  });
  return { questions, started: performance.now() };
}

export default function PatternTrainer({ focus }: { focus?: string }) {
  const [difficulty, setDifficulty] = useState("");
  const [library, setLibrary] = useState(false);
  const [round, setRound] = useState<{ questions: Question[]; started: number }>();
  const pool = problems.filter(p => !difficulty || p.difficulty === difficulty);
  const target = focus && byId.get(focus);
  const count = Math.min(limit, pool.length);

  function start() {
    setRound(buildRound(pool, focus));
  }

  return (
    <PracticeColumn>
      <PageHeader
        eyebrow="Pattern trainer"
        title="Spot the pattern"
        description={!round && "Read the prompt and pick the best approach. Look for the clues that rule out the alternatives."}
        className="pb-7"
      />
      {round ? (
        <Round key={round.started} initial={round} restart={start} leave={() => setRound(undefined)} />
      ) : (
        <>
          <div className="mb-6 flex gap-2">
            <Button variant={!library ? "secondary" : "ghost"} aria-pressed={!library} onClick={() => setLibrary(false)}>Practice</Button>
            <Button variant={library ? "secondary" : "ghost"} aria-pressed={library} onClick={() => setLibrary(true)}>
              <BookOpen size={15} /> Pattern library
            </Button>
          </div>
          {library ? <Library patterns={PATTERNS} /> : byId.size < 4 || !problems.length ? (
            <EmptyState title="No problems available" />
          ) : (
            <Card className="space-y-6 p-5 sm:p-8">
              <div className="space-y-2">
                <h2 className="text-xl font-semibold tracking-[-0.02em]">{count} {count === 1 ? "problem" : "problems"} · 30 seconds each</h2>
                <p className="text-sm leading-relaxed text-fg-muted">Take longer if you need it. Your time is recorded, and missed patterns enter your review queue.</p>
              </div>
              {target && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-bg-subtle p-3 text-sm">
                  <span>Focus · {target.name}</span>
                  <ButtonLink size="sm" variant="ghost" href="/patterns">Clear focus</ButtonLink>
                  {!pool.some(p => p.pattern === focus) && <p className="w-full text-fg-muted">No matches at this difficulty. This round will mix other patterns.</p>}
                </div>
              )}
              <label className="block text-sm">Difficulty
                <select value={difficulty} onChange={e => setDifficulty(e.target.value)} className={fieldClass}>
                  <option value="">All difficulties</option>
                  {["easy", "medium", "hard"].map(d => <option value={d} key={d}>{titleize(d)}</option>)}
                </select>
              </label>
              {count ? <Button className="w-full" onClick={start}>Start round <ArrowRight size={16} /></Button>
                : <p role="status" className="text-sm text-fg-muted">Choose another difficulty to start a round.</p>}
            </Card>
          )}
        </>
      )}
    </PracticeColumn>
  );
}

function Round({ initial, restart, leave }: {
  initial: { questions: Question[]; started: number };
  restart: () => void;
  leave: () => void;
}) {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [started, setStarted] = useState(initial.started);
  const [index, setIndex] = useState(0);
  const question = initial.questions[index];
  const attempt = attempts[index];
  const last = index === initial.questions.length - 1;

  function choose(chosen: number) {
    if (!question || attempt) return;
    const { pattern, answer } = question;
    const correct = chosen === answer;
    const seconds = (performance.now() - started) / 1000;
    setAttempts([...attempts, { pattern, correct, seconds, chosen }]);
    progressActions.recordPatternAttempt(pattern.id, pattern.name, correct);
    if (last) setCheck("patterns", true);
  }

  function next() {
    setIndex(index + 1);
    setStarted(performance.now());
  }

  usePracticeKeys(!question ? {} : attempt ? { next } : { choose });
  if (!question) return <Summary attempts={attempts} restart={restart} leave={leave} />;
  const { problem, options, answer, pattern } = question;
  return (
    <Card className="p-5 sm:p-8">
      <div key={index} ref={showPrompt} className="mb-5 flex items-center justify-between">
        <Badge>{titleize(problem.difficulty)}</Badge>
        <span className="font-mono text-xs text-fg-muted">Problem {index + 1} / {initial.questions.length}</span>
      </div>
      {!attempt && <Countdown started={started} duration={30000} budget={30000} />}
      <h2 aria-live="polite" className="mb-2 mt-5 text-xl font-semibold tracking-[-0.02em]">{problem.title}</h2>
      <p className="text-[15px] leading-relaxed text-fg-muted">{problem.prompt}</p>
      <Choices options={options.map(p => p.name)} answer={answer} chosen={attempt?.chosen} onChoose={choose} />
      {attempt && (
        <div ref={showFeedback} className="mt-6 animate-fade-in space-y-5 border-t border-line pt-5">
          <div role="status" className="space-y-3">
            <Badge tone={attempt.correct ? "success" : "danger"}>{attempt.correct ? "Correct" : "Incorrect"} · {attempt.seconds.toFixed(1)}s</Badge>
            <h3 className="text-lg font-semibold tracking-[-0.02em]">{pattern.name}</h3>
            <p className="text-[15px] leading-relaxed">{problem.why}</p>
          </div>
          <PatternNotes pattern={pattern} />
          <Button className="w-full" onClick={next}>{last ? "See results" : "Next problem"} <Kbd>Enter</Kbd></Button>
        </div>
      )}
    </Card>
  );
}

function Summary({ attempts, restart, leave }: { attempts: Attempt[]; restart: () => void; leave: () => void }) {
  const [review, setReview] = useState(false);
  const unique = [...new Set(attempts.map(a => a.pattern))];
  const missed = unique.filter(p => attempts.some(a => a.pattern === p && !a.correct));
  const avg = attempts.reduce((sum, a) => sum + a.seconds, 0) / attempts.length;
  return (
    <div ref={showPrompt} className="space-y-6">
      <Card className="space-y-5 p-5 sm:p-8">
        <h2 role="status" className="text-2xl font-semibold tracking-[-0.02em]">
          {attempts.filter(a => a.correct).length} / {attempts.length} correct
        </h2>
        <p className="text-sm text-fg-muted">{avg.toFixed(1)} seconds per problem on average</p>
        <dl className="divide-y divide-line">
          {unique.map(pattern => {
            const rows = attempts.filter(a => a.pattern === pattern);
            return (
              <div key={pattern.id} className="flex justify-between gap-2 py-3 text-sm">
                <dt>{pattern.name}</dt>
                <dd className="shrink-0 font-mono text-fg-muted">{rows.filter(a => a.correct).length} / {rows.length}</dd>
              </div>
            );
          })}
        </dl>
        <div className="flex flex-wrap gap-2">
          {missed.length > 0 && <Button aria-expanded={review} onClick={() => setReview(!review)}>{review ? "Hide notes" : "Review missed patterns"}</Button>}
          <Button variant="secondary" onClick={restart}><RotateCcw size={15} /> New round</Button>
          <Button variant="ghost" onClick={leave}>Change settings</Button>
        </div>
      </Card>
      {review && <Library patterns={missed} />}
    </div>
  );
}

function Library({ patterns }: { patterns: Pattern[] }) {
  const { patternStats } = useProgress();
  const hydrated = useHydrated();
  if (!patterns.length) return <EmptyState title="No patterns available" />;
  return (
    <div className="space-y-4">
      {patterns.map(pattern => {
        const stats = patternStats[pattern.id];
        return (
          <Card key={pattern.id} className="space-y-4 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold tracking-[-0.02em]">{pattern.name}</h2>
              {hydrated && <Badge>{stats?.total ? Math.round(100 * stats.right / stats.total) + "% correct · " + stats.total + (stats.total === 1 ? " attempt" : " attempts") : "Untried"}</Badge>}
            </div>
            <PatternNotes pattern={pattern} />
          </Card>
        );
      })}
    </div>
  );
}
