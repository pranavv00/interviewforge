/**
 * Design canvas model: types, validation, geometry, layout, the capacity
 * model and text serializers. Pure functions only (no React, no DOM), so the
 * critique route can reuse validation and the load model on the server.
 */
import { KINDS, hasHitRatio, isKind, type NodeKind } from "./kinds";
import { getProblem } from "./problems";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Fanout = "split" | "all";

export interface DesignNode {
  id: string;
  kind: NodeKind;
  name: string;
  note: string;
  x: number;
  y: number;
  /** Per-instance capacity, req/s. */
  capacity: number;
  replicas: number;
  /** 0..0.99, only meaningful for caches and CDNs. */
  hitRatio: number;
  fanout: Fanout;
}

export interface DesignEdge {
  id: string;
  from: string;
  to: string;
  label: string;
}

export interface Doc {
  nodes: DesignNode[];
  edges: DesignEdge[];
}

export interface SimSettings {
  /** Peak requests/s from all clients at 1x. */
  baseRps: number;
  multiplier: number;
}

export type Verdict = "strong" | "adequate" | "weak";
export type Severity = "critical" | "major" | "minor";
export const DIMENSIONS = [
  "Requirements coverage",
  "Scalability",
  "Reliability & failure modes",
  "Data model & storage choices",
  "Trade-off reasoning",
] as const;

export interface Critique {
  verdict: Verdict;
  insufficientEvidence: boolean;
  summary: string;
  scores: { dimension: string; score: number; evidence: string }[];
  issues: { severity: Severity; nodeIds: string[]; problem: string; fix: string }[];
  missingComponents: { kind: NodeKind | "other"; name: string; why: string }[];
  breaksFirst: string;
  followUps: string[];
  at: number;
  /** designSignature() of the design that was reviewed, to flag stale critiques. */
  sig: string;
}

export interface Design extends Doc {
  id: string;
  name: string;
  problemId: string | null;
  notes: string;
  sim: SimSettings;
  critique: Critique | null;
  createdAt: number;
  updatedAt: number;
  /** Saved revision, bumped on every save. Lets a tab notice another tab saved the same design. */
  rev: number;
  /** The saved critique failed validation and was dropped: show a recovery state until it is discarded or redone. */
  critiqueInvalid?: boolean;
}

/* ------------------------------------------------------------------ */
/* Constants + limits                                                  */
/* ------------------------------------------------------------------ */

export const NODE_W = 184;
export const NODE_H = 64;
export const GRID = 16;

export const LIMITS = {
  nodes: 80,
  edges: 160,
  name: 48,
  note: 140,
  edgeLabel: 40,
  notes: 4_000,
  designName: 80,
  maxCapacity: 10_000_000,
  maxReplicas: 1_000,
  maxBaseRps: 10_000_000,
  maxMultiplier: 100,
} as const;

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 2.5;

export function uid(prefix: string) {
  return `${prefix}${Math.random().toString(36).slice(2, 8)}`;
}

export const snap = (v: number) => Math.round(v / GRID) * GRID;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/* ------------------------------------------------------------------ */
/* Construction + validation                                           */
/* ------------------------------------------------------------------ */

export function makeNode(kind: NodeKind, x: number, y: number, name?: string): DesignNode {
  const spec = KINDS[kind];
  return {
    id: uid("n"),
    kind,
    name: name ?? spec.label,
    note: "",
    x: snap(x),
    y: snap(y),
    capacity: spec.capacity,
    replicas: 1,
    hitRatio: spec.hitRatio ?? 0,
    fanout: "split",
  };
}

export function makeEdge(from: string, to: string, label = ""): DesignEdge {
  return { id: uid("e"), from, to, label };
}

export function hasEdge(doc: Doc, from: string, to: string) {
  return doc.edges.some((e) => e.from === from && e.to === to);
}

function text(v: unknown, max: number) {
  return typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max) : "";
}
function num(v: unknown, fallback: number, lo: number, hi: number) {
  const n = typeof v === "number" && Number.isFinite(v) ? v : fallback;
  return clamp(n, lo, hi);
}
function idOf(v: unknown) {
  return typeof v === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(v) ? v : null;
}

