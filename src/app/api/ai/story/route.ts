import { readJSON, generateJSON, guard, jsonError, toErrorResponse, str } from "@/lib/ai/server";
import { STORY_SCHEMA, storySystem } from "@/lib/ai/prompts";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  try {
    const body = await readJSON(req);
    if (!body) return jsonError(413, "too_large", "That request is too large.");
    const draft = str(body.draft, 6_000);
    const question = str(body.question, 400);
    const level = str(body.level, 40);
    if (draft.length < 40) return jsonError(400, "bad_request", "Write at least a few sentences of your story first.");
    const prompt = `<question>${question || "(general behavioral story)"}</question>
<target_level>${level || "unspecified"}</target_level>
<candidate_input>
${draft}
</candidate_input>

Coach this story.`;
    const result = await generateJSON({ system: storySystem(), prompt, schema: STORY_SCHEMA, effort: "medium", maxTokens: 8000 });
    if ("refused" in (result as object)) return jsonError(422, "refused", "Couldn't coach this story.");
    return Response.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
