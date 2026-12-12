import type { Metadata } from "next";
import { ArrowUpRight, CircleDot, Mail, MessageCircle } from "lucide-react";
import { Card, Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Contact",
  description: "Report a bug, suggest a topic or get in touch with the builder of Interview Forge.",
  alternates: { canonical: "/contact" },
};

const email = "gawandepranav27@gmail.com";
const channels = [
  { title: "Email", detail: email, href: `mailto:${email}`, Icon: Mail },
  { title: "GitHub issues", detail: "Report a bug or suggest a topic", href: "https://github.com/pranavv00/interviewforge/issues", Icon: CircleDot },
  { title: "X", detail: "@pranvv27", href: "https://x.com/pranvv27", Icon: MessageCircle },
];

export default function ContactPage() {
  return (
    <Container className="max-w-3xl pt-8 sm:pt-14">
      <PageHeader
        eyebrow="Interview Forge"
        title="Get in touch"
        description="Found a mistake or a broken drill? Include the page link, what you expected and what happened. Use email for anything private."
      />
      <Card className="divide-y divide-line">
        {channels.map(({ title, detail, href, Icon }) => (
          <a key={title} href={href} className="group flex items-center gap-4 p-5 sm:p-6">
            <Icon aria-hidden className="size-5 shrink-0 text-fg-muted" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium group-hover:underline group-hover:underline-offset-4">{title}</span>
              <span className="mt-1 block text-sm text-fg-muted [overflow-wrap:anywhere]">{detail}</span>
            </span>
            <ArrowUpRight aria-hidden className="size-4 shrink-0 text-fg-muted transition-colors group-hover:text-accent" />
          </a>
        ))}
      </Card>
    </Container>
  );
}
