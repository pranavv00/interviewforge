import { getAllContent, type ContentNode } from "@/lib/content";
import { CONTENT_SECTIONS, NAV_GROUPS } from "@/lib/nav";

export type SearchItem = {
  title: string;
  href: string;
  section: string;
  description?: string;
  kind: "page" | "topic";
};

/** Flat list of every navigable page and markdown topic, for the command palette. */
export function getSearchIndex(): SearchItem[] {
  const items: SearchItem[] = [];

  for (const group of NAV_GROUPS) {
    for (const link of group.links) {
      items.push({ title: link.title, href: link.href, section: group.title, description: link.description, kind: "page" });
    }
  }
  items.push({ title: "Dashboard", href: "/dashboard", section: "Pages", description: "Your plan, streak and reviews", kind: "page" });

  const walk = (nodes: ContentNode[], section: string) => {
    for (const node of nodes) {
      if (node.type === "directory") {
        walk(node.children ?? [], section);
      } else if (!/readme\.md$/i.test(node.path)) {
        items.push({
          title: node.title,
          href: "/" + node.path.replace(/\.md$/, ""),
          section,
          description: node.description,
          kind: "topic",
        });
      }
    }
  };

  for (const s of CONTENT_SECTIONS) walk(getAllContent(s.dir), s.title);
  return items;
}
