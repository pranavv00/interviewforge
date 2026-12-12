"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, PanelLeft, X } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

export type NavItem = { title: string; href?: string; children?: NavItem[] };

function containsPage(item: NavItem, pathname: string): boolean {
  return item.href === pathname || !!item.children?.some((child) => containsPage(child, pathname));
}

function Branch({ item, pathname, first }: { item: NavItem; pathname: string; first: boolean }) {
  const { href, title, children } = item;
  const active = href === pathname;
  const [open, setOpen] = useState(() => first || containsPage(item, pathname));
  const toggle = () => setOpen(!open);
  const arrow = <ChevronRight aria-hidden className={cn("size-3.5 shrink-0 transition-transform", open && "rotate-90")} />;
  const label = "flex min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 py-2 text-left leading-snug [overflow-wrap:anywhere] hover:text-fg";

  return (
    <li>
      <div className={cn("flex items-center rounded-md text-fg-muted transition-colors hover:bg-surface",
        active && "bg-accent-soft text-fg hover:bg-accent-soft")}>
        {href ? (
          <Link href={href} prefetch={false} aria-current={active ? "page" : undefined}
            className={cn(label, active && "font-medium inset-ring-1 inset-ring-accent/30")}>
            {title}
          </Link>
        ) : (
          <button className={cn(label, "justify-between font-medium text-fg")} aria-expanded={open} onClick={toggle}>
            {title}{arrow}
          </button>
        )}
        {children && href && (
          <button aria-label={`${open ? "Collapse" : "Expand"} ${title}`} aria-expanded={open}
            className="grid size-9 shrink-0 place-items-center rounded-md hover:bg-surface-2 hover:text-fg" onClick={toggle}>
            {arrow}
          </button>
        )}
      </div>
      {children && open && (
        <ul className="my-1 ml-2.5 space-y-0.5 border-l border-line-strong pl-2">
          {children.map((child, i) => <Branch key={i} item={child} pathname={pathname} first={false} />)}
        </ul>
      )}
    </li>
  );
}

export default function SectionNav({ title, href, items }: { title: string; href: string; items: NavItem[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const sidebar = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const element = drawer.current!;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element.showModal();
    const desktop = window.matchMedia("(min-width: 64rem)");
    const close = () => element.close();
    desktop.addEventListener("change", close);
    return () => {
      desktop.removeEventListener("change", close);
      document.body.style.overflow = previous;
      element.close();
    };
  }, [open]);

  useEffect(() => {
    const panel = open ? drawer.current : sidebar.current;
    const current = panel?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!current || !panel) return;
    const distance = current.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    if (distance < 0 || distance + current.offsetHeight > panel.clientHeight) {
      panel.scrollTop += distance - panel.clientHeight / 3;
    }
  }, [pathname, open]);

  const navigation = (
    <nav key={pathname} aria-label={title + " curriculum"} className="text-sm lg:text-[13px]">
      <Link href={href} aria-current={pathname === href ? "page" : undefined}
        className="mb-3 flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-semibold tracking-[-0.02em] text-fg hover:bg-surface aria-[current=page]:bg-accent-soft">
        {title}
      </Link>
      <ul className="space-y-0.5">
        {items.map((item, i) => (
          <Branch key={i} item={item} pathname={pathname}
            first={i === 0 && (!item.href || pathname === href)} />
        ))}
      </ul>
    </nav>
  );

  return (
    <>
      <aside ref={sidebar} className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-contain border-r border-line py-8 pr-5 pl-1 lg:block">
        {navigation}
      </aside>
      <div className="border-b border-line py-3 lg:hidden">
        <Button variant="ghost" size="sm" className="-ml-3" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <PanelLeft className="size-4" aria-hidden /> Browse {title}
        </Button>
        {open && (
          <dialog ref={drawer} aria-label={"Browse " + title} onClose={() => setOpen(false)}
            onClick={(event) => {
              if (event.target === event.currentTarget || (event.target as Element).closest("a")) drawer.current?.close();
            }}
            className="m-0 h-dvh max-h-dvh w-80 max-w-[90vw] overflow-y-auto overscroll-contain border-r border-line bg-bg text-fg backdrop:bg-bg/70">
            <div className="min-h-full px-4 pb-8">
              <div className="sticky top-0 z-10 mb-3 flex items-center justify-between border-b border-line bg-bg py-3 pl-2">
                <span className="text-sm text-fg-muted">Browse topics</span>
                <Button variant="ghost" size="sm" className="w-9 px-0" aria-label="Close topic navigation" onClick={() => drawer.current?.close()}>
                  <X className="size-4" aria-hidden />
                </Button>
              </div>
              {navigation}
            </div>
          </dialog>
        )}
      </div>
    </>
  );
}