export function sanitizeNode(raw: unknown): DesignNode | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = idOf(r.id);
  if (!id || !isKind(r.kind)) return null;
  const spec = KINDS[r.kind];
  return {
    id,
    kind: r.kind,
    name: text(r.name, LIMITS.name) || spec.label,
    note: text(r.note, LIMITS.note),
    x: Math.round(num(r.x, 0, -100_000, 100_000)),
    y: Math.round(num(r.y, 0, -100_000, 100_000)),
    capacity: Math.round(num(r.capacity, spec.capacity, 0, LIMITS.maxCapacity)),
    replicas: Math.round(num(r.replicas, 1, 1, LIMITS.maxReplicas)),
    hitRatio: num(r.hitRatio, spec.hitRatio ?? 0, 0, 0.99),
    fanout: r.fanout === "all" ? "all" : "split",
  };
}

/** Validates nodes/edges: drops bad entries, duplicate ids, dangling or self edges. */
export function sanitizeDoc(rawNodes: unknown, rawEdges: unknown): Doc {
  const nodes: DesignNode[] = [];
  const ids = new Set<string>();
  for (const raw of Array.isArray(rawNodes) ? rawNodes.slice(0, LIMITS.nodes) : []) {
    const n = sanitizeNode(raw);
    if (n && !ids.has(n.id)) {
      ids.add(n.id);
      nodes.push(n);
    }
  }
  const edges: DesignEdge[] = [];
  const edgeIds = new Set<string>();
  const pairs = new Set<string>();
  for (const raw of Array.isArray(rawEdges) ? rawEdges.slice(0, LIMITS.edges) : []) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const id = idOf(r.id);
    const from = idOf(r.from);
    const to = idOf(r.to);
    if (!id || !from || !to || from === to || !ids.has(from) || !ids.has(to) || edgeIds.has(id)) continue;
    const pair = `${from}>${to}`;
    if (pairs.has(pair)) continue;
    pairs.add(pair);
    edgeIds.add(id);
    edges.push({ id, from, to, label: text(r.label, LIMITS.edgeLabel) });
  }
  return { nodes, edges };
}

const SEVERITIES: readonly Severity[] = ["critical", "major", "minor"];
const VERDICTS: readonly Verdict[] = ["strong", "adequate", "weak"];

export type CritiqueCheck = { ok: true; critique: Critique } | { ok: false; reason: string };

/**
 * Strict runtime check of a critique (from the model or from storage).
 * Structure must match exactly: one score per expected dimension, known
 * verdict / severities / kinds, string fields present. Lengths are clamped and
 * node ids the design doesn't have are dropped (they may have been deleted
 * since, or invented by the model).
 */
