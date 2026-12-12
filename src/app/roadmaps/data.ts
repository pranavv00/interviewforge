import { getAllContent, getFileContent, getRoadmapSteps, type ContentNode } from "@/lib/content";

function files(nodes: ContentNode[]): ContentNode[] {
  return nodes.flatMap((node) => node.type === "directory" ? files(node.children ?? []) : [node]);
}

export function getRoadmaps() {
  return files(getAllContent("roadmaps"))
    .filter(({ path }) => path.endsWith(".md") && !/^roadmaps\/readme\.md$/i.test(path))
    .map((node) => ({
      ...node,
      id: node.path.replace(/^roadmaps\//, "").replace(/\/(readme|index)\.md$/i, "").replace(/\.md$/, ""),
    }));
}

export function roadmapDetails(path: string) {
  const file = getFileContent(path);
  const duration = file?.meta.duration ?? file?.meta.estimatedDuration;
  const steps = getRoadmapSteps(path);

  // Two older steps label their only YouTube link "Movie".
  const sections = file?.content.split(/^##\s+/gm);
  for (const step of steps) {
    if (step.resources?.length) continue;
    const video = sections?.[step.id]?.match(/- Movie: \[(.+?)\]\((https:\/\/www\.youtube\.com\/[^)]+)\)/);
    if (video) step.resources = [{ type: "youtube", title: video[1], url: video[2] }];
  }

  return { steps, duration: typeof duration === "string" ? duration : "Self-paced" };
}
