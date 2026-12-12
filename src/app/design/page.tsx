import type { Metadata } from "next";
import { Activity, MousePointer2, Sparkles } from "lucide-react";
import { Container, Eyebrow } from "@/components/ui";
import DesignStudio from "@/components/design/DesignStudio";

export const metadata: Metadata = {
  title: "System Design Canvas: Sketch, Load-Test and Critique Your Design",
  description:
    "Free system design practice canvas. Drag in load balancers, caches, queues and databases, simulate traffic to see what saturates first, and get a staff-engineer critique. No login.",
  alternates: { canonical: "/design" },
};

const STEPS = [
  {
    icon: MousePointer2,
    title: "Sketch",
    body: "Pick an interview prompt or start blank. Drag in components, connect them, and note the technology and policy on each one. Everything saves in your browser.",
  },
  {
    icon: Activity,
    title: "Stress it",
    body: "Simulate traffic from 1× to 100×. Load flows along your connections, caches absorb hits, rate limiters shed, and the first component to saturate turns red.",
  },
  {
    icon: Sparkles,
    title: "Defend it",
    body: "Ask for a critique. A skeptical staff engineer scores the design, points at the exact components at risk, and lists the follow-ups an interviewer will ask.",
  },
];

export default function DesignPage() {
  return (
    <>
      <DesignStudio />
      <section aria-labelledby="design-how" className="border-t border-line">
        <Container className="py-14">
          <Eyebrow className="mb-3">How it works</Eyebrow>
          <h2 id="design-how" className="max-w-xl text-2xl font-semibold tracking-[-0.02em] text-fg">
            Practice the round, not just the diagram.
          </h2>
          <div className="mt-8 grid gap-8 sm:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, body }) => (
              <div key={title}>
                <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                <h3 className="mt-3 text-[15px] font-medium text-fg">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{body}</p>
              </div>
            ))}
          </div>
          <p className="mt-10 max-w-2xl text-[13px] leading-relaxed text-fg-subtle">
            The load model is a teaching approximation: steady-state requests per second with round default capacities per component. It ignores latency, queueing and retries, so use it to reason about bottlenecks, not to size production systems.
          </p>
        </Container>
      </section>
    </>
  );
}
