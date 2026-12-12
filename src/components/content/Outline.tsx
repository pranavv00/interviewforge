"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, List } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Heading } from "./markdown";

export default function Outline({ headings, mobile = false }: { headings: Heading[]; mobile?: boolean }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (mobile || !headings.length) return;
    const sections = headings.map(({ id }) => document.getElementById(id));
    function update() {
      if (!list.current?.clientHeight) return;
      let current = "";
      for (const heading of sections) {
        if (!heading) continue;
        if (heading.getBoundingClientRect().top > 130) break;
        current = heading.id;
      }
      setActive(current);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [headings, mobile]);

  useEffect(() => {
    const panel = list.current;
    const current = panel?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!panel || !current) return;
    const top = current.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    if (top < 0 || top + current.offsetHeight > panel.clientHeight) panel.scrollTop += top - 12;
  }, [active]);

  if (!headings.length) return null;
  return (
    <nav aria-label="On this page" className={mobile ? "mb-7 rounded-md border border-line xl:hidden" : "mb-7 hidden xl:block"}>
      {mobile ? (
        <button className="flex w-full items-center gap-2 px-4 py-3 text-sm font-medium" aria-expanded={open} onClick={() => setOpen(!open)}>
          <List className="size-4 text-fg-muted" aria-hidden />On this page
          <ChevronDown className={cn("ml-auto size-4 transition-transform", open && "rotate-180")} aria-hidden />
        </button>
      ) : <h2 className="mb-3 text-sm font-medium">On this page</h2>}
      {(!mobile || open) && (
        <ul ref={list} className={cn("max-h-[36dvh] overflow-y-auto overscroll-contain p-1 text-[13px] leading-snug", mobile && "mx-3 mb-3")}>
          {headings.map(({ title, id, depth }) => (
            <li key={id}>
              <a href={`#${id}`} onClick={mobile ? () => setOpen(false) : undefined}
                aria-current={id === active ? "location" : undefined}
                className={cn("block border-l border-line-strong py-1.5 pr-2 text-fg-muted transition-colors [overflow-wrap:anywhere] hover:text-fg aria-[current=location]:border-accent aria-[current=location]:text-fg",
                  depth === 2 ? "pl-3" : "pl-6")}>
                {title}
              </a>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
