"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight, Binary, Bot, Check, Clock, Flag, History, Lightbulb, Network, RotateCcw, Users,
  Volume2, type LucideIcon,
} from "lucide-react";
import { AIError, postJSON, useAIStatus, useStreamingChat } from "@/lib/ai/client";
import { progressActions } from "@/lib/progress";
import { Badge, Button, Card, Eyebrow, Kbd } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useLocalJSON, useMounted } from "@/lib/use-local";
import { AIErrorNote, AIUnavailable, Thinking } from "./AINotice";
import { Composer, MessageList, speechRecognizer } from "./ChatThread";
import ChatMarkdown from "./ChatMarkdown";

type Track = "dsa" | "system-design" | "behavioral" | "ai-assisted";
type Level = "new-grad" | "mid" | "senior" | "staff";

const TRACKS: { id: Track; title: string; icon: LucideIcon; minutes: number; blurb: string; scored: string[]; focusIdeas: string[] }[] = [
  {
    id: "dsa", title: "Coding", icon: Binary, minutes: 40,
    blurb: "An original problem. Clarify, optimize, code, test. The interviewer traces your code and hands you failing inputs.",
    scored: ["Clarification", "Approach", "Correctness", "Complexity", "Testing", "Communication"],
    focusIdeas: ["Sliding window", "Graphs", "Dynamic programming", "Heaps", "Binary search"],
  },
  {
    id: "system-design", title: "System design", icon: Network, minutes: 45,
    blurb: "A skeptical staff engineer pushes on hot keys, failure modes and 10x traffic. No cookie-cutter diagrams.",
    scored: ["Requirements", "Estimation", "High-level design", "Deep dive", "Trade-offs", "Driving"],
    focusIdeas: ["Rate limiter", "Chat system", "News feed", "Notification service", "LLM support assistant"],
  },
  {
    id: "behavioral", title: "Behavioral", icon: Users, minutes: 35,
    blurb: "A bar-raiser who won't accept buzzwords. Expect “what did YOU do?” and “what was the number?”.",
    scored: ["Ownership", "Specific impact", "Conflict & failure", "Self-awareness", "Structure"],
    focusIdeas: ["Conflict", "Failure", "Leadership", "Ambiguity"],
  },
  {
    id: "ai-assisted", title: "AI-assisted coding", icon: Bot, minutes: 45,
    blurb: "The 2026 format. Use an AI assistant (prefix with @ai) on a practical task. It sometimes plants subtle bugs. Catch them.",
    scored: ["Decomposition", "Prompting", "Verifying AI output", "Code quality", "Defending your code"],
    focusIdeas: ["LRU cache with TTL", "Rate limiter", "Log parser", "Retry with backoff"],
  },
];

const LEVELS: { id: Level; label: string }[] = [
  { id: "new-grad", label: "New grad" },
  { id: "mid", label: "Mid-level" },
  { id: "senior", label: "Senior" },
  { id: "staff", label: "Staff" },
];

type Verdict = "strong_no_hire" | "no_hire" | "lean_no_hire" | "lean_hire" | "hire" | "strong_hire";
interface Scorecard {
  verdict: Verdict;
  insufficientEvidence: boolean;
  summary: string;
  dimensions: { name: string; score: number; evidence: string; improve: string }[];
  strengths: string[];
  fixes: string[];
  strongAnswer: string;
  nextSteps: { label: string; href: string }[];
}

const VERDICT: Record<Verdict, { label: string; tone: "success" | "danger" | "neutral" | "accent" }> = {
  strong_no_hire: { label: "Strong no hire", tone: "danger" },
  no_hire: { label: "No hire", tone: "danger" },
  lean_no_hire: { label: "Lean no hire", tone: "neutral" },
  lean_hire: { label: "Lean hire", tone: "accent" },
  hire: { label: "Hire", tone: "success" },
  strong_hire: { label: "Strong hire", tone: "success" },
};

const HISTORY_KEY = "forge-mock-history";
type HistoryItem = { at: number; track: Track; level: Level; verdict: Verdict; avg: number };

const EMPTY_HISTORY: HistoryItem[] = [];

/** Elapsed seconds since `start`, ticking while `running`. */
function useElapsed(start: number | null, running: boolean) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  return start && now > start ? Math.floor((now - start) / 1000) : 0;
}

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function MockInterview() {
  return (
    <Suspense fallback={<Thinking label="Loading interview setup" />}>
      <MockSetup />
    </Suspense>
  );
}

