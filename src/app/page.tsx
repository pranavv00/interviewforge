import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, Binary, Bot, Bug, BookOpen, Brain, FileCode2, Lock, MessagesSquare,
  Network, Repeat, ScanSearch, Sparkles, Target, Users,
} from "lucide-react";
import { getAllContent, type ContentNode } from "@/lib/content";
import { PATTERNS } from "@/data/patterns";
import { PATTERN_PROBLEMS } from "@/data/pattern-problems";
import { DEBUG_DRILLS } from "@/data/debug-drills";
import { BEHAVIORAL_QUESTIONS } from "@/data/behavioral";
import { ARENA_QUESTIONS } from "@/data/arena-questions";
import { Badge, ButtonLink, Container, Eyebrow, Kbd } from "@/components/ui";

export const metadata = { alternates: { canonical: "/" } };

function countTopics(nodes: ContentNode[]): number {
  return nodes.reduce((n, x) => n + (x.type === "directory" ? countTopics(x.children ?? []) : /readme\.md$/i.test(x.path) ? 0 : 1), 0);
}

const SECTIONS = [
  { dir: "dsa", title: "DSA", href: "/dsa", icon: Binary, line: "Arrays to DP, taught as patterns you can recognize." },
  { dir: "system-design", title: "System Design", href: "/system-design", icon: Network, line: "Building blocks, trade-offs, and full designs." },
  { dir: "ai-engineering", title: "AI Engineering", href: "/ai-engineering", icon: Sparkles, line: "LLMs, RAG, agents and evals, the new interview staple." },
  { dir: "languages", title: "Languages", href: "/languages", icon: BookOpen, line: "Java, C++, Python and SQL internals they actually ask." },
] as const;

