import { generateJSON, guard, jsonError, readJSON, str, toErrorResponse } from "@/lib/ai/server";
import { DESIGN_REVIEW_SCHEMA, designReviewSystem } from "@/lib/ai/design-prompts";
import { KINDS, hasHitRatio } from "@/components/design/kinds";
import { getProblem } from "@/components/design/problems";
import { DIMENSIONS, LIMITS, rejectedTotal, sanitizeDoc, simulate, thresholds, validateCritique, type Doc } from "@/components/design/model";

export const runtime = "nodejs";
export const maxDuration = 180;

/**
 * Untrusted text reaches the model only as JSON string values inside a tag.
 * JSON escaping handles quotes and newlines; angle brackets are escaped too so
 * nothing can close or open a tag.
 */
function jsonBlock(value: unknown) {
  return JSON.stringify(value, null, 1).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
}

const round = (v: number, places = 0) => {
  if (!Number.isFinite(v)) return null; // JSON has no Infinity; null = unbounded
  const f = 10 ** places;
  return Math.round(v * f) / f;
};

/** Components and connections as data. Free-text fields (name, note, label) stay values, never prose. */
function designData(name: string, doc: Doc) {
  return {
    name,
    components: doc.nodes.map((n) => {
      const spec = KINDS[n.kind];
      return {
        id: n.id,
        type: spec.label,
        name: n.name,
        note: n.note,
        ...(spec.source ? {} : { capacityPerInstanceRps: n.capacity, instances: n.replicas }),
        ...(hasHitRatio(n.kind) ? { hitRatio: round(n.hitRatio, 2) } : {}),
        ...(spec.limiter ? { rejectsAboveCapacity: true } : {}),
        outgoing: n.fanout === "all" ? "copies full load to every connection" : "splits load across connections",
      };
    }),
    connections: doc.edges.map((e) => ({ from: e.from, to: e.to, label: e.label })),
  };
}

/** Load figures computed here by the site's simulator. Only ids and numbers, no user text. */
function loadData(doc: Doc, baseRps: number, multiplier: number) {
  if (!doc.nodes.some((n) => n.kind === "client")) {
    return { available: false, reason: "No client component, so the load model has no traffic source." };
  }
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const runs = [...new Set([multiplier, 10])].map((m) => {
    const r = simulate(doc, baseRps * m);
    const rejected = rejectedTotal(r);
    return {
      multiplier: round(m, 2),
      totalRps: round(baseRps * m),
      rejectedRps: round(rejected),
      rejectedShare: round(baseRps * m > 0 ? rejected / (baseRps * m) : 0, 3),
      hottest: Object.entries(r.nodes)
        .filter(([id, l]) => l.load > 0 && !KINDS[byId.get(id)!.kind].source)
        .sort((a, b) => b[1].util - a[1].util)
        .slice(0, 6)
        .map(([id, l]) => ({
          id,
          loadRps: round(l.load),
          capacityRps: round(l.capacity),
          utilization: round(l.util, 3),
          status: l.status === "danger" ? "overloaded" : l.status === "warn" ? "above 70%" : "ok",
          ...(l.dropped > 0 ? { rejectedRps: round(l.dropped) } : {}),
          ...(l.absorbed > 0 ? { answeredFromCacheRps: round(l.absorbed) } : {}),
        })),
    };
  });
  const t = thresholds(doc, baseRps);
  const at = (x: { multiplier: number; nodeId: string } | null) => (x ? { id: x.nodeId, multiplier: round(x.multiplier, 2), totalRps: round(baseRps * x.multiplier) } : null);
  return {
    available: true,
    peakAt1xRps: round(baseRps),
    runs,
    firstOverload: at(t.overload),
    firstRejecting: at(t.shedding),
    searchedUpTo: "1000x",
  };
}

export async function POST(req: Request) {
  const ctx = await guard(req, { units: 3, kind: "grader" });
  if (ctx instanceof Response) return ctx;
  try {
    const body = await readJSON(req, 96_000);
    if (!body) return jsonError(413, "too_large", "That design is too large to review.");
    const doc = sanitizeDoc(body.nodes, body.edges);
    if (doc.nodes.length < 3 || doc.edges.length < 2) {
      return jsonError(400, "bad_request", "Add at least 3 components and 2 connections first.");
    }
    const problem = getProblem(typeof body.problemId === "string" ? body.problemId : null);
    const notes = str(body.notes, LIMITS.notes);
    const name = str(body.name, LIMITS.designName) || "Untitled design";
    const sim = body.sim && typeof body.sim === "object" ? (body.sim as Record<string, unknown>) : {};
    const baseRps = typeof sim.baseRps === "number" && Number.isFinite(sim.baseRps) ? Math.min(LIMITS.maxBaseRps, Math.max(1, sim.baseRps)) : problem?.baseRps ?? 1_000;
    const multiplier = typeof sim.multiplier === "number" && Number.isFinite(sim.multiplier) ? Math.min(LIMITS.maxMultiplier, Math.max(1, sim.multiplier)) : 1;

    const problemText = problem
      ? `${problem.title}: ${problem.summary}
Functional: ${problem.functional.join("; ")}
Non-functional: ${problem.nonFunctional.join("; ")}
Scale: ${problem.scale.join("; ")}`
      : "Open design: no prompt selected. Judge the design against the candidate's own notes only.";

    const prompt = `<problem>
${problemText}
</problem>
<candidate_notes>
${jsonBlock({ notes: notes || null })}
</candidate_notes>
<design>
${jsonBlock(designData(name, doc))}
</design>
<load_model>
${jsonBlock(loadData(doc, baseRps, multiplier))}
</load_model>

Critique this design. Score these dimensions in order: ${DIMENSIONS.join("; ")}.`;

    const result = await generateJSON<Record<string, unknown>>({
      ctx,
      system: designReviewSystem(),
      prompt,
      schema: DESIGN_REVIEW_SCHEMA,
      effort: "medium",
      maxTokens: 12_000,
    });
    if ("refused" in result) return jsonError(422, "refused", "Couldn't review this design. Try simplifying the notes.");
    // Runtime check beyond the schema: one score per dimension, known severities; invented node ids dropped.
    const check = validateCritique({ ...result, at: 0, sig: "" }, new Set(doc.nodes.map((n) => n.id)));
    if (!check.ok) return jsonError(502, "upstream", "The review came back malformed. Try again.");
    return Response.json({ ...check.critique, at: undefined, sig: undefined });
  } catch (err) {
    return toErrorResponse(err);
  }
}
