import type { Metadata } from "next";
import { Container, PageHeader } from "@/components/ui";
import StoryBuilder from "@/components/ai/StoryBuilder";

export const metadata: Metadata = {
  title: "Behavioral Story Builder (STAR)",
  description: "Turn your real experiences into strong STAR answers. A bar-raiser style coach flags vague claims, missing metrics and 'we' vs 'I', without inventing facts.",
  alternates: { canonical: "/stories" },
};

export default function StoriesPage() {
  return (
    <Container className="pb-10 pt-10">
      <PageHeader
        eyebrow="Practice · AI"
        title={<>Your stories, <span className="font-display italic font-normal text-fg-muted">sharpened.</span></>}
        description="Behavioral rounds decide your level. Build a bank of real stories, one per competency, and have a bar-raiser push on ownership, numbers and trade-offs."
      />
      <StoryBuilder />
    </Container>
  );
}
