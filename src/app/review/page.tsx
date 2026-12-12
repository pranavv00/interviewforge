import { getHeadings } from "@/components/content/markdown";
import { getFileContent } from "@/lib/content";
import { practiceTopics } from "@/components/practice/topics";
import ReviewQueue, { type Lesson } from "./ReviewQueue";

export const metadata = {
  alternates: { canonical: "/review" },
  title: "Review queue",
  description: "Recall the ideas behind your lessons and practice recognizing patterns with spaced repetition.",
};

export default function ReviewPage() {
  const lessons: Record<string, Lesson> = {};
  for (const { path, title, href } of practiceTopics()) {
    const file = getFileContent(path);
    if (!file) continue;
    const headings = getHeadings(file.content).filter(h => h.depth === 2).map(h => h.title);
    lessons[path] = { title, href, description: file.meta.description ?? "", headings };
  }
  return <ReviewQueue lessons={lessons} />;
}
