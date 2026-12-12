import type { Metadata } from "next";
import { Container } from "@/components/ui";
import Planner from "@/components/plan/Planner";

export const metadata: Metadata = {
  title: "Job Plan",
  description: "Turn a job description into a weekly interview prep plan with ranked skills, likely rounds, practice questions and lessons. Free, no login.",
  alternates: { canonical: "/plan" },
};

export default function PlanPage() {
  return (
    <Container className="py-8 sm:py-12">
      <Planner />
    </Container>
  );
}
