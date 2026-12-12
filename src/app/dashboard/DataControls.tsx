import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/ui";
import { clearChecks } from "@/components/practice/daily";
import { progressActions } from "@/lib/progress";
import { localDateKey } from "@/lib/utils";

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function date(value: unknown) {
  return typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) &&
    localDateKey(new Date(value + "T12:00:00")) === value;
}

// The store only checks the version. Validate nested fields before replacing
// the current snapshot, including URLs rendered by other parts of the app.
function validBackup(value: unknown) {
  if (!record(value) || value.version !== 2) return false;
  const { completed, activity, reviews, patternStats, plan, recent } = value;
  return count(value.currentStreak) && count(value.maxStreak) &&
    (value.lastActiveDate === null || date(value.lastActiveDate)) &&
    record(plan) && (plan.role === undefined || typeof plan.role === "string") &&
    (plan.hoursPerWeek === undefined || (typeof plan.hoursPerWeek === "number" && Number.isFinite(plan.hoursPerWeek))) &&
    (plan.interviewDate === undefined || date(plan.interviewDate)) &&
    (plan.focus === undefined || (Array.isArray(plan.focus) && plan.focus.every(f => typeof f === "string"))) &&
    record(completed) && Object.values(completed).every(c => record(c) && typeof c.title === "string" && count(c.at)) &&
    record(activity) && Object.entries(activity).every(([key, n]) => date(key) && count(n)) &&
    record(patternStats) && Object.values(patternStats).every(s => record(s) && count(s.right) && count(s.total) && s.right <= s.total) &&
    record(reviews) && Object.entries(reviews).every(([id, r]) => record(r) && r.id === id && typeof r.title === "string" &&
      date(r.due) && count(r.interval) && count(r.reps) && count(r.lapses) && typeof r.ease === "number" && Number.isFinite(r.ease)) &&
    Array.isArray(recent) && recent.every(r => record(r) && typeof r.title === "string" && typeof r.path === "string" &&
      count(r.at) && typeof r.href === "string" && /^\/[a-z0-9]/i.test(r.href) && !r.href.includes("\\"));
}

export default function DataControls({ refresh }: { refresh: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");

  function download() {
    const file = new Blob([progressActions.exportJSON()], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `forge-progress-${localDateKey()}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function restore(file: File) {
    try {
      const json = await file.text();
      if (!validBackup(JSON.parse(json))) {
        setMessage("Invalid backup. Choose a JSON file exported from this dashboard.");
        return;
      }
      if (!window.confirm("Replace this browser’s study progress with the selected backup?")) return;
      if (progressActions.importJSON(json)) {
        clearChecks();
        refresh();
        setMessage("Progress imported.");
      } else setMessage("Could not import this file.");
    } catch {
      setMessage("Could not read this backup. Choose a valid JSON file.");
    }
  }

  function reset() {
    if (!window.confirm("Reset lessons, activity, patterns, reviews, recent reading and your plan on this device? This cannot be undone.")) return;
    progressActions.reset();
    clearChecks();
    refresh();
    setMessage("Study progress reset.");
  }

  return (
    <section className="mt-8 border-t border-line pt-6 text-sm text-fg-muted">
      <h2 className="mb-2 font-semibold tracking-[-0.02em] text-fg">Study data</h2>
      <p>Your progress stays in this browser. Backups cover your plan, lessons, reading history, activity, reviews and pattern stats. Arena bests, roadmap steps, saved stories, designs and your generated job plan are stored separately in this browser.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={download}><Download size={14} /> Export progress</Button>
        <Button size="sm" variant="secondary" onClick={() => input.current?.click()}><Upload size={14} /> Import</Button>
        <input hidden ref={input} aria-label="Progress backup" type="file" accept=".json,application/json" onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void restore(file);
        }} />
        <Button size="sm" variant="ghost" className="text-danger" onClick={reset}>Reset</Button>
      </div>
      <p className="mt-2" role="status">{message}</p>
    </section>
  );
}
