import { getRoadmaps } from "@/app/roadmaps/data";
import { getSection } from "@/components/content/section";
import { CONTENT_SECTIONS, type ContentSectionDir } from "@/lib/nav";

export type Topic = { path: string; title: string; href: string; section: ContentSectionDir };

// Use the same order and canonical URLs as the reader's next-lesson links.
export function practiceTopics(): Topic[] {
  return CONTENT_SECTIONS.flatMap(({ dir }): Topic[] => {
    if (dir === "roadmaps") {
      return getRoadmaps().map(({ path, title, id }) => ({ path, title, href: "/roadmaps/" + id, section: dir }));
    }
    return getSection(dir).topics.map(({ path, title, href }) => ({ path, title, href, section: dir }));
  });
}
