"use client";

import { useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { cn } from "@/lib/utils";
import { StepCount, useRoadmapProgress } from "./progress";

type Step = { id: number; title: string; body: ReactNode };

export default function Timeline({ roadmapId, steps }: { roadmapId: string; steps: Step[] }) {
  const ids = steps.map(({ id }) => id);
  const { completed, setDone, unsaved } = useRoadmapProgress(roadmapId, ids);
  const current = ids.find((id) => !completed.includes(id));
  const [disclosures, setDisclosures] = useState<Record<number, boolean>>({});

  function expand(id: number, open: boolean) {
    setDisclosures((previous) => ({ ...previous, [id]: open }));
  }

  function resume(id: number) {
    expand(id, true);
    const heading = document.getElementById(`step-${id}`);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  }

  return (
    <>
      <div className="sticky top-14 z-10 border-y border-line bg-bg py-4">
        <div className="flex items-center gap-4 sm:gap-8">
          <div className="flex-1">
            <StepCount done={completed.length} total={ids.length} />
          </div>
          {current !== undefined ? (
            <Button variant="secondary" size="sm" onClick={() => resume(current)}>
              Go to step {current}
            </Button>
          ) : (
            <Badge tone="success"><Check aria-hidden className="size-3" /> Complete</Badge>
          )}
        </div>
        {unsaved && <p role="status" className="mt-2 text-sm text-warn">Storage unavailable. Changes will be lost on reload.</p>}
      </div>

      <ol className="mt-7">
        {steps.map(({ id, title, body }) => {
          const done = completed.includes(id);
          const active = id === current;
          const open = disclosures[id] ?? active;
          return (
            <li key={id} aria-current={active ? "step" : undefined} className="relative flex gap-3 pb-4 last:pb-0 sm:gap-5">
              <div className="flex w-8 shrink-0 flex-col items-center pt-4">
                <span className={cn(
                  "relative z-[1] grid size-8 place-items-center rounded-md border border-line-strong bg-bg font-mono text-sm text-fg-muted",
                  active && "border-accent bg-accent text-accent-fg",
                  done && "border-line bg-success-soft text-success",
                )}>
                  {id}
                </span>
                {id !== ids.at(-1) && <span className="-mb-8 w-px flex-1 bg-line-strong" />}
              </div>
              <Card className={cn("min-w-0 flex-1", active && "border-line-strong")}>
                <h2>
                  <button
                    type="button"
                    id={`step-${id}`}
                    aria-expanded={open}
                    aria-controls={`details-${id}`}
                    onClick={() => expand(id, !open)}
                    className="flex min-h-16 w-full scroll-mt-32 items-center justify-between gap-3 rounded-xl px-4 py-4 text-left transition-colors hover:bg-surface-2 sm:px-6"
                  >
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-base font-semibold tracking-[-0.02em] sm:text-lg">
                        <span className="sr-only">Step {id}. </span>{title}
                      </span>
                      {active && <Badge tone="outline">Current</Badge>}
                      {done && <Badge tone="success"><Check aria-hidden className="size-3" /> Done</Badge>}
                    </span>
                    <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-fg-muted transition-transform", open && "rotate-180")} />
                  </button>
                </h2>
                <div id={`details-${id}`} hidden={!open} className="px-4 pb-2 sm:px-6">
                  {body}
                  <label className="mt-4 flex min-h-12 cursor-pointer items-center gap-2.5 border-t border-line pt-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      className="size-4 shrink-0 cursor-pointer accent-accent"
                      checked={done}
                      onChange={(event) => {
                        // Keep the focused checkbox visible when the next step opens.
                        expand(id, true);
                        setDone(id, event.currentTarget.checked);
                      }}
                    />
                    Mark step done<span className="sr-only">. Step {id}, {title}</span>
                  </label>
                </div>
              </Card>
            </li>
          );
        })}
      </ol>
    </>
  );
}
