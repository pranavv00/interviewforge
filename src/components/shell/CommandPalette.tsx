"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CornerDownLeft, FileText, Search, SunMoon, LayoutDashboard } from "lucide-react";
import type { SearchItem } from "@/lib/search-index";
import { cn } from "@/lib/utils";
import { Kbd } from "@/components/ui";
import { toggleTheme } from "./ThemeToggle";

export const OPEN_PALETTE_EVENT = "forge-open-palette";

export function openCommandPalette() {
  window.dispatchEvent(new Event(OPEN_PALETTE_EVENT));
}

type Entry = { id: string; title: string; subtitle?: string; group: string; href?: string; action?: "theme"; icon: "page" | "topic" | "action" };

/** Score a candidate: prefix > word-start > substring > subsequence. 0 = no match. */
function score(text: string, q: string) {
  const t = text.toLowerCase();
  if (t.startsWith(q)) return 100;
  if (t.includes(" " + q)) return 80;
  if (t.includes(q)) return 60;
  let i = 0;
  for (const ch of t) if (ch === q[i]) i++;
  return i === q.length ? 20 : 0;
}

export default function CommandPalette({ pages }: { pages: SearchItem[] }) {
  const router = useRouter();
  const [topics, setTopics] = useState<SearchItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
    restoreFocus.current?.focus?.();
  }, []);

  useEffect(() => {
    const onOpen = () => {
      if (open) return;
      restoreFocus.current = document.activeElement as HTMLElement;
      setFailed(false);
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.repeat) return;
      const target = e.target as HTMLElement;
      const typing = target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) close();
        else onOpen();
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        onOpen();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
    };
  }, [close, open]);

  useEffect(() => {
    if (!open || topics) return;
    const controller = new AbortController();
    fetch("/search-topics.json", { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(data => {
        if (!Array.isArray(data)) throw new Error();
        setTopics(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [open, topics]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  const entries = useMemo<Entry[]>(() => {
    if (!open) return [];
    const q = query.trim().toLowerCase();
    const items = q && topics ? pages.concat(topics) : pages;
    const actions: Entry[] = [
      { id: "a-dash", title: "Open dashboard", group: "Actions", href: "/dashboard", icon: "action" },
      { id: "a-theme", title: "Toggle light / dark theme", group: "Actions", action: "theme", icon: "action" },
    ];
    const all: Entry[] = [
      ...actions,
      ...items.map((it) => ({
        id: it.href,
        title: it.title,
        subtitle: it.description,
        group: it.kind === "page" ? "Pages" : it.section,
        href: it.href,
        icon: it.kind,
      })),
    ];
    if (!q) return all.slice(0, 14);
    return all
      .map((e) => ({ e, s: Math.max(score(e.title, q), score(e.group, q) * 0.5, e.subtitle ? score(e.subtitle, q) * 0.4 : 0) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 30)
      .map((x) => x.e);
  }, [open, pages, topics, query]);

  const activate = (e: Entry | undefined) => {
    if (!e) return;
    if (e.action === "theme") toggleTheme();
    close();
    if (e.href) router.push(e.href);
  };


  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, Math.max(0, entries.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      activate(entries[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      e.preventDefault(); // keep focus inside the dialog
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh]" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 bg-bg/70 backdrop-blur-[2px] animate-fade-in" onClick={close} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search and commands"
        className="relative w-full max-w-xl overflow-hidden rounded-xl border border-line-strong bg-surface shadow-2xl shadow-black/40 animate-fade-up"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder="Search topics, tools and pages…"
            className="h-12 w-full bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-subtle"
            role="combobox"
            aria-label="Search topics, tools and pages"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={entries[active] ? `pal-${active}` : undefined}
          />
          <Kbd>esc</Kbd>
        </div>
        <div ref={listRef} id="palette-list" role="listbox" className="max-h-[52vh] overflow-y-auto p-2">
          {query && !topics && (
            <p role="status" className="px-3 py-2 text-sm text-fg-muted">
              {failed ? "Topic search unavailable. Reopen search to retry." : "Loading topics…"}
            </p>
          )}
          {topics && entries.length === 0 && <p className="px-3 py-10 text-center text-sm text-fg-muted">No results for “{query}”.</p>}
          {entries.map((e, i) => {
            const header = i === 0 || e.group !== entries[i - 1].group;
            const Ico = e.icon === "action" ? (e.id === "a-theme" ? SunMoon : LayoutDashboard) : e.icon === "topic" ? FileText : ArrowRight;
            return (
              <div key={e.id + i}>
                {header && <p className="px-3 pb-1 pt-3 font-mono text-[11px] uppercase tracking-wider text-fg-subtle">{e.group}</p>}
                <div
                  id={`pal-${i}`}
                  data-idx={i}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => activate(e)}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2",
                    i === active ? "bg-surface-2 text-fg" : "text-fg-muted",
                  )}
                >
                  <Ico className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-fg">{e.title}</p>
                    {e.subtitle && <p className="truncate text-xs text-fg-subtle">{e.subtitle}</p>}
                  </div>
                  {i === active && <CornerDownLeft className="h-3.5 w-3.5 text-fg-subtle" aria-hidden="true" />}
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-[11.5px] text-fg-subtle">
          <span className="flex items-center gap-1.5"><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
          <span className="flex items-center gap-1.5"><Kbd>↵</Kbd> open</span>
          <span className="ml-auto flex items-center gap-1.5"><Kbd>/</Kbd> anywhere</span>
        </div>
      </div>
    </div>
  );
}
