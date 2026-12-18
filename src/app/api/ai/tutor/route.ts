import { CHAT_BODY_BYTES, TUTOR } from "@/lib/ai/chat";
import { readLesson } from "@/lib/ai/lessons";
import { readJSON, guard, jsonError, parseTurns, streamText, toErrorResponse, str } from "@/lib/ai/server";
import { tutorSystem } from "@/lib/ai/prompts";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const ctx = await guard(req, { kind: "interactive" });
  if (ctx instanceof Response) return ctx;
  try {
    const body = await readJSON(req, CHAT_BODY_BYTES);
    if (!body) return jsonError(413, "too_large", "That request is too large.");
    const topicPath = str(body.topicPath, 301);
    const turns = parseTurns(body.turns, TUTOR);
    if (!turns) return jsonError(400, "bad_request", "Invalid conversation.");
    const lesson = topicPath.length <= 300 && readLesson(topicPath);
    if (!lesson) return jsonError(404, "not_found", "Lesson not found.");
    return await streamText({ ctx, system: tutorSystem(lesson.title, lesson.body), turns, effort: "low", maxTokens: 6000 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
