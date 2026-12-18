import { CHAT_BODY_BYTES, SCORECARD, isMockCommand } from "@/lib/ai/chat";
import { readJSON, generateJSON, guard, jsonError, toErrorResponse } from "@/lib/ai/server";
import { scorecardSchema } from "@/lib/ai/validate";
import { MOCK_LEVELS, MOCK_TRACKS, scorecardSystem, type MockLevel, type MockTrack } from "@/lib/ai/prompts";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function POST(req: Request) {
  const ctx = await guard(req, { kind: "grader" });
  if (ctx instanceof Response) return ctx;
  try {
    const body = await readJSON(req, CHAT_BODY_BYTES);
    if (!body) return jsonError(413, "too_large", "That request is too large.");
    const track = body.track as MockTrack;
    const level = body.level as MockLevel;
    if (!MOCK_TRACKS.includes(track) || !MOCK_LEVELS.includes(level)) return jsonError(400, "bad_request", "Unknown track or level.");
    // Transcript may end on either role. Validate each turn directly.
    if (!Array.isArray(body.turns) || body.turns.length > SCORECARD.maxTurns) return jsonError(400, "bad_request", "Invalid transcript.");
    const raw: unknown[] = body.turns;
    const turns: { role: "user" | "assistant"; content: string }[] = [];
    let total = 0;
    for (const t of raw) {
      const r = (t as { role?: unknown })?.role;
      const c = (t as { content?: unknown })?.content;
      if ((r !== "user" && r !== "assistant") || typeof c !== "string" || !c.trim()) return jsonError(400, "bad_request", "Invalid transcript.");
      if (r === "user" && c.trim().length > SCORECARD.maxChars) return jsonError(400, "bad_request", "Answer too long to score.");
      const content = c.trim().slice(0, SCORECARD.maxChars);
      total += content.length;
      turns.push({ role: r, content });
    }
    if (total > SCORECARD.maxTotal) return jsonError(413, "too_large", "Transcript too long to score.");
    // Drop the hidden opener and slash commands: they are not evidence.
    const evidence = turns.filter((t, i) => !(t.role === "user" && (i === 0 || isMockCommand(t.content))));
    if (!evidence.some((t) => t.role === "user")) return jsonError(400, "bad_request", "Answer at least one question before scoring.");
    const transcript = evidence
      .map((t) => `${t.role === "user" ? "CANDIDATE" : "INTERVIEWER"}: ${t.content}`)
      .join("\n\n");
    const result = await generateJSON({
      ctx,
      system: scorecardSystem({ track, level }),
      prompt: `<transcript>\n${transcript}\n</transcript>\n\nWrite the scorecard.`,
      schema: scorecardSchema(track),
      effort: "medium",
    });
    if ("refused" in result) return jsonError(422, "refused", "Couldn't score this transcript.");
    return Response.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
