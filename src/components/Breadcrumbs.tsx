import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CONTENT_SECTIONS } from "@/lib/nav";
import { cn, titleize } from "@/lib/utils";

interface BreadcrumbsProps {
  section: string;
  slug: string[];
  labels?: string[];
  className?: string;
}

export default function Breadcrumbs({ section, slug, labels, className }: BreadcrumbsProps) {
  const root = CONTENT_SECTIONS.find((s) => s.dir === section);
  return (
    <nav aria-label="Breadcrumb" className={cn("mb-6 text-[13px] text-fg-muted", className)}>
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5">
        <li><Link href={`/${section}`} className="hover:text-fg">{root?.title ?? titleize(section)}</Link></li>
        {slug.map((part, i) => {
          const label = labels?.[i] ?? titleize(part);
          return (
            <li key={i} className="flex min-w-0 items-center gap-1.5">
              <ChevronRight className="size-3.5 shrink-0 text-fg-subtle" aria-hidden />
              {i === slug.length - 1 ? (
                <span aria-current="page" className="truncate" title={label}>{label}</span>
              ) : (
                <Link className="truncate hover:text-fg" href={`/${section}/${slug.slice(0, i + 1).join("/")}`}>{label}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
