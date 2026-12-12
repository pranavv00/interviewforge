---
title: "The Agent Loop"
description: "Implement reliable plan-act-observe execution loops with stop conditions, loop detection, retries, and hard cost/step budgets."
difficulty: intermediate
---

At the heart of every autonomous agent sits a surprisingly short `while` loop: prompt the model, run requested tools, feed observations back, repeat. The difference between a fragile prototype and a production agent lies entirely in how that loop handles failure: infinite retry spirals, stalled plans, runaway token spend, and clean termination.

## The core idea

An agent loop turns a stateless text model into a stateful problem solver via a repeating **Think -> Act -> Observe** cycle (popularized as the **ReAct** pattern). Every iteration appends the model's tool intent and the environment's observation to the state trajectory until either the model produces a final answer with no pending tool calls, a deterministic exit check passes, or a hard budget cap halts execution.

```
         ┌─────────────────────────────────────────────────────┐
         ▼                                                     │
  [Build Messages + Tool Specs]                                │
         │                                                     │
         ▼                                                     │
  [Check Budgets: steps, tokens, wall-clock] ──exceeded──> [Graceful Fallback]
         │ ok                                                  │
         ▼                                                     │
  [Call LLM] ──no tool calls──> [Verify Output / Done]         │
         │ tool_calls                                          │
         ▼                                                     │
  [Loop/Duplicate Guard] ──stalled──> [Nudge or Terminate]     │
         │ novel                                               │
         ▼                                                     │
  [Execute Tools (Parallel / Sandboxed)] ──observe─────────────┘
```

## Production agent loop in code

Notice what separates a real production loop from a 10-line toy loop: **step caps**, **token/cost budgets**, **wall-clock deadlines**, **repeated-call detection**, and **forced final synthesis** when hitting a budget limit instead of crashing with an ugly timeout.

```python
import json
import time
from dataclasses import dataclass, field

@dataclass
class AgentBudget:
    max_steps: int = 10
    max_total_tokens: int = 80_000
    max_wall_seconds: float = 45.0

@dataclass
class AgentState:
    messages: list[dict]
    steps: int = 0
    total_tokens: int = 0
    recent_calls: list[str] = field(default_factory=list)

def run_agent_loop(goal: str, tools: dict, tool_specs: list[dict], llm, budget: AgentBudget) -> str:
    started = time.monotonic()
    state = AgentState(messages=[{"role": "user", "content": goal}])

    while state.steps < budget.max_steps:
        if time.monotonic() - started > budget.max_wall_seconds:
            return synthesize_partial(state, llm, reason="wall_time_budget_exceeded")
        if state.total_tokens >= budget.max_total_tokens:
            return synthesize_partial(state, llm, reason="token_budget_exceeded")

        state.steps += 1
        resp = llm.chat(messages=state.messages, tools=tool_specs, temperature=0.1)
        state.total_tokens += resp.usage.input_tokens + resp.usage.output_tokens
        state.messages.append(resp.assistant_message)

        # Normal termination: model chose to answer directly without requesting tools
        if not resp.tool_calls:
            return resp.content

        for call in resp.tool_calls:
            signature = f"{call.name}:{json.dumps(call.arguments, sort_keys=True)}"
            if state.recent_calls.count(signature) >= 2:
                # Break spin loops deterministically by warning the model
                observation = {
                    "error": "REPEATED_IDENTICAL_CALL",
                    "hint": "You already ran this exact tool call twice. Try a different approach or summarize findings.",
                }
            else:
                state.recent_calls.append(signature)
                handler = tools.get(call.name)
                observation = (
                    handler(**call.arguments)
                    if handler
                    else {"error": "UNKNOWN_TOOL", "name": call.name}
                )

            state.messages.append({
                "role": "tool",
                "tool_call_id": call.id,
                "content": json.dumps(observation)[:8000],  # cap observation size
            })

    return synthesize_partial(state, llm, reason="max_steps_reached")

def synthesize_partial(state: AgentState, llm, reason: str) -> str:
    state.messages.append({
        "role": "user",
        "content": f"Budget limit hit ({reason}). Do NOT call more tools. Summarize progress and remaining blockers.",
    })
    final = llm.chat(messages=state.messages, tools=[], temperature=0.1)
    return final.content
```

Look closely at `synthesize_partial`: calling the final summary pass with `tools=[]` forces the model to produce a useful partial summary for the user instead of discarding 9 steps of work when step 10 runs out of budget!

## Planning strategies: ReAct vs Plan-and-Execute

Not every loop interleaves thinking and acting identically:

