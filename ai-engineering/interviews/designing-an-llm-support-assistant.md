---
title: "Designing an LLM Support Assistant"
description: "Complete system design walkthrough for a grounded enterprise support assistant covering RAG, tool integration, safety, evals, scaling, and cost."
difficulty: advanced
---

"Design an AI customer support assistant for a SaaS company" is one of the most common AI system design prompts in 2026 interviews. Unlike classic CRUD design questions, interviewers grade how well you connect retrieval accuracy, safe account actions, multi-tier latency, offline evaluation gates, and token unit economics into one cohesive architecture.

## The core idea

A great support assistant is **not** a bare chatbot with a vector database. It is a **hybrid intent-routed workflow**: deterministic and permission-scoped tools handle live account facts (orders, billing status, outages), hybrid RAG with strict freshness/ACLs handles policies and troubleshooting docs, and calibrated abstention + one-click human handoff catches low-confidence or sensitive cases cleanly.

## Step 1: Clarify requirements and scale

Establish explicit constraints in the first 3 minutes:

### Functional requirements
- Answer product, policy, and troubleshooting questions grounded in company help docs, release notes, and past solved tickets with inline clickable citations.
- Perform safe, authenticated account actions (look up order/invoice status, trigger password resets, issue small policy-compliant credits under $25) and escalate complex or high-risk cases smoothly to human agents with a structured summary.

### Non-functional requirements & illustrative scale
- **Traffic**: `500,000` conversations/day, average `4` user turns/conversation -> **`2,000,000` LLM requests/day** (~23 RPS average, ~80–100 RPS peak).
- **Corpus**: `50,000` living knowledge articles/docs (~250k chunks), updated continuously via webhooks/CMS sync.
- **Latency**: Streaming TTFT `<= 800 ms` p95; full tool-augmented turn `< 3.5 s` p95.
- **Accuracy & safety**: `< 1%` policy/pricing hallucination rate; zero cross-tenant data leakage; zero unauthorized refunds.

## Step 2: High-level architecture

```
                        ┌───────────────────────────────────────┐
                        │       Web / Mobile Chat Client        │
                        │       (SSE Streaming + Citations)     │
                        └───────────────────┬───────────────────┘
                                            │ HTTPS / Auth JWT
                                            ▼
                        ┌───────────────────────────────────────┐
                        │  API Gateway (Auth, Rate Limit, PII)  │
                        └───────────────────┬───────────────────┘
                                            │
                        ┌───────────────────▼───────────────────┐
                        │        Support Orchestrator           │
                        │  ┌───────────┐       ┌─────────────┐  │
                        │  │Exact Cache│       │Intent Router│  │
                        │  │  (Redis)  │       │(Small Model)│  │
                        │  └───────────┘       └──────┬──────┘  │
                        └─────────────────────────────┼─────────┘
              ┌───────────────────────┬───────────────┴──────────────────┐
              ▼                       ▼                                  ▼
   [Docs RAG Pipeline]      [Authenticated Tools]             [Human Escalation Queue]
   - Query Rewrite          - get_subscription(session_uid)   - Transfers transcript +
   - Hybrid BM25 + Vector   - get_recent_invoices(...)          ticket summary + cited
   - Cross-Encoder Rerank   - issue_small_credit (policy cap)   attempted docs to Zendesk
              │                       │
              └───────────┬───────────┘
                          ▼
            ┌───────────────────────────┐
            │   LLM Gateway + Router    │
            │ (Prefix Cache + Fast/Pro) │
            └─────────────┬─────────────┘
                          ▼
         [Async Eval & Observability Pipeline]
      (Traces, PII Scrub, Faithfulness Sample, Golden Set)
```

## Step 3: Deep dive on the RAG and ingestion pipeline

1. **Incremental ingestion & tombstones**: Connect CMS/Notion/Zendesk webhooks to an ingestion queue. Compute `sha256` content hashes per document: unchanged docs skip re-embedding; modified docs upsert new parent-child chunks and delete obsolete chunk IDs atomically by `doc_id`; archived docs flip `status = "deprecated"` so search excludes them immediately.
2. **Parent-child chunking**: Index `250`-token child chunks prefixed with `Document Title + Heading Breadcrumb + Last Updated` for sharp search matching, while retrieving the surrounding `900`-token parent section for generation context.
3. **Online retrieval path**:
   - Parallelize **input guardrail/PII tokenization** with **conversational query rewriting** (for multi-turn pronouns) and **exact FAQ Redis cache** lookup.
   - Run **hybrid search** (dense cosine/dot + BM25 for exact error codes/SKUs) with pre-filter `status == "published"` and product-tier metadata (`top_k = 35`).
   - Run a **cross-encoder reranker** down to `top_n = 5` chunks, dropping any chunk below calibrated `min_score = 0.25`.
   - If zero chunks clear `min_score` and no account tool applies, trigger structured clarification or seamless handoff rather than forcing a hallucinated guess.

## Step 4: Safe tool execution & human handoff

Never hand the model raw admin database credentials or trust LLM-passed user IDs:

```python
def execute_support_tool(tool_name: str, args: dict, auth_session, billing_svc) -> dict:
    # Identity ALWAYS comes from verified JWT session, never from model JSON
    uid = auth_session.user_id

    if tool_name == "get_account_status":
        return billing_svc.get_summary(user_id=uid)

    if tool_name == "issue_goodwill_credit":
        cents = int(args.get("amount_cents", 0))
        # Deterministic business policy guardrails outside the prompt
        if cents <= 0 or cents > 2500:
            return {"ok": False, "error": "EXCEEDS_AUTO_CREDIT_CAP", "escalate": True}
        if billing_svc.credits_in_last_30_days(uid) >= 1:
            return {"ok": False, "error": "RECENT_CREDIT_LIMIT_REACHED", "escalate": True}
        return {"ok": True, "credit": billing_svc.apply_credit(uid, cents, idempotency_key=args["key"])}

    return {"ok": False, "error": "UNKNOWN_TOOL"}
```

