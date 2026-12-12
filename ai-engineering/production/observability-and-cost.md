---
title: "Observability and Cost"
description: "Instrument end-to-end LLM traces, track token attribution per feature, deploy semantic and prompt caching, and route models by difficulty."
difficulty: intermediate
---

Once an AI feature leaves prototype stage, two operational realities hit immediately: when quality dips, normal HTTP logs (`200 OK in 1.4s`) cannot tell you *why* the answer was wrong; and when usage scales, unmonitored agent loops or oversized prompts quietly blow past monthly budgets. Production AI demands LLM-native observability paired with deliberate cost architecture.

## The core idea

Observability for AI systems means capturing **structured hierarchical traces** across every retrieval, guardrail, tool call, and model generation—linking token cost and latency directly to user outcomes—and using that telemetry to drive **caching** and **model routing**.

```
Trace (trace_id="tr_918a", user="org_42", feature="support_rag", cost_usd=0.0042)
  ├── Span: query_rewrite        (110 ms, compact-model, 180 in / 24 out)
  ├── Span: hybrid_retrieve      ( 42 ms, 30 hits, top_score=0.81)
  ├── Span: rerank               ( 95 ms, cross-encoder, kept 6 chunks)
  └── Span: synthesize_answer    (890 ms, frontier-model, 3,100 in [2,100 cached] / 210 out)
```

Notice what a normal APM trace misses that an LLM trace captures: exact `prompt_version`, retrieved chunk IDs + scores, cached vs uncached input tokens, finish reason (`stop` vs `length` truncation!), and downstream user feedback (`copied`, `thumbs_down`, `escalated_to_human`).

## Essential telemetry fields to log

Every LLM span should emit structured metadata (with sensitive PII scrubbed):

| Field | Why you need it | Alert / analysis enabled |
| :--- | :--- | :--- |
| `trace_id` & `parent_span_id` | Connects multi-step retrieval + tool + synthesis spans | Diagnose whether failures stemmed from retrieval or synthesis |
| `feature_tag` & `tenant_id` | Cost and latency attribution by product feature and customer | Spot runaway tenants or unprofitable features immediately |
| `prompt_version` & `model_id` | Ties outputs to exact prompt + model snapshot | Detect regressions caused by prompt deploys or silent provider shifts |
| `input_tokens`, `cached_tokens`, `output_tokens` | Exact cost accounting & cache-hit ratio tracking | Catch context bloat and broken prompt caching prefixes |
| `ttft_ms` & `total_ms` | Separates queue/prefill delay from decode time | Isolate provider queueing vs output-length bloat |
| `finish_reason` | Flags `length` (hit `max_tokens`), `content_filter`, or `tool_calls` | Catch truncated JSON or runaway output loops instantly |

> [!WARNING]
> Monitor `finish_reason == "length"` in production. When a structured-output or synthesis call hits `max_tokens`, your user receives cut-off prose or invalid partial JSON—often surfacing as an unexplained parser crash unless `finish_reason` is alerted on!

## Three levers that cut LLM spend by 60–90%

### 1. Prompt (prefix) caching

Inference engines reuse the GPU **KV cache** across consecutive requests sharing an identical prompt prefix (typically minimum ~1,024 tokens, depending on provider).
- **Savings**: Cached input tokens typically drop 50%–90% in price AND dramatically reduce TTFT because prefill skips recomputing the shared prefix!
- **Design rule**: Put **static content strictly at the top** (`system_prompt`, `tool_schemas`, shared repository guidelines/few-shot examples) and put **dynamic content strictly at the bottom** (`user_query`, timestamps, per-request retrieved docs). Putting a live `Current time: 14:32:09` timestamp in line 1 of the system prompt destroys prefix caching completely (`0%` hit rate!).

### 2. Exact & semantic response caching

- **Exact cache (Redis key = hash(model, prompt_version, normalized_input))**: Ideal for deterministic classification, embeddings, FAQ lookup, and repeatable extraction. Zero extra failure risk, < 5 ms latency.
- **Semantic cache**: Embed incoming queries and check a fast cache index (`cosine >= 0.96`). Only return a cached answer if the cosine threshold is extremely high *and* query metadata matches (`tenant_id`, `user_role`, `filters`). Semantic caching is risky on personalized or rapidly changing data—stick to static public FAQs or low-stakes queries unless strictly scoped.

### 3. Model routing (Cascade vs Classifier)

Not every query needs your largest frontier reasoning model:

