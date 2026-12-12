import type { Metadata } from "next";
import { ArrowDown } from "lucide-react";
import { ButtonLink, Container, PageHeader } from "@/components/ui";
import Classics from "@/components/reading/Classics";
import HackerNews from "@/components/reading/HackerNews";
import { READINGS } from "@/data/reading-list";
import { getFileContent } from "@/lib/content";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "The reading list",
  description: "Explore engineering papers, essays and guides with interview questions to practice, related lessons and top stories from Hacker News.",
  alternates: { canonical: "/reading" },
};

export default function ReadingPage() {
  const lessonTitles: Record<string, string> = {};
  for (const { relatedLesson } of READINGS) {
    if (!relatedLesson) continue;
    const title = getFileContent(relatedLesson.slice(1) + ".md")?.meta.title;
    if (typeof title === "string") lessonTitles[relatedLesson] = title;
  }

  return (
    <Container className="pb-20 pt-8 sm:pt-10">
      <PageHeader
        eyebrow="Resources"
        title={<>The <span className="font-display italic">reading</span> list</>}
        description="Read one piece, then close the tab and explain the trade-off in your own words. Each pick comes with a question or exercise to try."
        actions={
          <ButtonLink href="#hacker-news" variant="secondary" className="lg:hidden">
            Trending on Hacker News <ArrowDown size={15} aria-hidden="true" />
          </ButtonLink>
        }
      />
      <div className="grid items-start gap-14 border-t border-line pt-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
        <Classics lessonTitles={lessonTitles} />
        <HackerNews />
      </div>
    </Container>
  );
}
