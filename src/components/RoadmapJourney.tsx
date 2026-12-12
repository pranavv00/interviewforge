import Link from "next/link";
import Markdown from "react-markdown";
import { ArrowUpRight, CodeXml, FileText, PlayCircle } from "lucide-react";
import { Badge } from "@/components/ui";
import Timeline from "@/components/roadmap/Timeline";
import type { RoadmapStep } from "@/lib/content";
import { getSearchIndex } from "@/lib/search-index";

const resourceTypes = {
  youtube: { label: "YouTube", Icon: PlayCircle },
  article: { label: "Article", Icon: FileText },
  practice: { label: "Practice", Icon: CodeXml },
};

const aliases: Record<string, string> = {
  "two pointers": "two pointer technique",
  arrays: "array basics",
  strings: "string basics",
  bst: "binary search tree",
  "bfs/dfs in graphs": "graph bfs & dfs",
  "knapsack problem": "0-1 knapsack problem",
  indexing: "database indexing",
  sharding: "database sharding",
  "consistency models": "database consistency models",
  "eviction policies": "cache eviction policies",
  "circuit breakers": "circuit breaker pattern",
  "url shortener": "url shortener design",
};

function shortTitle(title: string) {
  return title.toLowerCase().replace(/\s+\([^()]*\)$/, "").trim();
}

function skillLookup() {
  const topics = new Map<string, string>();
  for (const item of getSearchIndex()) {
    if (item.kind !== "topic" || item.href.startsWith("/roadmaps/")) continue;
    topics.set(item.title.toLowerCase(), item.href);
    topics.set(shortTitle(item.title), item.href);
  }

  return (skill: string) => {
    const name = shortTitle(skill);
    return topics.get(skill.toLowerCase()) ?? topics.get(name) ??
      topics.get(aliases[name] ?? name.replace(/s$/, ""));
  };
}

function InlineText({ children }: { children: string }) {
  return (
    <Markdown allowedElements={["a", "strong", "em", "code", "br"]} unwrapDisallowed
      components={{
        a: ({ href, children }) => <a className="text-fg underline underline-offset-4" href={href}>{children}</a>,
        em: ({ children }) => <span className="font-medium text-fg">{children}</span>,
        strong: ({ children }) => <strong className="font-semibold text-fg">{children}</strong>,
      }}
    >
      {children}
    </Markdown>
  );
}

function StepBody({ step, lookup }: { step: RoadmapStep; lookup: ReturnType<typeof skillLookup> }) {
  // Omit the unsupported percentage from the original pattern overview.
  const description = step.description.replace("The high-ROI patterns used in 90% of interview questions.", "Recognize when to use a window, a prefix sum or two pointers.");
  return (
    <div className="space-y-5 text-sm leading-relaxed [overflow-wrap:anywhere]">
      <p className="text-[15px] text-fg-muted"><InlineText>{description}</InlineText></p>
      {step.skills.length > 0 && (
        <div>
          <h3 className="mb-2 font-medium">Key skills</h3>
          <ul className="flex flex-wrap gap-1.5">
            {step.skills.map((skill) => {
              const href = lookup(skill);
              return (
                <li key={skill} className="max-w-full">
                  {href ? (
                    <Link href={href} className="inline-flex max-w-full rounded-md">
                      <Badge tone="outline" className="rounded-md text-xs text-fg transition-colors hover:bg-surface-2">
                        {skill}<ArrowUpRight aria-hidden className="size-3 shrink-0 text-accent" />
                      </Badge>
                    </Link>
                  ) : (
                    <Badge className="rounded-md text-xs">{skill}</Badge>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div className="rounded-md border border-line bg-bg-subtle p-4">
        <h3 className="mb-1 font-medium">Project</h3>
        <p className="text-fg-muted"><InlineText>{step.project}</InlineText></p>
      </div>
      {!!step.resources?.length && (
        <div>
          <h3 className="mb-1 font-medium">Resources</h3>
          <ul className="divide-y divide-line">
            {step.resources.map(({ type, title, url }) => {
              const { Icon, label } = resourceTypes[type];
              return (
                <li key={url}>
                  <a href={url} target="_blank" rel="noopener noreferrer"
                    className="group flex items-center gap-3 py-2.5 text-fg-muted hover:text-fg">
                    <Icon aria-hidden className="size-4 shrink-0" />
                    <span className="flex flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-3">
                      <span className="w-16 shrink-0 font-mono text-xs">{label}</span>
                      <span className="text-fg group-hover:underline group-hover:underline-offset-4">{title}</span>
                    </span>
                    <ArrowUpRight aria-hidden className="size-4 shrink-0" />
                    <span className="sr-only">Opens in a new tab</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function RoadmapJourney({ roadmapId, steps }: { roadmapId: string; steps: RoadmapStep[] }) {
  const lookup = skillLookup();
  return (
    <Timeline
      key={roadmapId}
      roadmapId={roadmapId}
      steps={steps.map((step) => ({
        id: step.id,
        title: step.title.replace(/^.*?Phase\s+\d+:\s*/i, ""),
        body: <StepBody step={step} lookup={lookup} />,
      }))}
    />
  );
}