export function validateCritique(raw: unknown, nodeIds: Set<string>): CritiqueCheck {
  const fail = (reason: string): CritiqueCheck => ({ ok: false, reason });
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail("not an object");
  const r = raw as Record<string, unknown>;
  const isObj = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);
  const isStr = (v: unknown): v is string => typeof v === "string";

  if (!VERDICTS.includes(r.verdict as Verdict)) return fail("unknown verdict");
  if (typeof r.insufficientEvidence !== "boolean") return fail("insufficientEvidence missing");
  if (!isStr(r.summary) || !isStr(r.breaksFirst)) return fail("summary or breaksFirst missing");
  if (!Array.isArray(r.scores) || !Array.isArray(r.issues) || !Array.isArray(r.missingComponents) || !Array.isArray(r.followUps)) {
    return fail("list fields missing");
  }

  const byDim = new Map<string, Critique["scores"][number]>();
  for (const s of r.scores) {
    if (!isObj(s) || !isStr(s.dimension) || !isStr(s.evidence)) return fail("malformed score");
    if (!(DIMENSIONS as readonly string[]).includes(s.dimension)) return fail(`unknown dimension ${s.dimension.slice(0, 40)}`);
    if (byDim.has(s.dimension)) return fail(`duplicate dimension ${s.dimension}`);
    if (typeof s.score !== "number" || !Number.isInteger(s.score) || s.score < 1 || s.score > 4) return fail("score out of range");
    byDim.set(s.dimension, { dimension: s.dimension, score: s.score, evidence: text(s.evidence, 1_000) });
  }
  if (byDim.size !== DIMENSIONS.length) return fail("missing a dimension score");

  const issues: Critique["issues"] = [];
  for (const o of r.issues.slice(0, 20)) {
    if (!isObj(o) || !isStr(o.problem) || !isStr(o.fix) || !Array.isArray(o.nodeIds)) return fail("malformed issue");
    if (!SEVERITIES.includes(o.severity as Severity)) return fail("unknown severity");
    issues.push({
      severity: o.severity as Severity,
      nodeIds: [...new Set(o.nodeIds.filter((id): id is string => isStr(id) && nodeIds.has(id)))].slice(0, 12),
      problem: text(o.problem, 1_000),
      fix: text(o.fix, 1_000),
    });
  }

  const missingComponents: Critique["missingComponents"] = [];
  for (const o of r.missingComponents.slice(0, 10)) {
    if (!isObj(o) || !isStr(o.name) || !isStr(o.why)) return fail("malformed missing component");
    if (o.kind !== "other" && !isKind(o.kind)) return fail("unknown component kind");
    missingComponents.push({ kind: o.kind as NodeKind | "other", name: text(o.name, 80), why: text(o.why, 600) });
  }

  if (!r.followUps.every(isStr)) return fail("malformed follow-up");
  if (typeof r.at !== "number" || !Number.isFinite(r.at) || !isStr(r.sig)) return fail("missing timestamp or signature");

  return {
    ok: true,
    critique: {
      verdict: r.verdict as Verdict,
      insufficientEvidence: r.insufficientEvidence,
      summary: text(r.summary, 2_000),
      scores: DIMENSIONS.map((d) => byDim.get(d)!),
      issues,
      missingComponents,
      breaksFirst: text(r.breaksFirst, 1_500),
      followUps: r.followUps.slice(0, 5).map((q) => text(q, 400)),
      at: clamp(r.at, 0, 8_640_000_000_000_000),
      sig: text(r.sig, 32),
    },
  };
}

export function sanitizeDesign(raw: unknown, opts: { keepCritique?: boolean } = {}): Design | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.nodes) || !Array.isArray(r.edges)) return null;
  const id = idOf(r.id) ?? uid("d");
  const doc = sanitizeDoc(r.nodes, r.edges);
  const sim = r.sim && typeof r.sim === "object" ? (r.sim as Record<string, unknown>) : {};
  const problemId = typeof r.problemId === "string" && getProblem(r.problemId) ? r.problemId : null;
  const now = Date.now();
  let critique: Critique | null = null;
  let critiqueInvalid = opts.keepCritique === true && r.critiqueInvalid === true;
  if (opts.keepCritique && r.critique != null) {
    const check = validateCritique(r.critique, new Set(doc.nodes.map((n) => n.id)));
    if (check.ok) critique = check.critique;
    else critiqueInvalid = true;
  }
  return {
    id,
    name: text(r.name, LIMITS.designName).trim() || "Untitled design",
    problemId,
    ...doc,
    notes: text(r.notes, LIMITS.notes),
    sim: {
      baseRps: Math.round(num(sim.baseRps, getProblem(problemId)?.baseRps ?? 1_000, 1, LIMITS.maxBaseRps)),
      multiplier: num(sim.multiplier, 1, 1, LIMITS.maxMultiplier),
    },
    critique,
    ...(critiqueInvalid && !critique ? { critiqueInvalid: true } : {}),
    createdAt: num(r.createdAt, now, 0, 8_640_000_000_000_000),
    updatedAt: num(r.updatedAt, now, 0, 8_640_000_000_000_000),
    rev: Math.round(num(r.rev, 0, 0, Number.MAX_SAFE_INTEGER)),
  };
}

