import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ButtonLink, Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "About",
  description: "Why Interview Forge is free, how practice works and where your progress lives.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <Container className="max-w-3xl pt-8 sm:pt-14">
      <PageHeader eyebrow="About Interview Forge" title={<>Prep that <span className="font-display italic">sticks.</span></>} />
      <div className="prose-forge">
        <p>
          Interview Forge is a place to study for technical interviews. Read a short explanation,
          try the pattern on a new problem, then revisit it in your <Link href="/review">review queue</Link>.
          Spaced repetition gives you another chance to recall the idea after a break.
        </p>
        <h2>Why it’s free</h2>
        <p>
          Getting feedback shouldn’t depend on a coaching budget or a friend who can run a mock.
          The notes, drills and AI practice tools are all free, no login required.
        </p>
        <h2>Where your work goes</h2>
        <p>
          Your browser saves your study plan, completed steps and review schedule on this device.
          Clearing site data removes them.
        </p>
        <p>
          When you ask for AI feedback, our server sends your text to an Anthropic model.
          We don’t store your inputs on our servers. We may limit requests to keep the tools available.
          Read the <Link href="/privacy">privacy policy</Link> for details.
        </p>
        <h2>Who builds it</h2>
        <p>
          Pranav Gawande builds Interview Forge. Find him on{" "}
          <a href="https://github.com/pranavv00">GitHub</a> or <a href="https://x.com/pranvv27">X</a>.
        </p>
      </div>
      <ButtonLink href="/roadmaps" className="mt-4">Browse roadmaps <ArrowRight aria-hidden className="size-4" /></ButtonLink>
    </Container>
  );
}
