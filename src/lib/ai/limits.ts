import { createHash, randomUUID } from "node:crypto";

type Limit = "rate_limited" | "budget_exhausted" | "ai_unavailable" | null;
type Day = { date: string; counts: Map<string, number> };
type Visitor = { session: string | null; ip?: string };

// Route bundles in the same process share quotas and replay protection.
const instance = globalThis as typeof globalThis & {
  forgeAIDay?: Day;
  forgeAITokens?: Map<string, number>;
  forgeAIWarned?: boolean;
};

function redisConfigured() {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL || process.env.UPSTASH_REDIS_REST_TOKEN);
}

if (process.env.NODE_ENV === "production" && !redisConfigured() && !instance.forgeAIWarned) {
  instance.forgeAIWarned = true;
  console.warn("AI quotas and verification replay checks are per process. Configure Upstash for a shared budget.");
}

function cap(value: string | undefined, fallback: number) {
  const n = Number(value);
  return value?.trim() && Number.isSafeInteger(n) && n >= 0 ? n : fallback;
}

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

async function redis(command: (string | number)[]): Promise<unknown> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Incomplete Redis configuration");
  const response = await fetch(`${url.replace(/\/+$/, "")}/multi-exec`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify([command]),
    signal: AbortSignal.timeout(1200),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new Error("Redis unavailable");
  const replies = await response.json();
  if (!Array.isArray(replies) || replies.length !== 1 || replies[0]?.error) throw new Error("Invalid Redis response");
  return replies[0]?.result;
}

export async function claimToken(token: string): Promise<boolean> {
  const key = "forge:ai:turnstile:" + digest(token);
  if (redisConfigured()) {
    const result = await redis(["SET", key, "1", "NX", "EX", 300]);
    if (result === null) return false;
    if (result !== "OK") throw new Error("Replay check unavailable");
    return true;
  }

  const seen = instance.forgeAITokens ??= new Map<string, number>();
  const now = Date.now();
  const expires = seen.get(key) ?? 0;
  seen.delete(key);
  if (expires > now) {
    seen.set(key, expires);
    return false;
  }
  if (seen.size >= 10_000) seen.delete(seen.keys().next().value!);
  seen.set(key, now + 300_000);
  return true;
}

// KEYS[1] is a short-lived receipt so retrying a lost response cannot
// charge twice. All keys share the UTC date hash tag for cluster atomicity.
// Each subsequent key has a matching cap, with the IP counter first.
const CHARGE = `
if redis.call("EXISTS", KEYS[1]) == 1 then return 0 end
local cost = tonumber(ARGV[1])
for i = 2, #KEYS do
  if tonumber(redis.call("GET", KEYS[i]) or "0") + cost > tonumber(ARGV[i+1]) then
    if string.sub(KEYS[i], -7) == ":global" then return 2 end
    return 1
  end
end
for i = 2, #KEYS do
  redis.call("INCRBY", KEYS[i], cost)
  redis.call("EXPIRE", KEYS[i], ARGV[2])
end
redis.call("SET", KEYS[1], "1", "EX", 60)
return 0`;

export async function checkLimit({ session, ip }: Visitor, units: number, byok: boolean): Promise<Limit> {
  const now = Date.now();
  const date = new Date(now).toISOString().slice(0, 10);
  const daily = byok ? 200 : cap(process.env.AI_DAILY_LIMIT, 40);
  const cost = byok ? 1 : units;
  if (!Number.isSafeInteger(cost) || cost < 1) return "rate_limited";

  const prefix = `forge:ai:{${date}}`;
  const group = byok ? "byok" : "visitor";
  const bucket = (id: string) => `${prefix}:${group}:${digest(id)}`;
  const counters = [
    { key: bucket("ip:" + (ip ?? "unknown")), max: ip ? daily : Math.ceil(daily / 2) },
  ];
  if (session) counters.push({ key: bucket("session:" + session), max: daily });
  const globalKey = prefix + ":global";
  if (!byok) counters.push({ key: globalKey, max: cap(process.env.AI_GLOBAL_DAILY_UNITS, 2000) });

  if (redisConfigured()) {
    const ttl = Math.ceil((86_400_000 - (now % 86_400_000)) / 1000);
    const keys = [prefix + ":receipt:" + randomUUID(), ...counters.map(c => c.key)];
    const command = ["EVAL", CHARGE, keys.length, ...keys, cost, ttl, ...counters.map(c => c.max)];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await redis(command);
        if (result === 0) return null;
        if (result === 1) return "rate_limited";
        if (result === 2) return "budget_exhausted";
      } catch {
        // Network failures and malformed responses both require a retry.
      }
    }
    if (!byok) return "ai_unavailable";
  }

  if (instance.forgeAIDay?.date !== date) instance.forgeAIDay = { date, counts: new Map() };
  const { counts } = instance.forgeAIDay;
  // Bound new local identities without evicting counters already in use.
  const charges = counters.map(({ key, max }, i) => {
    if (counts.size >= 50_000 && !counts.has(key) && key !== globalKey) key = group + i + key.slice(-3);
    return { key, max, next: (counts.get(key) ?? 0) + cost };
  });
  for (const { key, max, next } of charges) {
    if (next > max) return key === globalKey ? "budget_exhausted" : "rate_limited";
  }
  for (const { key, next } of charges) counts.set(key, next);
  return null;
}
