"use client";

import { useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Shuffle, X } from "lucide-react";
import { Badge, Button, Card, EmptyState, PageHeader } from "@/components/ui";
import { fieldClass, LoadingPractice, PracticeColumn, showFeedback, shuffled } from "@/components/practice/session";
import { setCheck } from "@/components/practice/daily";
import { DEBUG_DRILLS } from "@/data/debug-drills";
import type { DebugDrill } from "@/data/types";
import { progressActions, useHydrated } from "@/lib/progress";
import { cn, localDateKey, titleize } from "@/lib/utils";

const languages = { python: "Python", javascript: "JavaScript", java: "Java", cpp: "C++" };
const categories = [...new Set(DEBUG_DRILLS.map(d => d.category))];
const emptyFilters = { language: "", difficulty: "", category: "" };

function matching(filters: typeof emptyFilters) {
  return DEBUG_DRILLS.filter(drill =>
    (!filters.language || drill.language === filters.language) &&
    (!filters.difficulty || drill.difficulty === filters.difficulty) &&
    (!filters.category || drill.category === filters.category)
  );
}

export default function DebugDrills() {
  const hydrated = useHydrated();
  return (
    <PracticeColumn>
      <PageHeader eyebrow="Code comprehension" title="Debug drills" className="pb-7"
        description="Select every line that needs to change. Then compare your fix with the solution. Everything runs locally." />
      {!hydrated ? <LoadingPractice /> : DEBUG_DRILLS.length ? <Browser /> : <EmptyState title="No drills available" />}
    </PracticeColumn>
  );
}

