"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronRight, Circle } from "lucide-react";
import { Card, Progress } from "@/components/ui";
import { isCompleted, useProgress, type ProgressState } from "@/lib/progress";
import { cn } from "@/lib/utils";
import { topicsIn, type Chapter } from "./topics";

function Rows({ nodes, progress, depth = 0 }: { nodes: Chapter[]; progress: ProgressState; depth?: number }) {
  const Heading = depth === 0 ? "h2" : "h3";
  return (
    <ul>
      {nodes.map(({ title, href, topic, children }, i) => {
        if (!topic) {
          return (
            <li key={i} className={cn("mt-8", depth === 0 && "mt-11")}>
              <Heading className={cn("mb-2.5 font-semibold tracking-[-0.02em]", depth === 0 ? "text-xl" : "text-base")}>
                {href ? (
                  <Link className="inline-flex items-center gap-1.5 hover:text-accent" href={href}>
                    {title}<ChevronRight className="size-4 text-fg-muted" aria-hidden />
                  </Link>
                ) : title}
              </Heading>
              <Rows nodes={children ?? []} progress={progress} depth={depth + 1} />
            </li>
          );
        }

        const complete = isCompleted(progress, topic.path);
        const Icon = complete ? CheckCircle2 : Circle;
        return (
          <li key={topic.path} className="border-b border-line first:border-t">
            <Link href={topic.href} prefetch={false}
              className="group -mx-2 flex min-w-0 items-center gap-3 rounded-md px-2 py-3.5 transition-colors hover:bg-surface sm:gap-4">
              <Icon aria-hidden className={cn("size-4 shrink-0", complete ? "text-success" : "text-fg-subtle")} />
              {complete && <span className="sr-only">Completed</span>}
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-snug font-medium [overflow-wrap:anywhere]">{title}</span>
                {topic.description && <span className="mt-1 block truncate text-[13px] text-fg-muted">{topic.description}</span>}
              </span>
              <span className="font-mono text-xs whitespace-nowrap text-fg-muted">{topic.minutes} min</span>
              <ChevronRight aria-hidden className="hidden size-4 text-fg-subtle group-hover:text-fg sm:block" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function Curriculum({ tree }: { tree: Chapter[] }) {
  const progress = useProgress();
  const topics = new Map(topicsIn(tree).map((topic) => [topic.path, topic]));
  const completed = [...topics.keys()].filter((path) => isCompleted(progress, path)).length;
  const recent = progress.recent.find((item) => topics.has(item.path));
  const destination = recent ? topics.get(recent.path) : topics.values().next().value;

  return (
    <>
      <Card className="mb-8 flex flex-col gap-4 rounded-lg p-4 sm:flex-row sm:items-center sm:gap-8 sm:px-5">
        <div className="shrink-0 sm:w-44">
          <p className="mb-2 text-[13px] font-medium tabular-nums">{completed} of {topics.size} complete</p>
          <Progress value={completed / topics.size * 100} />
        </div>
        {destination && (
          <Link href={destination.href} className="group flex min-w-0 flex-1 items-center gap-3 border-t border-line pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-fg-muted">{recent ? "Continue where you left off" : "Start here"}</span>
              <span className="mt-1 block truncate text-sm font-medium group-hover:underline">{destination.title}</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-accent transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        )}
      </Card>
      <Rows nodes={tree} progress={progress} />
    </>
  );
}
