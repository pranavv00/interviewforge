import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { CardLink, Container, PageHeader } from "@/components/ui";
import { RoadmapProgress } from "@/components/roadmap/progress";
import { getRoadmaps, roadmapDetails } from "./data";

export const metadata: Metadata = {
  title: "Interview prep roadmaps",
  description: "Choose a role or interview topic and follow a sequence of skills, projects and practice resources.",
  alternates: { canonical: "/roadmaps" },
};

export default function RoadmapsPage() {
  return (
    <Container className="max-w-5xl pt-8 sm:pt-14">
      <PageHeader
        eyebrow="Learn"
        title="Roadmaps"
        description="Pick a role or topic. Each step pairs a few skills with a project to try. Check off steps as you go and pick up where you left off in this browser."
      />
      <ul className="space-y-3">
        {getRoadmaps().map(({ id, title, description, path }) => {
          const { steps, duration } = roadmapDetails(path);
          return (
            <li key={id}>
              <CardLink
                href={`/roadmaps/${id}`}
                className="grid grid-cols-[1fr_auto] items-start gap-x-4 gap-y-5 p-5 sm:grid-cols-[1fr_11rem_auto] sm:items-center sm:gap-8 sm:p-6"
              >
                <div>
                  <h2 className="text-xl font-semibold tracking-[-0.025em]">{title}</h2>
                  <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-fg-muted">{description}</p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="mb-2 font-mono text-xs text-fg-muted">{duration}</p>
                  <RoadmapProgress roadmapId={id} stepIds={steps.map((step) => step.id)} />
                </div>
                <ArrowUpRight aria-hidden className="col-start-2 row-start-1 mt-1 size-4 text-fg-muted transition-colors group-hover:text-accent sm:col-start-3 sm:mt-0" />
              </CardLink>
            </li>
          );
        })}
      </ul>
    </Container>
  );
}