/** A new design for a problem (or blank). Problems start with a client so traffic has a source. */
export function createDesign(problemId: string | null, name?: string): Design {
  const problem = getProblem(problemId);
  const now = Date.now();
  const nodes = problem ? [makeNode("client", 64, 224, "Clients")] : [];
  return {
    id: uid("d"),
    name: name ?? problem?.title ?? "Untitled design",
    problemId: problem?.id ?? null,
    nodes,
    edges: [],
    notes: "",
    sim: { baseRps: problem?.baseRps ?? 1_000, multiplier: 1 },
    critique: null,
    createdAt: now,
    updatedAt: now,
    rev: 0,
  };
}

/** First-run example: a small URL shortener that holds at 1x and breaks somewhere interesting. */
export function exampleDesign(): Design {
  const d = createDesign("url-shortener", "Example: URL shortener");
  d.id = "starter-url-shortener";
  const at = (kind: NodeKind, x: number, y: number, name: string, extra: Partial<DesignNode> = {}) => ({ ...makeNode(kind, x, y, name), ...extra });
  const client = at("client", 0, 160, "Browsers + apps");
  const cdn = at("cdn", 256, 160, "CDN", { note: "Caches 301s for popular links", hitRatio: 0.5 });
  const lb = at("lb", 512, 160, "Load balancer", { note: "L7, health checks" });
  const api = at("service", 768, 160, "Redirect API", { note: "Stateless, autoscaled", replicas: 3, fanout: "all" });
  const cache = at("cache", 1024, 64, "Redis", { note: "code -> url, LRU, 24 h TTL", hitRatio: 0.9 });
  const db = at("nosql", 1280, 64, "Links table", { note: "DynamoDB, partition by code" });
  const queue = at("queue", 1024, 272, "Click events", { note: "Batched, at-least-once" });
  const worker = at("worker", 1280, 272, "Click counter", { note: "Batched, aggregates per minute", capacity: 5_000, replicas: 2 });
  d.nodes = [client, cdn, lb, api, cache, db, queue, worker];
  d.edges = [
    makeEdge(client.id, cdn.id, "GET /:code"),
    makeEdge(cdn.id, lb.id, "miss"),
    makeEdge(lb.id, api.id, ""),
    makeEdge(api.id, cache.id, "lookup"),
    makeEdge(cache.id, db.id, "miss"),
    makeEdge(api.id, queue.id, "async"),
    makeEdge(queue.id, worker.id, "consume"),
  ];
  d.notes = "Writes ~40/s, redirects ~4k/s at peak.\nCodes: 7 chars base62 from a pre-allocated ID range per server.\nStorage: 100M/month x 500 B x 60 months = ~3 TB.";
  return d;
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

export type Side = "top" | "right" | "bottom" | "left";
export interface Pt { x: number; y: number }

export function portPoint(n: Pick<DesignNode, "x" | "y">, side: Side): Pt {
  switch (side) {
    case "top": return { x: n.x + NODE_W / 2, y: n.y };
    case "right": return { x: n.x + NODE_W, y: n.y + NODE_H / 2 };
    case "bottom": return { x: n.x + NODE_W / 2, y: n.y + NODE_H };
    case "left": return { x: n.x, y: n.y + NODE_H / 2 };
  }
}

const NORMAL: Record<Side, Pt> = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };

function sidesFor(a: Pick<DesignNode, "x" | "y">, b: Pt, bIsNode: boolean): [Side, Side] {
  const ax = a.x + NODE_W / 2;
  const ay = a.y + NODE_H / 2;
  const bx = bIsNode ? b.x + NODE_W / 2 : b.x;
  const by = bIsNode ? b.y + NODE_H / 2 : b.y;
  const dx = bx - ax;
  const dy = by - ay;
  // Nodes are wider than tall, so favour horizontal routing.
  if (Math.abs(dx) * (NODE_H / NODE_W) * 1.6 >= Math.abs(dy)) return dx >= 0 ? ["right", "left"] : ["left", "right"];
  return dy >= 0 ? ["bottom", "top"] : ["top", "bottom"];
}

export interface EdgeGeometry { d: string; mid: Pt; length: number; start: Pt; end: Pt }

