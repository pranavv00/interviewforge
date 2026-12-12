---
title: "Memory and Context Management"
description: "Keep long-running agents fast, coherent, and affordable using sliding windows, compaction, observation masking, and persistent memory."
difficulty: intermediate
---

Long-horizon agents and multi-turn assistants fail slowly before they fail loudly. By step 15 of a coding or customer-support session, old file reads, verbose JSON responses, and superseded tool errors crowd the context window. Latency spikes, token bills explode, and instruction following degrades—even when the context window technically fits more tokens. Managing memory is deciding what stays in active working memory, what gets compressed, and what moves to external storage.

## The core idea

Agent memory mirrors computer memory hierarchy: **in-context working memory** (the prompt prefix sent on every call—fast, high-precision, small budget) vs **external long-term memory** (databases, vector stores, structured user profiles, and artifact logs—virtually unlimited, queried on demand). Effective systems aggressively compact stale intermediate turns in working memory while persisting durable facts externally.

```
┌─────────────────────────────────────────────────────────────────┐
│ ACTIVE CONTEXT WINDOW (Working Memory - keep lean & cached)     │
│  [Pinned System Prompt + Tool Schemas]   <- prefix-cache friendly│
│  [Compacted Rolling Summary of Early Steps]                     │
│  [Recent K Full Turns + Latest File/Tool Observations]          │
│  [Retrieved Long-Term Memories relevant to current turn]        │
└─────────────────────────────────────────────────────────────────┘
          ▲                                        │
          │ retrieve on demand                     │ extract / write
          ▼                                        ▼
┌───────────────────────┐              ┌──────────────────────────┐
│ Episodic Vector Store │              │ Semantic / Entity Store  │
│ (Past session logs)   │              │ (User prefs, facts, SQL) │
└───────────────────────┘              └──────────────────────────┘
```

## Short-term context management techniques

As a trajectory grows past ~40–60% of your budget, choose among four concrete context-control levers:

| Technique | What it does | Token & cache impact | Main risk |
| :--- | :--- | :--- | :--- |
| **Sliding turn window** | Drops turns older than the last `K` exchanges | Simple, zero extra LLM calls; breaks prefix cache once window slides | Drops original goal or early constraints unless pinned |
| **Observation masking / pruning** | Replaces bulky old tool outputs (e.g., step 2 file dump) with `"[Cleared 1,400 lines; re-read if needed]"` | Massive token savings (`60–80%`) with near-zero accuracy loss | Model must re-fetch if it still needs deleted details |
| **Rolling compaction (summarization)** | Summarizes turns `1..M` into a structured state note when token threshold hits | Preserves key decisions, IDs, and errors in ~400 tokens | Summarization can silently drop exact file paths, UUIDs, or edge-case constraints |
| **Scratchpad / externalized artifacts** | Writes intermediate plans or diffs to a file or state object, referencing by key | Keeps prompt tiny across 30+ steps | Extra I/O to read/write artifacts |

### Structured compaction without losing exact IDs

Generic `"Summarize the conversation so far"` prompts routinely discard exact error codes, file paths, or verified order IDs that the agent still needs three steps later. Use a **schema-guided compaction template** and preserve an immutable pinned header (`system_prompt + original_goal`):

```python
COMPACTION_PROMPT = """Compress the completed agent steps below into a concise handoff state.
Preserve exact facts verbatim; never paraphrase IDs, file paths, URLs, or numbers.
Output strictly in this Markdown layout:
### Completed Actions
- ...
### Key Verified Facts (IDs, Paths, Values)
- ...
### Failed Approaches (Do Not Repeat)
- ...
### Remaining Open Goal
- ...
"""

def manage_context_budget(
    pinned_system: dict,
    pinned_user_goal: dict,
    history: list[dict],
    token_estimator,
    llm,
    compact_threshold: int = 24_000,
    keep_recent_messages: int = 6,
) -> list[dict]:
    full = [pinned_system, pinned_user_goal, *history]
    if token_estimator(full) <= compact_threshold or len(history) <= keep_recent_messages:
        return full

    older = history[:-keep_recent_messages]
    recent = history[-keep_recent_messages:]

    # First mask giant stale tool payloads before paying an LLM to summarize them
    trimmed_older = [
        {**msg, "content": msg["content"][:500] + "\n...[truncated]"}
        if msg.get("role") == "tool" and len(msg.get("content", "")) > 800
        else msg
        for msg in older
    ]

    summary = llm.complete(system=COMPACTION_PROMPT, messages=trimmed_older, temperature=0.0)
    compacted_msg = {"role": "assistant", "content": f"<session_summary>\n{summary}\n</session_summary>"}
    return [pinned_system, pinned_user_goal, compacted_msg, *recent]
```