function MockSetup() {
  const params = useSearchParams();
  const mounted = useMounted();
  return mounted ? <InterviewSession key={params.toString()} params={params} /> : <Thinking label="Loading interview setup" />;
}

function mockSetup(params: URLSearchParams) {
  try {
    const setup = JSON.parse(sessionStorage.getItem("forge-mock-setup") ?? "null");
    if (setup && TRACKS.some(t => t.id === setup.track) && LEVELS.some(l => l.id === setup.level)
      && setup.track === params.get("track") && setup.level === params.get("level")
      && Number.isSafeInteger(setup.at) && Math.abs(Date.now() - setup.at) < 60_000) {
      return { role: setupLabel(setup.role, 80), focus: setupLabel(setup.focus, 120) };
    }
  } catch {
    // Ignore malformed or unavailable storage.
  }
  return { role: "", focus: "" };
}

function setupLabel(value: unknown, max: number) {
  const text = typeof value === "string" ? value.trim() : "";
  return text.length <= max && !/[\p{C}<>{}\[\]`]/u.test(text) ? text : "";
}

function spokenText(reply: string) {
  return reply
    .replace(/(```|~~~)[\s\S]*?(?:\1|$)/g, " ")
    .replace(/^(?: {4}|\t).*$/gm, " ")
    .replace(/`+[^`\n]*`+/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(?:#{1,6}|>|[-+*]|\d+[.)])\s+/gm, "")
    .replace(/[*_~`|]/g, "")
    .replace(/^\s*Interviewer:\s*/i, "")
    .replace(/\s+/g, " ").trim();
}