function bezier(p1: Pt, n1: Pt, p2: Pt, n2: Pt | null, bend = 0): EdgeGeometry {
  const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const off = clamp(dist * 0.45, 24, 180);
  // Perpendicular push so A->B and B->A don't draw on top of each other.
  const px = dist ? (-(p2.y - p1.y) / dist) * bend : 0;
  const py = dist ? ((p2.x - p1.x) / dist) * bend : 0;
  const c1 = { x: p1.x + n1.x * off + px, y: p1.y + n1.y * off + py };
  const c2 = n2 ? { x: p2.x + n2.x * off + px, y: p2.y + n2.y * off + py } : { x: (c1.x + p2.x) / 2, y: (c1.y + p2.y) / 2 };
  const mid = { x: (p1.x + 3 * c1.x + 3 * c2.x + p2.x) / 8, y: (p1.y + 3 * c1.y + 3 * c2.y + p2.y) / 8 };
  const r = (v: number) => Math.round(v * 10) / 10;
  return {
    d: `M ${r(p1.x)} ${r(p1.y)} C ${r(c1.x)} ${r(c1.y)}, ${r(c2.x)} ${r(c2.y)}, ${r(p2.x)} ${r(p2.y)}`,
    mid,
    length: dist + off * 0.6,
    start: p1,
    end: p2,
  };
}

export function edgeGeometry(a: DesignNode, b: DesignNode, twoWay = false): EdgeGeometry {
  const [s1, s2] = sidesFor(a, b, true);
  return bezier(portPoint(a, s1), NORMAL[s1], portPoint(b, s2), NORMAL[s2], twoWay ? 22 : 0);
}

/** Ids of edges whose reverse also exists (drawn with a bend). */
export function twoWayEdges(edges: DesignEdge[]) {
  const pairs = new Set(edges.map((e) => `${e.from}>${e.to}`));
  return new Set(edges.filter((e) => pairs.has(`${e.to}>${e.from}`)).map((e) => e.id));
}

/** Path from a node to a free point (while dragging out a new connection). */
export function pendingGeometry(a: DesignNode, p: Pt, side?: Side): EdgeGeometry {
  const s1 = side ?? sidesFor(a, p, false)[0];
  return bezier(portPoint(a, s1), NORMAL[s1], p, null);
}

export function bounds(nodes: Pick<DesignNode, "x" | "y">[]) {
  if (!nodes.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + NODE_W);
    maxY = Math.max(maxY, n.y + NODE_H);
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

export function nodeAt(nodes: DesignNode[], p: Pt, exclude?: string) {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    if (n.id !== exclude && p.x >= n.x && p.x <= n.x + NODE_W && p.y >= n.y && p.y <= n.y + NODE_H) return n;
  }
  return null;
}

/** First free grid slot near `p` so new nodes don't stack exactly on top of each other. */
export function freeSpot(nodes: DesignNode[], p: Pt): Pt {
  let x = snap(p.x);
  let y = snap(p.y);
  for (let i = 0; i < 60; i++) {
    const hit = nodes.some((n) => Math.abs(n.x - x) < NODE_W * 0.6 && Math.abs(n.y - y) < NODE_H * 0.8);
    if (!hit) break;
    y += NODE_H + GRID * 2;
    if (i % 5 === 4) {
      y = snap(p.y);
      x += NODE_W + GRID * 3;
    }
  }
  return { x, y };
}

/* ------------------------------------------------------------------ */
/* Graph helpers                                                       */
/* ------------------------------------------------------------------ */

/** Edges that close a cycle (found by DFS starting from clients). The load model ignores them. */
export function backEdges(doc: Doc): Set<string> {
  const out = new Map<string, DesignEdge[]>();
  for (const n of doc.nodes) out.set(n.id, []);
  for (const e of doc.edges) out.get(e.from)?.push(e);
  const state = new Map<string, 1 | 2>();
  const back = new Set<string>();
  const order = [...doc.nodes].sort((a, b) => Number(b.kind === "client") - Number(a.kind === "client"));
  for (const root of order) {
    if (state.has(root.id)) continue;
    // Iterative DFS so huge chains can't blow the stack.
    const stack: { id: string; i: number }[] = [{ id: root.id, i: 0 }];
    state.set(root.id, 1);
    while (stack.length) {
      const top = stack[stack.length - 1];
      const edges = out.get(top.id) ?? [];
      if (top.i >= edges.length) {
        state.set(top.id, 2);
        stack.pop();
        continue;
      }
      const e = edges[top.i++];
      const s = state.get(e.to);
      if (s === 1) back.add(e.id);
      else if (!s) {
        state.set(e.to, 1);
        stack.push({ id: e.to, i: 0 });
      }
    }
  }
  return back;
}

