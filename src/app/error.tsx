"use client";

import { RotateCcw } from "lucide-react";
import { Button, ButtonLink, Container, PageHeader } from "@/components/ui";

export default function PageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Container className="max-w-3xl pt-16 sm:pt-24">
      <PageHeader
        eyebrow="Interview Forge"
        title="This page couldn’t load"
        description="Try again. If the problem continues, send us the page link and what you were doing."
        className="pb-6"
      />
      <div className="flex flex-wrap gap-3">
        <Button onClick={reset}><RotateCcw aria-hidden className="size-4" /> Try again</Button>
        <ButtonLink href="/contact" variant="secondary">Report a problem</ButtonLink>
        <ButtonLink href="/" variant="ghost">Go home</ButtonLink>
      </div>
    </Container>
  );
}
