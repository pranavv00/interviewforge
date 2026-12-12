import { readJSON, guard, jsonError, parseTurns, streamText, toErrorResponse, label } from "@/lib/ai/server";
import { MOCK_LEVELS, MOCK_TRACKS, mockSystem, type MockLevel, type MockTrack } from "@/lib/ai/prompts";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  try {
    const body = await readJSON(req);
    if (!body) return jsonError(413, "too_large", "That request is too large.");
    const track = body.track as MockTrack;
    const level = body.level as MockLevel;
    if (!MOCK_TRACKS.includes(track) || !MOCK_LEVELS.includes(level)) return jsonError(400, "bad_request", "Unknown track or level.");
    const turns = parseTurns(body.turns, { maxTurns: 60, maxChars: 6000 });
    if (!turns) return jsonError(400, "bad_request", "Invalid conversation.");
    const system = mockSystem({ track, level, role: label(body.role, 80), focus: label(body.focus, 120) });
    return streamText({ system, turns, effort: "medium", maxTokens: 4000 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
