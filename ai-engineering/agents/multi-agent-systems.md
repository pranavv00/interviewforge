---
title: "Multi-Agent Systems"
description: "When orchestrator-worker and specialist agent patterns help, how handoffs fail, and how to control fan-out costs."
difficulty: advanced
---

Multi-agent architectures are easy to overbuild and hard to debug. Spinning up five named personas ("Product Manager", "Architect", "Coder", "Reviewer", "Tester") chatting in a group channel looks impressive in a demo and routinely fails in production with circular chatter, duplicated work, and 10x token bills. Strong engineers deploy multi-agent topologies strictly for concrete systems reasons: **context isolation**, **parallelism**, and **specialized permissions/models**.

## The core idea

A single agent with clear tools beats a multi-agent mesh for most problems. You split work across multiple agents only when one context window cannot cleanly hold everything at once, when independent subtasks can run concurrently to slash wall-clock latency, or when separate security boundaries require isolating untrusted data from privileged tools.

```
ORCHESTRATOR-WORKER (Hub and Spoke)
                 ┌──> [Subagent 1: Search Auth Module]   ──┐
  [Orchestrator] ├──> [Subagent 2: Search Billing Repo]  ──┼──> [Synthesize & Verify]
                 └──> [Subagent 3: Check Incident Logs]  ──┘
```

Notice why **orchestrator-worker (hub-and-spoke)** dominates production multi-agent systems over free-for-all peer chat: one coordinator owns the global plan, dispatches clean self-contained briefs, collects concise structured summaries back, and prevents context pollution across unrelated subtasks.

## Valid reasons to split into multiple agents

| Driver | Concrete scenario | Why a single agent struggles |
| :--- | :--- | :--- |
| **Context isolation** | Reviewing 12 microservices or analyzing 8 vendor contracts | Reading all 12 services sequentially fills a single window with cross-service noise, degrading recall |
| **Wall-clock parallelism** | Deep research across 5 distinct sub-questions | One sequential loop takes 5x longer; parallel workers finish in max-worker latency |
| **Model & cost routing** | Cheap fast workers scan logs/files; frontier orchestrator synthesizes final plan | Running a frontier model on 200k tokens of raw grep dumps is prohibitively expensive |
| **Security isolation (Quarantine)** | Summarizing untrusted external emails/webpages vs calling internal DB write tools | A quarantined reader agent with zero write tools cannot be hijacked by prompt injection to mutate production state |

## Architecture patterns compared

### 1. Orchestrator-workers (Parallel fan-out / map-reduce)

The orchestrator breaks a broad goal into independent read/analysis slices, launches `N` workers in parallel with clean isolated context windows, and merges their compact JSON or Markdown reports.
- **Pros**: Massive speedup on research/codebase exploration; each worker stays focused; easy to swap cheaper models for workers.
- **Cons**: Requires the orchestrator to decompose work well upfront; workers miss discoveries made by sibling workers unless the orchestrator runs a second wave.

### 2. Sequential pipeline with evaluator-optimizer

Stage A drafts output (e.g., SQL query, migration patch), Stage B runs deterministic checks + a targeted critic agent with fresh eyes, looping back only on failure.
- **Pros**: Fresh critic context avoids anchoring on the generator's messy scratchpad; deterministic checks ground critique.
- **Cons**: Higher latency; pointless unless the critic actually catches mistakes the generator couldn't prevent in one pass.

### 3. Hierarchical handoffs (Triage -> Specialist)

A lightweight router hands a conversation off to a Billing Specialist or Technical Debugger that owns a narrow prompt and 3 domain tools (rather than giving one mega-agent 40 tools).
- **Pros**: Smaller tool menus improve tool selection accuracy and let distinct teams own specialist prompts independently.
- **Cons**: Poorly designed handoffs drop crucial user context, forcing users to repeat themselves.

