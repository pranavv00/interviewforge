import type { JobPlan } from "./prompts-extra";

const removed = "[redacted]";
const street = /\b\d{1,6}[a-z]?(?:[-/]\d+)?[ \t,]+[^\r\n]{1,70}?\b(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|court|ct|way|place|pl|parkway|pkwy|terrace|ter|circle|cir|highway|hwy|marg|nagar|cross|main)\b/i;

// Best effort contact removal. Keep line boundaries so a street address
// doesn't swallow unrelated evidence in the rest of a job description.
export function redact(text: string): string {
  return text.split(/\r\n?|\n/).map(line => {
    if (street.test(line) || /^\s*(?:street |home |mailing |postal )?address\s*[:–-]/i.test(line)) return removed;
    return line
      .replace(/[^\s@<>()\[\],;]{1,128}@[^\s@<>()\[\],;]{1,255}\.\p{L}{2,}/gu, removed)
      .replace(/(?:\b(?:https?:\/\/|www\.|(?:[\w-]+\.)?(?:linkedin\.com|github\.com|gitlab\.com|lnkd\.in)\b)|\b(?:[\w-]{1,63}\.){1,8}(?:com|org|net|dev|io|me|co|in|tech|app|ai|xyz|edu|info|uk|us|ca|de|au)\b)[^\s<>]*/gi, removed)
      .replace(/\b(?:github|linkedin)\s*(?:handle|profile)?\s*[:=\/-]\s*@?[\w.-]+|@[\w.-]+/gi, removed)
      .replace(/(?:\+\s*)?\(?\d(?:[\s().-]*\d){6,}(?:\s*(?:ext\.?|x)\s*\d+)?/gi, removed);
  }).join("\n");
}

// Only called after the bounded plan shape has been checked. Redact every
// string, even nested quotes and tasks, before grounding catalogue links.
export function redactPlan(plan: JobPlan): JobPlan {
  return JSON.parse(JSON.stringify(plan, (_, value) => typeof value === "string" ? redact(value) : value));
}
