import type { Metadata } from "next";
import Link from "next/link";
import { Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "Guidelines for using Interview Forge study materials and AI practice tools.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <Container className="max-w-3xl pt-8 sm:pt-14">
      <PageHeader eyebrow="Interview Forge" title="Terms of use" description="Last updated: December 13, 2026" />
      <div className="prose-forge">
        <p>
          Interview Forge offers educational materials and practice tools for free, no login required.
          By using the site, you agree to these terms.
        </p>
        <h2>Practice and feedback</h2>
        <p>
          Our notes, drills and mock interview scores are for learning. We can’t guarantee an
          interview, a passing score or a job offer. AI feedback can be inaccurate. Check the
          reasoning and test any code before relying on it.
        </p>
        <h2>Acceptable use</h2>
        <ul>
          <li>Follow the rules of any interview or assessment you take.</li>
          <li>Only submit material you have permission to share. Leave out secrets and private information.</li>
          <li>Don’t abuse the service, disrupt access for others or bypass rate limits.</li>
          <li>Don’t scrape the AI endpoints or use bots or scripts to submit automated requests.</li>
        </ul>
        <h2>Availability and data</h2>
        <p>
          We may limit AI requests or restrict access in response to abuse. Tools and content
          may change or be temporarily unavailable.
        </p>
        <p>
          Your progress is saved in your browser’s local storage. AI requests send the text you
          submit to Anthropic for a response. See our <Link href="/privacy">privacy policy</Link>{" "}
          for details about storage and analytics.
        </p>
        <p>If you have questions about these terms, <Link href="/contact">get in touch</Link>.</p>
      </div>
    </Container>
  );
}