When a user explicitly requests a human, hits frustration signals, or triggers a policy cap (`EXCEEDS_AUTO_CREDIT_CAP`), the orchestrator routes to human support with a **1-paragraph handoff brief** (user intent, verified account ID, tools already checked, docs shown) so customers never repeat themselves.

## Step 5: Scaling, cost math, and model routing

Walk through illustrative daily arithmetic at `2,000,000` requests/day:

| Tier / Optimization | Traffic share | Avg input (uncached / cached) | Avg output | Key design mechanism |
| :--- | :--- | :--- | :--- | :--- |
| **Exact / FAQ Redis cache** | 20% (400k) | `0` | `0` | Instant `< 20 ms` hit on repeated status/FAQ queries |
| **Compact / Fast model** | 60% (1.2M) | `600` uncached + `2,400` cached | `180` | Handles single-doc Q&A, order lookups, and intent routing |
| **Frontier model** | 20% (400k) | `1,200` uncached + `2,800` cached | `280` | Handles multi-doc policy edge cases, troubleshooting synthesis, escalations |

Notice how **static prefix ordering** (`[System Prompt + Tool Specs]` at token 0) unlocks ~70–80% prefix cache hits on repeated turns and across users, while routing 60% of calls to the compact model and caching 20% in Redis cuts daily token cost by **~5x–10x** compared to sending all 2M requests uncached to a frontier model!

At `100` peak RPS:
- Use **SSE streaming** behind stateless Go/Node/TypeScript orchestrator pods behind a load balancer.
- Isolate vector search (`~250k` vectors * `1536` dims * `4 bytes` ≈ `1.5 GB` raw float32, easily fits in a single replicated memory node + read replicas for QPS!) and cross-encoder reranking on dedicated GPU autoscaling pods (`min 2 replicas`, batched inference).
- Enforce per-user rate limits (`20 turns/min`) and multi-provider circuit breakers in the LLM Gateway.

## Step 6: Evaluation and rollout plan

- **Offline golden set (300 curated real tickets)**: 40% standard FAQ/how-to, 40% multi-turn tool + edge-case policies, 20% unanswerable/adversarial/prompt-injection traps.
- **Metrics**:
  - Retrieval: `Recall@5 >= 92%`
  - Generation: `Faithfulness >= 98%` (binary rubric judge + human spot-checks on 100 tickets/week), `Abstention precision >= 95%`
  - Tool safety: `0%` unauthorized parameter/cap violations
  - Business KPI: Containment rate (resolved without reopen within 24h) + CSAT parity with human baseline.
- **Rollout**: Shadow mode on 5% live traffic -> internal dogfooding -> 10% A/B canary tracking deflection *and* 48-hour ticket reopen rate (deflection without resolution is fake success!).

> [!TIP]
> Mention **48-hour ticket reopen rate** alongside deflection rate in interviews. A bot that annoys users into closing the widget looks like "70% deflection" on day one while hurting CSAT and flooding email support two days later.

> [!WARNING]
> Never let retrieved customer tickets (written by external users) enter the prompt unescaped alongside write tools—past tickets are a prime indirect prompt injection vector unless scrubbed and strictly delimited.

## Common interview questions

1. **Why track 48-hour reopen rate instead of only chat containment rate?**
   Users frequently abandon a frustrating bot and open an email ticket or call support instead. Measuring resolved-without-follow-up over 48 hours catches fake containment caused by overly aggressive refusal or unhelpful loops.
2. **How do you keep pricing/refund policies from ever being hallucinated?**
   Never let the LLM calculate refunds or quote dynamic account balances from prose alone. Compute balances and eligibility deterministically in backend APIs, inject verified numbers as structured tool output, and run a deterministic number-grounding check or strict abstention rule before emitting claims.
3. **Why does putting static prompt rules and tool schemas at the start of every call matter at 2M requests/day?**
   Every user turn shares the same ~2k–3k token system instructions and tool specs. Keeping them byte-identical at index 0 triggers provider KV prefix caching, slashing both TTFT and input token spend across millions of daily requests.
4. **How do you size the vector index for 250,000 chunks?**
   `250,000 * 1,536 * 4 bytes` ≈ `1.54 GB` raw vectors (plus ~`1.5x` HNSW graph overhead ≈ `2.5–3 GB`). That fits comfortably in RAM on modest nodes, meaning 2–3 read replicas easily serve 100+ hybrid search QPS with single-digit millisecond latency.

## Pitfalls

- **Ingesting raw old support tickets blindly as truth**: Past agent replies frequently contain outdated workarounds or one-off exceptions; only index verified canonical KB articles or audited resolutions.
- **Omitting idempotency keys on credit/ticket tools**: Retries or double-clicks can issue duplicate refunds unless enforced server-side.
- **Testing only happy-path English queries**: Real traffic includes typos, screenshots/errors, multi-question messages, and frustrated multi-turn follow-ups.

## Key takeaways

- Combine intent routing, hybrid parent-child RAG, session-authenticated deterministic tools, and frictionless human escalation with context handoff.
- Put business caps, ACLs, and user identity strictly in server code—never rely on prompts alone for refund limits or security.
- Use exact caching, prefix cache-friendly prompt ordering, and fast/frontier model routing to cut spend by 5x–10x while hitting `< 800 ms` TTFT.
- Measure true resolution (CSAT + 48h non-reopen) alongside offline `Recall@5`, faithfulness, and abstention precision.
