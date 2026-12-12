---
title: "Tool Use and Function Calling"
description: "Design LLM tool schemas, strict argument validation, error recovery messages, and safe execution boundaries."
difficulty: intermediate
---

Language models generate text; tools give them hands and eyes. Whether querying a warehouse database, reading repository files, or creating a support ticket, **function calling** lets an LLM request structured invocations of host-side code—and receive verified results back. Most "agent intelligence" bugs turn out to be sloppy tool design rather than weak model reasoning.

## The core idea

Modern LLMs do **not** execute functions directly. When you register tool schemas alongside a prompt, the model can emit a structured JSON tool-call request (`name` + `arguments`) instead of final prose. Your application runtime validates the arguments, enforces authorization, executes the underlying function, serializes the outcome (or actionable error) as a `tool` message, and invokes the model again.

```
Host App ──(prompt + JSON schemas)──> LLM
Host App <──(tool_call: search_orders(email="a@b.com"))── LLM
   │
   ├─ Validate schema + verify user owns email!
   ├─ Run DB query -> returns 2 orders
   ▼
Host App ──(tool_result JSON)──> LLM ──> Final user answer
```

Because the host application sits between the model and every side effect, **tool design is API design for a non-deterministic caller**.

## Writing tool definitions models actually get right

Think of a tool definition—name, description, parameter schema, and enum constraints—as documentation read at runtime by a smart engineer seeing your codebase for the first time. Ambiguous names and missing invariants cause silent misuse.

### Principles of high-reliability tool schemas

1. **Coarse-grained, intent-aligned tools over raw CRUD mirrors**: Instead of exposing 15 low-level REST endpoints (`get_user`, `list_orgs`, `get_membership`, `fetch_billing_id`), expose one task-shaped tool (`get_account_billing_summary`) when the model always needs all four joined. Fewer round-trips mean lower latency and fewer opportunities to drop an ID.
2. **Encode constraints directly in JSON Schema**: Use `enum`, `pattern`, `minimum`/`maximum`, and `additionalProperties: false` (strict schema mode) rather than burying formatting rules in prose.
3. **Explain *when to use* and *when NOT to use* in `description`**: Distinguish overlapping tools clearly (`"Use search_docs for policy text; use run_metrics_query for numeric counts or aggregates."`).
4. **Never rely on the model to supply security-critical context**: Inject `tenant_id`, `user_id`, and `auth_scope` from the authenticated server session—never accept `user_id` as an arbitrary model-supplied tool parameter unless authorized separately.

```typescript
// Clean TypeScript tool contract with schema + runtime invariant enforcement
import { z } from "zod";

export const IssueRefundArgs = z.object({
  orderId: z.string().regex(/^ord_[a-zA-Z0-9]+$/),
  amountCents: z.number().int().positive().max(50_000),
  reason: z.enum(["damaged", "late_delivery", "duplicate_charge"]),
}).strict();

export const issueRefundToolSpec = {
  name: "issue_refund",
  description:
    "Issue a partial or full refund up to $500 for an order owned by the current authenticated user. " +
    "Never call before verifying order status via get_order_details.",
  parameters: {
    type: "object",
    additionalProperties: false,
    required: ["orderId", "amountCents", "reason"],
    properties: {
      orderId: { type: "string", description: "Order identifier prefixed with ord_." },
      amountCents: { type: "integer", description: "Refund amount in integer cents, max 50000." },
      reason: { type: "string", enum: ["damaged", "late_delivery", "duplicate_charge"] },
    },
  },
};

export async function executeIssueRefund(rawArgs: unknown, sessionUserId: string, ordersRepo: any) {
  const parsed = IssueRefundArgs.safeParse(rawArgs);
  if (!parsed.success) {
    // Actionable error lets the LLM self-correct on the next step
    return { ok: false, error: "INVALID_ARGUMENTS", details: parsed.error.flatten().fieldErrors };
  }
  const order = await ordersRepo.findById(parsed.data.orderId);
  if (!order || order.ownerId !== sessionUserId) {
    return { ok: false, error: "FORBIDDEN_OR_NOT_FOUND", details: "Order does not belong to user." };
  }
  if (parsed.data.amountCents > order.refundableBalanceCents) {
    return {
      ok: false,
      error: "EXCEEDS_REFUNDABLE_BALANCE",
      maxAllowedCents: order.refundableBalanceCents,
    };
  }
  return { ok: true, refund: await ordersRepo.refund(order.id, parsed.data.amountCents, parsed.data.reason) };
}
```

