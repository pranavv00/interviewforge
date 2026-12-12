/**
 * Shared data contracts. Datasets in src/data/*.ts must conform to these.
 * Do not change these shapes without updating every consumer.
 */

/** A DSA problem-solving pattern (used by the Pattern Trainer and Review). */
export interface Pattern {
  id: string; // kebab-case, e.g. "sliding-window"
  name: string; // "Sliding Window"
  /** One sentence: when to reach for this pattern. */
  signal: string;
  /** 3-5 short textual cues in a problem statement that hint at this pattern. */
  cues: string[];
  /** Typical complexity, e.g. "O(n) time, O(k) space". */
  complexity: string;
  /** Repo-relative path of the matching lesson without .md, e.g. "dsa/arrays/sliding-window". Optional. */
  lesson?: string;
}

/** A short, original problem statement for "spot the pattern" drills. */
export interface PatternProblem {
  id: string; // kebab-case, unique
  title: string;
  /** 2-4 sentence original problem statement (do not copy LeetCode text verbatim). */
  prompt: string;
  /** Pattern.id of the best-fit pattern. */
  pattern: string;
  /** Pattern ids that look plausible but are worse; used as distractors. 2-3 items. */
  decoys: string[];
  /** 1-2 sentences: why the pattern fits, naming the cue. */
  why: string;
  difficulty: "easy" | "medium" | "hard";
}

/** A behavioral interview question theme for the Story Builder. */
export interface BehavioralQuestion {
  id: string;
  question: string;
  /** Competency tag, e.g. "conflict", "ownership", "failure", "leadership", "ambiguity", "impact". */
  competency: string;
  /** What interviewers are really probing for (1 sentence). */
  probing: string;
}

/** A debugging / code-comprehension drill: a short snippet with exactly one bug. */
export interface DebugDrill {
  id: string;
  title: string;
  language: "python" | "javascript" | "java" | "cpp";
  /** What the code is supposed to do (1-2 sentences). */
  intent: string;
  /** The buggy code, 8-30 lines, realistic, compiles/parses. */
  code: string;
  /** 1-based line number(s) where the bug lives. */
  bugLines: number[];
  /** Plain-English explanation of the bug and why it fails (1-3 sentences). */
  explanation: string;
  /** Minimal fixed version of the buggy line(s). */
  fix: string;
  /** "off-by-one" | "mutation" | "complexity" | "edge-case" | "concurrency" | "logic" | "ai-hallucination" etc. */
  category: string;
  difficulty: "easy" | "medium" | "hard";
}

export type { Question as ArenaQuestion } from "./arena-questions";