function topoOrder(doc: Doc, skip: Set<string>) {
  const indeg = new Map<string, number>();
  const out = new Map<string, DesignEdge[]>();
  for (const n of doc.nodes) {
    indeg.set(n.id, 0);
    out.set(n.id, []);
  }
  for (const e of doc.edges) {
    if (skip.has(e.id)) continue;
    out.get(e.from)?.push(e);
    indeg.set(e.to, (indeg.get(e.to) ?? 0) + 1);
  }
  const queue = doc.nodes.filter((n) => !indeg.get(n.id)).map((n) => n.id);
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const e of out.get(id) ?? []) {
      const d = (indeg.get(e.to) ?? 0) - 1;
      indeg.set(e.to, d);
      if (d === 0) queue.push(e.to);
    }
  }
  return { order, out };
}

/** Layered left-to-right layout: column = longest path from a source, rows ordered by parents. */
export function tidyLayout(doc: Doc): Doc {
  if (!doc.nodes.length) return doc;
  const skip = backEdges(doc);
  const { order, out } = topoOrder(doc, skip);
  const depth = new Map<string, number>();
  for (const id of order) {
    const d = depth.get(id) ?? 0;
    depth.set(id, d);
    for (const e of out.get(id) ?? []) depth.set(e.to, Math.max(depth.get(e.to) ?? 0, d + 1));
  }
  const parents = new Map<string, string[]>();
  for (const e of doc.edges) if (!skip.has(e.id)) parents.set(e.to, [...(parents.get(e.to) ?? []), e.from]);
  const cols: string[][] = [];
  for (const id of order) (cols[depth.get(id) ?? 0] ??= []).push(id);
  const row = new Map<string, number>();
  cols.forEach((col, ci) => {
    if (ci > 0) {
      const key = (id: string) => {
        const ps = parents.get(id) ?? [];
        return ps.length ? ps.reduce((s, p) => s + (row.get(p) ?? 0), 0) / ps.length : Infinity;
      };
      col.sort((a, b) => key(a) - key(b));
    }
    col.forEach((id, ri) => row.set(id, ri));
  });
  const tallest = Math.max(...cols.map((c) => c?.length ?? 0));
  const rowH = NODE_H + GRID * 3;
  const colW = NODE_W + GRID * 5;
  const pos = new Map<string, Pt>();
  cols.forEach((col, ci) => {
    const offset = ((tallest - col.length) * rowH) / 2;
    col.forEach((id, ri) => pos.set(id, { x: snap(ci * colW), y: snap(offset + ri * rowH) }));
  });
  return { ...doc, nodes: doc.nodes.map((n) => ({ ...n, ...(pos.get(n.id) ?? { x: n.x, y: n.y }) })) };
}

/* ------------------------------------------------------------------ */
/* Capacity model                                                      */
/* ------------------------------------------------------------------ */

export type LoadStatus = "idle" | "ok" | "warn" | "danger";

export interface NodeLoad {
  load: number;
  capacity: number;
  util: number;
  status: LoadStatus;
  absorbed: number;
  dropped: number;
}

export interface SimResult {
  total: number;
  nodes: Record<string, NodeLoad>;
  edges: Record<string, number>;
  ignored: Set<string>;
  clients: number;
}

export const WARN_AT = 0.7;

export function statusFor(util: number, load: number): LoadStatus {
  if (load <= 0) return "idle";
  if (util > 1) return "danger";
  if (util >= WARN_AT) return "warn";
  return "ok";
}

