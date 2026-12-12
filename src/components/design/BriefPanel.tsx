"use client";

import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import { field, fieldLabel } from "./forms";
import { LIMITS, fmtRps } from "./model";
import { PROBLEMS, getProblem } from "./problems";

const NOTES_SCAFFOLD = `Functional
-

Non-functional
-

Estimates
- Peak QPS (read / write):
- Storage per year:
- Bandwidth:

API
-

Data model
-

Trade-offs I'm making
- `;

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="mb-1.5 text-[12px] font-medium text-fg">{title}</h3>
      <ul className="list-disc space-y-1 pl-4 text-[12.5px] leading-relaxed text-fg-muted marker:text-fg-subtle">
        {items.map((x) => <li key={x}>{x}</li>)}
      </ul>
    </div>
  );
}

export default function BriefPanel({ problemId, onProblem, notes, onNotes, baseRps, onBaseRps }: {
  problemId: string | null;
  onProblem: (id: string | null) => void;
  notes: string;
  onNotes: (v: string) => void;
  baseRps: number;
  onBaseRps: (v: number) => void;
}) {
  const problem = getProblem(problemId);
  return (
    <div className="space-y-5">
      <div>
        <label htmlFor="dz-problem" className={fieldLabel}>Problem</label>
        <select id="dz-problem" value={problemId ?? ""} onChange={(e) => onProblem(e.target.value || null)} className={cn(field, "h-8")}>
          <option value="">Open design (no prompt)</option>
          {PROBLEMS.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </div>

      {problem ? (
        <div className="space-y-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-fg">{problem.title}</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">{problem.summary}</p>
          </div>
          <List title="Functional requirements" items={problem.functional} />
          <List title="Non-functional" items={problem.nonFunctional} />
          <List title="Scale targets" items={problem.scale} />
          <List title="Interviewers will probe" items={problem.probes} />
          <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-bg px-3 py-2">
            <p className="text-[12px] text-fg-muted">
              Peak traffic for the load model: <span className="font-mono text-fg">{fmtRps(problem.baseRps)} req/s</span>
            </p>
            <Button variant="secondary" size="sm" onClick={() => onBaseRps(problem.baseRps)} disabled={baseRps === problem.baseRps}>
              {baseRps === problem.baseRps ? "In use" : "Use"}
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-[13px] leading-relaxed text-fg-muted">
          No prompt selected. Write your own requirements below; the critique judges the design against them.
        </p>
      )}

      <div>
        <div className="mb-1 flex items-end justify-between">
          <label htmlFor="dz-notes" className={cn(fieldLabel, "mb-0")}>Requirements &amp; estimates</label>
          {!notes.trim() && (
            <button type="button" onClick={() => onNotes(NOTES_SCAFFOLD)} className="text-[12px] text-fg-muted underline decoration-line-strong underline-offset-2 hover:text-fg">
              Insert outline
            </button>
          )}
        </div>
        <textarea
          id="dz-notes"
          value={notes}
          maxLength={LIMITS.notes}
          onChange={(e) => onNotes(e.target.value)}
          rows={12}
          placeholder="Scope, QPS, storage, API, data model, trade-offs. Interviewers expect numbers before boxes."
          className={cn(field, "resize-y py-2 font-mono text-[12px] leading-relaxed")}
        />
        <p className="mt-1 text-right font-mono text-[11px] text-fg-subtle">{notes.length} / {LIMITS.notes}</p>
      </div>
    </div>
  );
}
