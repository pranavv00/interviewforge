import type { Metadata } from "next";
import { Container, PageHeader } from "@/components/ui";
import CodeReview from "@/components/ai/CodeReview";

export const metadata: Metadata = {
  title: "AI Code Review for Interview Solutions",
  description: "Paste your coding-interview solution and get interviewer-grade feedback: concrete failing inputs, real complexity, edge cases and follow-up questions.",
  alternates: { canonical: "/code-review" },
};

export default function CodeReviewPage() {
  return (
    <Container className="pb-10 pt-10">
      <PageHeader
        eyebrow="Practice · AI"
        title={<>Get your solution <span className="font-display italic font-normal text-fg-muted">grilled.</span></>}
        description="An interviewer traces your code on edge cases. Every bug comes with a concrete failing input, not vague advice. You also get your real complexity and the follow-ups they'll ask."
      />
      <CodeReview />
    </Container>
  );
}
