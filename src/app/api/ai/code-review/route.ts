import { readJSON, generateJSON, guard, jsonError, toErrorResponse, str } from "@/lib/ai/server";
import { CODE_REVIEW_SCHEMA, codeReviewSystem } from "@/lib/ai/prompts";

export const runtime = "nodejs";
export const maxDuration = 180;

const LANGS = new Set(["python", "javascript", "typescript", "java", "cpp", "go", "csharp", "kotlin", "rust", "sql", "other"]);

export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  try {
    const body = await readJSON(req);
    if (!body) return jsonError(413, "too_large", "That request is too large.");
    const code = str(body.code, 12_000);
    const problem = str(body.problem, 4_000);
    const claimed = str(body.claimed, 200);
    const language = typeof body.language === "string" && LANGS.has(body.language) ? body.language : "other";
    if (code.length < 10) return jsonError(400, "bad_request", "Paste your solution first.");
    const prompt = `<problem>\n${problem || "(not provided: infer it from the code)"}\n</problem>
<language>${language}</language>
<claimed_complexity>${claimed || "(none stated)"}</claimed_complexity>
<candidate_code>
${code}
</candidate_code>

Review this solution.`;
    const result = await generateJSON({ system: codeReviewSystem(), prompt, schema: CODE_REVIEW_SCHEMA, effort: "medium" });
    if ("refused" in (result as object)) return jsonError(422, "refused", "Couldn't review this code.");
    return Response.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
