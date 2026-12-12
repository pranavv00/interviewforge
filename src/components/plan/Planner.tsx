"use client";

import { useState, type FormEvent } from "react";
import { latestInterviewDate, planDuration } from "@/app/plan/schedule";
import { ArrowRight, CalendarDays, FileText, ShieldCheck } from "lucide-react";
import { AIErrorNote, AIUnavailable, Thinking } from "@/components/ai/AINotice";
import { Button, ButtonLink, Card, PageHeader } from "@/components/ui";
import { AIError, postJSON, useAIStatus } from "@/lib/ai/client";
import type { MockLevel } from "@/lib/ai/prompts";
import { useHydrated, useProgress } from "@/lib/progress";
import { useLocalJSON } from "@/lib/use-local";
import { localDateKey } from "@/lib/utils";
import { isSavedPlan, type SavedPlan } from "@/lib/ai/validate";
import PlanResult from "./PlanResult";

const sample = `Senior backend engineer · Payments platform

We build payment infrastructure for online marketplaces. You’ll own the service that routes payouts to merchants and reconciles transactions across providers.

You’ll design idempotent APIs, investigate duplicate events and reduce processing delays during traffic spikes. Our stack includes Go, PostgreSQL, Kafka and Redis. We deploy on Kubernetes.

We’re looking for experience building reliable distributed systems, debugging production incidents and reasoning about database indexes and transaction isolation. You’ll mentor two engineers and lead design reviews with product and risk teams. Experience migrating a service without downtime is a plus.`;

const key = "forge-plan-v1";
const field = "mt-2 block w-full min-w-0 rounded-md border border-line-strong bg-bg-subtle px-3 py-2 text-[15px] font-normal text-fg";
const levels: Record<MockLevel, string> = { "new-grad": "New grad", mid: "Mid-level", senior: "Senior", staff: "Staff" };

// useLocalJSON returns its fallback for both malformed JSON and missing data.
function unreadablePlan() {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

export default function Planner() {
  const configured = useAIStatus();
  const [stored, setStored] = useLocalJSON<unknown>(key, undefined);
  const [temporary, setTemporary] = useState<SavedPlan | null>(null);
  const [editing, setEditing] = useState(false);
  const hydrated = useHydrated();
  const saved = temporary ?? (isSavedPlan(stored) ? stored : null);
  const invalid = hydrated && !saved && stored !== null && (stored !== undefined || unreadablePlan());

  function save(next: SavedPlan) {
    // Keep the result usable even when browser storage is blocked or full.
    setStored(next);
    try {
      setTemporary(localStorage.getItem(key) === JSON.stringify(next) ? null : next);
    } catch {
      setTemporary(next);
    }
  }

  if (invalid && !editing) return (
    <>
      <PageHeader eyebrow="Job plan" title="We couldn’t open your saved plan"
        description="Some plan details are missing or damaged. You can replace the plan or clear it. Your other progress is safe." />
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => setEditing(true)}>Create a new plan</Button>
        <Button variant="secondary" onClick={() => setStored(null)}>Clear saved plan</Button>
      </div>
    </>
  );
  if (saved && !editing) return (
    <PlanResult saved={saved} save={save} temporary={!!temporary} configured={configured}
      onEdit={() => { setEditing(true); window.scrollTo(0, 0); }}
      onDelete={() => { setStored(null); setTemporary(null); }} />
  );
  return (
    <PlanForm configured={configured} previous={saved} onCancel={() => setEditing(false)}
      onCreate={next => { save(next); setEditing(false); window.scrollTo(0, 0); }} />
  );
}

