import { generateJSON, guard, jsonError, readJSON, str, toErrorResponse } from "@/lib/ai/server";
import { readLesson } from "@/lib/ai/lessons";
import { TWIST_SCHEMA, twistPrompt, type TwistResult } from "@/lib/ai/prompts-extra";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const ctx = await guard(req, { kind: "interactive" });
    if (ctx instanceof Response) return ctx;
    const body = await readJSON(req);
    if (!body) return jsonError(413, "too_large", "That request is too large.");
    const topicPath = str(body.topicPath, 301);
    const lesson = topicPath.length <= 300 && readLesson(topicPath);
    if (!lesson) return jsonError(404, "not_found", "Lesson not found.");
    const result = await generateJSON<TwistResult>({
      ctx, schema: TWIST_SCHEMA, ...twistPrompt(lesson), effort: "low", maxTokens: 2400,
    });
    if ("refused" in result) return jsonError(422, "refused", "Couldn’t create a twist. You can still rate your recall.");
    return Response.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
