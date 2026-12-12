---
title: "Evals"
description: "Build golden evaluation sets, calibrated LLM-as-judge rubrics, and CI regression gates that catch quality drops before users do."
difficulty: intermediate
---

Prompts and models fail silently. Unlike traditional software where a type mismatch crashes loudly at compile time, changing one sentence in a system prompt or swapping model snapshots can keep returning HTTP 200 JSON while silently tanking edge-case accuracy by 15%. **Evaluations (evals)** are the unit and integration tests of AI engineering—the mechanism that turns prompt tuning from guesswork into engineering.

## The core idea

Effective evals form a fast, layered **evaluation pyramid** starting with cheap deterministic assertions and moving up to calibrated LLM judges and human review:

```
                  /\
                 /  \   Human Expert Calibration (50-100 samples periodically)
                /----\
               /      \  LLM-as-Judge (Pairwise / Rubric, calibrated against humans)
              /--------\
             /          \  Code-Based Assertions (JSON schema, regex, SQL valid, Recall@K)
            /____________\
```

The golden rule of evals: **every bug discovered in production traffic becomes a permanent test case in your eval dataset**.

## Designing a high-signal golden dataset

Avoid starting with 500 synthetic questions dreamed up in a vacuum. A trustworthy golden set combines three real sources (often starting at 50–150 curated cases and growing continuously):

1. **Core happy paths (40%)**: Representative real queries reflecting actual production traffic distributions.
2. **Hard edge cases and production regressions (40%)**: Failures logged from dogfooding, beta users, and post-launch bug reports.
3. **Adversarial & abstention cases (20%)**: Out-of-scope questions, stale/missing-doc traps, prompt injections, and malformed inputs where the **only** right answer is refusing or returning `null`.

Each test case should store the exact `input`, `expected_facts` or `reference_answer` (when applicable), `expected_tool_calls` (for agents), and `gold_doc_ids` (for RAG retrieval).

## Grader types: Deterministic first, LLM-judge second

| Grader type | Examples | Strengths | Weaknesses |
| :--- | :--- | :--- | :--- |
| **Deterministic code checks** | JSON schema valid, regex citations exist, AST/unit tests pass, exact enum match, `Recall@5` | Fast, free, 100% reproducible | Cannot judge open-ended prose quality, tone, or semantic equivalence |
| **Reference-based / embedding** | Exact F1 on extracted entities, BLEU/ROUGE (rarely useful alone) | Cheap sanity checks | Penalizes valid paraphrasing |
| **LLM-as-Judge (Single-output rubric)** | Pass/fail binary or 1–3 checklist against explicit rubric criteria | Scales semantic checks like faithfulness or completeness | Suffers subtle biases unless calibrated carefully |
| **LLM-as-Judge (Pairwise A/B)** | Given Question + Output A vs Output B, pick winner | Often more consistent than absolute 1–5 scores | Subject to **position bias** unless evaluated in both orders (`A,B` and `B,A`) |

## LLM-as-judge pitfalls and how to calibrate them

Putting `"Rate this answer from 1 to 10"` into an LLM judge produces noisy, inflated scores (`8.2` vs `8.4`) nobody trusts. Production judges must neutralize four well-known biases:

1. **Position bias (Pairwise)**: Judges slightly favor whichever response appears first (or second). Always run each comparison twice with swapped positions (`(A, B)` and `(B, A)`), counting a win only when both orders agree (otherwise score as a tie).
2. **Verbosity bias**: Judges reward longer, nicely formatted answers even when padded with fluff or mild errors. Keep rubrics focused on factual precision and penalize unsupported claims explicitly.
3. **Self-enhancement bias**: A model family tends to prefer prose written in its own stylistic cadence. Prefer a separate strong judge model or validate agreement across model families.
4. **Fuzzy Likert scales (`1–5`)**: Replace ambiguous `1–5` ratings with **binary pass/fail assertions** decomposed per criterion (`is_faithful: bool`, `answers_all_subquestions: bool`, `respects_format: bool`). Binary criteria agree far better with human graders!