/**
 * Deterministic steady-state load propagation.
 * - Clients split `total` req/s evenly.
 * - Each component forwards what it received, split evenly across outgoing
 *   connections (or copied to every connection when fanout is "all").
 * - Caches and CDNs answer `hitRatio` of requests and forward only misses.
 * - Rate limiters forward at most their capacity and drop the rest.
 * - Connections that close a cycle carry nothing.
 */
export function simulate(doc: Doc, total: number, ignored = backEdges(doc)): SimResult {
  const { order, out } = topoOrder(doc, ignored);
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const clients = doc.nodes.filter((n) => n.kind === "client");
  const inbound = new Map<string, number>();
  for (const c of clients) inbound.set(c.id, total / clients.length);
  const nodes: Record<string, NodeLoad> = {};
  const edges: Record<string, number> = {};
  for (const id of order) {
    const n = byId.get(id);
    if (!n) continue;
    const spec = KINDS[n.kind];
    const load = inbound.get(id) ?? 0;
    const capacity = spec.source ? Infinity : Math.max(0, n.capacity) * n.replicas;
    let forward = load;
    let absorbed = 0;
    let dropped = 0;
    if (spec.limiter && load > capacity) {
      dropped = load - capacity;
      forward = capacity;
    }
    if (hasHitRatio(n.kind)) {
      absorbed = forward * n.hitRatio;
      forward -= absorbed;
    }
    const util = spec.source ? 0 : capacity > 0 ? load / capacity : load > 0 ? Infinity : 0;
    let status = statusFor(util, load);
    // A limiter shedding load is doing its job: show it as a warning, not an outage.
    if (spec.limiter && status === "danger") status = "warn";
    nodes[id] = { load, capacity, util, status, absorbed, dropped };
    const outs = out.get(id) ?? [];
    if (!outs.length) continue;
    const each = n.fanout === "all" ? forward : forward / outs.length;
    for (const e of outs) {
      edges[e.id] = each;
      inbound.set(e.to, (inbound.get(e.to) ?? 0) + each);
    }
  }
  for (const e of doc.edges) if (!(e.id in edges)) edges[e.id] = 0;
  return { total, nodes, edges, ignored, clients: clients.length };
}

function overloaded(r: SimResult) {
  let worst: { id: string; util: number } | null = null;
  for (const [id, l] of Object.entries(r.nodes)) {
    if (l.status === "danger" && (!worst || l.util > worst.util)) worst = { id, util: l.util };
  }
  return worst;
}

/** Limiter rejecting the largest share of what it receives, if any is rejecting. */
function shedding(r: SimResult) {
  let worst: { id: string; share: number } | null = null;
  for (const [id, l] of Object.entries(r.nodes)) {
    if (l.dropped <= 0 || l.load <= 0) continue;
    const share = l.dropped / l.load;
    if (!worst || share > worst.share) worst = { id, share };
  }
  return worst;
}

/** Total requests/s rejected by rate limiters in a run. */
export function rejectedTotal(r: SimResult) {
  let sum = 0;
  for (const l of Object.values(r.nodes)) sum += l.dropped;
  return sum;
}

export interface Threshold { multiplier: number; nodeId: string }
export interface Thresholds {
  /** First multiplier at which some component goes over 100%. */
  overload: Threshold | null;
  /** First multiplier at which some rate limiter starts rejecting traffic. */
  shedding: Threshold | null;
}

/** Smallest multiplier (of `baseRps`) where `hit` fires. Load is monotone in traffic, so a binary search is exact enough. */
function firstAt(doc: Doc, baseRps: number, max: number, ignored: Set<string>, hit: (r: SimResult) => { id: string } | null): Threshold | null {
  const at = (m: number) => hit(simulate(doc, baseRps * m, ignored));
  if (!at(max)) return null;
  let lo = 0;
  let hi = max;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid)) hi = mid;
    else lo = mid;
  }
  const found = at(hi);
  return found ? { multiplier: hi, nodeId: found.id } : null;
}

/**
 * Where the design first gives out, as multiples of `baseRps`: the first
 * overloaded component, and separately the first rate limiter that starts
 * rejecting requests (a limiter shedding load is not "over capacity", but
 * users still see errors).
 */
