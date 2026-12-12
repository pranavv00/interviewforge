import fs from "node:fs";
import path from "node:path";
import { cache } from "react";
import matter from "gray-matter";
import { readingTime, titleize } from "@/lib/utils";

const directory = path.join(process.cwd(), "blogs");

export interface BlogMetadata {
  title: string;
  excerpt: string;
  date: string;
  author: string;
  category: string;
  readTime: string;
  image?: string;
  slug: string;
}

export const getBlogBySlug = cache((slug: string) => {
  if (!slug || /[\\/\0]/.test(slug)) return null;
  const filename = path.join(directory, `${slug}.md`);
  if (!fs.statSync(filename, { throwIfNoEntry: false })?.isFile()) return null;

  const { data, content } = matter(fs.readFileSync(filename, "utf8"));
  // Early articles skip straight from the title to third-level headings.
  const body = /^## /m.test(content) ? content : content.replace(/^### /gm, "## ");
  const meta: BlogMetadata = {
    slug,
    title: data.title || titleize(slug),
    excerpt: data.excerpt || "",
    date: new Date(data.date).toISOString().slice(0, 10),
    author: data.author || "Interview Forge",
    category: data.category || "Interview prep",
    readTime: `${readingTime(body)} min read`,
    image: data.image,
  };
  return { slug, meta, content: body };
});

export function getAllBlogs(): BlogMetadata[] {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory)
    .filter((file) => file.endsWith(".md"))
    .flatMap((file) => getBlogBySlug(file.slice(0, -3))?.meta ?? [])
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function formatBlogDate(date: string) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
  });
}
