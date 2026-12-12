---
title: "What Is an Agent"
description: "Distinguish deterministic LLM workflows from autonomous agents, and know when a plain workflow beats an open-ended loop."
difficulty: beginner
---

Every architecture deck in 2026 calls anything with an LLM an "agent." In engineering interviews, that sloppy terminology is an immediate red flag. Interviewers look for candidates who draw a crisp line between deterministic **workflows** (where application code controls the execution graph) and autonomous **agents** (where the model chooses which tools to call and how many steps to take).

## The core idea

An **LLM workflow** is a predefined control-flow graph written in normal code that invokes LLMs at specific nodes (classify, extract, summarize, route). An **AI agent** places the LLM inside a feedback loop where the model dynamically chooses actions (tool calls), observes real environment results, and decides what to try next until the goal is achieved or a budget expires.

```
DETERMINISTIC WORKFLOW (Code owns control flow)
  Input -> [LLM Classify] -> if billing -> [Lookup Invoice API] -> [LLM Draft Reply] -> Output
                          -> if bug     -> [Search Docs RAG]    -> [LLM Draft Reply] -> Output

AUTONOMOUS AGENT (Model owns control flow)
  Goal -> [LLM Decide] ──tool call──> [Execute Tool] ──observation──> [LLM Decide] -> ... -> Output
                ▲                                                           │
                └───────────────── loop until done or budget hit ───────────┘
```

The single most important architectural question is not "how smart can we make the agent?"—it is **"how much autonomy can we strip away while still solving the task?"**

## The spectrum from workflows to open-ended agents

| Pattern | Who controls next step? | Predictability & cost | Latency | When to use |
| :--- | :--- | :--- | :--- | :--- |
| **Single LLM call + retrieval** | Fixed 1-step code | High / lowest cost | Best (~1s) | Q&A, extraction, classification, summarization |
| **Prompt chaining / DAG workflow** | Fixed code branches | High / predictable cost | Moderate (2–5s) | Multi-stage pipelines with fixed steps (draft -> critique -> polish) |
| **Router + specialist workflows** | LLM classifies intent once; code executes fixed path | High / bounded | Moderate | Customer support triage, SQL vs docs vs API lookup |
| **Bounded tool-use loop** | LLM chooses among 2–6 tools up to `max_steps` | Medium / capped | Variable (3–15s) | Multi-hop investigation, debugging, research synthesis |
| **Open-ended autonomous agent** | LLM plans, edits state, recovers from errors dynamically | Lowest / high variance | Slowest (15s–minutes) | Coding agents, open-ended incident triage, exploratory tasks |

## Why workflows beat agents for 80% of business tasks

Autonomous loops carry heavy operational taxes:

1. **Compounding error rates**: If a model has a 95% per-step accuracy rate across a 10-step autonomous trajectory with no deterministic recovery, end-to-end success drops to `0.95^10 ≈ 60%`.
2. **Latency and quadratic token cost**: Each loop iteration appends full tool payloads and re-runs prefill, inflating both wall-clock latency and API spend compared to a 2-step deterministic workflow.
3. **Harder testing and compliance**: Deterministic state machines have enumerated paths you can unit-test and audit; open-ended loops can invent unexpected tool sequences on novel inputs.

```python
# Workflow approach: deterministic routing + bounded execution
def handle_support_ticket(ticket_text: str, user_id: str, llm, billing_api, docs_rag) -> str:
    route = llm.classify(
        text=ticket_text,
        labels=["billing_refund", "technical_question", "account_access"],
    )

    if route == "billing_refund":
        invoices = billing_api.get_recent_invoices(user_id=user_id, limit=3)
        return llm.generate_refund_decision(ticket_text, invoices)

    if route == "technical_question":
        chunks = docs_rag.search(ticket_text, top_k=5)
        return llm.answer_from_sources(ticket_text, chunks)

    return "Escalated to account security team."
```

Compare that workflow against giving an unconstrained agent `refund_user`, `search_docs`, `query_db`, and `send_email`. The workflow guarantees `billing_refund` queries *always* fetch the last 3 invoices first, cannot invoke `search_docs` five times unnecessarily, and finishes in two fast calls.

> [!TIP]
> Start with the simplest deterministic workflow that passes your eval bar. Upgrade to an agent loop only when the sequence or number of steps genuinely cannot be known ahead of time (for instance, diagnosing a failing unit test across an arbitrary codebase).

## When you actually need an agent

An agent earns its complexity tax when **all three** conditions hold:

1. **Unpredictable search path**: The number of iterations and next tool depends on intermediate discoveries (e.g., reading stack trace -> inspecting file A -> noticing dependency B -> editing test -> re-running `pytest`).
2. **Rich feedback signals exist**: Tools return unambiguous observations (compiler errors, test failures, HTTP 400 validation errors, SQL error messages) that allow the model to self-correct on the next turn.
3. **Human tolerance for higher latency/cost (or async background execution)**: Users accept waiting 20–120 seconds for an autonomous research report or PR draft, whereas autocomplete cannot tolerate an agent loop.

> [!WARNING]
> Never deploy an autonomous agent with irreversible side effects (deleting data, issuing wire transfers, running arbitrary shell commands outside a sandbox) unless deterministic policy code or explicit human approval gates those actions.

## Common interview questions

1. **What distinguishes an LLM workflow from an LLM agent?**
   In a workflow, deterministic application code defines the orchestration graph and decides which step runs next (even if LLMs run inside nodes). In an agent, the LLM itself inspects observations and dynamically decides the next tool call, arguments, and termination point in a loop.
2. **Why do teams start with workflows and avoid open-ended agents unless necessary?**
   Workflows offer predictable latency, linear token cost, straightforward unit/regression testing, and guaranteed policy steps. Agents compound step errors, multiply prefill cost over turns, and introduce unpredictable tool-call trajectories.
3. **Give an example of a problem that genuinely requires an agent loop rather than a static workflow.**
   Debugging a failing CI build in an unfamiliar repository. You cannot hard-code upfront how many files to inspect, which symbols to grep, or how many edit-test cycles are needed; the compiler and test runner observations dictate each subsequent step.
4. **How do you make a risky agent safer without destroying its usefulness?**
   Separate read tools (auto-executed) from write/destructive tools (gated by deterministic schema checks, role permissions, dry-run previews, or human-in-the-loop confirmation), run execution inside ephemeral sandboxes, and enforce strict step and dollar budgets.

## Pitfalls

- **Wrapping a 2-step classifier + lookup in a 10-iteration agent framework**: Adds framework abstraction, latency spikes, and random failure modes for zero flexibility gain.
- **Calling a multi-step agent synchronously inside a tight HTTP request timeout**: Loops easily exceed 15–30 second gateway timeouts; long-running agents belong behind async job queues with streaming status updates.
- **Building an agent before defining reliable tools**: An agent cannot reason its way out of flaky, poorly documented, or ambiguous APIs.

## Key takeaways

- Workflows put orchestration in deterministic code; agents put orchestration inside an LLM feedback loop.
- Always default to the simplest deterministic pattern (single call -> chain -> router) before introducing an autonomous loop.
- Agents shine when paths are unpredictable and tools return crisp, self-correctable feedback (tests, compilers, query errors).
- Bound every agent with clear tool boundaries, strict budgets, and approval gates around state-mutating actions.