```python
from dataclasses import dataclass

@dataclass
class EvalCase:
    id: str
    query: str
    retrieved_context: str
    required_facts: list[str]
    must_abstain: bool

def grade_case(case: EvalCase, model_output: str, judge_llm) -> dict:
    # 1. Deterministic checks first (fast, zero LLM variance)
    abstained = "insufficient evidence" in model_output.lower()
    if case.must_abstain:
        return {"id": case.id, "passed": abstained, "reason": "abstention_check"}
    if abstained:
        return {"id": case.id, "passed": False, "reason": "false_abstention"}

    # 2. Binary rubric LLM judge for faithfulness & completeness (temp=0, JSON schema)
    verdict = judge_llm.classify_json(
        system=(
            "Grade the candidate answer strictly against <context> and <required_facts>. "
            "Set 'faithful' true ONLY if zero claims contradict or go beyond <context>. "
            "Set 'complete' true ONLY if every item in <required_facts> is addressed."
        ),
        user=(
            f"<context>{case.retrieved_context}</context>\n"
            f"<required_facts>{case.required_facts}</required_facts>\n"
            f"<answer>{model_output}</answer>"
        ),
        schema={"faithful": "boolean", "complete": "boolean", "unsupported_claim": "string | null"},
    )
    return {
        "id": case.id,
        "passed": verdict["faithful"] and verdict["complete"],
        "details": verdict,
    }
```

> [!TIP]
> Before trusting an LLM judge in CI, measure **judge-to-human agreement** (Cohen's kappa or simple % agreement) on 50–100 human-labeled rows. Iterate on the judge's rubric until agreement exceeds ~85–90%, and re-check alignment whenever your failure patterns evolve.

## Running evals in CI vs offline releases

Prompt changes are not uniform in speed or cost:
- **PR-gate fast smoke suite (30–50 critical cases + deterministic checks)**: Runs on every prompt/retrieval PR in < 60 seconds using parallel calls or cached retrieval snapshots, blocking obvious schema breaks or regression bugs.
- **Full nightly / pre-release eval suite (300–1,000+ cases)**: Runs across full end-to-end pipelines using Batch APIs (or multi-trial pass@k runs to measure variance on non-deterministic agents), comparing aggregate metrics (`Faithfulness`, `Recall@5`, `Tool Accuracy`, `p95 Latency`, `Cost/query`) against the current production baseline.
- **Online production monitoring**: Sample 1–5% of live traffic through async guardrail/faithfulness judges alongside user thumbs-up/down, escalation rates, and copy/edit signals to spot real-world distribution drift.

> [!WARNING]
> Never let test-set contamination sneak in: if you tune your prompt by reading all 50 eval cases directly and adding prompt rules tailored to specific test examples, hold out a separate unseen validation split so you don't overfit your eval suite.

## Common interview questions

1. **Why do binary pass/fail rubrics usually beat 1–5 Likert scales in LLM-as-judge?**
   Humans and LLMs both struggle to separate a "3" from a "4" consistently over time. Decomposing quality into concrete binary criteria ("Contains zero unsupported claims?", "Cites valid source ID?") gives higher inter-rater agreement, clearer debugging signals, and actionable failure counts.
2. **How do you evaluate an AI feature when there is no single "correct" output text?**
   Use property-based and rubric-based assertions: deterministic checks for format, latency, token limits, and mandatory tool invariants, paired with a calibrated LLM judge grading specific requirements (faithfulness to sources, absence of forbidden claims, key facts covered) rather than string similarity.
3. **What is position bias in pairwise LLM judging, and how do you eliminate it?**
   Judges often favor Option A (first) or Option B (second) regardless of quality when options are close. Run every pair twice—`(A, B)` and `(B, A)`—and count a decisive win only if the same candidate wins in both orderings.
4. **How do you measure an agent trajectory, not just its final answer?**
   Check intermediate metrics separately: **tool selection accuracy**, **argument validity**, **step efficiency** (average steps vs optimal), **budget compliance**, and **final state verification** (e.g., did the database row actually update or did unit tests actually pass?).

## Pitfalls

- **Evaluating end-to-end text before checking retrieval**: If `Recall@K` is 60%, tweaking the generator prompt cannot raise accuracy above 60%. Grade retrieval and generation independently.
- **Single-run variance misinterpretation**: A 2% swing on a 50-question non-deterministic agent eval is noise, not signal; run 3 trials (`pass@k` or average pass rate) or enlarge the test set before shipping minor tweaks.
- **Never reading the raw traces**: Looking only at aggregate `78%` eval scores hides the real pattern; manually inspecting 20–30 failing traces almost always reveals one dominant fixable failure mode.

## Key takeaways

- Combine deterministic code assertions (fast, reproducible) with binary-rubric LLM judges calibrated against 50–100 human-labeled samples.
- Separate retrieval evals (`Recall@K`), trajectory evals (tool choices, steps), and generation evals (faithfulness, completeness, abstention).
- Guard LLM judges against position bias (swap order), verbosity bias, and vague rating scales.
- Treat production bug reports as permanent additions to your regression golden set, gated in CI before prompt/model launches.
