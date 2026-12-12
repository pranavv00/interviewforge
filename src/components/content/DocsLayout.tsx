import type { ReactNode } from "react";
import { getSection, type Section } from "./section";
import type { Chapter } from "./topics";
import SectionNav, { type NavItem } from "./SectionNav";

function links(tree: Chapter[], topics: Set<string>): NavItem[] {
  return tree.map(({ title, href, children }) => {
    if (!children) return { title, href };
    // A directory README is a topic, but its folder already links to it.
    const overview = children.find((child) => child.topic && child.href === href);
    const nested = links(children.filter((child) => child !== overview), topics);
    return {
      title: overview?.title ?? title,
      href: href && topics.has(href) && !overview ? undefined : href,
      children: nested.length ? nested : undefined,
    };
  });
}

export default function DocsLayout({ dir, children }: { dir: Section; children: ReactNode }) {
  const { tree, title, href, topics } = getSection(dir);
  return (
    <div className="mx-auto grid w-full max-w-[1400px] grid-cols-1 px-5 sm:px-8 lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[248px_minmax(0,1fr)] 2xl:gap-14">
      <SectionNav title={title} href={href} items={links(tree, new Set(topics.map((topic) => topic.href)))} />
      <div className="min-w-0 pt-6 pb-20 lg:pt-10">{children}</div>
    </div>
  );
}