export function thresholds(doc: Doc, baseRps: number, max = 1_000): Thresholds {
  if (!doc.nodes.some((n) => n.kind === "client") || baseRps <= 0) return { overload: null, shedding: null };
  const ignored = backEdges(doc);
  return {
    overload: firstAt(doc, baseRps, max, ignored, overloaded),
    shedding: firstAt(doc, baseRps, max, ignored, shedding),
  };
}

/** First overloaded component (see `thresholds`). */
export function breakpoint(doc: Doc, baseRps: number, max = 1_000): Threshold | null {
  return thresholds(doc, baseRps, max).overload;
}

/* ------------------------------------------------------------------ */
/* Formatting + serialization                                          */
/* ------------------------------------------------------------------ */

export function fmtRps(v: number) {
  if (!Number.isFinite(v)) return "∞";
  if (v >= 1e6) return `${trim(v / 1e6)}M`;
  if (v >= 1e3) return `${trim(v / 1e3)}k`;
  if (v >= 10) return `${Math.round(v)}`;
  return `${Math.round(v * 10) / 10}`;
}
function trim(v: number) {
  return v >= 100 ? `${Math.round(v)}` : `${Math.round(v * 10) / 10}`;
}

export function fmtPct(util: number) {
  if (!Number.isFinite(util)) return "∞%";
  return `${Math.round(util * 100)}%`;
}

export function fmtMultiplier(m: number) {
  return m >= 10 ? `${Math.round(m)}×` : `${Math.round(m * 10) / 10}×`;
}

export function describeNode(n: DesignNode) {
  const spec = KINDS[n.kind];
  const bits: string[] = [];
  if (!spec.source) bits.push(`${fmtRps(n.capacity)} req/s${n.replicas > 1 ? ` × ${n.replicas}` : ""}`);
  if (hasHitRatio(n.kind)) bits.push(`${Math.round(n.hitRatio * 100)}% hit`);
  if (n.fanout === "all") bits.push("sends to every connection");
  return bits.join(", ");
}

/** Human-readable outline used for "copy as text" and the accessible summary. */
export function outlineText(d: Pick<Design, "name" | "problemId" | "nodes" | "edges" | "notes">) {
  const byId = new Map(d.nodes.map((n) => [n.id, n]));
  const lines = [`# ${d.name}`];
  const p = getProblem(d.problemId);
  if (p) lines.push(`Problem: ${p.title}`);
  lines.push("", `## Components (${d.nodes.length})`);
  for (const n of d.nodes) {
    const meta = describeNode(n);
    lines.push(`- ${n.name} [${KINDS[n.kind].label}]${n.note ? `: ${n.note}` : ""}${meta ? ` (${meta})` : ""}`);
  }
  lines.push("", `## Connections (${d.edges.length})`);
  for (const e of d.edges) {
    const a = byId.get(e.from);
    const b = byId.get(e.to);
    if (a && b) lines.push(`- ${a.name} -> ${b.name}${e.label ? ` (${e.label})` : ""}`);
  }
  if (d.notes.trim()) lines.push("", "## Requirements & estimates", d.notes.trim());
  return lines.join("\n");
}

/** Body sent to /api/ai/design-review. The server re-validates every field. */
export function reviewPayload(d: Design) {
  return {
    problemId: d.problemId,
    name: d.name,
    notes: d.notes,
    nodes: d.nodes.map(({ id, kind, name, note, capacity, replicas, hitRatio, fanout }) => ({ id, kind, name, note, capacity, replicas, hitRatio, fanout })),
    edges: d.edges.map(({ id, from, to, label }) => ({ id, from, to, label })),
    sim: d.sim,
  };
}

/** Cheap content hash of everything the critique looks at (positions excluded): name, problem, notes, graph and load settings. */
export function designSignature(d: Design) {
  const p = reviewPayload(d);
  const json = JSON.stringify([p.problemId, p.name, p.notes, p.nodes, p.edges, p.sim.baseRps, p.sim.multiplier]);
  let h = 5381;
  for (let i = 0; i < json.length; i++) h = ((h << 5) + h + json.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
