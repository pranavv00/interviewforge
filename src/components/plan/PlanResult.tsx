"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, ChevronDown, MessagesSquare } from "lucide-react";
import { Badge, Button, Card, PageHeader } from "@/components/ui";
import type { SavedPlan } from "@/lib/ai/validate";
import { progressActions } from "@/lib/progress";
import { cn } from "@/lib/utils";

const heading = "mb-5 text-xl font-semibold tracking-[-0.025em]";
const widths = { high: "w-full", medium: "w-2/3", low: "w-1/3" };

export default function PlanResult({ saved, save, onEdit, onDelete, temporary, configured }: {
  saved: SavedPlan;
  save: (next: SavedPlan) => void;
  onEdit: () => void;
  onDelete: () => void;
  temporary: boolean;
  configured: boolean | null;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const { plan, interviewDate, level, hoursPerWeek, checked } = saved;
  const { role, track, mockFocus, focus, weeks, rounds } = plan;
  function startMock() {
    try {
      sessionStorage.setItem("forge-mock-setup", JSON.stringify({ track, level, role, focus: mockFocus, at: Date.now() }));
    } catch {
      // With storage disabled the validated track and level still work.
    }
    router.push(`/mock?${new URLSearchParams({ track, level })}`);
  }
  const questions = rounds.reduce((total, round) => total + round.questions.length, 0);
  const tasks = weeks.reduce((total, week) => total + week.items.length, 0);

  function applyPlan() {
    progressActions.updatePlan({ interviewDate: interviewDate || undefined, hoursPerWeek, role, focus });
    router.push("/dashboard");
  }

  function toggle(id: string) {
    save({ ...saved, checked: checked.includes(id) ? checked.filter(item => item !== id) : [...checked, id] });
  }

  function resource(href: string) {
    if (!/^\/[a-z0-9][\w./-]*$/i.test(href) || !plan.links[href]) return null;
    return (
      <Link href={href} prefetch={false} className="inline-flex max-w-full items-center gap-1 text-[13px] font-medium text-fg-muted hover:text-accent">
        <span className="min-w-0">{plan.links[href]}</span><ArrowUpRight aria-hidden className="size-3.5 shrink-0" />
      </Link>
    );
  }

  return (
    <div className="animate-fade-up space-y-10 [overflow-wrap:anywhere] sm:space-y-12">
      <div>
        <PageHeader eyebrow="Your job plan" title={role} className="pb-4"
          description={[plan.companyType, plan.seniority, `${hoursPerWeek} hours/week`, interviewDate && `Interview on ${interviewDate}`].filter(Boolean).join(" · ")} />
        <div className="flex flex-wrap gap-1.5">{plan.coreStack.map((tech, i) => <Badge key={i}>{tech}</Badge>)}</div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button onClick={applyPlan}>Use this plan <ArrowRight aria-hidden size={16} /></Button>
          {configured && (
            <Button onClick={startMock} variant="secondary">
              <MessagesSquare aria-hidden size={16} /> Start a matching mock
            </Button>
          )}
          <Button variant="ghost" onClick={onEdit}>New plan</Button>
        </div>
        <p role="status" className="mt-3 text-[13px] text-fg-muted">
          {temporary ? "Browser storage is unavailable. Keep this tab open to keep your plan." :
            "Saved on this device. Use this plan to update your dashboard. Your checklist stays here."}
        </p>
      </div>

      <nav aria-label="In this plan" className="flex flex-wrap gap-x-5 gap-y-2 border-y border-line py-3 text-sm text-fg-muted">
        <a href="#weeks" className="hover:text-fg">Weekly plan</a>
        <a href="#rounds" className="hover:text-fg">Rounds</a>
        <a href="#skills" className="hover:text-fg">Skills</a>
        <a href="#questions" className="hover:text-fg">Questions</a>
      </nav>

      <section id="weeks">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
          <h2 className={cn(heading, "mb-0")}>Weekly plan</h2>
          <span className="font-mono text-xs text-fg-muted" aria-live="polite">{checked.length} / {tasks} tasks done</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {weeks.map((week, w) => (
            <Card key={w} className="min-w-0 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-accent">Week {String(w + 1).padStart(2, "0")}</span>
                {week.items.every((_, i) => checked.includes(`${w}-${i}`)) && <Badge tone="success">Complete</Badge>}
              </div>
              <h3 className="mt-2 font-semibold tracking-[-0.02em]">{week.goal}</h3>
              <ul className="mt-2 divide-y divide-line">
                {week.items.map(({ task, href }, i) => {
                  const id = `${w}-${i}`;
                  const done = checked.includes(id);
                  return (
                    <li key={id} className="space-y-1 py-3 last:pb-0">
                      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
                        <input type="checkbox" checked={done} onChange={() => toggle(id)} className="mt-1 size-4 shrink-0 accent-accent" />
                        <span className={cn(done && "text-fg-muted line-through")}>{task}</span>
                      </label>
                      <div className="pl-7">{resource(href)}</div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      </section>

      <div className="grid gap-10 border-t border-line pt-8 lg:grid-cols-2 lg:gap-14">
        <section id="rounds">
          <h2 className={heading}>Likely interview rounds</h2>
          <ol>
            {rounds.map((round, i) => (
              <li key={i} className="relative flex items-start gap-4 pb-7 last:pb-0 [&:not(:last-child)]:before:absolute [&:not(:last-child)]:before:inset-y-0 [&:not(:last-child)]:before:left-4 [&:not(:last-child)]:before:border-l [&:not(:last-child)]:before:border-line-strong">
                <span aria-hidden className="relative grid size-8 shrink-0 place-items-center rounded-md border border-line-strong bg-surface font-mono text-xs">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0 space-y-2 pt-0.5 text-sm leading-relaxed text-fg-muted">
                  <h3 className="text-base font-semibold tracking-[-0.02em] text-fg">{round.name}</h3>
                  <p>{round.tests}</p>
                  <p><span className="font-medium text-fg">Prepare · </span>{round.prepare}</p>
                  {resource(round.href)}
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section id="skills">
          <h2 className={heading}>Skills by priority</h2>
          <p className="-mt-3 mb-5 text-[13px] text-fg-muted">Quotes show the evidence from the job description.</p>
          <ol className="divide-y divide-line">
            {plan.skills.map(({ name, priority, evidence, gap }, i) => (
              <li key={i} className="space-y-2 py-4 text-sm leading-relaxed first:pt-0">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold tracking-[-0.02em]">{name}</h3>
                  <span className="flex shrink-0 items-center gap-2 font-mono text-xs text-fg-muted">
                    {priority}
                    <span aria-hidden className="h-1 w-14 overflow-hidden rounded-md bg-surface-2">
                      <span className={cn("block h-full bg-accent", widths[priority])} />
                    </span>
                  </span>
                </div>
                <p className="text-fg-muted"><span className="sr-only">Evidence from the job description </span>“{evidence}”</p>
                {gap && <p className="text-fg-muted"><span className="font-medium text-fg">Gap vs your resume · </span>{gap}</p>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section id="questions">
        <h2 className={heading}>{questions} practice questions</h2>
        <div className="divide-y divide-line border-y border-line">
          {rounds.map((round, i) => (
            <details key={i} className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 py-4 text-[15px] font-medium hover:text-accent [&::-webkit-details-marker]:hidden">
                {round.name}
                <Badge className="ml-auto">{round.questions.length}</Badge>
                <ChevronDown aria-hidden className="size-4 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <ol className="list-decimal space-y-4 pb-6 pl-6 text-sm leading-relaxed marker:font-mono marker:text-fg-muted">
                {round.questions.map((item, j) => (
                  <li key={j} className="space-y-1 pl-1"><p>{item.question}</p>{resource(item.href)}</li>
                ))}
              </ol>
            </details>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        {deleting ? (
          <>
            <span className="text-sm">Delete this plan and checklist from this browser?</span>
            <Button variant="secondary" size="sm" onClick={onDelete}>Delete plan</Button>
            <Button variant="ghost" size="sm" onClick={() => setDeleting(false)}>Cancel</Button>
          </>
        ) : <Button variant="ghost" size="sm" aria-expanded={false} onClick={() => setDeleting(true)}>Delete saved plan</Button>}
      </div>
    </div>
  );
}