Notice the two-step optimization: mask bloated stale tool outputs *before* feeding them to the summarizer, and pin the original `pinned_user_goal` separately so user intent never drifts across multiple rounds of recursive summarization!

> [!TIP]
> Avoid rewriting or sliding the start of the message list on *every single turn*, because doing so invalidates server-side prompt/KV prefix caches. Instead, let the conversation append cleanly until reaching a soft threshold (e.g., 60–75% of budget), compact in one clean batch, and continue appending from the new stable prefix.

## Long-term memory across sessions

When an assistant must remember a user across days or projects, AI systems borrow three categories from cognitive architecture:

1. **Semantic memory (structured user facts & preferences)**: Key-value or relational facts (`preferred_language: "TypeScript"`, `deployment_target: "AWS ECS"`). Best stored in a structured database (Postgres/JSONB) with explicit `updated_at` and conflict overwrite logic—not raw unindexed chat transcripts.
2. **Episodic memory (past experiences & outcomes)**: What worked or failed in earlier sessions (`"Last billing deploy failed due to missing IAM permission on role X"`). Stored as summaries indexed in hybrid vector + keyword storage and retrieved when similar tasks recur.
3. **Procedural memory (evolving skills & instructions)**: Reusable templates, verified code snippets, or user-approved guidelines loaded only when triggered by task type.

### Memory extraction, conflicts, and forgetting

Storing every chat message verbatim as "memory" quickly turns into a junk drawer full of contradicted preferences (`"Use Postgres"` in January, `"Actually we migrated to SQLite"` in March).

Production memory writers run asynchronously after a conversation turn:
- **Filter**: Only extract durable facts or explicit user preferences; ignore transient greetings or one-off debugging noise.
- **Deduplicate and resolve conflicts**: Fetch existing memories matching the entity/topic and ask a lightweight extractor to emit `ADD`, `UPDATE` (overwrite superseded fact), `DELETE` (user retracted preference), or `NOOP`.
- **Honor privacy and deletion**: Scope memories strictly by `(tenant_id, user_id)` and expose a "forget / view memories" API so users can delete sensitive stored facts immediately.

> [!WARNING]
> Never store cross-user data in shared global episodic memory without strict tenant isolation. One user's proprietary bug details retrieved into another user's prompt is a severe data-leakage vulnerability.

## Common interview questions

1. **How does context compaction interact with LLM prompt caching, and how do you avoid breaking caches every turn?**
   Prefix caches match exact token sequences from index 0 onward. If you run a sliding window that drops turn #1 on every new message, the entire prefix changes on every turn (`0%` cache hit). Instead, keep a stable pinned system + summary prefix and append turns until crossing a high-water mark, compacting only occasionally.
2. **Why is observation masking often better as a first pass than LLM summarization?**
   In agent trajectories (coding, web browsing, SQL), 70–90% of context bloat comes from raw `read_file`, HTML, or JSON tool responses from 5 steps ago. Replacing stale tool contents with a short placeholder (`"[Read auth.py, 420 lines]"`) costs zero extra LLM latency, introduces zero summarization distortion, and preserves tool-call history intact.
3. **How do you prevent long-term memory from accumulating contradictory user preferences over time?**
   Treat memory writes as CRUD operations against structured facts: retrieve top matching existing memories for the same subject, let an async extraction step decide `ADD / UPDATE / DELETE / NOOP`, and attach timestamps so newer explicit user corrections overwrite older assumptions.
4. **What should never be compacted away during a coding or support agent run?**
   The original user objective, explicit safety/policy constraints, active error messages, verified identifiers (file paths, ticket IDs, schema names), and actions that already mutated external state (so the agent does not repeat side effects).

## Pitfalls

- **Summarizing summaries repeatedly ("telephone game drift")**: Re-summarizing an already-compressed summary five times degrades exact details rapidly; always keep a separate structured facts section and original user prompt pinned verbatim.
- **Retrieving stale memories unconditionally into the system prompt**: Injecting 20 irrelevant user facts into every greeting adds latency and causes weird unsolicited mentions; gate memory injection by relevance score or explicit topic match.
- **Forgetting token estimation overhead for tool schemas**: Your budget math must include the system prompt and tool definitions, not just `history` messages.

## Key takeaways

- Separate active working memory (the prompt window) from external long-term memory (semantic DB facts + episodic session retrieval).
- Manage working-memory growth first with stale observation masking and batch compaction triggered at high-water marks so prefix caches stay warm.
- Pin the system prompt, original user goal, and structured verified facts/IDs verbatim across compactions.
- Write long-term memories asynchronously with conflict resolution (`ADD / UPDATE / DELETE`), strict tenant/user scoping, and user deletion controls.
