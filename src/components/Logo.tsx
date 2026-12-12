import Link from "next/link";
import { cn } from "@/lib/utils";

/** Wordmark: an ember spark + "Interview Forge" set in sans, with "Forge" in serif italic. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("h-6 w-6", className)}>
      <rect width="24" height="24" rx="6" className="fill-fg" />
      <path d="M12 4.5 13.9 10.1 19.5 12 13.9 13.9 12 19.5 10.1 13.9 4.5 12 10.1 10.1Z" className="fill-accent" />
    </svg>
  );
}

export default function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/" aria-label="Interview Forge home" className={cn("group inline-flex items-center gap-2.5", className)}>
      <LogoMark className="transition-transform duration-500 group-hover:rotate-90" />
      {!compact && (
        <span className="text-[15px] font-semibold tracking-[-0.02em] text-fg">
          Interview <span className="font-display text-[17px] italic font-normal">Forge</span>
        </span>
      )}
    </Link>
  );
}
