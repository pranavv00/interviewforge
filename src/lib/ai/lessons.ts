import fs from "fs";
import path from "path";
import { CONTENT_SECTIONS } from "@/lib/nav";

const ALLOWED_DIRS = new Set<string>(CONTENT_SECTIONS.map((s) => s.dir));

/** Read a lesson by repo-relative path. Rejects anything outside a content section, including via symlinks. */
export function readLesson(topicPath: string): { title: string; body: string } | null {
  if (!topicPath.endsWith(".md") || topicPath.includes("..") || path.isAbsolute(topicPath)) return null;
  const section = topicPath.split("/")[0];
  if (!ALLOWED_DIRS.has(section)) return null;
  try {
    const root = fs.realpathSync(path.resolve(process.cwd(), section));
    const full = fs.realpathSync(path.resolve(process.cwd(), topicPath));
    if (root !== path.join(fs.realpathSync(process.cwd()), section)) return null;
    if (!full.startsWith(root + path.sep) || !full.endsWith(".md") || !fs.statSync(full).isFile()) return null;
    const raw = fs.readFileSync(full, "utf-8").replace(/\r\n/g, "\n");
    const fm = raw.match(/^---\n([\s\S]*?)\n---/);
    const t = fm?.[1].match(/^title:\s*["']?(.+?)["']?\s*$/m)?.[1];
    const title = (t || path.basename(full, ".md").replace(/-/g, " ")).replace(/[<>"]/g, "").slice(0, 120);
    return { title, body: raw.replace(/^---[\s\S]*?---\s*/, "").slice(0, 60_000) };
  } catch {
    return null;
  }
}
