import { CHAT_BODY_BYTES, MOCK } from "@/lib/ai/chat";
import { readJSON, validTextFields, guard, jsonError, parseTurns, streamText, toErrorResponse, label } from "@/lib/ai/server";
import { MOCK_LEVELS, MOCK_TRACKS, mockSystem, type MockLevel, type MockTrack } from "@/lib/ai/prompts";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const ctx = await guard(req, { kind: "interactive" });
  if (ctx instanceof Response) return ctx;
  try {
    const body = await readJSON(req, CHAT_BODY_BYTES);
    if (!body) return jsonError(413, "too_large", "That request is too large.");
    if (!validTextFields(body, { role: 80, focus: 120 })) {
      return jsonError(400, "bad_request", "Use a role of up to 80 characters and a focus of up to 120 characters.");
    }
    const track = body.track as MockTrack;
    const level = body.level as MockLevel;
    if (!MOCK_TRACKS.includes(track) || !MOCK_LEVELS.includes(level)) return jsonError(400, "bad_request", "Unknown track or level.");
    const turns = parseTurns(body.turns, MOCK);
    if (!turns) return jsonError(400, "bad_request", "Invalid conversation.");
    const system = mockSystem({ track, level, role: label(body.role, 80), focus: label(body.focus, 120) });
    return await streamText({ ctx, system, turns, effort: "medium", maxTokens: 4000 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
