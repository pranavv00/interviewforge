import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { cache } from 'react';

const CONTENT_PATH = path.resolve(process.cwd());

// Global persistent cache for the build process
const contentCache = new Map<string, ContentNode[]>();

export interface ContentNode {
  title: string;
  slug: string;
  type: 'file' | 'directory';
  children?: ContentNode[];
  path: string;
  description?: string;
  category?: string;
  emoji?: string;
}

export interface Curriculum {
  title: string;
  description: string;
  categories: {
    title: string;
    items: ContentNode[];
  }[];
}

export const getCurriculum = cache((dir: string): Curriculum | null => {
  const fullPath = path.resolve(CONTENT_PATH, dir);
  if (!fs.existsSync(fullPath)) return null;

  const readmePath = fs.existsSync(path.join(fullPath, 'README.md')) 
    ? path.join(fullPath, 'README.md')
    : fs.existsSync(path.join(fullPath, 'readme.md'))
      ? path.join(fullPath, 'readme.md')
      : null;

  if (!readmePath) return null;

  const content = fs.readFileSync(readmePath, 'utf-8');
  const { data, content: body } = matter(content);

  const categories: Curriculum['categories'] = [];
  let currentCategory: { title: string; items: ContentNode[] } | null = null;
  const lines = body.split('\n');
  for (const line of lines) {
    // Check for headers (Category) - robust match for ## Category Name
    const headerMatch = line.match(/^##\s+(.+)$/);
    if (headerMatch) {
      if (currentCategory && currentCategory.items.length > 0) {
        categories.push(currentCategory);
      }
      // Clean category title (strip emojis and badges)
      const rawTitle = headerMatch[1];
      const cleanTitle = rawTitle
         .replace(/[\u{1F300}-\u{1F9FF}]/gu, '') // Remove emojis
         .replace(/!\[.*\]\(.*\)/g, '')         // Remove images
         .trim();

      currentCategory = {
        title: cleanTitle || rawTitle,
        items: []
      };
      continue;
    }

    // Check for links (Items) - robust match for - [Title](path)
    const linkMatch = line.match(/^\s*-\s*\[(.+)\]\((.+)\)/);
    if (linkMatch && currentCategory) {
      const title = linkMatch[1];
      let itemPath = linkMatch[2];
      
      // Clean up path
      itemPath = itemPath.replace(/^\.\//, '');
      const fullItemPath = path.join(dir, itemPath);
      
      currentCategory.items.push({
        title,
        slug: path.basename(itemPath, '.md'),
        type: itemPath.endsWith('.md') ? 'file' : 'directory',
        path: fullItemPath,
      });
    }
  }

  if (currentCategory && currentCategory.items && currentCategory.items.length > 0) {
    categories.push(currentCategory);
  }

  return {
    title: data.title || dir.split('/').pop()?.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Curriculum',
    description: data.description || body.slice(0, 200).split('\n')[0] || '',
    categories
  };
});

const LEARNING_ORDER: Record<string, number> = {
  // DSA Order
  'fundamentals': 1,
  'arrays': 2,
  'hashing': 3,
  'strings': 4,
  'linked-list': 5,
  'stack-queue': 6,
  'searching': 7,
  'sorting': 8,
  'recursion-backtracking': 9,
  'trees': 10,
  'heaps': 11,
  'graphs': 12,
  'greedy': 13,
  'dynamic-programming': 14,
  'advanced': 15,
  'bit-manipulation': 16,
  
  // System Design Order
  'core-components': 20,
  'databases': 21,
  'architecture-patterns': 22,
  'caching-strategies': 23,
  'networking': 24,
  'system-reliability': 25,
  'security': 26,
  'scalability-patterns': 27,
  'real-world-systems': 28,
  
  // Roadmap Order
  'frontend-engineer': 30,
  'backend-engineer': 31,
  'fullstack-engineer': 32,
  'dsa-placement': 33,
  'system-design': 34,

  // Language Specific Order
  'basics': 40,
  'control-flow': 41,
  'functions': 42,
  'arrays-strings': 43,
  'stl': 44,
  'memory-management': 45,
  'oops': 46,
  'collections': 48,
  'exceptions': 49,
  'concurrency': 50,
  'memory': 51,
  'data-structures': 52,
  'functional': 53,
  'joins': 54,
  'aggregations': 55,
};

export const getAllContent = cache((dir: string): ContentNode[] => {
  const fullPath = path.resolve(CONTENT_PATH, dir);
  if (!fs.existsSync(fullPath)) return [];

  const items = fs.readdirSync(fullPath);

  return items
    .filter((item) => !item.startsWith('.') && item !== 'node_modules' && item !== 'package.json' && item !== 'package-lock.json' && item !== 'tsconfig.json' && item !== 'next.config.ts' && item !== 'postcss.config.mjs' && item !== 'eslint.config.mjs')
    .map((item) => {
      const itemPath = path.join(fullPath, item);
      const stats = fs.statSync(itemPath);
      const isDirectory = stats.isDirectory();

      if (isDirectory) {
        return {
          title: item.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
          slug: item,
          type: 'directory' as const,
          children: getAllContent(path.join(dir, item)),
          path: path.join(dir, item),
        };
      }

      const fileContent = fs.readFileSync(itemPath, 'utf-8');
      const { data } = matter(fileContent);

      return {
        title: data.title || item.replace(/\.md$/, '').replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
        slug: item.replace(/\.md$/, ''),
        type: 'file' as const,
        path: path.join(dir, item),
        description: data.description,
        emoji: data.emoji
      };
    })
    .sort((a, b) => {
      // 1. Priority based on LEARNING_ORDER
      const orderA = LEARNING_ORDER[a.slug] || 999;
      const orderB = LEARNING_ORDER[b.slug] || 999;
      
      if (orderA !== orderB) return orderA - orderB;

      // 2. Directories before files (within same priority level)
      if (a.type === 'directory' && b.type === 'file') return -1;
      if (a.type === 'file' && b.type === 'directory') return 1;

      // 3. Alphabetical fallback
      return a.title.localeCompare(b.title);
    });
});

export function getFileContent(filePath: string) {
  const fullPath = path.resolve(CONTENT_PATH, filePath);
  if (!fs.existsSync(fullPath)) return null;
  const stats = fs.statSync(fullPath);
  if (stats.isDirectory()) return null;

  const fileContent = fs.readFileSync(fullPath, 'utf-8');
  const { data, content } = matter(fileContent);

  return {
    meta: data,
    content,
  };
}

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
          type: match[1].toLowerCase() as any,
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
