import { generateJSON, guard, jsonError, readJSON, str, toErrorResponse } from "@/lib/ai/server";
import { readLesson } from "@/lib/ai/lessons";
import { APPROACH_SCHEMA, approachPrompt, type ApproachResult } from "@/lib/ai/prompts-extra";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const ctx = await guard(req, { kind: "interactive" });
    if (ctx instanceof Response) return ctx;
    const body = await readJSON(req);
    if (!body) return jsonError(413, "too_large", "That request is too large.");
    const topicPath = str(body.topicPath, 301);
    const idea = str(body.idea, 1001);
    const invariant = str(body.invariant, 1001);
    const complexity = str(body.complexity, 1001);
    if ([idea, invariant, complexity].some(value => !value || value.length > 1000)) {
      return jsonError(400, "bad_request", "Fill in all three fields with up to 1,000 characters each.");
    }
    const lesson = topicPath.startsWith("dsa/") && topicPath.length <= 300 && readLesson(topicPath);
    if (!lesson) return jsonError(404, "not_found", "DSA lesson not found.");
    const result = await generateJSON<ApproachResult>({
      ctx, schema: APPROACH_SCHEMA, ...approachPrompt(lesson, { idea, invariant, complexity }),
      effort: "low", maxTokens: 2400,
    });
    if ("refused" in result) return jsonError(422, "refused", "Try describing your approach in different words.");
    return Response.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