function PlanForm({ configured, previous, onCancel, onCreate }: {
  configured: boolean | null;
  previous: SavedPlan | null;
  onCancel: () => void;
  onCreate: (plan: SavedPlan) => void;
}) {
  const { plan } = useProgress();
  const [jobDescription, setJob] = useState("");
  const [resume, setResume] = useState("");
  const [level, setLevel] = useState<MockLevel>(previous?.level ?? "mid");
  const hydrated = useHydrated();
  const today = hydrated ? localDateKey() : "";
  const initialDate = previous?.interviewDate ?? plan.interviewDate ?? "";
  const [dateEdit, setDate] = useState<string>();
  const [hoursEdit, setHours] = useState<string>();
  const interviewDate = dateEdit ?? (initialDate >= today ? initialDate : "");
  const hours = hoursEdit ?? String(previous?.hoursPerWeek ?? plan.hoursPerWeek ?? 6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AIError | null>(null);
  const duration = hydrated ? planDuration(today, interviewDate) : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!configured || busy || !jobDescription.trim()) return;
    setError(null);
    setBusy(true);
    const settings = { level, hoursPerWeek: Number(hours), interviewDate };
    try {
      const result = await postJSON<SavedPlan["plan"]>("/api/ai/plan", {
        ...settings, today: localDateKey(), jobDescription, resume,
      });
      const next = { ...settings, plan: result, checked: [] };
      if (!isSavedPlan(next)) throw new AIError("incomplete", "The plan was incomplete. Your text is still here. Try again.");
      onCreate(next);
    } catch (err) {
      setError(err instanceof AIError ? err : new AIError("network", "Couldn’t connect. Your text is still here. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader eyebrow="Practice · Job plan"
        title={<>Turn a job post into <span className="font-display italic">a prep plan.</span></>}
        description="See which skills matter most, rehearse likely questions by round and get a weekly checklist of lessons and drills. Free, no login." />
      {configured === false && (
        <div className="mb-6 space-y-3">
          <AIUnavailable />
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/dashboard" variant="secondary">Set a plan manually</ButtonLink>
            <ButtonLink href="/roadmaps" variant="ghost">Browse role roadmaps <ArrowRight aria-hidden size={15} /></ButtonLink>
          </div>
        </div>
      )}
      <form onSubmit={submit} className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
        <fieldset disabled={busy} className="min-w-0 space-y-6">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <label htmlFor="job-description" className="text-sm font-medium">Job description</label>
              <Button size="sm" variant="ghost" className="-mx-2 px-2" onClick={() => { setJob(sample); setError(null); }}>
                <FileText aria-hidden size={14} /> Try with a sample job description
              </Button>
            </div>
            <textarea id="job-description" required rows={10} maxLength={8000} value={jobDescription}
              onChange={e => setJob(e.target.value)} placeholder="Paste the role, responsibilities and requirements…"
              className="block w-full rounded-lg border border-line-strong bg-surface p-4 text-[15px] leading-relaxed" />
            <Counter value={jobDescription} />
          </div>
          <div>
            <label htmlFor="resume" className="text-sm font-medium">Resume <span className="font-normal text-fg-muted">(optional)</span></label>
            <textarea id="resume" rows={4} maxLength={8000} value={resume} aria-describedby="plan-privacy"
              onChange={e => setResume(e.target.value)} placeholder="Paste relevant experience to see gaps against the role…"
              className="mt-2 block w-full rounded-lg border border-line-strong bg-surface p-4 text-[15px] leading-relaxed" />
            <Counter value={resume} />
            <p id="plan-privacy" className="mt-2 flex gap-2 text-[13px] leading-relaxed text-fg-muted">
              <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
              Remove personal details before submitting. Our server filters common contact details before sending your text to the AI. This browser saves the plan, including job quotes and gap notes.
            </p>
          </div>
        </fieldset>
        <Card className="p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-semibold tracking-[-0.02em]">
            <CalendarDays aria-hidden size={17} className="text-accent" /> Your schedule
          </h2>
          <fieldset disabled={busy} className="mt-5 min-w-0 space-y-4 text-sm font-medium">
            <label className="block">Interview date <span className="font-normal text-fg-muted">(optional)</span>
              <input type="date" min={today} max={today ? latestInterviewDate(today) : undefined}
                value={interviewDate} onChange={e => setDate(e.target.value)} className={field} />
            </label>
            <label className="block">Hours per week
              <input type="number" required min={0.5} step={0.5} max={168} value={hours}
                onChange={e => setHours(e.target.value)} className={field} />
            </label>
            <label className="block">Current level
              <select value={level} onChange={e => setLevel(e.target.value as MockLevel)} className={field}>
                {Object.entries(levels).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              </select>
            </label>
          </fieldset>
          <div className="mt-6 space-y-3 border-t border-line pt-5">
            <p className="text-sm text-fg-muted">
              {!interviewDate ? "Without a date, we’ll plan four weeks." : duration
                ? `${duration.weeks} ${duration.weeks === 1 ? "week" : "weeks"} of prep`
                : "Choose an interview date within the next five years."}
            </p>
            {previous && <p className="text-sm text-fg-muted">A new plan replaces your saved plan and checklist.</p>}
            {error && <AIErrorNote error={error} />}
            {busy ? <Thinking label="Matching skills, questions and lessons…" /> : (
              <Button type="submit" disabled={!configured || !jobDescription.trim()} className="w-full">
                Generate plan <ArrowRight aria-hidden size={16} />
              </Button>
            )}
            {previous && <Button className="w-full" variant="ghost" disabled={busy} onClick={onCancel}>Back to saved plan</Button>}
          </div>
        </Card>
      </form>
    </>
  );
}

function Counter({ value }: { value: string }) {
  return <p className="mt-1 text-right font-mono text-xs text-fg-muted">{value.length} / 8,000</p>;
}
