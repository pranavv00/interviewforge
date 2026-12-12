import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, ChevronDown } from "lucide-react";
import { ButtonLink, Card, Container, Eyebrow, PageHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Technical interview guides and study plans",
  description: "See how eight interview rounds are scored, what tends to go wrong and how to prepare in 4, 8 or 12 weeks.",
  alternates: { canonical: "/guides" },
};

const rounds = [
  {
    id: "assessment",
    title: "Online assessment",
    tests: "Can you turn a written prompt into working code under a time limit? Read every task before you decide where to spend your first 20 minutes.",
    scored: "Hidden tests check correctness. Large inputs can expose a solution that exceeds the time or memory limit.",
    pitfalls: "Spending the whole round on one hard task, or skipping empty inputs, duplicates and maximum sizes.",
    practice: [
      ["Spot patterns on a timer", "/patterns"],
      ["Try two array problems back to back", "/dsa/arrays"],
    ],
  },
  {
    id: "coding",
    title: "DSA coding",
    tests: "Can you explain why an algorithm works while you write it? Start with a simple solution and identify the repeated work you can remove.",
    scored: "Interviewers listen for a clear invariant, a reason to choose the data structure, correct code and a time and space analysis.",
    pitfalls: "Naming a pattern without checking its assumptions. For example, a window that shrinks when the sum gets too large can fail with negative numbers.",
    practice: [
      ["Trace a sliding window", "/dsa/arrays/sliding-window"],
      ["Explain a solution in a mock", "/mock"],
    ],
  },
  {
    id: "ai-coding",
    title: "AI-assisted coding",
    tests: "In this newer 2026 format, you may use an AI assistant. Confirm the rules first. Break the task into pieces and decide what to delegate.",
    scored: "Show your decomposition, give the assistant a precise prompt, verify its output with your own tests and debug any failures out loud.",
    pitfalls: "Pasting the whole spec into a prompt, trusting generated tests or accepting a library call you cannot explain.",
    practice: [
      ["Request a review and test each suggestion", "/code-review"],
      ["Find a bug in unfamiliar code", "/debug"],
    ],
  },
  {
    id: "debugging",
    title: "Debugging and code comprehension",
    tests: "Can you read unfamiliar code and locate a fault? Predict the output for a small input, then trace where the actual state first diverges.",
    scored: "A reproducible failure, a testable hypothesis, a small fix and a regression test all count. Explain which evidence ruled out other causes.",
    pitfalls: "Changing several things at once, fixing only the sample input or rewriting working code before reproducing the bug.",
    practice: [
      ["Trace a debugging drill", "/debug"],
      ["Check the fix in code review", "/code-review"],
    ],
  },
  {
    id: "system-design",
    title: "System design",
    tests: "For mid-level and senior roles, expect to turn an open-ended request into a service. Start with a user action, traffic estimates and a latency target.",
    scored: "Connect each design choice to a constraint. Walk through a read and a write, then explain what happens if a dependency fails.",
    pitfalls: "Drawing caches and queues before locating a bottleneck, or skipping data consistency and recovery.",
    practice: [
      ["Study the building blocks", "/system-design"],
      ["Design a URL shortener", "/system-design/real-world-systems/url-shortener"],
    ],
  },
  {
    id: "object-design",
    title: "Low-level and object-oriented design",
    tests: "Can you model rules in code that is easy to change? Sketch a booking system, then add cancellations or a second pricing policy.",
    scored: "Show who owns each piece of state, how callers use the public interface and how tests prevent invalid transitions such as a double booking.",
    pitfalls: "Starting with a design pattern, giving one class every responsibility or forgetting what happens when two requests arrive together.",
    practice: [
      ["Review classes in your language", "/languages"],
      ["Get feedback on a small implementation", "/code-review"],
    ],
  },
  {
    id: "behavioral",
    title: "Behavioral",
    tests: "How do you work with others when the answer is unclear? Pick one real disagreement and tell it in four parts — situation, task, action and result (STAR).",
    scored: "Make your own decision clear. Explain whose input changed your thinking, what happened and what you learned.",
    pitfalls: "Speaking only in terms of “we,” spending too long on background or giving a tidy ending with no evidence.",
    practice: [
      ["Draft a STAR story", "/stories"],
      ["Rehearse follow-up questions", "/mock"],
    ],
  },
  {
    id: "hiring-manager",
    title: "Hiring manager",
    tests: "Can you take responsibility at the scope this role needs? Choose a project where you had to trade off speed, quality and team capacity.",
    scored: "Connect your decisions to the outcome for users or colleagues. Explain what you owned, what you delegated and why this role fits your next step.",
    pitfalls: "Reciting a résumé, claiming a team result without explaining your part or leaving no time to ask how the team defines success.",
    practice: [
      ["Outline a project decision", "/stories"],
      ["Practice a two-minute project walkthrough", "/mock"],
    ],
  },
] as const;

