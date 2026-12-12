import Anthropic from "@anthropic-ai/sdk";
import { checkLimit } from "./limits";
import { modelOptions, models, type AIKind } from "./models";
import { sessionId, signingSecret, verificationEnabled, visitorIP } from "./session";
import { validOutput } from "./validate";

export type { AIKind };
export type AIContext = {
  client: Anthropic;
  model: string;
  byok: boolean;
  kind: AIKind;
  visitor: Parameters<typeof checkLimit>[0];
  signal: AbortSignal;
  minUnits: number;
};

let sharedClient: Anthropic | undefined;

export function isAIConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

export function jsonError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

export function checkOrigin(req: Request): Response | null {
  const origin = req.headers.get("origin");
  if (origin === null) return null;
  try {
    const url = new URL(origin);
    const host = req.headers.get("host") ?? new URL(req.url).host;
    if (!["http:", "https:"].includes(url.protocol) || url.origin !== origin || url.host !== host) {
      return jsonError(403, "forbidden", "Cross-origin requests are not allowed.");
    }
  } catch {
    return jsonError(403, "forbidden", "Invalid origin.");
  }
  return null;
}

function personalClient(apiKey: string) {
  const baseURL = "https://api.anthropic.com";
  return new Anthropic({
    apiKey, authToken: null, baseURL, logLevel: "off",
    // The SDK merges ANTHROPIC_CUSTOM_HEADERS after its auth headers.
    // Construct a fresh outbound set at the final transport boundary.
    fetch: (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.origin !== baseURL || url.username || url.password) throw new Error("Unexpected AI endpoint");
      const supplied = new Headers(init?.headers);
      const headers = new Headers({ "x-api-key": apiKey, "content-type": "application/json" });
      for (const name of ["anthropic-version", "anthropic-beta", "accept"]) {
        const value = supplied.get(name);
        if (value) headers.set(name, value);
      }
      return fetch(url, { ...init, headers, redirect: "error", credentials: "omit" });
    },
  });
}

// Check credentials before reading expensive inputs. Reserve only when a
// validated request is ready for the SDK, including its full system prompt.
export async function guard(
  req: Request,
  { units = 1, kind = "interactive" }: { units?: number; kind?: AIKind } = {},
): Promise<AIContext | Response> {
  const blocked = checkOrigin(req);
  if (blocked) return blocked;
  const apiKey = req.headers.get("x-forge-byok");
  if (apiKey !== null && !/^sk-ant-[A-Za-z0-9_-]{13,249}$/.test(apiKey)) {
    return jsonError(400, "invalid_key", "Check your Anthropic API key in AI settings.");
  }
  if (!apiKey && !isAIConfigured()) {
    return jsonError(503, "not_configured", "Add your own Anthropic API key in AI settings to practice here.");
  }

  const id = sessionId(req);
  if (verificationEnabled()) {
    if (!signingSecret()) {
      return jsonError(503, "verification_unavailable", "Verification is unavailable. Please try again later.");
    }
    if (!id) return jsonError(401, "verify_required", "Complete the human check to continue.");
  }

  try {
    const client = apiKey ? personalClient(apiKey) : (sharedClient ??= new Anthropic({ logLevel: "off" }));
    return {
      client, model: models[kind], kind, byok: !!apiKey, signal: req.signal,
      visitor: { session: id, ip: visitorIP(req) }, minUnits: units,
    };
  } catch {
    return jsonError(503, "not_configured", "AI credentials are unavailable. Check AI settings.");
  }
}