function Browser() {
  const [filters, setFilters] = useState(emptyFilters);
  const [random, setRandom] = useState(false);
  const [pool, setPool] = useState(DEBUG_DRILLS);
  // Start everyone on the same drill for their local calendar day.
  const [index, setIndex] = useState(() => Math.floor(Date.parse(localDateKey()) / 86400000) % pool.length);
  const drill = pool[index];
  const navigation = useRef<HTMLDivElement>(null);

  function filter(patch: Partial<typeof emptyFilters>, shuffle = random) {
    const next = { ...filters, ...patch };
    const matches = matching(next);
    setFilters(next);
    setRandom(shuffle);
    setPool(shuffle ? shuffled(matches) : matches);
    setIndex(0);
  }

  function move(direction: 1 | -1) {
    setIndex((index + direction + pool.length) % pool.length);
    navigation.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 text-sm">
        <label className="min-w-0">Language
          <select className={fieldClass} value={filters.language} onChange={e => filter({ language: e.target.value })}>
            <option value="">All languages</option>
            {Object.entries(languages).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="min-w-0">Difficulty
          <select className={fieldClass} value={filters.difficulty} onChange={e => filter({ difficulty: e.target.value })}>
            <option value="">All levels</option>
            {["easy", "medium", "hard"].map(d => <option key={d} value={d}>{titleize(d)}</option>)}
          </select>
        </label>
      </div>
      <div role="group" aria-label="Bug category" className="flex flex-wrap gap-1.5">
        {["", ...categories].map(id => (
          <Button key={id} size="sm" variant={filters.category === id ? "primary" : "secondary"}
            aria-pressed={filters.category === id} onClick={() => filter({ category: id })}>
            {!id ? "All bugs" : id === "ai-hallucination" ? "AI hallucination" : id[0].toUpperCase() + id.slice(1).replaceAll("-", " ")}
          </Button>
        ))}
      </div>
      {drill ? (
        <>
          <div ref={navigation} className="flex flex-wrap items-center justify-between gap-1 border-t border-line pt-4">
            <span className="font-mono text-xs text-fg-muted">Drill {index + 1} / {pool.length}</span>
            <div className="flex items-center gap-1">
              <Button variant={random ? "secondary" : "ghost"} size="sm" disabled={pool.length < 2 && !random}
                aria-pressed={random} onClick={() => filter({}, !random)}>
                <Shuffle size={15} /> {random ? "Random on" : "Random"}
              </Button>
              <Button size="sm" variant="secondary" disabled={pool.length < 2} aria-label="Previous drill" onClick={() => move(-1)}><ChevronLeft size={16} /></Button>
              <Button size="sm" variant="secondary" disabled={pool.length < 2} aria-label="Next drill" onClick={() => move(1)}><ChevronRight size={16} /></Button>
            </div>
          </div>
          <Drill key={drill.id} drill={drill} next={pool.length > 1 ? () => move(1) : undefined} />
        </>
      ) : (
        <EmptyState title="No drills match these filters" action={<Button variant="secondary" onClick={() => filter(emptyFilters)}>Clear filters</Button>} />
      )}
    </div>
  );
}

function Drill({ drill, next }: { drill: DebugDrill; next?: () => void }) {
  const [selected, setSelected] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const { bugLines } = drill;
  const correct = bugLines.length === selected.length && bugLines.every(n => selected.includes(n));

  function check() {
    if (checked || !selected.length) return;
    setChecked(true);
    setCheck("debug", true);
    progressActions.logActivity();
  }

  return (
    <Card>
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Badge>{languages[drill.language]}</Badge>
          <Badge tone="outline">{titleize(drill.difficulty)}</Badge>
        </div>
        {drill.category === "ai-hallucination" && (
          <p className="rounded-md bg-accent-soft p-3 text-sm">This code was &apos;written by an AI assistant&apos;. Your job is to catch what it got wrong.</p>
        )}
        <h2 aria-live="polite" className="text-lg font-semibold tracking-[-0.02em]">{drill.intent}</h2>
      </div>
      <div role="group" aria-label="Select faulty lines" className="border-y border-line bg-bg-subtle py-3">
        {drill.code.split("\n").map((line, i) => {
          const number = i + 1;
          const active = selected.includes(number);
          const bug = checked && bugLines.includes(number);
          const wrong = checked && active && !bug;
          return (
            <button key={number} type="button" aria-pressed={active} disabled={checked}
              onClick={() => setSelected(active ? selected.filter(n => n !== number) : [...selected, number])}
              className={cn(
                "flex min-h-8 w-full items-start gap-2 px-2 py-1.5 text-left font-mono text-xs leading-5 sm:gap-3 sm:px-4 sm:text-[13px]",
                !checked && (active ? "bg-accent-soft" : "hover:bg-surface-2"),
                bug && "bg-success-soft text-success",
                wrong && "bg-danger-soft text-danger",
              )}>
              <span className="w-6 shrink-0 select-none text-right text-fg-muted"><span className="sr-only">Line </span>{number}</span>
              <span className="flex w-4 shrink-0 items-center pt-0.5">
                {wrong ? <X size={15} /> : active || bug ? <Check className={cn(!checked && "text-accent")} size={15} /> : null}
              </span>
              <code className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{line}</code>
              {bug && <span className="sr-only">Faulty line</span>}
              {wrong && <span className="sr-only">Incorrect selection</span>}
            </button>
          );
        })}
      </div>
      <div className="space-y-5 p-5 sm:p-6">
        <label className="block text-sm">Your fix <span className="text-fg-muted">(optional)</span>
          <textarea rows={3} spellCheck={false} readOnly={checked} className={cn(fieldClass, "font-mono text-sm")} />
        </label>
        {!checked ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-fg-muted" role="status">{selected.length} {selected.length === 1 ? "line" : "lines"} selected</span>
            <Button onClick={check} disabled={!selected.length}>Check</Button>
          </div>
        ) : (
          <div ref={showFeedback} className="animate-fade-in space-y-4">
            <div role="status" className="space-y-3">
              <Badge tone={correct ? "success" : "danger"}>{correct ? "Correct selection" : "Incorrect selection"}</Badge>
              <h3 className="text-lg font-semibold tracking-[-0.02em]">{drill.title}</h3>
              <p className="text-sm font-medium">Faulty {bugLines.length === 1 ? "line" : "lines"} · {bugLines.join(", ")}</p>
              <p className="text-[15px] leading-relaxed text-fg-muted">{drill.explanation}</p>
            </div>
            <h3 className="text-sm font-semibold tracking-[-0.02em]">Suggested fix</h3>
            <pre className="whitespace-pre-wrap rounded-md bg-success-soft p-4 text-[13px] leading-relaxed text-success [overflow-wrap:anywhere]"><code>{drill.fix}</code></pre>
            {next && <Button onClick={next}>Next drill <ChevronRight size={16} /></Button>}
          </div>
        )}
      </div>
    </Card>
  );
}
