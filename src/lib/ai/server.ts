/**
 * Server-only AI plumbing: client, model config, input limits, rate limiting,
 * and a streaming helper that turns a Claude stream into a plain-text Response.
 *
 * Configure with ANTHROPIC_API_KEY (or any credential the Anthropic SDK resolves).
 * Optional: AI_DAILY_LIMIT (requests per visitor per day, default 40).
 */
import Anthropic from "@anthropic-ai/sdk";

export const AI_MODEL = "claude-opus-5-5";

/** Server-side refusal fallback (routes a declined request to a fallback model automatically). */
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

let client: Anthropic | null = null;
export function getClient() {
  if (!client) client = new Anthropic();
  return client;
}

export function isAIConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

/* ------------------------------------------------------------------ */
/* Rate limiting (best effort, per server instance)                    */
/* ------------------------------------------------------------------ */

const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT || 40);
const buckets = new Map<string, { day: string; count: number }>();

function clientKey(req: Request) {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip") || "anon";
}

export function checkRateLimit(req: Request): { ok: true; remaining: number } | { ok: false } {
  const key = clientKey(req);
  const day = new Date().toISOString().slice(0, 10);
  const b = buckets.get(key);
  if (!b || b.day !== day) {
    buckets.set(key, { day, count: 1 });
    if (buckets.size > 50_000) buckets.clear();
    return { ok: true, remaining: DAILY_LIMIT - 1 };
  }
  if (b.count >= DAILY_LIMIT) return { ok: false };
  b.count += 1;
  return { ok: true, remaining: DAILY_LIMIT - b.count };
}

/* ------------------------------------------------------------------ */
/* Responses                                                           */
/* ------------------------------------------------------------------ */

export function jsonError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

/** Common guard: configured + same-origin-ish + rate limit. Returns a Response to short-circuit, or null. */
export function guard(req: Request): Response | null {
  if (!isAIConfigured()) {
    return jsonError(503, "not_configured", "AI features are not configured on this deployment yet.");
  }
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {
      return jsonError(403, "forbidden", "Invalid origin.");
    }
    if (originHost !== host) return jsonError(403, "forbidden", "Cross-origin requests are not allowed.");
  }
  const rl = checkRateLimit(req);
  if (!rl.ok) {
    return jsonError(429, "rate_limited", "You've hit today's free AI limit. It resets at midnight UTC. Everything else on the site keeps working.");
  }
  return null;
}

export function toErrorResponse(err: unknown) {
  if (err instanceof Anthropic.RateLimitError) return jsonError(429, "busy", "The AI is busy right now. Try again in a minute.");
  if (err instanceof Anthropic.AuthenticationError) return jsonError(503, "not_configured", "AI credentials are invalid on this deployment.");
  if (err instanceof Anthropic.BadRequestError) return jsonError(400, "bad_request", "That request couldn't be processed. Try shortening it.");
  if (err instanceof Anthropic.APIError) return jsonError(502, "upstream", "The AI service had a problem. Try again.");
  return jsonError(500, "internal", "Something went wrong.");
}

/* ------------------------------------------------------------------ */
/* Input validation                                                    */
/* ------------------------------------------------------------------ */

export type ChatTurn = { role: "user" | "assistant"; content: string };

/** Validate a client-supplied transcript: alternating, user-first, bounded. */
export function parseTurns(raw: unknown, { maxTurns = 40, maxChars = 8000, maxTotal = 60_000 } = {}): ChatTurn[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > maxTurns) return null;
  const turns: ChatTurn[] = [];
  for (const t of raw) {
    if (!t || typeof t !== "object") return null;
    const { role, content } = t as Record<string, unknown>;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const text = content.trim().slice(0, maxChars);
    if (!text) return null;
    turns.push({ role, content: text });
  }
  if (turns.reduce((n, t) => n + t.content.length, 0) > maxTotal) return null;
  if (turns[0].role !== "user" || turns[turns.length - 1].role !== "user") return null;
  for (let i = 1; i < turns.length; i++) if (turns[i].role === turns[i - 1].role) return null;
  return turns;
}

/** Read a JSON body, rejecting anything over `maxBytes` before parsing. Returns null when too large or invalid. */
export async function readJSON(req: Request, maxBytes = 64_000): Promise<Record<string, unknown> | null> {
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > maxBytes) return null;
  const text = await req.text();
  if (new TextEncoder().encode(text).length > maxBytes) return null;
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Strip characters that could be used to fake prompt structure in short, user-supplied labels. */
export function label(v: unknown, max: number): string {
  return str(v, max).replace(/[\u0000-\u001f<>{}\[\]`]/g, " ").replace(/\s+/g, " ").trim();
}

export function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

/* ------------------------------------------------------------------ */
/* Calls                                                               */
/* ------------------------------------------------------------------ */

type Effort = "low" | "medium" | "high";

/**
 * Stream a reply as plain UTF-8 text. The system prompt is cached, so repeated
 * turns over the same lesson / interview reuse it cheaply.
 */
export function streamText({
  system,
  turns,
  effort = "low",
  maxTokens = 8000,
}: {
  system: string;
  turns: ChatTurn[];
  effort?: Effort;
  maxTokens?: number;
}): Response {
  const stream = getClient().beta.messages.stream({
    model: AI_MODEL,
    max_tokens: maxTokens,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    output_config: { effort },
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: turns,
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          controller.enqueue(encoder.encode("\n\n_I can't help with that one. Try rephrasing it as an interview-prep question._"));
        } else if (final.stop_reason === "max_tokens") {
          controller.enqueue(encoder.encode("\n\n_(Reply cut short. Ask me to continue.)_"));
        }
        controller.close();
      } catch {
        controller.enqueue(encoder.encode("\n\n_Connection to the AI dropped. Please try again._"));
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}

/** One-shot call returning JSON that matches `schema` (structured outputs). */
export async function generateJSON<T>({
  system,
  prompt,
  schema,
  effort = "medium",
  maxTokens = 16000,
}: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  effort?: Effort;
  maxTokens?: number;
}): Promise<T | { refused: true }> {
  const res = await getClient().beta.messages.create({
    model: AI_MODEL,
    max_tokens: maxTokens,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    output_config: { effort, format: { type: "json_schema", schema } },
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: prompt }],
  });
  if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return { refused: true };
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return JSON.parse(text) as T;
}
