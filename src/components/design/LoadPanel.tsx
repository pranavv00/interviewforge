"use client";

import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import { KINDS } from "./kinds";
import { KindIcon } from "./icons";
import { field, fieldLabel } from "./forms";
import { LIMITS, WARN_AT, fmtMultiplier, fmtPct, fmtRps, rejectedTotal, type Doc, type LoadStatus, type SimResult, type SimSettings, type Threshold, type Thresholds } from "./model";

const BAR: Record<LoadStatus, string> = { idle: "bg-line-strong", ok: "bg-success", warn: "bg-warn", danger: "bg-danger" };
const TEXT: Record<LoadStatus, string> = { idle: "text-fg-subtle", ok: "text-success", warn: "text-warn", danger: "text-danger" };

/** Slider position (0..200) <-> multiplier (1..100), logarithmic so 1x-10x gets half the travel. */
const toSlider = (m: number) => Math.round(Math.log10(Math.max(1, m)) * 100);
const fromSlider = (s: number) => {
  const m = Math.pow(10, s / 100);
  return m < 10 ? Math.round(m * 10) / 10 : Math.round(m);
};

export default function LoadPanel({ doc, on, onToggle, settings, onSettings, result, limits, onFocusNode, reducedMotion }: {
  doc: Doc;
  on: boolean;
  onToggle: () => void;
  settings: SimSettings;
  onSettings: (s: SimSettings) => void;
  result: SimResult | null;
  limits: Thresholds | null;
  onFocusNode: (id: string) => void;
  reducedMotion: boolean;
}) {
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const hasClient = doc.nodes.some((n) => n.kind === "client");
  const hot = result
    ? Object.entries(result.nodes)
        .filter(([id, l]) => l.load > 0 && !KINDS[byId.get(id)?.kind ?? "client"].source)
        .sort((a, b) => b[1].util - a[1].util)
        .slice(0, 8)
    : [];
  const total = settings.baseRps * settings.multiplier;
  const rejected = result ? rejectedTotal(result) : 0;
  const shedders = result
    ? Object.entries(result.nodes)
        .filter(([, l]) => l.dropped > 0)
        .sort((a, b) => b[1].dropped - a[1].dropped)
    : [];

  /** Jump the slider just past a threshold and show the node. */
  const show = (t: Threshold) => {
    onSettings({ ...settings, multiplier: Math.min(LIMITS.maxMultiplier, Math.max(1, Math.ceil(t.multiplier * 1.05 * 10) / 10)) });
    if (!on) onToggle();
    onFocusNode(t.nodeId);
  };
  const thresholdRow = (title: string, t: Threshold | null, none: string, tone: string) => {
    const n = t ? byId.get(t.nodeId) : undefined;
    return (
      <div>
        <p className={cn(fieldLabel, "mb-1")}>{title}</p>
        {t && n ? (
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 text-[13px] text-fg">
              <span className={cn("font-medium", tone)}>{n.name}</span>
              <span className="text-fg-muted"> at {fmtMultiplier(t.multiplier)} ({fmtRps(settings.baseRps * t.multiplier)} req/s)</span>
            </p>
            <Button variant="secondary" size="sm" onClick={() => show(t)} aria-label={`Show ${n.name} at ${fmtMultiplier(t.multiplier)}`}>
              Show
            </Button>
          </div>
        ) : (
          <p className="text-[13px] text-fg-muted">{none}</p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-fg">Simulate traffic</h2>
          <p className="mt-0.5 text-[12.5px] text-fg-muted">Push load through your design and watch what saturates.</p>
        </div>
        <Button variant={on ? "secondary" : "accent"} size="sm" onClick={onToggle} aria-pressed={on} disabled={!hasClient && !on}>
          {on ? <><Pause className="h-3.5 w-3.5" /> Stop</> : <><Play className="h-3.5 w-3.5" /> Run</>}
        </Button>
      </div>
      {!hasClient && <p className="rounded-md border border-line bg-bg px-3 py-2 text-[12.5px] text-fg-muted">Add a Client component: traffic starts there.</p>}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="dz-base" className={fieldLabel}>Peak at 1×, req/s</label>
          <input
            id="dz-base"
            type="number"
            inputMode="numeric"
            min={1}
            max={LIMITS.maxBaseRps}
            value={settings.baseRps}
            onChange={(e) => {
              const v = Math.round(Number(e.target.value));
              onSettings({ ...settings, baseRps: Number.isFinite(v) ? Math.min(LIMITS.maxBaseRps, Math.max(1, v)) : 1 });
            }}
            className={cn(field, "h-8 font-mono")}
          />
        </div>
        <div>
          <p className={fieldLabel}>Total now</p>
          <p className="flex h-8 items-center font-mono text-[13px] text-fg" aria-live="polite">{fmtRps(total)} req/s</p>
        </div>
      </div>

      <div>
        <label htmlFor="dz-mult" className={cn(fieldLabel, "flex justify-between")}>
          <span>Traffic</span>
          <span className="font-mono text-fg">{fmtMultiplier(settings.multiplier)}</span>
        </label>
        <input
          id="dz-mult"
          type="range"
          min={0}
          max={200}
          step={1}
          value={toSlider(settings.multiplier)}
          aria-valuetext={`${fmtMultiplier(settings.multiplier)} traffic, ${fmtRps(total)} requests per second`}
          onChange={(e) => onSettings({ ...settings, multiplier: fromSlider(Number(e.target.value)) })}
          className="w-full accent-accent"
        />
        <div className="mt-1 flex gap-1">
          {[1, 2, 5, 10, 30, 100].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onSettings({ ...settings, multiplier: m })}
              aria-pressed={settings.multiplier === m}
              className={cn("h-6 flex-1 rounded-md border font-mono text-[11px] transition-colors", settings.multiplier === m ? "border-accent text-accent" : "border-line text-fg-muted hover:text-fg")}
            >
              {m}×
            </button>
          ))}
        </div>
      </div>

      {hasClient && (
        <div className="space-y-3 rounded-lg border border-line bg-bg px-3 py-2.5" aria-live="polite">
          {thresholdRow("First overload", limits?.overload ?? null, "No component goes over capacity below 1000× this traffic.", "text-danger")}
          {(limits?.shedding || doc.nodes.some((n) => KINDS[n.kind].limiter)) &&
            thresholdRow("Starts rejecting requests", limits?.shedding ?? null, "No rate limiter rejects traffic below 1000×.", "text-warn")}
        </div>
      )}

      {on && rejected > 0 && (
        <div role="status" className="rounded-lg border border-warn/50 bg-bg px-3 py-2.5">
          <p className={cn(fieldLabel, "mb-1 text-warn")}>Rejected traffic</p>
          <p className="text-[13px] text-fg">
            <span className="font-mono">{fmtRps(rejected)} req/s</span>
            <span className="text-fg-muted"> of {fmtRps(total)} ({fmtPct(total > 0 ? rejected / total : 0)}) get an error from a rate limiter.</span>
          </p>
          <ul className="mt-1.5 space-y-0.5">
            {shedders.map(([id, l]) => (
              <li key={id}>
                <button type="button" onClick={() => onFocusNode(id)} className="flex w-full items-center gap-2 rounded-md px-1 py-0.5 text-left text-[12.5px] hover:bg-surface-2">
                  <span className="min-w-0 flex-1 truncate text-fg">{byId.get(id)?.name}</span>
                  <span className="font-mono text-[11.5px] text-warn">−{fmtRps(l.dropped)}/s · {fmtPct(l.load > 0 ? l.dropped / l.load : 0)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {on && hot.length > 0 && (
        <div>
          <p className={fieldLabel}>Hottest components</p>
          <ul className="space-y-1">
            {hot.map(([id, l]) => {
              const n = byId.get(id)!;
              return (
                <li key={id}>
                  <button type="button" onClick={() => onFocusNode(id)} className="w-full rounded-md px-1.5 py-1 text-left hover:bg-surface-2">
                    <span className="flex items-center gap-2 text-[12.5px]">
                      <KindIcon kind={n.kind} className="h-3.5 w-3.5 shrink-0 text-fg-subtle" />
                      <span className="min-w-0 flex-1 truncate text-fg">{n.name}</span>
                      {l.dropped > 0 && <span className="font-mono text-[11px] text-warn">rejecting {fmtRps(l.dropped)}/s</span>}
                      <span className={cn("font-mono text-[11.5px]", TEXT[l.status])}>{fmtPct(l.util)}</span>
                    </span>
                    <span className="mt-1 block h-1 overflow-hidden rounded-full bg-surface-2">
                      <span className={cn("block h-full rounded-full transition-[width] duration-300", BAR[l.status])} style={{ width: `${Math.min(100, Number.isFinite(l.util) ? l.util * 100 : 100)}%` }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-fg-muted">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" /> under {Math.round(WARN_AT * 100)}%</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warn" aria-hidden="true" /> {Math.round(WARN_AT * 100)}–100%</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-danger" aria-hidden="true" /> over capacity</span>
      </div>

      {on && reducedMotion && <p className="text-[12px] text-fg-subtle">Particles are off because your system asks for reduced motion. Colours and numbers still update.</p>}
      {result && result.ignored.size > 0 && <p className="text-[12px] text-fg-subtle">Dashed connections close a loop and carry no load in the model.</p>}

      <details className="group rounded-lg border border-line bg-bg-subtle px-3 py-2 text-[12px] leading-relaxed text-fg-muted">
        <summary className="cursor-pointer select-none font-medium text-fg">How the model works</summary>
        <p className="mt-2">A teaching approximation of steady-state request rates, not a benchmark. It ignores latency, queueing, retries, payload size and burstiness.</p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>Clients share the total traffic evenly.</li>
          <li>Each component forwards what it receives, split evenly across its outgoing connections, or copied to each one when set to “Send to each”.</li>
          <li>Caches and CDNs answer their hit ratio and pass only misses on.</li>
          <li>Rate limiters pass at most their limit and reject the rest. Rejected requests are errors for users, shown separately from overload.</li>
          <li>Capacity is per instance × instances. Above {Math.round(WARN_AT * 100)}% is a warning; above 100% is overloaded.</li>
        </ul>
      </details>
    </div>
  );
}
