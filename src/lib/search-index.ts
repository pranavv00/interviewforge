import { getContentRoutes } from "@/lib/content";
import { CONTENT_SECTIONS, NAV_GROUPS } from "@/lib/nav";

export type SearchItem = {
  title: string;
  href: string;
  section: string;
  description?: string;
  kind: "page" | "topic";
};

export function getSearchPages(): SearchItem[] {
  const items: SearchItem[] = [];

  for (const group of NAV_GROUPS) {
    for (const link of group.links) {
      items.push({ title: link.title, href: link.href, section: group.title, description: link.description, kind: "page" });
    }
  }
  items.push({ title: "Dashboard", href: "/dashboard", section: "Pages", description: "Your plan, streak and reviews", kind: "page" });

  return items;
}

export function getSearchTopics(): SearchItem[] {
  const items: SearchItem[] = [];
  for (const { dir, title } of CONTENT_SECTIONS) {
    for (const [base, { topic }] of getContentRoutes(dir)) {
      if (!topic) continue;
      items.push({
        title: topic.title,
        href: "/" + base,
        section: title,
        description: topic.description,
        kind: "topic",
      });
    }
  }
  return items;
}

export function getSearchIndex() {
  return [...getSearchPages(), ...getSearchTopics()];
}
