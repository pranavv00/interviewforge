import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import matter from "gray-matter";
import { fromMarkdown } from "mdast-util-from-markdown";
import { toString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";
import { cleanHeading } from "@/components/content/headings";
import { readingTime, titleize } from "@/lib/utils";

export interface ContentNode {
  title: string;
  slug: string;
  type: "file" | "directory";
  children?: ContentNode[];
  path: string;
  description?: string;
  category?: string;
  emoji?: string;
  minutes?: number;
  difficulty?: string;
}

type Group = { title: string; items: ContentNode[] };
export interface Curriculum {
  title: string;
  description: string;
  categories: (Group & { subgroups: Group[] })[];
}

const labels: Record<string, string> = { cpp: "C++", sql: "SQL", stl: "STL", oops: "Object-oriented programming" };

function label(slug: string) {
  return labels[slug] ?? titleize(slug);
}

function field(value: unknown) {
  return typeof value === "string" ? value.trim() : undefined;
}

export const getFileContent = cache((filePath: string) => {
  if (!filePath.endsWith(".md") || path.isAbsolute(filePath) || filePath.split(/[\\/]/).includes("..")) return null;
  const fullPath = path.resolve(filePath);
  if (!fs.statSync(fullPath, { throwIfNoEntry: false })?.isFile()) return null;

  const source = fs.readFileSync(fullPath, "utf8");
  if (!source.trim()) return null;
  try {
    const { data, content } = matter(source);
    return { meta: data, content };
  } catch (error) {
    // A partially written document should not break the rest of the catalogue.
    console.warn(`Skipping unreadable frontmatter in ${filePath}`, error);
    return null;
  }
});

// Preserve the existing sequence for folders without a syllabus.
const fallbackOrder = [
  "frontend-engineer", "backend-engineer", "fullstack-engineer", "dsa-placement", "system-design",
  "basics", "control-flow", "functions", "methods", "arrays-strings", "strings", "stl",
  "memory-management", "oops", "collections", "exceptions", "concurrency", "memory",
  "data-structures", "functional", "joins", "aggregations", "advanced",
];

export const getAllContent = cache((dir: string): ContentNode[] => {
  const fullPath = path.resolve(dir);
  if (!fs.statSync(fullPath, { throwIfNoEntry: false })?.isDirectory()) return [];
  const nodes: ContentNode[] = [];

  for (const entry of fs.readdirSync(fullPath, { withFileTypes: true })) {
    const name = entry.name;
    if (name.startsWith(".") || name === "node_modules") continue;
    const file = path.posix.join(dir, name);
    if (entry.isDirectory()) {
      nodes.push({ title: label(name), slug: name, type: "directory", path: file, children: getAllContent(file) });
    } else if (entry.isFile() && name.endsWith(".md")) {
      const doc = getFileContent(file);
      if (!doc) continue;
      const { meta, content } = doc;
      const slug = name.slice(0, -3);
      const heading = content.trimStart().match(/^#\s+(.+)/)?.[1];
      nodes.push({
        title: cleanHeading(field(meta.title) || heading || label(slug)),
        slug, type: "file", path: file,
        description: field(meta.description), emoji: field(meta.emoji),
        difficulty: field(meta.difficulty), minutes: readingTime(content),
      });
    }
  }
  if (dir.startsWith("languages/") || dir === "roadmaps") {
    const rank = (node: ContentNode) => {
      const index = fallbackOrder.indexOf(node.slug);
      return index < 0 ? fallbackOrder.length - 1 : index;
    };
    nodes.sort((a, b) => rank(a) - rank(b));
  }
  return nodes;
});

export type ContentRoute = { directory?: ContentNode; topic?: ContentNode };

/** Index only known paths. A file can share its URL with a directory of child topics. */
export const getContentRoutes = cache((dir: string) => {
  const routes = new Map<string, ContentRoute>();
  function walk(nodes: ContentNode[]) {
    for (const node of nodes) {
      const base = node.type === "file" ? node.path.slice(0, -3) : node.path;
      const key = node.type === "file" ? base.replace(/\/(README|index)$/i, "") : base;
      if (key === dir) continue;
      const route = routes.get(key) ?? {};
      if (node.type === "directory") {
        route.directory = node;
      } else {
        const rank = (file: string) => file === key + ".md" ? 0 : /\/readme\.md$/i.test(file) ? 1 : 2;
        if (!route.topic || rank(node.path) < rank(route.topic.path)) route.topic = node;
      }
      routes.set(key, route);
      if (node.children) walk(node.children);
    }
  }
  walk(getAllContent(dir));
  return routes;
});

export const getCurriculum = cache((dir: string): Curriculum | null => {
  const readme = getFileContent(`${dir}/README.md`) ?? getFileContent(`${dir}/readme.md`);
  if (!readme) return null;

  const routes = getContentRoutes(dir);
  const categories: Curriculum["categories"] = [];
  const seen = new Set<string>();
  let category: Curriculum["categories"][number] | undefined;
  let subgroup: Group | undefined;

  // Parse lists as Markdown so code samples, badges and prose links stay out of the syllabus.
  for (const block of fromMarkdown(readme.content).children) {
    if (block.type === "heading" && (block.depth === 2 || block.depth === 3)) {
      const title = cleanHeading(toString(block, { includeImageAlt: false })).replace(/^\d+\.\s+/, "");
      if (block.depth === 2 || !category) {
        category = { title: block.depth === 2 ? title : "Topics", items: [], subgroups: [] };
        categories.push(category);
      }
      subgroup = block.depth === 3 ? { title, items: [] } : undefined;
      if (subgroup) category.subgroups.push(subgroup);
    }
    if (block.type !== "list" || !category) continue;

    const current = category;
    visit(block, "link", ({ url }) => {
      const local = url.split(/[?#]/)[0];
      if (!local || /^(?:\w+:|\/\/)/.test(local)) return;
      const base = path.posix.normalize(local.startsWith("/") ? local.slice(1) : path.posix.join(dir, local))
        .replace(/\/$/, "").replace(/\.md$/, "").replace(/\/(README|index)$/i, "");
      const route = routes.get(base);
      const item = route?.topic ?? route?.directory;
      if (!item || seen.has(item.path)) return;
      seen.add(item.path);
      current.items.push(item);
      subgroup?.items.push(item);
    });
  }

  return {
    title: field(readme.meta.title) || label(path.basename(dir)),
    description: field(readme.meta.description) || "",
    categories: categories.filter((group) => group.items.length),
  };
});

export interface RoadmapStep {
  id: number;
  title: string;
  description: string;
  skills: string[];
  project: string;
  resources?: {
    type: 'youtube' | 'article' | 'practice';
    title: string;
    url: string;
  }[];
}

export function getRoadmapSteps(filePath: string): RoadmapStep[] {
  const data = getFileContent(filePath);
  if (!data) return [];

  const steps: RoadmapStep[] = [];
  const sections = data.content.split(/^##\s+/gm).slice(1);

  sections.forEach((section, index) => {
    const lines = section.split('\n');
    const headerLine = lines[0];
    const body = lines.slice(1).join('\n');

    // Extract title (removing "Step X: " if present)
    const title = headerLine.replace(/Step\s+\d+:\s*/i, '').trim();

    // Extract skills
    const skillsMatch = body.match(/\*\*Key Skills\*\*:\s*(.+)/i);
    const skills = skillsMatch 
      ? skillsMatch[1].split(',').map(s => s.trim())
      : [];

    // Extract project
    const projectMatch = body.match(/\*\*Project\*\*:\s*(.+)/i);
    const project = projectMatch ? projectMatch[1].trim() : 'Complete the module';

    // Extract resources
    const resources: RoadmapStep['resources'] = [];
    const resourceLines = body.split('\n').filter(l => l.trim().startsWith('- ') && l.includes('[') && l.includes(']('));
    
    resourceLines.forEach(line => {
      const match = line.match(/^\s*-\s*(YouTube|Article|Practice):\s*\[(.+)\]\((.+)\)/i);
      if (match) {
        resources.push({
          type: match[1].toLowerCase() as NonNullable<RoadmapStep['resources']>[number]['type'],
          title: match[2],
          url: match[3]
        });
      }
    });

    // Description is the text before the bullet points
    const description = body.split(/^- \*\*/m)[0].trim();

    steps.push({
      id: index + 1,
      title,
      description,
      skills,
      project,
      resources: resources.length > 0 ? resources : undefined
    });
  });

  return steps;
}
