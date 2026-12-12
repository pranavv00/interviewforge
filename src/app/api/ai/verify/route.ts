import { checkOrigin, jsonError, readJSON } from "@/lib/ai/server";
import { claimToken } from "@/lib/ai/limits";
import { allowedHostname, signingSecret, sessionCookie, sessionId, verificationEnabled, visitorIP } from "@/lib/ai/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const blocked = checkOrigin(req);
  if (blocked) return blocked;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const signingKey = signingSecret();
  if (!verificationEnabled() || !secret || !signingKey) {
    return jsonError(503, "verification_unavailable", "Verification is unavailable. Please try again later.");
  }
  const body = await readJSON(req, 4096);
  const token = body?.token;
  if (typeof token !== "string" || !token || /\s/.test(token) || token.length > 2048) {
    return jsonError(400, "invalid_token", "Please complete the human check again.");
  }

  const form = new URLSearchParams({ secret, response: token });
  const ip = visitorIP(req);
  if (ip) form.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(8000)]),
      cache: "no-store",
      redirect: "error",
    });
    if (!res.ok) throw new Error("Verification failed");
    const result = await res.json();
    if (result?.success !== true || result.action !== "forge-ai" || !allowedHostname(req, result.hostname) || !(await claimToken(token))) {
      return jsonError(403, "verification_failed", "The check didn’t pass. Please try again.");
    }
    return Response.json({ verified: true }, {
      headers: {
        "Cache-Control": "no-store",
        "Set-Cookie": sessionCookie(signingKey, sessionId(req) ?? undefined),
      },
    });
  } catch {
    return jsonError(503, "verification_unavailable", "Couldn’t reach the verification service. Try again.");
  }
}
