"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import Logo from "@/components/Logo";
import { NAV_GROUPS, type NavGroup } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Badge, ButtonLink, Kbd } from "@/components/ui";
import { Icon } from "./Icon";
import ThemeToggle from "./ThemeToggle";
import { openCommandPalette } from "./CommandPalette";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

function Dropdown({ group, pathname }: { group: NavGroup; pathname: string }) {
  // Open state is tied to the path it was opened on, so navigating closes it without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = useCallback((v: boolean | ((o: boolean) => boolean)) => {
    setOpenOn((prev) => {
      const cur = prev === pathname;
      const next = typeof v === "function" ? v(cur) : v;
      return next ? pathname : null;
    });
  }, [pathname]);
  const ref = useRef<HTMLDivElement>(null);
  const active = group.links.some((l) => isActive(pathname, l.href));
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  return (
    <div ref={ref} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "inline-flex h-8 items-center gap-1 rounded-md px-3 text-[13.5px] transition-colors",
          active || open ? "text-fg" : "text-fg-muted hover:text-fg",
        )}
      >
        {group.title}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute left-0 top-full pt-2">
          <div className="w-[340px] rounded-xl border border-line-strong bg-surface p-1.5 shadow-2xl shadow-black/30 animate-fade-in">
            {group.links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-surface-2",
                  isActive(pathname, l.href) && "bg-surface-2",
                )}
              >
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-bg-subtle text-fg-muted">
                  <Icon name={l.icon} className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-medium text-fg">
                    {l.title}
                    {l.badge && <Badge tone={l.badge === "AI" ? "accent" : "neutral"} className="px-1.5 py-0 text-[10.5px]">{l.badge}</Badge>}
                  </span>
                  <span className="block text-[12.5px] leading-snug text-fg-subtle">{l.description}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function TopNav() {
  const pathname = usePathname();
  const [mobileOpenOn, setMobileOpenOn] = useState<string | null>(null);
  const mobileOpen = mobileOpenOn === pathname;
  const setMobileOpen = (fn: (o: boolean) => boolean) => setMobileOpenOn(fn(mobileOpen) ? pathname : null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
  }, [mobileOpen]);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full border-b transition-colors duration-200",
        scrolled || mobileOpen ? "border-line bg-bg/80 backdrop-blur-xl" : "border-transparent bg-bg/0",
      )}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded-md focus:bg-surface focus:px-3 focus:py-1.5 focus:text-sm">
        Skip to content
      </a>
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-6 px-5 sm:px-8">
        <Logo />
        <nav aria-label="Primary" className="hidden items-center md:flex">
          {NAV_GROUPS.map((g) => (
            <Dropdown key={g.title} group={g} pathname={pathname} />
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={openCommandPalette}
            className="hidden h-8 items-center gap-2 rounded-md border border-line bg-surface/60 pl-2.5 pr-1.5 text-[13px] text-fg-subtle transition-colors hover:border-line-strong hover:text-fg-muted sm:inline-flex"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="pr-6">Search</span>
            <Kbd>⌘K</Kbd>
          </button>
          <button
            type="button"
            aria-label="Search"
            onClick={openCommandPalette}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-2 hover:text-fg sm:hidden"
          >
            <Search className="h-4 w-4" />
          </button>
          <ThemeToggle />
          <ButtonLink href="/dashboard" size="sm" variant="primary" className="ml-1 hidden sm:inline-flex">
            Dashboard
          </ButtonLink>
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((o) => !o)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-2 hover:text-fg md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav aria-label="Mobile" className="h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-line bg-bg px-5 pb-10 pt-4 md:hidden">
          <Link href="/dashboard" className="mb-6 flex items-center justify-between rounded-lg border border-line bg-surface px-4 py-3 text-sm font-medium text-fg">
            Your dashboard <Icon name="LayoutDashboard" className="h-4 w-4 text-fg-subtle" />
          </Link>
          {NAV_GROUPS.map((g) => (
            <div key={g.title} className="mb-6">
              <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-fg-subtle">{g.title}</p>
              {g.links.map((l) => (
                <Link key={l.href} href={l.href} className="flex items-center gap-3 rounded-md py-2.5 text-[15px] text-fg-muted hover:text-fg">
                  <Icon name={l.icon} className="h-4 w-4 text-fg-subtle" />
                  {l.title}
                  {l.badge && <Badge tone={l.badge === "AI" ? "accent" : "neutral"}>{l.badge}</Badge>}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      )}
    </header>
  );
}
