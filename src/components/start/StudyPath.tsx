"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { useMockHistory } from "@/components/ai/mockHistory";
import { useStoryBank } from "@/components/ai/storyBank";
import { isCompleted, useProgress } from "@/lib/progress";
import { cn } from "@/lib/utils";
import { localPreference, parseReadingMarks, readingMarks } from "./localPreference";
import { type Activity, paths } from "./paths";

const level = localPreference("forge-level");
const intro = localPreference("forge-intro-seen");

export default function StudyPath({ children }: { children: ReactNode }) {
  const { value, temporary } = level.useValue();
  const selected = paths.find((path) => path.id === value) ?? paths[0];
  const progress = useProgress();
  const [mocks] = useMockHistory();
  const [stories] = useStoryBank();
  const readings = parseReadingMarks(readingMarks.useValue().value);
  const reviews = Object.values(progress.reviews);
  const completedActivities: Record<Activity, boolean> = {
    intro: intro.useValue().value === "yes",
    twoPointers: progress.patternStats["two-pointers"]?.total > 0,
    patterns: Object.values(progress.patternStats).some(stats => stats.total > 0),
    interviewDate: !!progress.plan.interviewDate,
    firstMock: mocks.length > 0,
    midMock: mocks.some(session => session.track === "dsa" && session.level === "mid"),
    staffMock: mocks.some(session => session.track === "system-design" && session.level === "staff"),
    review: reviews.some(card => card.lastReviewed),
    patternReview: reviews.some(card => card.id.startsWith("pattern:") && card.lastReviewed),
    debug: !!progress.lastDebugDate,
    stories: stories.length > 0,
    dynamo: readings.has("dynamo"),
  };

  return (
    <>
      <fieldset>
        <legend className="mb-4 text-xl font-semibold tracking-[-0.02em]">Where are you?</legend>
        <div className="grid gap-2 sm:grid-cols-3 sm:gap-4">
          {paths.map((path) => (
            <label
              key={path.id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors sm:p-5",
                selected === path ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-line-strong",
              )}
            >
              <input
                type="radio"
                name="level"
                value={path.id}
                checked={selected === path}
                onChange={() => level.write(path.id)}
                className="mt-1 size-4 shrink-0 cursor-pointer accent-accent"
              />
              <span>
                <span className="block text-[15px] font-semibold">{path.label}</span>
                <span className="mt-1 block text-sm leading-relaxed text-fg-muted">{path.description}</span>
              </span>
            </label>
          ))}
        </div>
        {temporary && <p role="status" className="mt-2 text-sm text-warn">Storage unavailable. Your choice will reset on reload.</p>}
      </fieldset>
      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-14">
        <section id="path" aria-labelledby="path-title">
          <div className="mb-4" aria-live="polite" aria-atomic="true">
            <h2 id="path-title" className="text-xl font-semibold tracking-[-0.02em]">{selected.title}</h2>
            <p className="mt-1 text-sm text-fg-muted">{selected.steps.length} steps · Times include practice and are estimates.</p>
          </div>
          <ol className="divide-y divide-line border-y border-line">
            {selected.steps.map((step, index) => {
              const completed = step.activity
                ? completedActivities[step.activity]
                : isCompleted(progress, step.href.slice(1) + ".md");
              return (
                <li key={step.href}>
                  <Link
                    href={step.href}
                    onNavigate={step.activity === "intro" ? () => intro.write("yes") : undefined}
                    className="group grid grid-cols-[1.5rem_1fr_auto] items-center gap-x-2 gap-y-1 py-4 sm:grid-cols-[2rem_1fr_auto_auto] sm:gap-x-4"
                  >
                    <span className="self-start pt-1 font-mono text-xs text-fg-muted" aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span>
                      <span className="text-[15px] font-medium decoration-accent underline-offset-4 group-hover:underline">
                        {step.title}
                      </span>
                      {completed && (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs text-success">
                          <Check size={13} aria-hidden="true" /> Completed
                        </span>
                      )}
                      <span className="mt-1 block text-sm leading-relaxed text-fg-muted">{step.why}</span>
                    </span>
                    <span className="col-start-2 font-mono text-xs whitespace-nowrap text-fg-muted sm:col-start-auto">{step.minutes} min</span>
                    <ArrowRight size={16} aria-hidden="true" className="col-start-3 row-start-1 text-fg-muted group-hover:text-accent sm:col-start-4" />
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
        {children}
      </div>
    </>
  );
}
