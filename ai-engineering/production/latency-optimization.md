---
title: "Latency Optimization"
description: "Diagnose where latency hides in AI pipelines and cut TTFT and end-to-end duration using streaming, parallelism, caching, and smaller models."
difficulty: intermediate
---

Users tolerate waiting 3 seconds for a complex report if they see immediate progress, yet abandon a search bar or autocomplete box that freezes for 1.5 seconds. Optimizing AI latency requires attacking the pipeline systematically—eliminating sequential round-trips, shrinking prompts and output verbosity, overlapping I/O, and selecting the right model tier for each step.

## The core idea

Latency in an LLM app breaks down into **Pre-LLM I/O** (guardrails, query rewriting, embeddings, vector/SQL lookup, reranking), **TTFT** (network + queue wait + prompt prefill), and **Decode Time** (`output_tokens * inter_token_latency`). Most teams waste effort shaving 15 ms off vector search while sending 8,000 redundant prompt tokens, generating 600 chatty output tokens, and running three LLM calls sequentially instead of in parallel.

```
SLOW SEQUENTIAL PIPELINE (~3,400 ms before first answer token!)
  [Input Guard 250ms] -> [Rewrite 350ms] -> [Embed+Search 90ms] -> [Rerank 180ms] -> [Prefill 800ms] -> Stream...

OPTIMIZED PARALLEL PIPELINE (~450 ms TTFT!)
  ├── [Input Guard 150ms] ─────────┐
  └── [Embed+Search 90ms + Rerank] ┼─> [Warm Prefix Cache Prefill 220ms] -> Stream concise tokens!
```

## The latency optimization toolkit

| Lever | Targets | Typical impact | Trade-off / Watch-out |
| :--- | :--- | :--- | :--- |
| **Streaming (SSE / WebSockets)** | Perceived latency | Drops perceived wait from E2E (3–6s) to TTFT (~300–700 ms) | Cannot validate full response before first bytes leave; guard output chunks carefully |
| **Prompt (Prefix) Caching** | TTFT (Prefill) | 40%–80% lower prefill time on long shared prefixes | Requires static prefix ordering from token 0 |
| **Parallelize independent calls** | Pre-LLM & Multi-step E2E | Cuts multi-tool/guardrail overhead from sum to `max()` | Watch concurrency / rate limits on parallel bursts |
| **Smaller / distilled models** | TTFT + ITL | 2x–5x faster decode & lower TTFT for routing, classification, extraction | Verify accuracy bar on your eval suite first |
| **Speculative / concise output** | E2E decode time | Outputting 120 tokens vs 400 tokens cuts decode time by 70% | Avoid cutting useful reasoning on complex logic tasks |
| **Speculative decoding / Quantization** | Self-hosted ITL | 1.5x–2.5x decode speedup (`FP8`/`INT4`, draft model verification) | Applies when self-hosting (vLLM/SGLang/TensorRT-LLM); minimal quality impact if calibrated |

## Overlap work and parallelize aggressively

Never run two independent I/O or model calls sequentially when neither depends on the other's result:

```typescript
// Parallelize input safety classification + vector/lexical retrieval simultaneously
async function prepareGroundedContext(userQuery: string, tenantId: string) {
  const start = performance.now();

  const [safetyResult, rawChunks] = await Promise.all([
    safetyClassifier.check(userQuery),          // ~120 ms
    hybridSearch.query(userQuery, tenantId, 30), // ~70 ms
  ]);

  if (!safetyResult.allowed) {
    throw new Error(`Blocked by input policy: ${safetyResult.category}`);
  }

  // Reranking depends on rawChunks, so it runs right after Promise.all
  const topChunks = await reranker.rank(userQuery, rawChunks, 5); // ~110 ms
  return {
    topChunks,
    prepMs: Math.round(performance.now() - start), // ~230 ms total instead of 300+ ms
  };
}
```

Apply the exact same principle inside agent loops:
- Encourage **parallel tool calling** so fetching 4 files takes 1 network round-trip instead of 4 sequential LLM + tool turns (saving 3 full LLM prefill cycles!).
- Run **speculative execution** when helpful: if 90% of queries pass the safety classifier, start embedding/retrieval immediately in parallel and discard results if the classifier blocks it—paying a negligible wasted lookup 10% of the time in exchange for cutting happy-path latency for 90% of users.

## Output tokens dominate blocking E2E latency

In non-streaming workflows (JSON extraction, tool selection, UI card generation), total wall-clock time is dominated by **output token count** because decode runs sequentially one token at a time (`~25–80+ tokens/sec` depending on model tier).

