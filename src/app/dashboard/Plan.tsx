import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowRight, Check, SlidersHorizontal } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { type useDailyChecks, setCheck } from "@/components/practice/daily";
import { fieldClass } from "@/components/practice/session";
import type { Topic } from "@/components/practice/topics";
import { CONTENT_SECTIONS } from "@/lib/nav";
import { progressActions, type StudyPlanSettings } from "@/lib/progress";
import { cn } from "@/lib/utils";

export default function Plan({ plan, due, next, studied, focus, checks }: {
  checks: ReturnType<typeof useDailyChecks>;
  plan: StudyPlanSettings;
  due: number;
  next?: Topic;
  studied: boolean;
  focus?: string;
}) {
  const [editing, setEditing] = useState(false);
  const section = CONTENT_SECTIONS.find(s => s.dir === next?.section);
  const rows = [
    { key: "reviews", label: `${due} ${due === 1 ? "review" : "reviews"} due`, href: "/review", detail: "Recall", done: !due },
    { key: "lesson", label: next ? "Read one lesson" : "Explore the curriculum", href: next?.href ?? "/roadmaps",
      detail: next ? `${section?.title} · ${next.title}` : "No remaining lessons", done: studied || !next },
    { key: "patterns", label: "Spot the pattern", href: focus ? "/patterns?focus=" + encodeURIComponent(focus) : "/patterns", detail: "One round", done: false },
    { key: "debug", label: "Find the faulty lines", href: "/debug", detail: "One debug drill", done: false },
  ];
  const summary = [plan.role, plan.hoursPerWeek && `${plan.hoursPerWeek} hours/week`].filter(Boolean).join(" · ");

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-[-0.02em]">Today’s plan</h2>
        <Button variant="ghost" size="sm" className="-mr-2" aria-expanded={editing} onClick={() => setEditing(!editing)}>
          <SlidersHorizontal size={14} /> {editing ? "Close" : "Plan settings"}
        </Button>
      </div>
      {editing ? (
        <Settings plan={plan} close={() => setEditing(false)} />
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
          {summary && <span>{summary}</span>}
          {!plan.interviewDate && (
            <button className="text-left underline decoration-line-strong underline-offset-4 hover:text-fg" aria-expanded={false} onClick={() => setEditing(true)}>
              Set an interview date to start your countdown
            </button>
          )}
        </div>
      )}
      <ul className="mt-4 divide-y divide-line border-t border-line">
        {rows.map(row => {
          const done = checks[row.key] ?? row.done;
          return (
            <li key={row.key} className="flex items-center gap-2">
              <label className="-ml-2 grid size-10 shrink-0 cursor-pointer place-items-center">
                <input type="checkbox" className="peer sr-only" checked={done} aria-label={`Daily goal · ${row.label}`}
                  onChange={e => setCheck(row.key, e.target.checked)} />
                <span className={cn("grid size-5 place-items-center rounded-md border border-line-strong peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent",
                  done && "border-transparent bg-success-soft text-success")}>
                  {done && <Check size={14} />}
                </span>
              </label>
              <Link href={row.href} className="group flex min-w-0 flex-1 items-center justify-between gap-3 py-3.5">
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium">{row.label}</span>
                  <span className="block text-sm text-fg-muted">{row.detail}</span>
                </span>
                <ArrowRight size={16} className="shrink-0 text-fg-muted transition-transform group-hover:translate-x-0.5 group-hover:text-fg" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Settings({ plan, close }: { plan: StudyPlanSettings; close: () => void }) {
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    progressActions.updatePlan({
      interviewDate: String(fields.get("date")) || undefined,
      role: String(fields.get("role")).trim() || undefined,
      hoursPerWeek: Number(fields.get("hours")) || undefined,
      focus: fields.getAll("focus").map(String),
    });
    close();
  }

  return (
    <form onSubmit={save} className="mt-5 space-y-4 border-t border-line pt-5 text-sm">
      <label className="block">Target role
        <input className={fieldClass} name="role" placeholder="Backend engineer" defaultValue={plan.role} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="min-w-0">Interview date
          <input className={fieldClass} type="date" name="date" defaultValue={plan.interviewDate} />
        </label>
        <label className="min-w-0">Hours per week
          <input className={fieldClass} type="number" min="0.5" max="168" step="0.5" name="hours" defaultValue={plan.hoursPerWeek} />
        </label>
      </div>
      <fieldset>
        <legend>Focus sections</legend>
        <p className="mt-1 text-xs text-fg-muted">Leave all unchecked to include every section.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {CONTENT_SECTIONS.map(section => (
            <label key={section.dir} className="flex cursor-pointer items-center gap-2 rounded-md border border-line-strong px-3 py-2 has-checked:bg-accent-soft">
              <input type="checkbox" name="focus" value={section.dir} defaultChecked={plan.focus?.includes(section.dir)} className="accent-accent" />
              {section.title}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex gap-2">
        <Button type="submit">Save plan</Button>
        <Button variant="ghost" onClick={close}>Cancel</Button>
      </div>
    </form>
  );
}
