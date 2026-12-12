/**
 * Component catalog for the design canvas. Pure data (no React), so the
 * server-side critique route can import labels and defaults too.
 *
 * Capacities are per-instance, steady-state requests per second. They are
 * deliberately round teaching numbers, not benchmarks.
 */

export const NODE_KINDS = [
  "client",
  "dns",
  "cdn",
  "lb",
  "gateway",
  "ratelimiter",
  "auth",
  "service",
  "worker",
  "notify",
  "external",
  "cache",
  "sql",
  "nosql",
  "blob",
  "search",
  "queue",
  "stream",
  "llm",
  "vectordb",
] as const;

export type NodeKind = (typeof NODE_KINDS)[number];

export type KindGroup = "Entry" | "Compute" | "Data" | "Async" | "AI";

export interface KindSpec {
  kind: NodeKind;
  label: string;
  group: KindGroup;
  /** Default capacity per instance, req/s. Ignored for clients. */
  capacity: number;
  /** Default share of requests answered without going downstream (caches, CDNs). */
  hitRatio?: number;
  /** Drops traffic above its capacity instead of overloading. */
  limiter?: boolean;
  /** Generates traffic. */
  source?: boolean;
  blurb: string;
  notePlaceholder: string;
}

export const KINDS: Record<NodeKind, KindSpec> = {
  client: { kind: "client", label: "Client", group: "Entry", capacity: 0, source: true, blurb: "Web or mobile app that sends requests", notePlaceholder: "Web + iOS + Android" },
  dns: { kind: "dns", label: "DNS", group: "Entry", capacity: 100_000, blurb: "Resolves names, can route by geography", notePlaceholder: "Geo routing, 60 s TTL" },
  cdn: { kind: "cdn", label: "CDN", group: "Entry", capacity: 200_000, hitRatio: 0.9, blurb: "Edge cache for static and cacheable responses", notePlaceholder: "Static assets, 1 day TTL" },
  lb: { kind: "lb", label: "Load balancer", group: "Entry", capacity: 50_000, blurb: "Spreads requests across instances", notePlaceholder: "L7, least connections" },
  gateway: { kind: "gateway", label: "API gateway", group: "Entry", capacity: 20_000, blurb: "Routing, auth checks, request shaping", notePlaceholder: "Routes /v1/*, JWT check" },
  ratelimiter: { kind: "ratelimiter", label: "Rate limiter", group: "Entry", capacity: 10_000, limiter: true, blurb: "Rejects traffic above a limit", notePlaceholder: "Token bucket, 100 req/min per user" },
  auth: { kind: "auth", label: "Auth service", group: "Entry", capacity: 5_000, blurb: "Sign-in, tokens, permissions", notePlaceholder: "OAuth2, short-lived JWTs" },
  service: { kind: "service", label: "Service", group: "Compute", capacity: 2_000, blurb: "Stateless application server", notePlaceholder: "Go, stateless, autoscaled" },
  worker: { kind: "worker", label: "Worker", group: "Compute", capacity: 500, blurb: "Background job consumer", notePlaceholder: "Idempotent, retries with backoff" },
  notify: { kind: "notify", label: "Notification service", group: "Compute", capacity: 1_000, blurb: "Push, email and SMS fan-out", notePlaceholder: "APNs + FCM, dedupe by event id" },
  external: { kind: "external", label: "External API", group: "Compute", capacity: 500, blurb: "Third-party dependency you don't control", notePlaceholder: "Payments, 99.9% SLA, 2 s timeout" },
  cache: { kind: "cache", label: "Cache", group: "Data", capacity: 100_000, hitRatio: 0.8, blurb: "In-memory key-value cache", notePlaceholder: "Redis, LRU, 5 min TTL" },
  sql: { kind: "sql", label: "SQL database", group: "Data", capacity: 5_000, blurb: "Relational store with transactions", notePlaceholder: "Postgres, primary + 2 read replicas" },
  nosql: { kind: "nosql", label: "NoSQL database", group: "Data", capacity: 20_000, blurb: "Partitioned key-value or wide-column store", notePlaceholder: "Cassandra, partition by user_id" },
  blob: { kind: "blob", label: "Object storage", group: "Data", capacity: 5_000, blurb: "Files, media and large blobs", notePlaceholder: "S3, lifecycle to cold after 30 days" },
  search: { kind: "search", label: "Search index", group: "Data", capacity: 2_000, blurb: "Full-text or faceted search", notePlaceholder: "OpenSearch, updated from the stream" },
  queue: { kind: "queue", label: "Message queue", group: "Async", capacity: 20_000, blurb: "Buffers work between producers and consumers", notePlaceholder: "SQS, at-least-once, DLQ" },
  stream: { kind: "stream", label: "Stream (log)", group: "Async", capacity: 50_000, blurb: "Ordered, replayable event log", notePlaceholder: "Kafka, 32 partitions, 7 day retention" },
  llm: { kind: "llm", label: "LLM endpoint", group: "AI", capacity: 20, blurb: "Hosted model; slow and expensive per request", notePlaceholder: "Streaming, 8k context, 30 s timeout" },
  vectordb: { kind: "vectordb", label: "Vector database", group: "AI", capacity: 1_000, blurb: "Nearest-neighbour search over embeddings", notePlaceholder: "HNSW, 1536 dims, filter by tenant" },
};

export const KIND_GROUPS: KindGroup[] = ["Entry", "Compute", "Data", "Async", "AI"];

export function isKind(v: unknown): v is NodeKind {
  return typeof v === "string" && (NODE_KINDS as readonly string[]).includes(v);
}

export function hasHitRatio(kind: NodeKind) {
  return KINDS[kind].hitRatio !== undefined;
}
