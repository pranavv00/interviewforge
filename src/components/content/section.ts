import { cache } from "react";
import { getAllContent, getContentRoutes, getCurriculum, type ContentNode } from "@/lib/content";
import { CONTENT_SECTIONS, type ContentSectionDir } from "@/lib/nav";
import { topicsIn, type Topic, type Chapter } from "./topics";

export type Section = Exclude<ContentSectionDir, "roadmaps">;

const descriptions: Record<Section, string> = {
  dsa: "Learn to recognize the pattern behind a problem, choose a data structure and explain the complexity.",
  "system-design": "Work through the trade-offs behind distributed systems, from a single cache to a global chat service.",
  languages: "Explore how C++, Java, Python and SQL behave through short examples and common interview pitfalls.",
  "ai-engineering": "Learn how to build, evaluate and troubleshoot applications powered by language models.",
};

function sectionInfo(dir: Section) {
  const { title } = CONTENT_SECTIONS.find((item) => item.dir === dir)!;
  return { dir, title, href: "/" + dir, description: descriptions[dir] };
}

/** One ordered tree feeds the sidebar, curriculum, progress totals and topic navigation. */
export const getSection = cache((dir: Section) => {
  const routes = getContentRoutes(dir);
  const curriculum = getCurriculum(dir);
  const topics = new Map<string, Topic>();
  for (const [base, route] of routes) {
    if (route.topic) topics.set(route.topic.path, { ...route.topic, href: "/" + base });
  }

  // Consume each topic once. Unlisted files still appear, including during a partial import.
  function take(item: ContentNode): Chapter[] {
    if (item.type === "directory") {
      const children = (item.children ?? []).flatMap(take);
      return children.length ? [{ title: item.title, href: "/" + item.path, children }] : [];
    }
    const topic = topics.get(item.path);
    if (!topic) return [];
    topics.delete(item.path);
    return [{ title: topic.title, href: topic.href, topic }];
  }

  function group(title: string, children: Chapter[]): Chapter[] {
    if (!children.length) return [];
    const parent = children[0].href?.split("/").slice(0, -1).join("/");
    const href = parent && parent !== "/" + dir && children.every((item) =>
      item.href?.split("/").slice(0, -1).join("/") === parent
    ) ? parent : undefined;
    return [{ title, href, children }];
  }

  const chapters = (curriculum?.categories ?? []).flatMap(({ title, items, subgroups }) => {
    const nested = new Set(subgroups.flatMap((sub) => sub.items));
    const direct = items.filter((item) => !nested.has(item)).flatMap(take);
    const groups = subgroups.flatMap((sub) => group(sub.title, sub.items.flatMap(take)));
    return group(title === "The Path to Mastery" ? "Curriculum" : title, [...direct, ...groups]);
  });

  const remaining: Chapter[] = [];
  for (const [base, route] of routes) {
    if (base.split("/").length !== 2) continue;
    if (route.topic) remaining.push(...take(route.topic));
    if (route.directory) remaining.push(...take(route.directory));
  }
  const tree = chapters.length ? [...chapters, ...group("More topics", remaining)] : remaining;
  const info = sectionInfo(dir);
  return { ...info, indexTitle: curriculum?.title ?? info.title, tree, routes, topics: topicsIn(tree) };
});

/** Keep the syllabus order while showing only a directory's descendants. */
export function directoryTree(tree: Chapter[], href: string): Chapter[] {
  return tree.flatMap((node): Chapter[] => {
    if (node.topic) return node.href?.startsWith(href + "/") ? [node] : [];
    if (node.href === href) return node.children ?? [];
    const children = directoryTree(node.children ?? [], href);
    if (!children.length) return [];
    return node.href?.startsWith(href + "/") ? [{ ...node, children }] : children;
  });
}

export function sectionParams(dir: Section) {
  const paths = new Set(getContentRoutes(dir).keys());
  // Old explicit README and index paths remain routable as redirects.
  function aliases(nodes: ContentNode[]) {
    for (const node of nodes) {
      if (/\/(readme|index)\.md$/i.test(node.path)) paths.add(node.path.slice(0, -3));
      if (node.children) aliases(node.children);
    }
  }
  aliases(getAllContent(dir));
  return Array.from(paths, (base) => ({ slug: base.split("/").slice(1) }));
}
