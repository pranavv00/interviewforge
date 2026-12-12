import type { Metadata } from "next";
import Link from "next/link";
import { Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Interview Forge handles local progress, AI requests and page analytics.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <Container className="max-w-3xl pt-8 sm:pt-14">
      <PageHeader eyebrow="Interview Forge" title="Privacy policy" description="Last updated: December 13, 2026" />
      <div className="prose-forge">
        <p>Interview Forge requires no account. We don’t sell your data.</p>
        <h2>Progress on your device</h2>
        <p>
          We save your study plan, completion history, reviews, saved stories and practice results in your
          browser’s local storage (localStorage). They stay in that browser profile and don’t
          automatically sync across devices. Anyone using the same profile may see them.
        </p>
        <p>
          To remove this information, clear site data for Interview Forge in your browser settings.
          We can’t restore it for you.
        </p>
        <h2>AI practice</h2>
        <p>
          When you use an AI feature, our server sends the text you submit, including relevant
          code and conversation history, to Anthropic to generate a response. We use the text
          only for that request and don’t save it on our servers.
        </p>
        <p>
          Anthropic processes requests under its own{" "}
          <a href="https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data">API retention policy</a>.
          Remove personal details, passwords and confidential code before submitting anything.
        </p>
        <p>
          To limit abuse, our server keeps a daily request count in memory using your IP address
          when available. This counter contains no prompt text.
        </p>
        <h2>Page analytics</h2>
        <p>
          We use <a href="https://vercel.com/docs/analytics/privacy-policy">Vercel Web Analytics</a>{" "}
          for privacy-friendly traffic statistics, such as which pages people visit and which
          browsers they use. These reports help us decide what to improve.
        </p>
        <h2>Questions</h2>
        <p>
          <Link href="/contact">Contact us</Link> about privacy or read the <Link href="/terms">terms of use</Link>.
        </p>
      </div>
    </Container>
  );
}