| Loop pattern | How it works | Pros | Cons |
| :--- | :--- | :--- | :--- |
| **ReAct (Interleaved)** | Reason 1 step -> run tool -> observe -> reason next step | Adapts smoothly to surprising observations | Can lose sight of global goal over long horizons |
| **Plan-and-Execute** | Planner emits numbered task checklist upfront; executor completes step by step and optionally replans | Clear global structure; smaller cheaper model can execute substeps | Upfront plan can become stale if early step uncovers surprises |
| **Reflexion / Critic loop** | Draft artifact -> deterministic check (tests/linter) or LLM critic -> revise | Strong quality lift on code, SQL, and complex writing | Doubles/triples latency; only works when check signal is real |

> [!TIP]
> Deterministic verifiers (unit tests, type checkers, linters, SQL `EXPLAIN`, JSON schema validators) make agent loops 10x more reliable than asking the same LLM "are you sure this is right?" Self-critique without new external feedback frequently reinforces the model's initial blind spot.

## Stop conditions and failure recovery

An agent loop needs **both** model-driven termination and deterministic guardrails:

1. **Natural completion**: Model emits text with zero tool calls (or calls a dedicated `submit_final_answer` tool with structured fields).
2. **Goal verifier gate**: Before accepting "done" in a coding or SQL agent, run an automated check (e.g., tests pass). If tests fail, feed failures back as an observation rather than letting the agent stop prematurely.
3. **Hard budgets**: Always enforce all three independent limits—`max_steps` (guards infinite ping-pong), `max_tokens` (guards cost), and `max_wall_seconds` (guards slow external APIs).
4. **Transient vs permanent tool errors**: Retry HTTP 429/503 network blips transparently inside the tool wrapper with short exponential backoff; surface semantic/validation errors back to the LLM so it can fix its arguments.

> [!WARNING]
> Never let a model call the exact same failing tool with identical arguments endlessly. Track normalized call signatures (`name + canonical JSON args`) and intervene on the second or third identical repeat.

## Checkpointable and resumable loops

If an agent runs for 30–120 seconds (deep research, code migration, human-approval pause), keeping state purely in local memory inside an HTTP request breaks on server deploys or browser refreshes. Persist the `AgentState` (`messages`, `step_count`, `token_usage`, pending `tool_call_id`) to Postgres or Redis after each turn so loops can pause for human approval and resume cleanly across workers.

## Common interview questions

1. **What are the three mandatory safety budgets every agent loop must enforce?**
   Step count (`max_steps`), cumulative token/dollar ceiling (`max_total_tokens`), and wall-clock timeout (`max_wall_seconds`). Without all three, an agent can burn infinite money on a short fast spin loop or hang forever on a slow downstream tool.
2. **How do you break an agent stuck in a repetitive tool-call loop?**
   Hash `(tool_name, canonical_arguments)` across turns in the current run. When the same signature repeats 2–3 times (especially after errors), inject a deterministic system/tool error warning forcing a strategy change, disable that tool temporarily, or exit to partial synthesis.
3. **Why does deterministic verification (like running tests) outperform pure LLM self-reflection?**
   Pure LLM reflection relies on the same weights that made the mistake and can rationalize buggy answers ("looks good to me!"). External verifiers (compilers, test suites, schema parsers, database `EXPLAIN`) inject ground-truth error signals the model cannot talk its way around.
4. **What should happen when an agent hits `max_steps` before finishing?**
   Make one final LLM call with tools disabled (`tools=[]`) instructing the model to summarize verified findings, actions already executed, and exact remaining blockers—never crash silently or drop accumulated partial work.

## Pitfalls

- **Treating `max_steps` alone as a cost guard**: If each tool returns 15,000 tokens of raw JSON, even a 6-step limit consumes ~250k+ cumulative input tokens! Truncate observations *and* enforce `max_total_tokens`.
- **Retrying tool logic errors silently in application code**: If a SQL query has a syntax typo, retrying identically three times wastes latency; hand the concise SQL error directly back to the LLM so it fixes the query.
- **Unbounded concurrency inside parallel tool batches**: Cap concurrent tool invocations (e.g., semaphore of 5) so an agent emitting 30 searches at once doesn't DoS your own downstream database.

## Key takeaways

- An agent loop runs Think -> Act -> Observe until natural completion, deterministic check pass, or hard budget exhaustion.
- Enforce independent caps on steps, total tokens, wall time, and observation payload size, plus duplicate-call detection.
- Pair loops with external ground-truth checks (compilers, tests, validators) whenever available, and summarize partial progress cleanly with `tools=[]` if budgets expire.
- Persist loop state per turn for long-running or human-in-the-loop workflows.
