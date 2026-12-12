"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Badge, Button, EmptyState } from "@/components/ui";
import { localPreference } from "@/components/start/localPreference";
import { READINGS, type Reading } from "@/data/reading-list";
import { cn, titleize } from "@/lib/utils";

const topics = ["All", ...new Set(READINGS.flatMap((reading) => reading.topics))];
const levels = ["All", "Beginner", "Intermediate", "Advanced"];
const kinds: Record<Reading["kind"], string> = {
  "engineering-blog": "Engineering blog",
  book: "Book",
  essay: "Essay",
  guide: "Guide",
  paper: "Paper",
};

const marks = localPreference("forge-reading-done");

function readIds(raw: string) {
  try {
    const saved: unknown = JSON.parse(raw || "[]");
    return new Set(READINGS.filter(({ id }) => Array.isArray(saved) && saved.includes(id)).map(({ id }) => id));
  } catch {
    return new Set<string>();
  }
}

function Filters({ label, options, value, onChange }: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="grid gap-1.5 sm:grid-cols-[3rem_1fr]">
      <span className="pt-2 font-mono text-xs text-fg-muted">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <Button
            key={option}
            size="sm"
            variant={option === value ? "primary" : "secondary"}
            aria-pressed={option === value}
            onClick={() => onChange(option)}
            className="px-2.5"
          >
            {option}
          </Button>
        ))}
      </div>
    </div>
  );
}

export default function Classics({ lessonTitles }: { lessonTitles: Record<string, string> }) {
  const [topic, setTopic] = useState("All");
  const [level, setLevel] = useState("All");
  const { value, temporary } = marks.useValue();
  const done = readIds(value);
  const matches = READINGS.filter((item) =>
    (topic === "All" || item.topics.includes(topic)) &&
    (level === "All" || item.level === level.toLowerCase())
  );

  function mark(id: string, checked: boolean) {
    const next = new Set(done);
    if (checked) next.add(id);
    else next.delete(id);
    marks.write(JSON.stringify([...next]));
  }

  return (
    <section id="classics" aria-labelledby="classics-title" className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="classics-title" className="text-xl font-semibold tracking-[-0.02em]">Curated classics</h2>
        <span className="font-mono text-xs text-fg-muted">{done.size} of {READINGS.length} read</span>
      </div>
      {temporary && <p role="status" className="mt-2 text-sm text-warn">Storage unavailable. Marks will reset on reload.</p>}
      <div className="my-5 space-y-3">
        <Filters label="Topic" options={topics} value={topic} onChange={setTopic} />
        <Filters label="Level" options={levels} value={level} onChange={setLevel} />
      </div>
      <p role="status" className="mb-3 text-xs leading-relaxed text-fg-muted">
        {matches.length} {matches.length === 1 ? "pick" : "picks"} · Times estimate one sitting. For books and collections, start with the suggested section.
      </p>
      {matches.length === 0 ? (
        <EmptyState
          title="No readings match these filters"
          action={<Button variant="secondary" onClick={() => { setTopic("All"); setLevel("All"); }}>Clear filters</Button>}
        />
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {matches.map((item) => (
            <li key={item.id} className="py-6">
              <article>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-fg-muted">
                  <Badge className="rounded-md font-sans">{kinds[item.kind]}</Badge>
                  <span>{titleize(item.level)}</span>
                  <span>{item.minutes} min</span>
                  <label className={cn("ml-auto flex min-h-9 cursor-pointer items-center gap-2 px-1 font-sans text-sm hover:text-fg", done.has(item.id) && "text-success")}>
                    <input
                      type="checkbox"
                      checked={done.has(item.id)}
                      onChange={(event) => mark(item.id, event.target.checked)}
                      className="size-4 cursor-pointer accent-accent"
                    />
                    Read<span className="sr-only"> {item.title}</span>
                  </label>
                </div>
                <h3 className="mt-2 text-xl font-semibold leading-snug tracking-[-0.02em] text-balance">
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="group hover:underline decoration-accent underline-offset-4">
                    {item.title}{" "}
                    <ArrowUpRight size={17} aria-hidden="true" className="inline text-fg-muted group-hover:text-accent" />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </h3>
                <p className="mt-1 text-[13px] text-fg-muted">
                  {item.author} · {item.source}{item.year && ` · ${item.year}`}
                </p>
                <p className="mt-3 text-[15px] leading-relaxed text-fg-muted">
                  <span className="sr-only">Why it matters. </span>{item.why}
                </p>
                {item.relatedLesson && (
                  <Link href={item.relatedLesson} className="group mt-3 inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span className="text-fg-muted">Related lesson</span>
                    <span className="font-medium underline-offset-4 group-hover:underline">
                      {lessonTitles[item.relatedLesson]}{" "}
                      <ArrowRight size={14} aria-hidden="true" className="inline text-accent" />
                    </span>
                  </Link>
                )}
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