const plans = [
  [
    ["Time two array problems and identify the slowest step.", "/dsa/arrays"],
    ["Drill missed patterns and explain each choice aloud.", "/patterns"],
    ["Trace two bugs and write a regression test for each.", "/debug"],
    ["Run a mock, then repeat the lowest-scoring part.", "/mock"],
  ],
  [
    ["Solve one problem aloud to set a baseline.", "/mock"],
    ["Compare two pointers with a sliding window.", "/dsa/arrays"],
    ["Trace tree traversals and graph searches by hand.", "/dsa"],
    ["Revisit missed patterns without looking at notes.", "/review"],
    ["Find an off-by-one error and test the boundary.", "/debug"],
    ["Sketch a service and walk through a failed write.", "/system-design"],
    ["Draft stories about conflict, failure and ownership.", "/stories"],
    ["Run a full mock and retest one weak area.", "/mock"],
  ],
  [
    ["Choose one language and implement a stack and a queue.", "/languages"],
    ["Compare array scans and hash lookups on the same input.", "/dsa"],
    ["Drill window, pointer and prefix sum prompts.", "/patterns"],
    ["Write recursive and iterative tree traversals.", "/dsa/trees"],
    ["Use BFS and DFS on the same graph.", "/dsa/graphs"],
    ["Define a state and recurrence for two DP problems.", "/dsa/dynamic-programming"],
    ["Redo due problems from memory and explain the pattern.", "/review"],
    ["Reproduce three failures before editing any code.", "/debug"],
    ["Model a booking API and verify the suggested changes.", "/code-review"],
    ["Estimate traffic and design a URL shortener.", "/system-design"],
    ["Rehearse one project win and one difficult trade-off.", "/stories"],
    ["Take two mocks and compare feedback on the same skill.", "/mock"],
  ],
] as const;

const references = [
  ["NeetCode 150", "https://neetcode.io/practice"],
  ["System Design Primer", "https://github.com/donnemartin/system-design-primer"],
  ["Behavioral questions", "https://www.techinterviewhandbook.org/behavioral-interview-questions/"],
  ["Operating Systems: Three Easy Pieces", "https://pages.cs.wisc.edu/~remzi/OSTEP/"],
];

function StudyPlans() {
  return (
    <section id="plans" className="border-t border-line py-9">
      <h2 className="text-2xl font-semibold tracking-[-0.025em]">Weekly study plans</h2>
      <p className="mt-3 text-[15px] leading-relaxed text-fg-muted">
        Pick the time you have left. Start each session with your{" "}
        <Link href="/review" className="text-fg underline decoration-accent underline-offset-4">review queue</Link>.
        Swap a week for a round your recruiter has confirmed.
      </p>
      <Card className="mt-6 divide-y divide-line">
        {plans.map((weeks) => (
          <details key={weeks.length} name="study-plan" open={weeks.length === 4} className="group px-4 sm:px-6">
            <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-medium [&::-webkit-details-marker]:hidden">
              {weeks.length}-week plan
              <ChevronDown aria-hidden className="size-4 text-fg-muted transition-transform group-open:rotate-180" />
            </summary>
            <ol className="divide-y divide-line pb-3">
              {weeks.map(([task, href], index) => (
                <li key={task}>
                  <Link className="flex items-baseline gap-3 py-3 text-sm leading-relaxed text-fg-muted hover:text-fg" href={href}>
                    <span className="w-14 shrink-0 font-mono text-xs">Week {index + 1}</span>
                    <span className="flex-1">{task}</span>
                    <ArrowRight aria-hidden className="size-3.5 shrink-0 self-center" />
                  </Link>
                </li>
              ))}
            </ol>
          </details>
        ))}
      </Card>
    </section>
  );
}

export default function GuidesPage() {
  return (
    <Container className="pt-8 sm:pt-14">
      <PageHeader
        eyebrow="Interview guides"
        title="What each interview round tests"
        description="Use the rounds on your schedule to choose what to practice. Formats and scoring vary by team, so ask your recruiter about timing and allowed tools."
        actions={<ButtonLink variant="secondary" href="#plans">Weekly plans <ArrowDown aria-hidden className="size-4" /></ButtonLink>}
      />
      <div className="grid gap-8 lg:grid-cols-[16rem_1fr] lg:gap-16">
        <div>
          <div className="border-t border-line pt-6 lg:sticky lg:top-20">
            <Eyebrow className="mb-3">Jump to a round</Eyebrow>
            <ol className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-1">
              {rounds.map(({ id, title }, index) => (
                <li key={id}>
                  <a href={`#${id}`} className="flex gap-3 py-2 text-sm text-fg-muted hover:text-fg">
                    <span aria-hidden className="font-mono text-xs leading-5">0{index + 1}</span>{title}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="min-w-0">
          {rounds.map(({ id, title, tests, scored, pitfalls, practice }, index) => (
            <section id={id} key={id} className="border-t border-line py-8 first:pt-6">
              <h2 className="flex items-baseline gap-3 text-2xl font-semibold tracking-[-0.025em]">
                <span aria-hidden className="font-mono text-sm font-normal text-fg-muted">0{index + 1}</span>{title}
              </h2>
              <p className="mt-3 max-w-[68ch] text-[15px] leading-relaxed">{tests}</p>
              <dl className="mt-5 grid gap-4 text-sm leading-relaxed sm:grid-cols-2 sm:gap-7">
                <div>
                  <dt className="font-medium">How it’s scored</dt>
                  <dd className="mt-1 text-fg-muted">{scored}</dd>
                </div>
                <div>
                  <dt className="font-medium">Common mistakes</dt>
                  <dd className="mt-1 text-fg-muted">{pitfalls}</dd>
                </div>
              </dl>
              <ul aria-label={`Practice for ${title}`} className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
                {practice.map(([label, href]) => (
                  <li key={href}>
                    <Link className="inline-flex items-center gap-2 py-1 text-sm font-medium hover:underline hover:underline-offset-4" href={href}>
                      {label} <ArrowRight aria-hidden className="size-3.5 shrink-0 text-accent" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <StudyPlans />
          <aside className="border-t border-line pt-6">
            <h2 className="font-semibold tracking-[-0.02em]">Further reading</h2>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
              {references.map(([name, href]) => (
                <li key={href}>
                  <a className="inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg" href={href}>
                    {name}<ArrowUpRight aria-hidden className="size-3.5" />
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </Container>
  );
}
