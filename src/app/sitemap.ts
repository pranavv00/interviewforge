import type { MetadataRoute } from "next";
import { getAllBlogs } from "@/lib/blogs";
import { getContentRoutes } from "@/lib/content";
import { CONTENT_SECTIONS } from "@/lib/nav";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = new Set([
    "", "/dashboard", "/roadmaps", "/arena", "/patterns", "/review", "/mock", "/code-review",
    "/debug", "/stories", "/start", "/reading", "/plan", "/design", "/guides", "/blogs", "/about", "/contact", "/privacy", "/terms",
  ]);
  for (const { dir } of CONTENT_SECTIONS) {
    paths.add("/" + dir);
    for (const base of getContentRoutes(dir).keys()) paths.add("/" + base);
  }
  for (const { slug } of getAllBlogs()) paths.add("/blogs/" + slug);
  return Array.from(paths, (path) => ({ url: SITE_URL + path }));
}
