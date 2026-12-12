import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, BookOpen, MessagesSquare, Repeat, ScanSearch } from "lucide-react";
import { ButtonLink, Card, Container, PageHeader } from "@/components/ui";
import Glossary from "@/components/start/Glossary";
import StudyPath from "@/components/start/StudyPath";
import { paths } from "@/components/start/paths";
import { getCurriculum } from "@/lib/content";

export const metadata: Metadata = {
  title: "Start here",
  description: "Find an interview prep path for your experience level, from your first array to staff-level system design. Look up unfamiliar terms in plain English.",
  alternates: { canonical: "/start" },
};

const cycle = [
  { title: "Learn", icon: BookOpen, text: "Read one lesson. Trace the example on paper, then mark the lesson complete." },
  { title: "Recognize", icon: ScanSearch, text: "Try a new prompt in the pattern trainer. Name the clue that tells you how to start." },
  { title: "Prove", icon: MessagesSquare, text: "Explain your decisions in a mock interview. Pick one piece of feedback to work on." },
  { title: "Retain", icon: Repeat, text: "Open the review queue tomorrow. Try to recall the idea before checking your notes." },
];

function MoreLessons() {
  const onPath = new Set(paths[0].steps.map((step) => step.href));
  const lessons = ["dsa", "system-design", "ai-engineering"].flatMap((dir) => {
    const topics = getCurriculum(dir)?.categories.flatMap(({ items }) => items) ?? [];
    return topics.filter((topic) => topic.type === "file" && topic.difficulty === "beginner")
      .map(({ title, path, minutes }) => ({ title, href: "/" + path.slice(0, -3), minutes }))
      .filter(({ href }) => !onPath.has(href))
      .slice(0, 2);
  });

  if (!lessons.length) return null;
  return (
    <section aria-labelledby="more-lessons">
      <h2 id="more-lessons" className="mb-3 text-lg font-semibold tracking-[-0.02em]">More beginner lessons</h2>
      <ul className="divide-y divide-line">
        {lessons.map(({ title, href, minutes }) => (
          <li key={href}>
            <Link href={href} className="group flex items-center gap-2 py-3 text-sm">
              <span className="mr-auto decoration-accent underline-offset-4 group-hover:underline">{title}</span>
              {minutes && <span className="font-mono text-xs whitespace-nowrap text-fg-muted">{minutes} min</span>}
              <ArrowRight size={14} aria-hidden="true" className="shrink-0 text-fg-muted group-hover:text-accent" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function StartPage() {
  return (
    <Container className="pb-20 pt-8 sm:pt-10">
      <PageHeader
        eyebrow="Learn"
        title={<>Start <span className="font-display italic">here</span></>}
        description="Pick the description that sounds most like you. Take one step today and come back when you’re ready. Your progress stays in this browser. Free, no login."
        actions={
          <ButtonLink href="#glossary" variant="secondary">
            Look up a term <ArrowDown size={15} aria-hidden="true" />
          </ButtonLink>
        }
      />
      <StudyPath>
        <div className="space-y-8">
          <Card id="how-it-works" className="p-5 sm:p-6">
            <h2 className="text-lg font-semibold tracking-[-0.02em]">How Interview Forge works</h2>
            <ol className="mt-5 space-y-5">
              {cycle.map(({ title, icon: Icon, text }) => (
                <li key={title} className="flex gap-3">
                  <Icon size={17} className="mt-0.5 shrink-0 text-fg-muted" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold tracking-[-0.02em]">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-fg-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <ButtonLink href="#path" size="sm" variant="secondary" className="mt-5 lg:hidden">
              Back to your path <ArrowUp size={14} aria-hidden="true" />
            </ButtonLink>
          </Card>
          <MoreLessons />
        </div>
      </StudyPath>
      <Glossary />
    </Container>
  );
}
