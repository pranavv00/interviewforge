import { redact, redactPlan } from "@/lib/ai/redact";
import { generateJSON, guard, jsonError, label, readJSON, toErrorResponse } from "@/lib/ai/server";
import { MOCK_LEVELS } from "@/lib/ai/prompts";
import { PLAN_SCHEMA, planPrompt, type JobPlan } from "@/lib/ai/prompts-extra";
import { getSearchIndex } from "@/lib/search-index";
import { planDuration } from "@/app/plan/schedule";

export const runtime = "nodejs";
export const maxDuration = 180;

function normalize(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

// Keep long requests bounded. Space the core weeks out with retrieval practice
// between them, preserving the final rehearsal just before the interview.
function schedule(plan: JobPlan, count: number) {
  const weeks = plan.weeks.slice(0, count);
  if (weeks.length === count) return weeks;
  const questions = plan.rounds.flatMap(round => round.questions);
  let next = 0;
  return Array.from({ length: count }, (_, i) => {
    if (next < weeks.length && i === Math.round(next * (count - 1) / Math.max(1, weeks.length - 1))) return weeks[next++];
    const question = questions[i % questions.length];
    return {
      goal: "Recall and apply",
      items: [{ task: `Answer from memory, then check your reasoning. ${question.question}`, href: question.href }],
    };
  });
}

export async function POST(req: Request) {
  try {
    const ctx = await guard(req, { kind: "grader" });
    if (ctx instanceof Response) return ctx;
    const body = await readJSON(req, 100_000);
    if (!body) return jsonError(413, "too_large", "That request is too large.");
    const { jobDescription, resume = "", hoursPerWeek, interviewDate = "" } = body;
    if (typeof jobDescription !== "string" || !jobDescription.trim() || typeof resume !== "string") {
      return jsonError(400, "bad_request", "Paste the job description as text.");
    }
    if (jobDescription.length > 8000 || resume.length > 8000) {
      return jsonError(413, "too_large", "Keep each text field to 8,000 characters or fewer.");
    }
    const level = MOCK_LEVELS.find(value => value === body.level);
    if (!level || typeof hoursPerWeek !== "number" || hoursPerWeek < 0.5 || hoursPerWeek > 168 || !Number.isInteger(hoursPerWeek * 2)) {
      return jsonError(400, "bad_request", "Choose a level and weekly hours in half-hour increments.");
    }
    const duration = planDuration(body.today, interviewDate);
    if (!duration) {
      return jsonError(400, "bad_request", "Choose an interview date within the next five years.");
    }
    const { weeks, finalDays } = duration;
    const allowed = new Map(getSearchIndex()
      .filter(item => item.kind === "topic" || (item.section === "Practice" && item.href !== "/plan"))
      .map(item => [item.href, item.title]));
    const catalog = Array.from(allowed, ([href, title]) => `${normalize(title)} | ${href}`).join("\n");
    const source = redact(jobDescription);
    const output = await generateJSON<JobPlan>({
      ctx, schema: PLAN_SCHEMA, effort: "medium", maxTokens: 8000,
      ...planPrompt(catalog, {
        jobDescription: source, resume: redact(resume.trim()), hoursPerWeek, level,
        weeks: Math.min(weeks, 52), days: finalDays,
      }),
    });
    if ("refused" in output) return jsonError(422, "refused", "Couldn’t create a plan. Try a shorter post with the role and requirements.");

    const result = redactPlan(output);
    // Drop every unrecognized href. Fall back to a verified practice
    // destination so a useful question or task never becomes a dead link.
    const links: Record<string, string> = {};
    function ground(href: string, fallback: string) {
      const path = allowed.has(href) ? href : fallback;
      const title = allowed.get(path);
      if (!title) throw new Error("Missing practice page");
      links[path] = title;
      return path;
    }
    const fallback = { dsa: "/patterns", behavioral: "/stories", "system-design": "/mock", "ai-assisted": "/debug" }[result.track];
    for (const round of result.rounds) {
      round.href = ground(round.href, fallback);
      for (const question of round.questions) question.href = ground(question.href, round.href);
    }
    for (const week of result.weeks) {
      for (const item of week.items) item.href = ground(item.href, fallback);
    }
    const evidenceSource = normalize(source);
    const rank = { high: 0, medium: 1, low: 2 };
    result.skills = result.skills.map(skill => ({
      ...skill, gap: resume.trim() ? skill.gap : "", evidence: normalize(skill.evidence).replace(/^[“"]|[”"]$/g, ""),
    })).filter(skill => skill.evidence && evidenceSource.includes(skill.evidence))
      .sort((a, b) => rank[a.priority] - rank[b.priority]);
    result.role = label(result.role, 80);
    result.mockFocus = label(result.mockFocus, 120);
    if (!result.role || !result.mockFocus || !result.skills.length) {
      return jsonError(422, "incomplete", "The plan was incomplete. Try again with the role and its main requirements.");
    }
    return Response.json({ ...result, weeks: schedule(result, weeks), links }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return toErrorResponse(err);
  }
}
