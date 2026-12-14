"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, CircleCheck, CalendarCheck } from "lucide-react";
import { Button } from "@/components/ui";
import { isCompleted, progressActions, useProgress, useUnsavedProgress } from "@/lib/progress";

interface Props {
  path: string;
  title: string;
  href: string;
  previous?: string;
  next?: string;
}

export default function TopicActions({ path, title, href, previous, next }: Props) {
  const router = useRouter();
  const progress = useProgress();
  const unsaved = useUnsavedProgress();
  const complete = isCompleted(progress, path);
  const Icon = complete ? CircleCheck : Check;

  useEffect(() => { progressActions.visit(path, title, href); }, [path, title, href]);

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"]'))) return;
      const to = event.key === "j" || event.key === "]" ? next : event.key === "k" || event.key === "[" ? previous : null;
      if (!to || document.querySelector('dialog[open], [aria-modal="true"]')) return;
      event.preventDefault();
      router.push(to);
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, [previous, next, router]);

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button variant={complete ? "secondary" : "primary"} aria-pressed={complete}
        aria-label={complete ? "Undo completion" : "Mark as complete"}
        onClick={() => progressActions.toggleComplete(path, title)}>
        <Icon className="size-4" aria-hidden />{complete ? "Completed" : "Mark as complete"}
      </Button>
      {unsaved && <span role="alert" className="text-sm text-warn">Progress is only in this tab. Export a backup on the dashboard before leaving.</span>}
      <span role="status">
        {complete && progress.reviews[path] && (
          <Link className="flex items-center gap-1.5 text-sm text-success hover:underline" href="/review">
            <CalendarCheck aria-hidden className="size-4" />Review scheduled
          </Link>
        )}
      </span>
    </div>
  );
}
