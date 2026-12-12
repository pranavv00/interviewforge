import { readJSON, validTextFields, generateJSON, guard, jsonError, toErrorResponse, str } from "@/lib/ai/server";
import { STORY_SCHEMA, storySystem } from "@/lib/ai/prompts";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const ctx = await guard(req, { kind: "grader" });
  if (ctx instanceof Response) return ctx;
  try {
    const body = await readJSON(req);
    if (!body) return jsonError(413, "too_large", "That request is too large.");
    if (!validTextFields(body, { draft: 6000, question: 400, level: 40 })) {
      return jsonError(400, "bad_request", "Check your draft, question and level. Use up to 6,000 characters for your draft.");
    }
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
    const result = await generateJSON({ ctx, system: storySystem(), prompt, schema: STORY_SCHEMA, effort: "medium", maxTokens: 8000 });
    if ("refused" in result) return jsonError(422, "refused", "Couldn't coach this story.");
    return Response.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