function InterviewSession({ params }: { params: URLSearchParams }) {
  const configured = useAIStatus();
  const [phase, setPhase] = useState<"setup" | "live" | "scoring" | "done">("setup");
  const [track, setTrack] = useState<Track>(() => TRACKS.find(t => t.id === params.get("track"))?.id ?? "dsa");
  const [level, setLevel] = useState<Level>(() => LEVELS.find(l => l.id === params.get("level"))?.id ?? "mid");
  const [setup] = useState(() => mockSetup(params));
  const [role, setRole] = useState(setup.role);
  const [focus, setFocus] = useState(setup.focus);
  useEffect(() => {
    try { sessionStorage.removeItem("forge-mock-setup"); } catch { /* storage disabled */ }
  }, []);
  const [aloud, setAloud] = useState(false);
  const [readError, setReadError] = useState(false);
  const mounted = useMounted();
  const canRead = mounted && !!window.speechSynthesis && typeof window.SpeechSynthesisUtterance === "function";
  const interrupted = useRef(false);
  const wasStreaming = useRef(false);
  const [card, setCard] = useState<Scorecard | null>(null);
  const [scoreError, setScoreError] = useState<AIError | null>(null);
  const [history, setHistory] = useLocalJSON<HistoryItem[]>(HISTORY_KEY, EMPTY_HISTORY);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  const t = TRACKS.find((x) => x.id === track)!;
  const chat = useStreamingChat("/api/ai/mock", { track, level, role, focus });
  const elapsed = useElapsed(startedAt, phase === "live");
  const last = chat.messages.at(-1);

  useEffect(() => {
    const completed = wasStreaming.current && !chat.streaming;
    wasStreaming.current = chat.streaming;
    if (chat.streaming) interrupted.current = false;
    if (!completed || interrupted.current || chat.error || !canRead || !aloud || phase !== "live" || last?.role !== "assistant" || last.note) return;
    if (track === "ai-assisted" && /^\s*\**Assistant:/i.test(last.content)) return;
    const text = spokenText(last.content);
    if (!text) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = document.documentElement.lang || "en";
    utterance.onerror = event => {
      if (event.error !== "canceled" && event.error !== "interrupted") {
        setReadError(true);
        setAloud(false);
      }
    };
    window.speechSynthesis.speak(utterance);
    // Clean up before the next turn, on mute, on leaving the interview or on unmount.
    return () => {
      utterance.onerror = null;
      window.speechSynthesis.cancel();
    };
  }, [chat.streaming, chat.error, last, canRead, aloud, phase, track]);

  const reader = canRead && (
    <button type="button" aria-pressed={aloud} onClick={() => { setReadError(false); setAloud(!aloud); }}
      className={cn("inline-flex items-center gap-2 rounded-md border px-3 py-2 text-[13px] transition-colors",
        aloud ? "border-line-strong bg-accent-soft text-accent" : "border-line text-fg-muted hover:bg-surface-2 hover:text-fg")}>
      <Volume2 aria-hidden size={15} /> Read interviewer aloud
      <span aria-hidden className="font-mono text-xs">{aloud ? "On" : "Off"}</span>
    </button>
  );

  const begin = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setStartedAt(Date.now());
    setCard(null);
    setScoreError(null);
    setPhase("live");
    chat.reset();
    chat.send("Hi, I'm ready to start.", []);
  };

  // Real answers only: skip the hidden opener and slash commands like /hint.
  const candidateTurns = useMemo(
    () => chat.messages.filter((m, i) => m.role === "user" && i > 0 && !m.content.trim().startsWith("/")).length,
    [chat.messages],
  );

  const finish = async () => {
    chat.stop();
    setPhase("scoring");
    setScoreError(null);
    try {
      const turns = chat.messages.filter((m) => !m.note && m.content.trim());
      const result = await postJSON<Scorecard>("/api/ai/scorecard", { track, level, turns });
      setCard(result);
      setPhase("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
      progressActions.logActivity(2);
      const avg = result.dimensions.length ? result.dimensions.reduce((a, d) => a + d.score, 0) / result.dimensions.length : 0;
      setHistory([{ at: Date.now(), track, level, verdict: result.verdict, avg }, ...history].slice(0, 30));
    } catch (e) {
      setScoreError(e instanceof AIError ? e : new AIError("error", "Couldn't generate the scorecard."));
      setPhase("live");
    }
  };

  /* ---------------- Setup ---------------- */
  if (phase === "setup") {
    return (
      <div className="grid gap-10 lg:grid-cols-[1fr_300px]">
        <div className="space-y-8">
          {configured === false && <AIUnavailable />}
          <fieldset>
            <legend className="mb-3 text-sm font-medium text-fg">Interview type</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {TRACKS.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => setTrack(x.id)}
                  aria-pressed={track === x.id}
                  className={cn(
                    "flex flex-col rounded-xl border p-4 text-left transition-colors",
                    track === x.id ? "border-fg bg-surface" : "border-line bg-bg-subtle hover:border-line-strong",
                  )}
                >
                  <div className="mb-2 flex w-full items-center gap-2">
                    <x.icon className={cn("h-4 w-4", track === x.id ? "text-accent" : "text-fg-subtle")} aria-hidden="true" />
                    <span className="font-medium text-fg">{x.title}</span>
                    {x.id === "ai-assisted" && <Badge tone="accent">New format</Badge>}
                    <span className="ml-auto font-mono text-[11.5px] text-fg-subtle">{x.minutes} min</span>
                  </div>
                  <p className="text-[13px] leading-relaxed text-fg-muted">{x.blurb}</p>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-sm font-medium text-fg">Level</legend>
            <div className="inline-flex flex-wrap rounded-lg border border-line bg-bg-subtle p-1" role="radiogroup" aria-label="Level">
              {LEVELS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={level === l.id}
                  onClick={() => setLevel(l.id)}
                  className={cn("rounded-md px-3.5 py-1.5 text-[13px] transition-colors", level === l.id ? "bg-surface-2 text-fg shadow-sm" : "text-fg-muted hover:text-fg")}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-fg">Target role <span className="font-normal text-fg-subtle">(optional)</span></span>
              <input value={role} onChange={(e) => setRole(e.target.value)} maxLength={80} placeholder="e.g. Backend engineer, fintech" className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg placeholder:text-fg-subtle focus:border-fg-subtle" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-fg">Focus <span className="font-normal text-fg-subtle">(optional)</span></span>
              <input value={focus} onChange={(e) => setFocus(e.target.value)} maxLength={120} placeholder={`e.g. ${t.focusIdeas[0]}`} className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg placeholder:text-fg-subtle focus:border-fg-subtle" />
            </label>
          </div>
          <div className="-mt-4 flex flex-wrap gap-1.5">
            {t.focusIdeas.map((f) => (
              <button key={f} type="button" onClick={() => setFocus(f)} className="rounded-md border border-line px-2.5 py-1 text-xs text-fg-muted hover:border-line-strong hover:text-fg">{f}</button>
            ))}
          </div>

          {mounted && (canRead || speechRecognizer()) && (
            <div className="space-y-2">
              {reader}
              <p className="text-sm text-fg-muted">Tip: talk through your answer out loud, like a real interview.</p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
            <Button size="lg" onClick={begin} disabled={!configured}>
              Start interview <ArrowRight className="h-4 w-4" />
            </Button>
            <p className="text-[13px] text-fg-muted">Free, no login. Type <Kbd>/hint</Kbd> if stuck.</p>
          </div>
        </div>

        <aside className="space-y-4">
          <Card className="p-4">
            <Eyebrow className="mb-3">You&apos;ll be scored on</Eyebrow>
            <ul className="space-y-2">
              {t.scored.map((s) => (
                <li key={s} className="flex items-center gap-2 text-sm text-fg-muted"><Check className="h-3.5 w-3.5 text-fg-subtle" aria-hidden="true" />{s}</li>
              ))}
            </ul>
            <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-fg-subtle">
              Calibrated like a hiring committee: every score cites a quote from your transcript. No inflated “Strong hire” for a half-finished answer.
            </p>
          </Card>
          {history.length > 0 && (
            <Card className="p-4">
              <Eyebrow className="mb-3 flex items-center gap-1.5"><History className="h-3 w-3" /> Past sessions</Eyebrow>
              <ul className="space-y-2.5">
                {history.slice(0, 6).map((h) => (
                  <li key={h.at} className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="truncate text-fg-muted">{TRACKS.find((x) => x.id === h.track)?.title} · {new Date(h.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                    <Badge tone={VERDICT[h.verdict].tone}>{VERDICT[h.verdict].label}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>
    );
  }

  /* ---------------- Live / scoring ---------------- */
  if (phase === "live" || phase === "scoring") {
    const over = elapsed > t.minutes * 60;
    return (
      <div className="mx-auto max-w-3xl">
        <div className="sticky top-14 z-10 -mx-5 mb-6 grid grid-cols-2 items-center gap-2 border-b border-line bg-bg/90 px-5 py-3 backdrop-blur sm:mx-0 sm:flex sm:gap-3 sm:rounded-b-xl sm:border-x">
          <span className="flex items-center gap-2 text-sm font-medium text-fg">
            <t.icon className="size-4 shrink-0 text-accent" aria-hidden="true" /> {t.title}
          </span>
          <span className="hidden text-sm text-fg-muted md:inline">· {LEVELS.find((l) => l.id === level)?.label}</span>
          <span className={cn("ml-auto inline-flex items-center gap-1.5 font-mono text-[13px] tabular-nums", over ? "text-warn" : "text-fg-muted")} aria-label="Elapsed time">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />{fmt(elapsed)}<span className="text-fg-subtle">/{t.minutes}:00</span>
          </span>
          <Button size="sm" variant="ghost" onClick={() => chat.send("/hint")} disabled={!chat.messages.length || chat.streaming || phase === "scoring"}>
            <Lightbulb className="h-3.5 w-3.5" /> Hint
          </Button>
          <Button size="sm" variant="secondary" onClick={finish} disabled={chat.streaming || phase === "scoring" || candidateTurns < 1}>
            <Flag className="h-3.5 w-3.5" /> End & score
          </Button>
        </div>

        <MessageList messages={chat.messages} streaming={chat.streaming} assistantLabel={track === "ai-assisted" ? "Interviewer / Assistant" : "Interviewer"} hideFirstUser />
        {chat.error && <AIErrorNote error={chat.error} className="mt-4" />}
        {!chat.streaming && !chat.messages.length && (
          <Button className="mt-4" variant="secondary" onClick={begin}>Restart interview</Button>
        )}
        {scoreError && <AIErrorNote error={scoreError} className="mt-4" />}

        <div className="sticky bottom-0 mt-8 border-t border-line bg-bg pb-5 pt-4">
          {phase === "scoring" ? (
            <div className="flex justify-center rounded-xl border border-line bg-surface py-5"><Thinking label="Writing your scorecard" /></div>
          ) : (
            <div className="space-y-2">
              {reader}
              {readError && <p role="status" className="text-xs text-fg-muted">Your browser couldn’t read this reply aloud. The transcript is still available.</p>}
              <Composer
                onSend={(text) => chat.send(text)}
                onMicStart={() => { if (canRead && aloud) window.speechSynthesis.cancel(); }}
                onStop={() => { interrupted.current = true; chat.stop(); }}
                streaming={chat.streaming}
                disabled={!chat.messages.length}
                placeholder={track === "ai-assisted" ? "Answer the interviewer, or start with @ai to ask the assistant…" : "Think out loud. Type your answer or code…"}
                hint={<>Enter to send · <Kbd>/hint</Kbd> for a nudge</>}
                autoFocus
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ---------------- Scorecard ---------------- */
  if (!card) return null;
  const v = VERDICT[card.verdict];
  return (
    <div className="mx-auto max-w-3xl space-y-8 animate-fade-up">
      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-3">
          <Eyebrow>Scorecard · {t.title} · {LEVELS.find((l) => l.id === level)?.label}</Eyebrow>
          <span className="ml-auto font-mono text-xs text-fg-subtle">{fmt(elapsed)}</span>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-fg">{v.label}</h2>
          <Badge tone={v.tone}>{v.label}</Badge>
          {card.insufficientEvidence && <Badge tone="outline">Not enough evidence</Badge>}
        </div>
        <p className="mt-3 text-[15px] leading-relaxed text-fg-muted">{card.summary}</p>
      </Card>

      <section>
        <h3 className="mb-3 text-sm font-medium text-fg">Dimensions</h3>
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {card.dimensions.map((d) => (
            <div key={d.name} className="grid gap-2 bg-surface p-4 sm:grid-cols-[200px_1fr]">
              <div>
                <p className="text-sm font-medium text-fg">{d.name}</p>
                <div className="mt-1.5 flex gap-1" aria-label={`${d.score} out of 4`}>
                  {[1, 2, 3, 4].map((i) => (
                    <span key={i} className={cn("h-1.5 w-6 rounded-md", i <= d.score ? (d.score >= 3 ? "bg-success" : "bg-accent") : "bg-surface-2")} />
                  ))}
                </div>
              </div>
              <div className="space-y-1.5 text-[13.5px] leading-relaxed">
                <p className="text-fg-muted"><span className="text-fg-subtle">Evidence: </span>“{d.evidence}”</p>
                <p className="text-fg"><span className="text-fg-subtle">Do next time: </span>{d.improve}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-4">
          <h3 className="mb-2 text-sm font-medium text-fg">Top fixes</h3>
          <ol className="list-decimal space-y-1.5 pl-5 text-[13.5px] text-fg-muted">{card.fixes.map((f, i) => <li key={i}>{f}</li>)}</ol>
        </Card>
        <Card className="p-4">
          <h3 className="mb-2 text-sm font-medium text-fg">What went well</h3>
          {card.strengths.length ? (
            <ul className="list-disc space-y-1.5 pl-5 text-[13.5px] text-fg-muted">{card.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
          ) : <p className="text-[13.5px] text-fg-subtle">Nothing stood out yet. That&apos;s what practice is for.</p>}
        </Card>
      </div>

      <Card className="p-5">
        <h3 className="mb-3 text-sm font-medium text-fg">What a strong answer looks like</h3>
        <ChatMarkdown text={card.strongAnswer} />
      </Card>

      {card.nextSteps.length > 0 && (
        <section>
          <h3 className="mb-3 text-sm font-medium text-fg">Practice next</h3>
          <div className="flex flex-wrap gap-2">
            {card.nextSteps.filter((n) => /^\/[a-z0-9\-/]*$/.test(n.href)).map((n) => (
              <Link key={n.href + n.label} href={n.href} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-fg hover:border-line-strong">
                {n.label} <ArrowRight className="h-3.5 w-3.5 text-fg-subtle" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-2 border-t border-line pt-6">
        <Button onClick={begin}><RotateCcw className="h-4 w-4" /> Same setup, new question</Button>
        <Button variant="secondary" onClick={() => setPhase("setup")}>Change setup</Button>
        <Button variant="ghost" onClick={() => setPhase("live")}>Back to transcript</Button>
      </div>
    </div>
  );
}
