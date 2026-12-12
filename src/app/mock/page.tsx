import type { Metadata } from "next";
import { Container, PageHeader } from "@/components/ui";
import MockInterview from "@/components/ai/MockInterview";

export const metadata: Metadata = {
  title: "AI Mock Interview",
  description: "Free AI mock interviews for coding, system design, behavioral and AI-assisted rounds, with a calibrated, evidence-based scorecard.",
  alternates: { canonical: "/mock" },
};

export default function MockPage() {
  return (
    <Container className="pb-10 pt-10">
      <PageHeader
        eyebrow="Practice · AI"
        title={<>Mock interview. <span className="font-display italic font-normal text-fg-muted">Honest scorecard.</span></>}
        description="A realistic interviewer for coding, system design, behavioral, and the new AI-assisted round. You get a hiring-committee style scorecard that quotes your own answers. Free, no login."
      />
      <MockInterview />
    </Container>
  );
}
