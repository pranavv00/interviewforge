"use client";

import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { Button, ButtonLink, Container, Kbd, PageHeader } from "@/components/ui";
import { openCommandPalette } from "@/components/shell/CommandPalette";
import { NAV_GROUPS } from "@/lib/nav";

const sections = NAV_GROUPS.flatMap((group) => group.links)
  .filter(({ href }) => ["/roadmaps", "/dsa", "/system-design", "/guides"].includes(href));

export default function NotFound() {
  return (
    <Container className="max-w-3xl pt-16 sm:pt-24">
      <PageHeader
        eyebrow="Error 404"
        title="Page not found"
        description="This link may have moved. Search for the topic or start with one of the sections below."
        className="pb-6"
      />
      <div className="flex flex-wrap gap-3">
        <Button onClick={openCommandPalette}>
          <Search aria-hidden className="size-4" /> Search <Kbd>⌘K</Kbd>
        </Button>
        <ButtonLink variant="secondary" href="/">Go home</ButtonLink>
      </div>
      <ul className="mt-10 divide-y divide-line border-y border-line">
        {sections.map(({ href, title, description }) => (
          <li key={href}>
            <Link className="group flex items-center justify-between gap-4 py-4" href={href}>
              <span>
                <span className="block font-medium">{title}</span>
                <span className="text-sm text-fg-muted">{description}</span>
              </span>
              <ArrowRight aria-hidden className="size-4 shrink-0 text-fg-muted group-hover:text-accent" />
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}
