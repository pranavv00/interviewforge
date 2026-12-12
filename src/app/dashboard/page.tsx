import { practiceTopics } from "@/components/practice/topics";
import { getRoadmapSteps } from "@/lib/content";
import { PATTERNS } from "@/data/patterns";
import Dashboard from "./Dashboard";

export const metadata = {
  alternates: { canonical: "/dashboard" },
  title: "Today",
  description: "Follow your study plan, pick up your next lesson and see which patterns need practice.",
};

export default function DashboardPage() {
  const topics = practiceTopics();
  const steps = Object.fromEntries(topics.filter(t => t.section === "roadmaps")
    .map(t => [t.path, getRoadmapSteps(t.path).map(step => step.id)]));
  const patterns = PATTERNS.map(({ id, name }) => ({ id, name }));
  return <Dashboard topics={topics} steps={steps} patterns={patterns} />;
}
