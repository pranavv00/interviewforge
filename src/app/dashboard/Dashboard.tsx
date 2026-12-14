"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronRight, Flame } from "lucide-react";
import { Badge, ButtonLink, Card, Container, PageHeader, Progress } from "@/components/ui";
import { useDailyChecks } from "@/components/practice/daily";
import { roadmapFinished } from "@/components/roadmap/progress";
import { LoadingPractice } from "@/components/practice/session";
import type { Topic } from "@/components/practice/topics";
import { daysUntilInterview, dueReviews, effectiveStreak, isCompleted, useHydrated, useProgress } from "@/lib/progress";
import { CONTENT_SECTIONS } from "@/lib/nav";
import { localDateKey } from "@/lib/utils";
import Activity from "./Activity";
import Plan from "./Plan";
import DataControls from "./DataControls";

type Props = {
  topics: Topic[];
  steps: Record<string, number[]>;
  patterns: { id: string; name: string }[];
};

export default function Dashboard(props: Props) {
  const hydrated = useHydrated();
  return (
    <Container className="py-8 [overflow-wrap:anywhere] sm:py-12">
      {hydrated ? <Today {...props} /> : (
        <>
          <PageHeader title="Today" />
          <div className="grid gap-5 lg:grid-cols-2"><LoadingPractice /><LoadingPractice /></div>
        </>
      )}
    </Container>
  );
}

function roadmapId(topic: Topic) {
  return topic.href.slice("/roadmaps/".length);
}

function Today({ topics, patterns, steps }: Props) {
  const progress = useProgress();
  const checks = useDailyChecks();
  const [now, setNow] = useState(() => new Date());
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const today = localDateKey(now);
  const days = daysUntilInterview(progress);
  const streak = effectiveStreak(progress);
  const finished = new Set(topics.filter(t => isCompleted(progress, t.path) ||
    (t.section === "roadmaps" && roadmapFinished(roadmapId(t), steps[t.path]))).map(t => t.path));
  const focused = topics.filter(t => !progress.plan.focus?.length || progress.plan.focus.includes(t.section));
  const next = focused.find(t => !finished.has(t.path));
  const studied = focused.some(t => {
    if (t.section === "roadmaps" && checks["roadmap:" + roadmapId(t)] && finished.has(t.path)) return true;
    const item = progress.completed[t.path];
    return item && localDateKey(new Date(item.at)) === today;
  });
  const weakest = patterns.filter(p => progress.patternStats[p.id]?.total >= 2).map(p => {
    const stats = progress.patternStats[p.id];
    return { ...p, accuracy: stats.right / stats.total };
  }).sort((a, b) => a.accuracy - b.accuracy).slice(0, 4);

  return (
    <>
      <PageHeader
        eyebrow={`Today · ${now.toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" })}`}
        title={greeting}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={streak ? "accent" : "neutral"} className="gap-1.5 px-3 py-1 text-sm">
              <Flame size={15} /> {streak}-day streak
            </Badge>
            {days !== null && (
              <Badge tone="outline" className="gap-1.5 px-3 py-1 text-sm">
                <CalendarDays size={15} />
                {days === 0 ? "Interview today" : days < 0 ? "Interview date passed" : `${days} ${days === 1 ? "day" : "days"} to interview`}
              </Badge>
            )}
          </div>
        }
        className="pb-7"
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid min-w-0 gap-5">
          <Plan key={today + revision} checks={checks} plan={progress.plan} due={dueReviews(progress).length} next={next} studied={studied} focus={weakest[0]?.id} />
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-semibold tracking-[-0.02em]">Continue reading</h2>
            {progress.recent.length ? (
              <ul className="divide-y divide-line">
                {progress.recent.slice(0, 4).map(item => (
                  <li key={item.path}>
                    <Link className="flex items-center justify-between gap-3 py-3 text-[15px] hover:underline" href={item.href}>
                      {item.title} <ChevronRight size={16} className="shrink-0 text-fg-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-muted">Your recent lessons will appear here. <Link href={next?.href ?? "/dsa"} className="text-fg underline underline-offset-4">Start reading</Link></p>
            )}
          </Card>
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-semibold tracking-[-0.02em]">Weakest patterns</h2>
            {weakest.length ? (
              <ul className="divide-y divide-line">
                {weakest.map(p => (
                  <li key={p.id}>
                    <Link className="flex items-center gap-3 py-3 text-[15px] hover:underline" href={`/patterns?focus=${encodeURIComponent(p.id)}`}>
                      <span className="flex-1">{p.name}</span>
                      <span className="font-mono text-xs text-fg-muted">{Math.round(100 * p.accuracy)}% correct</span>
                      <ChevronRight size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <>
                <p className="mb-4 text-sm text-fg-muted">Try a pattern twice to see its accuracy here. Practice the ones you miss most.</p>
                <ButtonLink variant="secondary" size="sm" href="/patterns">Practice patterns</ButtonLink>
              </>
            )}
          </Card>
        </div>
        <div className="grid min-w-0 gap-5">
          <Activity activity={progress.activity} today={now} />
          <Card className="space-y-5 p-5 sm:p-6">
            <h2 className="text-lg font-semibold tracking-[-0.02em]">Section progress</h2>
            {CONTENT_SECTIONS.map(({ dir, title }) => {
              const items = topics.filter(t => t.section === dir);
              const completed = items.filter(t => finished.has(t.path)).length;
              return (
                <div key={dir} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <Link href={`/${dir}`} className="hover:underline">{title}</Link>
                    <span className="font-mono text-xs text-fg-muted">{completed} / {items.length}</span>
                  </div>
                  <Progress value={items.length ? 100 * completed / items.length : 0} />
                </div>
              );
            })}
          </Card>
        </div>
      </div>
      <DataControls refresh={() => setRevision(r => r + 1)} />
    </>
  );
}