/** A static, realistic product vignette: a coding interview turn and its scorecard. */
function HeroVignette() {
  return (
    <div className="relative mx-auto mt-16 w-full max-w-5xl animate-fade-up [animation-delay:150ms]">
      <div className="overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_40px_120px_-40px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="ml-3 font-mono text-[11.5px] text-fg-subtle">interviewforge / mock · coding · mid-level</span>
          <span className="ml-auto font-mono text-[11.5px] tabular-nums text-fg-subtle">18:42 / 40:00</span>
        </div>
        <div className="grid md:grid-cols-[1.35fr_1fr]">
          <div className="space-y-5 border-b border-line p-5 text-left md:border-b-0 md:border-r sm:p-6">
            <div>
              <p className="mb-1.5 font-mono text-[10.5px] uppercase tracking-wider text-fg-subtle">You</p>
              <div className="rounded-xl rounded-tr-sm bg-surface-2 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-fg">
                Sliding window: grow right, shrink left while the sum exceeds k. O(n) time, O(1) space.
              </div>
            </div>
            <div>
              <p className="mb-1.5 font-mono text-[10.5px] uppercase tracking-wider text-fg-subtle">Interviewer</p>
              <p className="text-[13.5px] leading-relaxed text-fg">
                Before you code it, walk me through <code className="rounded border border-line bg-surface-2 px-1 font-mono text-[12px]">nums = [1, -1, 5, -2, 3], k = 3</code>. What happens when the window sum drops below k because of a negative?
              </p>
            </div>
            <div>
              <p className="mb-1.5 font-mono text-[10.5px] uppercase tracking-wider text-fg-subtle">You</p>
              <div className="rounded-xl rounded-tr-sm bg-surface-2 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-fg">
                Ah. Shrinking isn&apos;t monotonic with negatives. Prefix sums plus a hash map of first-seen index instead<span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-blink bg-accent" />
              </div>
            </div>
          </div>
          <div className="space-y-4 bg-bg-subtle p-5 text-left sm:p-6">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10.5px] uppercase tracking-wider text-fg-subtle">Scorecard</p>
              <Badge tone="accent">Lean hire</Badge>
            </div>
            {[
              ["Approach", 3, "Pivoted to prefix sums after one counterexample."],
              ["Testing", 2, "Didn't test negatives until prompted."],
              ["Complexity", 4, "Stated O(n) / O(n) unprompted."],
            ].map(([name, score, ev]) => (
              <div key={name as string}>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[13px] text-fg">{name}</span>
                  <span className="flex gap-1">
                    {[1, 2, 3, 4].map((i) => (
                      <span key={i} className={`h-1.5 w-4 rounded-full ${i <= (score as number) ? ((score as number) >= 3 ? "bg-success" : "bg-accent") : "bg-surface-2"}`} />
                    ))}
                  </span>
                </div>
                <p className="text-[12px] leading-snug text-fg-subtle">“{ev}”</p>
              </div>
            ))}
            <div className="rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] text-fg-muted">
              Next: <span className="text-fg">Prefix Sum</span> lesson → 5 pattern drills → review in 2 days
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const counts = Object.fromEntries(SECTIONS.map((s) => [s.dir, countTopics(getAllContent(s.dir))]));
  const totalTopics = Object.values(counts).reduce((a, b) => a + b, 0);

  const stats = [
    { value: totalTopics, label: "lessons" },
    { value: PATTERN_PROBLEMS.length, label: "pattern drills" },
    { value: DEBUG_DRILLS.length, label: "debugging drills" },
    { value: ARENA_QUESTIONS.length + BEHAVIORAL_QUESTIONS.length, label: "practice questions" },
  ];

  return (
    <div className="overflow-x-clip">
      {/* Hero */}
      <section className="relative pb-24 pt-16 sm:pt-24">
        <div className="bg-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-[620px] opacity-60" aria-hidden="true" />
        <Container className="text-center">
          <Link
            href="/mock"
            className="group mx-auto inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 py-1 pl-1 pr-3 text-[13px] text-fg-muted backdrop-blur transition-colors hover:border-line-strong hover:text-fg animate-fade-up"
          >
            <Badge tone="accent">New</Badge>
            Practice the AI-assisted coding round
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
          <h1 className="mx-auto mt-8 max-w-4xl text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.045em] text-fg sm:text-6xl md:text-7xl animate-fade-up [animation-delay:60ms]">
            Interview prep that <span className="font-display italic font-normal tracking-[-0.02em] text-accent">sticks.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-[17px] leading-relaxed text-fg-muted sm:text-lg animate-fade-up [animation-delay:100ms]">
            Structured lessons, drills that train recognition, and AI interviewers that push back instead of flattering you. Then spaced repetition, so you still know it on interview day.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row animate-fade-up [animation-delay:140ms]">
            <ButtonLink href="/mock" size="lg">Start a mock interview <ArrowRight className="h-4 w-4" /></ButtonLink>
            <ButtonLink href="/roadmaps" size="lg" variant="secondary">Follow a roadmap</ButtonLink>
          </div>
          <p className="mt-5 text-[13px] text-fg-subtle animate-fade-up [animation-delay:180ms]">
            Free. No login. Press <Kbd>⌘K</Kbd> to search everything.
          </p>
          <HeroVignette />
        </Container>
      </section>

      {/* Honest numbers */}
      <section className="border-y border-line bg-bg-subtle">
        <Container className="grid grid-cols-2 divide-line md:grid-cols-4 md:divide-x">
          {stats.map((s) => (
            <div key={s.label} className="px-2 py-8 text-center md:py-10">
              <p className="text-3xl font-semibold tabular-nums tracking-[-0.03em] text-fg sm:text-4xl">{s.value}</p>
              <p className="mt-1 text-[13px] text-fg-muted">{s.label}</p>
            </div>
          ))}
        </Container>
      </section>

      {/* The loop */}
      <section className="py-24 sm:py-32">
        <Container>
          <div className="max-w-2xl">
            <Eyebrow className="mb-3">The method</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-fg sm:text-[2.6rem] sm:leading-[1.1]">
              Reading feels like learning. <span className="text-fg-muted">It isn&apos;t.</span>
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-fg-muted">
              Every topic runs through the same loop. Learn it once, recognize it fast, prove it under pressure, then review it right before you&apos;d forget it.
            </p>
          </div>
          <ol className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-4">
            {[
              { n: "01", icon: BookOpen, title: "Learn", body: "Tight lessons with code, trade-offs and the follow-ups interviewers actually ask.", href: "/dsa", cta: "Lessons" },
              { n: "02", icon: ScanSearch, title: "Recognize", body: "Spot the pattern from a problem statement in 30 seconds. Catch the bug in code you didn't write.", href: "/patterns", cta: "Pattern trainer" },
              { n: "03", icon: Target, title: "Prove", body: "Explain it back to a tutor, get your code grilled, run a full mock with a scorecard.", href: "/mock", cta: "Mock interview" },
              { n: "04", icon: Repeat, title: "Retain", body: "Spaced repetition on patterns, not memorized solutions. Each review lands right before you'd forget.", href: "/review", cta: "Review queue" },
            ].map((s) => (
              <li key={s.n} className="group flex flex-col bg-surface p-6">
                <div className="flex items-center justify-between">
                  <s.icon className="h-5 w-5 text-fg-subtle transition-colors group-hover:text-accent" aria-hidden="true" />
                  <span className="font-mono text-xs text-fg-subtle">{s.n}</span>
                </div>
                <h3 className="mt-8 text-lg font-semibold tracking-[-0.01em] text-fg">{s.title}</h3>
                <p className="mt-2 flex-1 text-[14px] leading-relaxed text-fg-muted">{s.body}</p>
                <Link href={s.href} className="mt-6 inline-flex items-center gap-1 text-[13px] font-medium text-fg hover:text-accent">
                  {s.cta} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* AI that pushes back */}
      <section className="border-t border-line py-24 sm:py-32">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
            <div className="lg:sticky lg:top-24 lg:self-start">
              <Eyebrow className="mb-3">AI practice partners</Eyebrow>
              <h2 className="text-3xl font-semibold tracking-[-0.03em] text-fg sm:text-[2.6rem] sm:leading-[1.1]">
                AI that <span className="font-display italic font-normal">pushes back.</span>
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-fg-muted">
                Most AI interview tools hand everyone an 88/100 and “Great approach!”. Ours are built to grade like a hiring committee. Every claim cites your own words. Every bug comes with the input that breaks it. Hints come one rung at a time.
              </p>
              <ul className="mt-8 space-y-3 text-[14px] text-fg-muted">
                {["Grounded in the lesson you're reading, not the open internet", "Calibrated scorecards with quoted evidence, never inflated", "Never invents facts in your behavioral stories", "Free, rate-limited fairly, nothing stored by us"].map((x) => (
                  <li key={x} className="flex gap-3"><span className="mt-2 h-1 w-3 shrink-0 rounded-full bg-accent" />{x}</li>
                ))}
              </ul>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { icon: MessagesSquare, title: "Mock interviewer", href: "/mock", body: "Coding, system design, behavioral and AI-assisted rounds at your level.", sample: "“Traffic just went 10x with a 100x launch burst. What breaks first?”" },
                { icon: FileCode2, title: "Code review", href: "/code-review", body: "Paste a solution. Get failing inputs, true complexity and follow-ups.", sample: "Fails on [1, -1, 5, -2, 3], k=3: expected 4, got 0." },
                { icon: Brain, title: "Lesson tutor", href: "/dsa/arrays/sliding-window", body: "Explain it back, get quizzed, or get a twist on the constraint.", sample: "“Negatives are now allowed. Does your window still shrink correctly?”" },
                { icon: Users, title: "Story coach", href: "/stories", body: "Turn real experience into STAR stories a bar-raiser believes.", sample: "“You said ‘we’ 9 times. What did you decide?”" },
              ].map((f) => (
                <Link key={f.title} href={f.href} className="group flex flex-col rounded-xl border border-line bg-surface p-5 transition-colors hover:border-line-strong">
                  <div className="flex items-center gap-2.5">
                    <f.icon className="h-4 w-4 text-accent" aria-hidden="true" />
                    <h3 className="font-medium text-fg">{f.title}</h3>
                    <ArrowUpRight className="ml-auto h-4 w-4 text-fg-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                  </div>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-fg-muted">{f.body}</p>
                  <p className="mt-5 rounded-lg border border-line bg-bg-subtle px-3 py-2.5 font-mono text-[12px] leading-relaxed text-fg-muted">{f.sample}</p>
                </Link>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* Built for 2026 interviews */}
      <section className="border-t border-line bg-bg-subtle py-24 sm:py-32">
        <Container>
          <div className="max-w-2xl">
            <Eyebrow className="mb-3">Built for how interviews work now</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-[-0.03em] text-fg sm:text-[2.6rem] sm:leading-[1.1]">
              The loop changed. <span className="text-fg-muted">Your prep should too.</span>
            </h2>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Bot, title: "AI-assisted rounds", body: "Some companies now let you code with an AI assistant. You're graded on decomposing, prompting, and catching what it gets wrong.", href: "/mock", cta: "Practice the round" },
              { icon: Bug, title: "Debugging rounds", body: "Reading and fixing unfamiliar code is replacing some puzzle rounds. Train it with drills, including AI-written bugs.", href: "/debug", cta: "Debug drills" },
              { icon: Network, title: "Design at mid-level", body: "System design now shows up for L4/E4 loops. Learn the building blocks, then defend trade-offs live.", href: "/system-design", cta: "System design" },
              { icon: Sparkles, title: "AI engineering", body: "RAG, agents, evals and guardrails come up in SWE loops, not just ML roles.", href: "/ai-engineering", cta: "AI engineering" },
            ].map((x) => (
              <div key={x.title} className="flex flex-col rounded-xl border border-line bg-surface p-5">
                <x.icon className="h-5 w-5 text-fg-subtle" aria-hidden="true" />
                <h3 className="mt-6 font-medium text-fg">{x.title}</h3>
                <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-fg-muted">{x.body}</p>
                <Link href={x.href} className="mt-5 inline-flex items-center gap-1 text-[13px] font-medium text-fg hover:text-accent">{x.cta} <ArrowRight className="h-3.5 w-3.5" /></Link>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Curriculum */}
      <section className="border-t border-line py-24 sm:py-32">
        <Container>
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="max-w-xl">
              <Eyebrow className="mb-3">Curriculum</Eyebrow>
              <h2 className="text-3xl font-semibold tracking-[-0.03em] text-fg sm:text-[2.6rem] sm:leading-[1.1]">One place. In order.</h2>
              <p className="mt-4 text-[16px] leading-relaxed text-fg-muted">No 100-tab chaos. Every section is sequenced, so you always know what&apos;s next.</p>
            </div>
            <ButtonLink href="/roadmaps" variant="secondary">See role roadmaps <ArrowRight className="h-4 w-4" /></ButtonLink>
          </div>
          <div className="mt-12 divide-y divide-line overflow-hidden rounded-2xl border border-line">
            {SECTIONS.map((s) => (
              <Link key={s.dir} href={s.href} className="group flex items-center gap-5 bg-surface px-5 py-5 transition-colors hover:bg-surface-2 sm:px-6">
                <s.icon className="h-5 w-5 shrink-0 text-fg-subtle group-hover:text-accent" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium text-fg">
                    {s.title}
                    {s.dir === "ai-engineering" && <Badge tone="accent">New</Badge>}
                  </p>
                  <p className="truncate text-[13.5px] text-fg-muted">{s.line}</p>
                </div>
                <span className="hidden font-mono text-[12.5px] tabular-nums text-fg-subtle sm:block">{counts[s.dir]} lessons</span>
                <ArrowRight className="h-4 w-4 text-fg-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            ))}
            <Link href="/patterns" className="group flex items-center gap-5 bg-surface px-5 py-5 transition-colors hover:bg-surface-2 sm:px-6">
              <ScanSearch className="h-5 w-5 shrink-0 text-fg-subtle group-hover:text-accent" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-fg">Pattern library</p>
                <p className="truncate text-[13.5px] text-fg-muted">The recognizable shapes behind most coding questions, each with cues and complexity.</p>
              </div>
              <span className="hidden font-mono text-[12.5px] tabular-nums text-fg-subtle sm:block">{PATTERNS.length} patterns</span>
              <ArrowRight className="h-4 w-4 text-fg-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
        </Container>
      </section>

      {/* Free */}
      <section className="border-t border-line py-24 sm:py-32">
        <Container className="max-w-3xl text-center">
          <Lock className="mx-auto h-5 w-5 text-fg-subtle" aria-hidden="true" />
          <h2 className="mt-6 text-3xl font-semibold tracking-[-0.03em] text-fg sm:text-5xl sm:leading-[1.05]">
            The paid stuff, <span className="font-display italic font-normal text-accent">free.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-fg-muted">
            AI mock interviews, code review, spaced repetition, study plans. Elsewhere they sit behind subscriptions. Here they don&apos;t. No login, no trial, no upsell. Your progress lives in your browser and exports in one click.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <ButtonLink href="/dashboard" size="lg">Set your interview date <ArrowRight className="h-4 w-4" /></ButtonLink>
            <ButtonLink href="/dsa" size="lg" variant="ghost">Just start reading</ButtonLink>
          </div>
        </Container>
      </section>
    </div>
  );
}
