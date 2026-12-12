import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

const TTL = 12 * 60 * 60;

export function verificationEnabled() {
  return Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

export function visitorIP(req: Request) {
  const headers = req.headers;
  // Trust only the address overwritten by the deployment's ingress.
  const ip = (process.env.VERCEL === "1"
    ? headers.get("x-vercel-forwarded-for")
    : headers.get("x-real-ip") ?? (process.env.TRUST_PROXY_HEADERS === "1"
      ? headers.get("x-forwarded-for")?.split(",")[0] : undefined))?.trim();
  if (!ip || !isIP(ip) || ip.includes("%")) return;
  // Collapse equivalent IPv6 spellings into one bucket.
  return isIP(ip) === 6 ? new URL(`http://[${ip}]`).hostname.slice(1, -1) : ip;
}

export function allowedHostname(req: Request, hostname: unknown) {
  if (typeof hostname !== "string" || !hostname) return false;
  const configured = process.env.TURNSTILE_ALLOWED_HOSTNAMES?.trim();
  const names = configured
    ? configured.split(",").map(name => name.trim().toLowerCase())
    : [(req.headers.get("host") ?? new URL(req.url).host).replace(/:\d+$/, "").toLowerCase()];
  return names.includes(hostname.toLowerCase());
}

export function signingSecret() {
  const secret = process.env.AI_SESSION_SECRET?.trim();
  if (!secret && verificationEnabled()) console.error("Turnstile requires AI_SESSION_SECRET to sign AI sessions.");
  return secret;
}

function signature(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function sessionCookie(secret: string, id: string = randomUUID()) {
  const exp = Math.floor(Date.now() / 1000) + TTL;
  const payload = Buffer.from(JSON.stringify({ id, exp })).toString("base64url");
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `forge_ai=${payload}.${signature(payload, secret)}; Max-Age=${TTL}; Path=/; HttpOnly; SameSite=Lax${secure}`;
}

export function sessionId(req: Request): string | null {
  const secret = process.env.AI_SESSION_SECRET?.trim();
  const match = req.headers.get("cookie")?.match(/(?:^|;\s*)forge_ai=([\w-]{1,256})\.([\w-]{43})(?:;|$)/);
  if (!secret || !match) return null;
  const [, payload, mac] = match;
  if (!timingSafeEqual(Buffer.from(mac), Buffer.from(signature(payload, secret)))) return null;
  try {
    const { id, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof id === "string" && id && Number.isSafeInteger(exp) && exp > Date.now() / 1000 ? id : null;
  } catch {
    return null;
  }
}
