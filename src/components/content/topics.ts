import type { ContentNode } from "@/lib/content";

export type Topic = ContentNode & { href: string };
export type Chapter = { title: string; href?: string; children?: Chapter[]; topic?: Topic };

export function topicsIn(nodes: Chapter[]): Topic[] {
  return nodes.flatMap((node) => node.topic ? [node.topic] : topicsIn(node.children ?? []));
}