async function reserve(ctx: AIContext, payload: { max_tokens: number }) {
  ctx.signal.throwIfAborted();
  const weight = ctx.model === "claude-haiku-5-5" ? 0.5 : ctx.model === "claude-sonnet-5-5" ? 0.75 : 1;
  const units = Math.max(1, ctx.minUnits, Math.ceil(weight * (JSON.stringify(payload).length / 4000 + payload.max_tokens / 2000)));
  const { byok } = ctx;
  const limit = await checkLimit(ctx.visitor, units, byok);
  if (limit === "ai_unavailable") {
    throw jsonError(503, limit, "Shared AI is temporarily unavailable. Try again shortly or use your own Anthropic key in AI settings.");
  }
  if (limit === "budget_exhausted") {
    throw jsonError(429, limit, "Today’s shared AI budget is used up. It resets at midnight UTC. You can keep practicing with your own Anthropic key.");
  }
  if (limit === "rate_limited") {
    throw jsonError(429, limit, byok
      ? "You’ve reached today’s personal key limit. The limit resets at midnight UTC."
      : "You’ve reached today’s free AI limit. It resets at midnight UTC. You can also use your own Anthropic key.");
  }

  ctx.signal.throwIfAborted();
  const timeout = 105_000;
  return { signal: AbortSignal.any([ctx.signal, AbortSignal.timeout(timeout)]), timeout, maxRetries: 0 };
}

export function toErrorResponse(err: unknown) {
  if (err instanceof Response) return err;
  if (err instanceof Anthropic.RateLimitError) return jsonError(429, "busy", "The AI is busy right now. Try again in a minute.");
  if (err instanceof Anthropic.AuthenticationError) return jsonError(503, "not_configured", "Anthropic couldn’t authenticate the request. Check AI settings.");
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
    if (role === "user" && content.trim().length > maxChars) return null;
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
  const reader = req.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        void reader.cancel().catch(() => {});
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    const v = JSON.parse(text + decoder.decode());
    return v && !Array.isArray(v) && typeof v === "object" ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Strip characters that could be used to fake prompt structure in short, user-supplied labels. */
export function label(v: unknown, max: number): string {
  return str(v, max).replace(/[\u0000-\u001f<>{}\[\]`]/g, " ").replace(/\s+/g, " ").trim();
}

/** Check optional text before trimming it or accepting a default. */
export function validTextFields(body: Record<string, unknown>, limits: Record<string, number>) {
  return Object.entries(limits).every(([key, max]) => {
    const value = body[key];
    return value === undefined || (typeof value === "string" && value.length <= max);
  });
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
export async function streamText({
  ctx,
  system,
  turns,
  effort = "low",
  maxTokens = 8000,
}: {
  ctx: AIContext;
  system: string;
  turns: ChatTurn[];
  effort?: Effort;
  maxTokens?: number;
}): Promise<Response> {
  const payload = {
    ...modelOptions(ctx.model, system),
    max_tokens: maxTokens,
    output_config: { effort },
    messages: turns,
  };
  const stream = ctx.client.beta.messages.stream(payload, await reserve(ctx, payload));

  const encoder = new TextEncoder();
  let cancelled = false;
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text.replaceAll("\0", "")));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal" || final.stop_reason === "max_tokens") {
          controller.enqueue(encoder.encode(`\n\0FORGE_NOTE:${final.stop_reason}`));
        }
        controller.close();
      } catch (err) {
        if (cancelled) return;
        const code = ctx.byok && err instanceof Anthropic.AuthenticationError ? "invalid_key" : "upstream";
        controller.enqueue(encoder.encode(`\n\0FORGE_ERROR:${code}`));
        controller.close();
      }
    },
    cancel() {
      cancelled = true;
      stream.abort();
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}

/** One-shot call returning JSON that matches `schema` (structured outputs). */
export async function generateJSON<T extends object = Record<string, unknown>>({
  ctx,
  system,
  prompt,
  schema,
  effort = "medium",
  maxTokens = 16000,
}: {
  ctx: AIContext;
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  effort?: Effort;
  maxTokens?: number;
}): Promise<T | { refused: true }> {
  const payload = {
    ...modelOptions(ctx.model, system),
    max_tokens: maxTokens,
    output_config: { effort, format: { type: "json_schema" as const, schema } },
    messages: [{ role: "user" as const, content: prompt }],
  };
  const res = await ctx.client.beta.messages.create(payload, await reserve(ctx, payload));
  if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return { refused: true };
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  const result = validOutput(text, schema);
  if (!result) throw jsonError(502, "upstream", "The AI returned an incomplete response. Please try again.");
  return result as T;
}
