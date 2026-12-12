import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { Pattern } from "@/data/types";

export function PatternNotes({ pattern }: { pattern: Pattern }) {
  return (
    <div className="space-y-4 text-sm leading-relaxed">
      <p>{pattern.signal}</p>
      <ul className="list-disc space-y-1 pl-5 text-fg-muted marker:text-fg-subtle">
        {pattern.cues.map(cue => <li key={cue}>{cue}</li>)}
      </ul>
      <p className="font-mono text-xs leading-relaxed text-fg-muted">{pattern.complexity}</p>
      {pattern.lesson && <LessonLink href={`/${pattern.lesson}`} />}
    </div>
  );
}

export function LessonLink({ href }: { href: string }) {
  return (
    <Link href={href} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm font-medium text-fg underline decoration-accent underline-offset-4">
      Open lesson <ArrowUpRight size={15} /><span className="sr-only"> in a new tab</span>
    </Link>
  );
}
