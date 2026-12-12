import Link from "next/link";
import Logo from "@/components/Logo";
import { NAV_GROUPS } from "@/lib/nav";

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto grid max-w-[1400px] grid-cols-2 gap-10 px-5 py-14 sm:px-8 md:grid-cols-5">
        <div className="col-span-2">
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-fg-muted">
            Free, structured interview prep with AI practice partners. No login, no paywall. Your progress stays in your browser.
          </p>
          <div className="mt-5 flex gap-4 text-sm text-fg-subtle">
            <a href="https://github.com/pranavv00" target="_blank" rel="noopener noreferrer" className="hover:text-fg">GitHub</a>
            <a href="https://x.com/pranvv27" target="_blank" rel="noopener noreferrer" className="hover:text-fg">X</a>
          </div>
        </div>
        {NAV_GROUPS.map((g) => (
          <div key={g.title}>
            <p className="mb-3 text-[13px] font-medium text-fg">{g.title}</p>
            <ul className="space-y-2">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-[13.5px] text-fg-muted transition-colors hover:text-fg">{l.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-[1400px] flex-col gap-3 border-t border-line px-5 py-6 text-[12.5px] text-fg-subtle sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p>© Interview Forge. Built for people who want the offer, not the grind.</p>
        <div className="flex gap-5">
          <Link href="/about" className="hover:text-fg">About</Link>
          <Link href="/contact" className="hover:text-fg">Contact</Link>
          <Link href="/privacy" className="hover:text-fg">Privacy</Link>
          <Link href="/terms" className="hover:text-fg">Terms</Link>
        </div>
      </div>
    </footer>
  );
}
