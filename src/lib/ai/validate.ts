import { MOCK_LEVELS, SCORECARD_SCHEMA, type MockLevel, type MockTrack } from "./prompts";
import { PLAN_SCHEMA, type JobPlan } from "./prompts-extra";

type Row = Record<string, unknown>;
const record = (value: unknown): value is Row => !!value && typeof value === "object" && !Array.isArray(value);
const path = (value: string) => /^\/[a-z0-9][\w./-]*$/i.test(value) && !value.includes("..") && !value.includes("//");

// Check the small schema vocabulary used by our structured outputs. All
// object properties are required, and no undeclared fields may pass through.
const optionalText = new Set(["counterexample", "gap", "line", "note", "betterApproach", "href"]);
function matches(value: unknown, schema: unknown, field = ""): boolean {
  if (!record(schema)) return false;
  switch (schema.type) {
    case "object": {
      const props = schema.properties;
      return record(value) && record(props) && Object.keys(props).length === Object.keys(value).length
        && Object.entries(props).every(([key, sub]) => Object.hasOwn(value, key) && matches(value[key], sub, key));
    }
    case "array":
      return Array.isArray(value) && value.length <= (field === "weeks" ? 261 : 64)
        && value.every(item => matches(item, schema.items));
    case "string":
      return typeof value === "string" && value.length <= 16_000 && (optionalText.has(field) || !!value.trim())
        && (!Array.isArray(schema.enum) || schema.enum.includes(value));
    case "boolean": return typeof value === "boolean";
    case "integer": return Number.isSafeInteger(value) && (field !== "score" || [1, 2, 3, 4].includes(Number(value)));
    default: return false;
  }
}

// Keep the output enum aligned with the rubrics in scorecardSystem.
const dimensions: Record<MockTrack, string[]> = {
  dsa: ["Problem understanding & clarification", "Approach & optimization", "Correctness of code", "Complexity analysis", "Testing & edge cases", "Communication"],
  "system-design": ["Requirements & scoping", "Estimation", "High-level design", "Deep dive & data model", "Trade-offs & failure modes", "Communication & driving"],
  behavioral: ["Ownership & personal contribution", "Specificity & measurable impact", "Handling conflict / failure", "Self-awareness & growth", "Structure (STAR) & concision"],
  "ai-assisted": ["Task decomposition", "Prompting precision", "Verification of AI output (caught planted flaws?)", "Code quality & correctness", "Explaining & defending the final code"],
};

export function scorecardSchema(track: MockTrack) {
  const schema = structuredClone(SCORECARD_SCHEMA);
  Object.assign(schema.properties.dimensions.items.properties.name, { enum: dimensions[track] });
  return schema;
}

function completePlan(value: unknown): value is JobPlan {
  if (!matches(value, PLAN_SCHEMA)) return false;
  const plan = value as JobPlan;
  const count = plan.rounds.reduce((n, r) => n + r.questions.length, 0);
  return plan.focus.length > 0 && plan.focus.length <= 3 && plan.skills.length > 0
    && count >= 12 && count <= 20 && plan.rounds.every(r => r.questions.length > 0)
    && plan.weeks.length > 0 && plan.weeks.every(w => w.items.length > 0 && w.items.length <= 4);
}

export function validOutput(text: string, schema: Row): Row | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!record(value) || !matches(value, schema)) return null;
  if (schema === PLAN_SCHEMA && !completePlan(value)) return null;
  if (Array.isArray(value.dimensions)) {
    const props = schema.properties as typeof SCORECARD_SCHEMA.properties;
    const names = props.dimensions.items.properties.name as { enum?: string[] };
    const expected = names.enum;
    const rows = value.dimensions;
    if (!expected || rows.length !== expected.length || !expected.every(name => rows.some(d => d.name === name))) return null;
    value.dimensions = expected.map(name => rows.find(d => d.name === name));
    if (Array.isArray(value.nextSteps)) value.nextSteps = value.nextSteps.filter(item => path(item.href));
  }
  if (record(value.star)) {
    // JSON.parse collapses duplicates. All expected keys have already
    // been checked, so any additional member signals a repeated field.
    const members = Array.from(text.matchAll(/"(?:[^"\\]|\\.)*"\s*(:)?/g)).filter(match => match[1]);
    if (members.length !== Object.keys(value).length + 4) return null;
  }
  return value;
}

export interface SavedPlan {
  plan: JobPlan & { links: Record<string, string> };
  checked: string[];
  interviewDate: string;
  hoursPerWeek: number;
  level: MockLevel;
}

export function isSavedPlan(value: unknown): value is SavedPlan {
  if (!record(value) || !record(value.plan) || Object.keys(value).length !== 5) return false;
  const { hoursPerWeek, interviewDate, level, checked } = value;
  if (typeof hoursPerWeek !== "number" || hoursPerWeek < 0.5 || hoursPerWeek > 168
    || !Number.isInteger(hoursPerWeek * 2) || !MOCK_LEVELS.some(l => l === level)) return false;
  if (interviewDate !== "" && (typeof interviewDate !== "string" || !/^\d{4}-\d\d-\d\d$/.test(interviewDate)
    || !Number.isFinite(Date.parse(interviewDate)) || !new Date(interviewDate).toISOString().startsWith(interviewDate))) return false;
  const { links, ...plan } = value.plan;
  if (!completePlan(plan) || plan.role.length > 80 || plan.mockFocus.length > 120 || !record(links)) return false;
  if (!Object.entries(links).every(([href, title]) => path(href) && typeof title === "string" && title.trim())) return false;
  const linked = ({ href }: { href: string }) => Object.hasOwn(links, href);
  if (!plan.rounds.every(r => linked(r) && r.questions.every(linked)) || !plan.weeks.every(w => w.items.every(linked))) return false;
  const ids = new Set(plan.weeks.flatMap((w, i) => w.items.map((_, j) => `${i}-${j}`)));
  return Array.isArray(checked) && checked.length === new Set(checked).size && checked.every(id => ids.has(id));
}