```python
import asyncio
from dataclasses import dataclass

@dataclass
class SubtaskBrief:
    id: str
    objective: str
    scope: str

async def run_orchestrator(user_goal: str, planner_llm, worker_llm, search_tool) -> str:
    # 1. Decompose goal into bounded independent subtasks (cap fan-out!)
    subtasks: list[SubtaskBrief] = await planner_llm.plan_subtasks(user_goal, max_tasks=5)

    # 2. Fan out with concurrency cap and per-worker isolation
    sem = asyncio.Semaphore(3)

    async def run_worker(task: SubtaskBrief) -> dict:
        async with sem:
            # Each worker receives ONLY its narrow brief + relevant tool; returns compact summary
            findings = await worker_llm.investigate(
                objective=task.objective,
                scope=task.scope,
                tools=[search_tool],
                max_steps=4,
            )
            return {"task_id": task.id, "summary": findings[:2500]}

    worker_reports = await asyncio.gather(*(run_worker(t) for t in subtasks), return_exceptions=True)

    # 3. Synthesize only compact verified worker reports in clean orchestrator context
    clean_reports = [r for r in worker_reports if not isinstance(r, Exception)]
    return await planner_llm.synthesize(user_goal=user_goal, reports=clean_reports)
```

Look at two critical safeguards in this implementation:
1. **`max_tasks=5` and `asyncio.Semaphore(3)`**: Without hard caps on fan-out and concurrency, an orchestrator can spawn 25 workers simultaneously and trigger immediate 429 rate-limit cascades.
2. **Pass compact summaries back, never raw worker transcripts**: Returning 40k tokens of raw intermediate grep logs back to the orchestrator defeats the entire purpose of context isolation.

## Why multi-agent systems fail in production

1. **"Telephone game" context loss on handoffs**: When Agent A passes only a vague summary to Agent B without key constraints or IDs, Agent B wastes turns rediscovering facts or violates an original user requirement.
2. **Duplicate work and conflicting edits**: Two coding workers modifying shared files concurrently without file locks or isolated workspaces overwrite each other's changes.
3. **Uncapped recursive delegation**: Allowing workers to spawn sub-workers without a global `depth` and `total_budget` counter risks exponential runaway costs.
4. **Blame diffusion in evals**: When a 4-agent chain produces a bad answer, inspecting why requires trace correlation across all parent and child spans—single-turn logs become unreadable.

> [!TIP]
> Before introducing a second agent, ask: "Could one agent with two clean sub-phases or a structured prompt achieve 95% of this in half the latency?" Use subagents specifically for context isolation, parallel fan-out, or security separation—never for anthropomorphized roleplay.

> [!WARNING]
> Always share one **global token/dollar budget** across the entire agent tree (`parent + all spawned workers`), not an independent budget per worker. Ten workers each allowed `$0.50` can silently turn a single user click into a `$5` request.

## Common interview questions

1. **When does a multi-agent architecture genuinely outperform a single-agent loop?**
   When parallel exploration of independent scopes cuts latency (e.g., querying five repositories simultaneously), when raw tool logs would pollute one shared context window (context isolation), when different sub-tasks allow cheaper model tiers, or when untrusted input processing must be quarantined away from privileged write tools.
2. **Why do anthropomorphic "group chat" multi-agent setups often fail compared to orchestrator-worker?**
   Open peer conversations have unclear ownership, suffer endless polite ping-pong ("Great point, let me double check!"), duplicate tool calls, and inflate token costs quadratically as every agent reads the whole group transcript. Hub-and-spoke keeps ownership, routing, and context boundaries explicit.
3. **How do you prevent context loss during agent-to-agent handoffs?**
   Pass a typed handoff contract containing the original user goal, hard constraints, verified identifiers/artifacts, and what has already been tried—rather than letting Agent A write an unstructured prose note.
4. **How do you bound costs and concurrency in a fan-out agent architecture?**
   Enforce a maximum fan-out count (`max_workers`), a concurrency semaphore (`Semaphore`), a max delegation depth (`depth <= 2`), and a shared global token/budget ledger checked before every worker turn.

## Pitfalls

- **Splitting tightly coupled reasoning across separate agents**: If Step B constantly needs Step A's full nuanced reasoning and every file Step A read, splitting them creates handoff friction instead of clarity.
- **Letting multiple workers write to the same mutable workspace concurrently**: Give write-capable subagents isolated git worktrees/branches or serialize file edits through a single coordinator.
- **Skipping distributed trace IDs**: Without shared `trace_id` and `parent_span_id` across orchestrator and workers, debugging failures becomes guesswork.

## Key takeaways

- Prefer one well-tooled agent or deterministic workflow until context bloat, parallelism, model-cost tiering, or security isolation forces a split.
- Favor **orchestrator-worker** (hub-and-spoke) with strict typed handoffs and compact return summaries over unstructured multi-agent chat.
- Cap fan-out width, concurrency, recursion depth, and enforce one shared global token/cost budget across the whole agent tree.
- Isolate untrusted-content readers from privileged write agents to contain prompt injection blast radius.
