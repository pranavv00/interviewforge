import fs from "fs";
import path from "path";
import { readJSON, guard, jsonError, parseTurns, streamText, toErrorResponse, str } from "@/lib/ai/server";
import { tutorSystem } from "@/lib/ai/prompts";
import { CONTENT_SECTIONS } from "@/lib/nav";

export const runtime = "nodejs";
export const maxDuration = 120;

const ALLOWED_DIRS = new Set<string>(CONTENT_SECTIONS.map((s) => s.dir));

/** Read a lesson by repo-relative path. Rejects anything outside a content section, including via symlinks. */
function readLesson(topicPath: string): { title: string; body: string } | null {
  if (!topicPath.endsWith(".md") || topicPath.includes("..") || path.isAbsolute(topicPath)) return null;
  const section = topicPath.split("/")[0];
  if (!ALLOWED_DIRS.has(section)) return null;
  try {
    const root = fs.realpathSync(path.resolve(process.cwd(), section));
    const full = fs.realpathSync(path.resolve(process.cwd(), topicPath));
    if (!full.startsWith(root + path.sep) || !fs.statSync(full).isFile()) return null;
    const raw = fs.readFileSync(full, "utf-8");
    const fm = raw.match(/^---\n([\s\S]*?)\n---/);
    const t = fm?.[1].match(/^title:\s*["']?(.+?)["']?\s*$/m)?.[1];
    const title = (t || path.basename(full, ".md").replace(/-/g, " ")).replace(/[<>"]/g, "").slice(0, 120);
    return { title, body: raw.replace(/^---[\s\S]*?---\s*/, "").slice(0, 60_000) };
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  try {
    const body = await readJSON(req);
    if (!body) return jsonError(413, "too_large", "That request is too large.");
    const topicPath = str(body.topicPath, 300);
    const turns = parseTurns(body.turns, { maxTurns: 30, maxChars: 4000 });
    if (!turns) return jsonError(400, "bad_request", "Invalid conversation.");
    const lesson = readLesson(topicPath);
    if (!lesson) return jsonError(404, "not_found", "Lesson not found.");
    return streamText({ system: tutorSystem(lesson.title, lesson.body), turns, effort: "low", maxTokens: 6000 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
