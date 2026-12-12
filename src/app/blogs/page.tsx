import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Badge, Container, PageHeader } from "@/components/ui";
import { formatBlogDate, getAllBlogs } from "@/lib/blogs";

export const metadata: Metadata = {
  title: "Blog",
  description: "Short reads on coding interviews, engineering trade-offs and how to practice.",
  alternates: { canonical: "/blogs" },
};

export default function BlogIndex() {
  return (
    <Container className="max-w-5xl pt-8 sm:pt-14">
      <PageHeader eyebrow="Resources" title="Blog" description={metadata.description} />
      <ul className="divide-y divide-line border-y border-line">
        {getAllBlogs().map(({ slug, title, excerpt, date, readTime, category }) => (
          <li key={slug}>
            <Link href={`/blogs/${slug}`} className="group grid grid-cols-[1fr_auto] gap-x-5 gap-y-3 py-7 sm:grid-cols-[10rem_1fr_auto] sm:py-9">
              <div className="col-span-2 flex gap-3 font-mono text-xs leading-6 text-fg-muted sm:col-span-1 sm:flex-col sm:gap-0">
                <time dateTime={date}>{formatBlogDate(date)}</time>
                <span>{readTime}</span>
              </div>
              <div>
                <Badge>{category}</Badge>
                <h2 className="mt-3 text-xl font-semibold tracking-[-0.025em] sm:text-2xl">{title}</h2>
                <p className="mt-2 text-[15px] leading-relaxed text-fg-muted">{excerpt}</p>
              </div>
              <ArrowUpRight aria-hidden className="mt-1 size-5 text-fg-muted transition-colors group-hover:text-accent" />
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}