## Return actionable errors, not stack traces

When a tool fails on bad arguments, a missing file, or a SQL syntax error, **do not crash the whole agent loop** and **do not dump a 90-line Python traceback into the model's context**.

Return compact, structured, instructional error messages so the model can recover on the very next turn:
- Bad: `"Traceback (most recent call last)... KeyError: 'start_dt'"`
- Good: `{"error": "INVALID_DATE_RANGE", "hint": "end_date must be >= start_date in YYYY-MM-DD format."}`

Similarly, bound tool output payloads! If a `read_logs` or `query_sql` tool accidentally returns 40,000 rows, raw serialization blows out the context window and kills the loop. Truncate results deterministically (`first 50 rows + total_count: 14,200`) and include guidance on narrowing filters.

## Parallel tool calling and idempotency

Modern models support **parallel tool calling**: emitting multiple independent tool calls in a single assistant message (e.g., `read_file("a.ts")`, `read_file("b.ts")`, `read_file("c.ts")` all at once). Executing them concurrently with `Promise.all` or `asyncio.gather` cuts multi-file inspection latency dramatically.

Two traps arise with parallel and retried tool calls:

| Trap | Why it happens | Engineering safeguard |
| :--- | :--- | :--- |
| **Duplicate side effects on retry** | Model retries a timed-out `create_ticket` or loop repeats step | Require idempotency keys (`request_id`) on all write tools |
| **Unbounded tool catalog bloat** | Registering 60+ tools degrades selection accuracy & eats 8k input tokens | Keep active tools under ~10–15 per turn via routing or dynamic discovery |
| **Context overflow from raw payloads** | Tool returns giant HTML/JSON blobs | Summarize/truncate outputs at tool boundary with line/byte caps |

> [!TIP]
> Treating tools as "poka-yoke" (mistake-proofed) interfaces pays off more than clever prompt engineering. For example, requiring file paths relative to repo root, rejecting absolute paths, and returning the nearest matching file names when a path misses lets agents self-heal instantly.

> [!WARNING]
> Never let an LLM specify raw SQL queries against production tables without a read-only database role, query timeout (`statement_timeout`), row cap (`LIMIT`), and tenant isolation (row-level security or scoped views). Prompt instructions alone will not stop SQL injection or accidental `SELECT *` scans.

## Common interview questions

1. **Why do too many tools degrade an agent even if the model has a large context window?**
   Every tool schema consumes input tokens on every turn, overlapping tool descriptions confuse selection logits (raising wrong-tool errors), and the model spends reasoning capacity picking tools instead of solving the task. Grouping related capabilities or scoping tools per phase keeps tool count tight (~5–15).
2. **Why should `user_id` or `tenant_id` NOT be a tool parameter provided by the LLM?**
   If prompt injection tricks the model—or the model simply hallucinates an ID—it could read or mutate another tenant's data (confused deputy vulnerability). Always bind identity and permissions strictly from verified server auth context inside the tool executor.
3. **What makes a good tool error response for an LLM?**
   Short, structured, deterministic error codes plus a concrete hint explaining what violated the invariant (e.g., valid enum values, max allowed balance, nearest valid path) without leaking internal stack traces or blowing context budgets.
4. **How do you prevent an agent from calling a write tool twice when a network glitch triggers a retry?**
   Attach deterministic idempotency keys per tool-call ID or logical operation on mutating endpoints, separate read-only vs side-effectful tools, and confirm state changes cleanly in the returned observation.

## Pitfalls

- **Exposing raw internal APIs verbatim**: Internal microservices often require obscure enum codes, pagination cursors, and boilerplate fields that trip up models; write thin adapter tools tailored for LLM ergonomics.
- **Ignoring strict JSON Schema validation**: Providers without strict mode enabled can omit required keys or emit strings for integers unless validated in code (`Zod`/`Pydantic`).
- **Returning huge unpaginated tool outputs**: One unfiltered web fetch or SQL dump can consume 80% of the context window and derail all subsequent turns.

## Key takeaways

- LLMs emit structured tool requests; host code owns validation, authorization, tenant scoping, execution, and truncation.
- Design fewer, coarser-grained, well-documented tools with schema constraints (`enum`, `strict`, clear descriptions).
- Return concise, actionable error hints and capped outputs so the model recovers cleanly without wasting context.
- Enforce server-side auth, read-only permissions by default, and idempotency keys on every mutating tool.