Practical ways to cut output tokens without hurting accuracy:
1. **Compact JSON keys & no wasted reasoning prose** when a task is purely extractive (e.g., emit enum `"ref"` instead of copying full paragraph quotes inside JSON outputs).
2. **Structured streaming (incremental JSON parsing)**: Parse partial JSON objects as tokens stream in so UI cards render field by field before completion finishes.
3. **Avoid heavy reasoning models on low-complexity steps**: Routing `"Classify this email into 1 of 4 buckets"` to a reasoning model that spends 400 hidden thinking tokens wastes seconds of latency for zero gain.

> [!TIP]
> Check whether your retrieved chunks are bloated too. Cutting context from 20 noisy chunks (`8,000` tokens) down to 5 reranked chunks (`1,800` tokens) cuts prefill latency, shrinks KV cache pressure, reduces cost, *and* often raises accuracy simultaneously.

## Inference-engine optimizations (for self-hosting interviews)

If an interviewer asks how inference serving engines like **vLLM**, **SGLang**, or **TensorRT-LLM** optimize GPU latency and throughput under load:

- **Continuous (iteration-level) batching**: Instead of waiting for every request in a static batch to finish generating before starting new requests, the scheduler inserts newly arrived requests at the very next decode step as slots open—eliminating GPU idle bubbles and cutting queue wait.
- **PagedAttention**: Manages the KV cache in fixed-size non-contiguous memory blocks (like OS virtual memory pages), eliminating fragmentation and letting servers fit far higher batch concurrency without OOM.
- **Chunked prefill**: Splits huge 30k-token prompts into smaller chunks interleaved with ongoing decode steps so one long-prompt user doesn't stall ITL (token stutter) for 20 other streaming users!
- **Speculative decoding**: A tiny fast draft model guesses `k` future tokens, and the large target model verifies all `k` tokens in **one single parallel forward pass**, yielding mathematically identical target output distribution at ~1.5x–2.5x decode speed on predictable text like code or structured edits.

> [!WARNING]
> Do not turn on speculative decoding or aggressive `INT4` quantization blindly without checking throughput under *high concurrency*: speculative decoding shines at low batch sizes (memory-bandwidth bound) and can lose gains at saturated compute batch sizes unless tuned carefully.

## Common interview questions

1. **Walk through how you would cut p95 latency of a 4-second RAG endpoint down under 1 second TTFT.**
   Enable SSE streaming immediately; parallelize input safety checks with query embedding/hybrid search; cap initial retrieval (`30`) and rerank (`5`) with a fast cross-encoder; shrink verbose prompts and keep static instructions/schemas at index 0 for prefix caching; route simple queries to a compact model tier; and instruct concise direct answers with tight `max_tokens`.
2. **Why does reducing *output* tokens usually speed up a pipeline much more than removing an equal number of *input* tokens?**
   Input tokens are processed in parallel during prefill (and often cached), taking fractions of a millisecond per token. Output tokens are generated sequentially one by one during decode, paying memory-bandwidth reads on every token—making each output token roughly 5x–20x slower than an input token.
3. **What is continuous batching, and why is static batching terrible for LLM APIs?**
   With static batching, fast 20-token responses sit idle waiting for the slowest 800-token response in the batch to finish before the next batch starts, destroying latency and wasting GPU cycles. Continuous batching schedules at the single-token iteration boundary, immediately evicting finished requests and admitting queued ones.
4. **How does speculative decoding speed up generation without changing output quality?**
   A lightweight draft model proposes `k` candidate tokens sequentially in very little time, and the full target model scores all `k` positions simultaneously in a single parallel pass (like prefill), accepting the matching prefix and resampling on the first mismatch—preserving the exact target probability distribution.

## Pitfalls

- **Optimizing vector search from 35 ms to 10 ms while ignoring a 1,800 ms LLM prefill + decode**: Always profile the whole trace flamegraph before picking an optimization target.
- **Sequential waterfall guardrails**: Running Input Moderator -> Query Rewriter -> Embedder -> Search -> Reranker -> Output Moderator sequentially burns hundreds of unnecessary milliseconds.
- **Failing to stream in chat UIs**: Making users stare at a spinner for 4 seconds when first tokens were ready at 450 ms ruins perceived speed even when total E2E time is unchanged.

## Key takeaways

- Attack latency using trace flamegraphs: overlap independent calls with `Promise.all`/`asyncio.gather`, stream immediately, shrink context, and keep outputs concise.
- Use prefix caching (static top, dynamic bottom) and compact/distilled models on classification, routing, and extraction steps.
- Output tokens dominate E2E latency because decode is sequential; reducing verbosity delivers outsized speedups.
- At the serving layer, continuous batching, PagedAttention, chunked prefill, and speculative decoding unlock high throughput without tail-latency stalls.
