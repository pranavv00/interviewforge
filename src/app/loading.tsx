import { LoaderCircle } from "lucide-react";
import { Container } from "@/components/ui";

export default function Loading() {
  return (
    <Container className="flex min-h-[50vh] items-center justify-center">
      <div role="status" className="flex items-center gap-2.5 text-sm text-fg-muted">
        <LoaderCircle aria-hidden className="size-4 text-accent motion-safe:animate-spin" />
        Loading…
      </div>
    </Container>
  );
}