```python
def route_and_answer(query: str, chunks: list[dict], router, fast_llm, frontier_llm) -> dict:
    # Step 1: Fast lightweight heuristic + tiny router decides difficulty
    # Simple heuristics often route 40-60% of calls at near-zero latency
    if len(chunks) <= 3 and len(query.split()) < 20 and "?" in query:
        tier = "fast"
    else:
        tier = router.classify_complexity(query)  # "fast" | "frontier"

    selected = fast_llm if tier == "fast" else frontier_llm
    answer = selected.generate(query=query, context=chunks)

    # Optional confidence cascade: escalate ONLY if fast model signals low confidence
    if tier == "fast" and answer.confidence == "low":
        answer = frontier_llm.generate(query=query, context=chunks)
        tier = "escalated_frontier"

    return {"answer": answer.text, "tier": tier, "cost_usd": answer.cost_usd}
```

- **Upfront routing**: A tiny classifier or feature heuristic sends easy queries (intent tagging, simple doc lookups) to a compact model and complex synthesis/coding tasks to a frontier model.
- **Confidence cascading**: Always try the fast/cheap model first; escalate to the frontier model only when a schema validation fails, the model emits `"low"` confidence, or a quick verifier rejects the draft. Watch out for double latency on escalated calls!

## Unit economics guardrails and rate-limit resilience

Production AI gateways enforce cost hygiene automatically:

- **Per-tenant / per-user token quotas**: Track rolling daily/hourly spend per tenant in Redis so a compromised API key or looping script triggers `429 Quota Exceeded` instead of a surprise $20,000 weekend bill.
- **Multi-provider fallback & circuit breakers**: Route across redundant regions/deployments or secondary providers when primary error rates or p95 TTFT spike—making sure fallback prompts remain tested in your eval suite!

> [!TIP]
> Never include volatile metadata (`request_id`, millisecond timestamps, random UUIDs) at the top of your system prompt. Keeping the first few thousand tokens byte-for-byte identical turns provider prefix caching on automatically and slashes both cost and TTFT for free.

## Common interview questions

1. **Why did putting the current date/timestamp with seconds at the top of a system prompt suddenly double an app's API bill?**
   Prompt prefix caching relies on an exact token-prefix match from token index 0. Changing a single timestamp token in line 1 invalidates the entire KV cache for every single request, eliminating cache-hit discounts and forcing full prefill every turn.
2. **When is semantic caching dangerous, and what should you use instead?**
   Semantic caching can confuse subtle opposites (`"How do I cancel my subscription?"` vs `"How do I renew my subscription?"` embed very closely!) or leak data across tenants if filters aren't enforced. Prefer exact normalized caching keyed on `(tenant_id, prompt_version, query_hash)` or restrict semantic caching to high-similarity (`>= 0.97`) public FAQ traffic.
3. **Compare upfront model routing vs cascading.**
   Upfront routing uses a tiny classifier or heuristic to pick a compact vs frontier model *before* generation (no double-call latency penalty, relies on router accuracy). Cascading tries the cheap model first and escalates on low confidence or validator failure (higher tail latency on misses, very high safety on verifiable tasks like JSON/SQL/code).
4. **How do you detect silent quality regressions in production if HTTP error rates stay at 0%?**
   Combine automated async quality sampling (faithfulness & refusal monitors on 1–5% of traces), implicit behavioral signals (user re-asks, immediate human-agent handoffs, thumbs-down rate, code-suggestion accept/revert ratio), and version-tagged A/B dashboards comparing prompt/model releases.

## Pitfalls

- **Logging full raw user prompts without retention limits or PII scrubbing**: Observability stores quickly turn into unregulated shadow databases containing secrets and customer PII.
- **Optimizing token cost blindly before tracking quality per feature**: Switching a complex coding/synthesis step to a compact model saves 80% on token bills while secretly doubling customer support escalations.
- **Ignoring output token bloat**: A chatty system prompt causing models to write 450 words instead of 90 words triples your highest-priced decode spend and E2E latency.

## Key takeaways

- Capture full AI traces (`prompt_version`, retrieved docs/scores, token cache hits, `finish_reason`, latency breakdown, user signals) tied to features and tenants.
- Keep static instructions, tool schemas, and reference context strictly at the top of prompts to maximize prefix cache hits.
- Combine exact caching, upfront routing / verifiable cascading, and tight per-tenant spend caps to keep unit economics healthy at scale.
- Never deploy model routing or fallback providers without verifying them on your eval suite.
