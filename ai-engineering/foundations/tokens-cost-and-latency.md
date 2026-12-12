---
title: "Tokens, Cost, and Latency"
description: "Model LLM unit economics, TTFT versus total generation time, and back-of-the-envelope capacity sizing for interviews."
difficulty: beginner
---

In system design interviews for AI features, candidates routinely lose marks by skipping basic arithmetic: how many tokens per request, how much a feature costs at 1M queries per day, and why a workflow that feels fast in a single-turn notebook times out in production. Understanding token economics and latency anatomy turns hand-wavy architectures into credible engineering plans.

## The core idea

Every LLM request incurs two separate latency phases and two separate billing rates:

- **Input tokens (Prefill)**: Paid at a lower per-token rate, processed in parallel, and reflected primarily in **Time to First Token (TTFT)**.
- **Output tokens (Decode)**: Often priced 3x–5x higher per token, generated sequentially one token at a time, and reflected in **Inter-Token Latency (ITL)** and total **End-to-End (E2E) latency**.

```
Request sent ──[Network + Queue + Prefill]──> First token ──[Decode token 2..N]──> Done
             |<----------- TTFT ----------->|
             |<------------------------- E2E Latency --------------------------->|
```

For streaming chat UX, **TTFT** dominates perceived responsiveness (users want text moving within ~300–800 ms). For background batch jobs, tool-calling agents, and JSON APIs, **E2E latency** (`TTFT + output_tokens * ITL`) dictates timeouts and worker concurrency.

## Doing the token math

Under typical English and mixed code/JSON workloads, a single RAG or agent turn consumes far more input tokens than naive estimates assume:

```
Typical single RAG turn:
  System prompt + tool schemas      ~  800 tokens
  Conversation history (6 turns)    ~1,500 tokens
  Retrieved context (5 chunks)      ~2,500 tokens
  User query                        ~  100 tokens
  ------------------------------------------------
  Total Input                       ~4,900 tokens
  Model Output                      ~  350 tokens
```

Notice the ratio: **14x more input tokens than output tokens**. In multi-step agents that loop 5 times and append tool results each step, total input tokens compound roughly quadratically (`1 + 2 + 3 + 4 + 5` turns of growing history). Prompt caching cuts the processing time and price of the repeated prefix, but the model still receives the full history; compaction (summarizing older turns) is what actually shrinks the context sent on later turns.

### Back-of-the-envelope cost formula

```python
def estimate_daily_cost(
    requests_per_day: int,
    avg_input_tokens: int,
    avg_output_tokens: int,
    input_usd_per_1m: float,
    output_usd_per_1m: float,
    cached_input_fraction: float = 0.0,
    cached_discount: float = 0.5,
) -> float:
    uncached_in = avg_input_tokens * (1.0 - cached_input_fraction)
    cached_in = avg_input_tokens * cached_input_fraction

    cost_per_req = (
        (uncached_in / 1_000_000) * input_usd_per_1m
        + (cached_in / 1_000_000) * input_usd_per_1m * (1.0 - cached_discount)
        + (avg_output_tokens / 1_000_000) * output_usd_per_1m
    )
    return requests_per_day * cost_per_req
```

Wait—plug realistic illustrative numbers into that function during an interview:
Suppose a support bot handles `1,000,000` queries/day at `5,000` input tokens and `350` output tokens:
- On an illustrative frontier-class model tier (`$3.00 / 1M` input, `$15.00 / 1M` output):
  - Input per request: `0.005 * $3.00 = $0.015`
  - Output per request: `0.00035 * $15.00 = $0.00525`
  - Total per request: `~$0.02025` -> **`$20,250 / day` (~$600k/month)**!
- On a compact/lightweight model tier (`$0.15 / 1M` input, `$0.60 / 1M` output) with 60% prompt-prefix caching:
  - Total per request drops ~20x–30x to **`~$750 / day`**!

Stating both numbers side by side immediately motivates **model routing**, **prompt caching**, and **semantic caching** in system design interviews.

## Latency budgets in multi-step pipelines

A common bug in LLM product design is summing only the model API call time while ignoring pre-LLM and post-LLM steps:

| Pipeline stage | Typical budget | Primary drivers | Key lever |
| :--- | :--- | :--- | :--- |
| Query rewrite / guardrail check | 50–300 ms | Extra small-model round trip | Run safety classifiers in parallel or on tiny local models |
| Embedding + hybrid retrieval | 30–120 ms | Embedding API RTT + vector/BM25 index lookup | Batch or cache query embeddings; co-locate vector index |
| Cross-encoder reranking | 80–250 ms | Scoring top 30–50 candidate chunks | Cap candidate pool (`k=25`), run quantized reranker on GPU |
| LLM TTFT (Prefill) | 250–1,200 ms | Prompt length, queue contention, network RTT | Trim unused context, enable prefix caching |
| LLM Decode (Streaming) | 10–40 ms/token | Output length, model size, reasoning tokens | Cap `max_tokens`, demand concise output, route simple queries to smaller models |

> [!TIP]
> When designing non-streaming features (like autocomplete or inline code suggestions), optimize total E2E latency (`< 400 ms` requires compact models and tiny prompts). For interactive chat, prioritize TTFT (`< 600 ms`) and stream chunks immediately to the client via SSE or WebSockets.

## Throughput, rate limits, and concurrency

Hosted model providers enforce **RPM** (Requests Per Minute), **TPM** (Tokens Per Minute, often split into input TPM and output TPM), and sometimes **TPD** (Tokens Per Day). Self-hosted endpoints face GPU memory limits (KV cache exhaustion) instead.

Three operational quirks catch teams off guard:

1. **Output tokens can consume higher TPM weight or separate quotas**: Check provider billing and rate-limit headers (`x-ratelimit-remaining-tokens`) before sizing pools.
2. **Estimated token reservations**: Gateways often reserve `input_tokens + max_tokens` against your TPM bucket at request start, only refunding unused output tokens afterward. Setting `max_tokens: 4096` on a classifier that emits 10 tokens can prematurely throttle your RPM by 10x!
3. **Batch APIs vs synchronous endpoints**: Offline jobs (nightly evals, document enrichment, backfill embeddings) should use asynchronous Batch APIs when available—commonly ~50% cheaper with higher throughput quotas and relaxed 24-hour SLAs.

> [!WARNING]
> Setting overly generous `max_tokens` values silently throttles token-bucket rate limits and invites runaway generation loops on degenerate inputs. Always set `max_tokens` tightly per task.

## Common interview questions

1. **What is the difference between TTFT and ITL, and which matters more for a voice bot vs a batch document summarizer?**
   TTFT (Time to First Token) measures the delay from sending the request to receiving token #1 (driven by queue wait and prefill). ITL (Inter-Token Latency) is the average gap between consecutive generated tokens (driven by memory bandwidth during decode). A voice bot needs ultra-low TTFT (< 300–500 ms) plus steady ITL faster than human speech; a batch summarizer cares only about total throughput and cost, not TTFT.
2. **Why do multi-step agents have exploding token costs even if each user message is short?**
   Each loop iteration re-sends the system prompt, all tool schemas, prior reasoning/tool-call traces, and raw tool outputs (which can be huge JSON blobs or file contents). Over `k` turns without compaction or caching, total billed input tokens grow quadratically as `O(k^2)`.
3. **How does setting `max_tokens` unnecessarily high hurt throughput under rate limits?**
   Most API gateways reserve `prompt_tokens + max_tokens` upfront from your TPM budget before generation begins, causing artificial 429 rate-limit rejections even when actual completions are short.
4. **When would you choose a compact model plus a frontier fallback over a single frontier model?**
   When traffic follows a skewed difficulty distribution (e.g., 70% straightforward FAQ/routing queries and 30% complex synthesis). A fast classifier or confidence check routes easy traffic to the cheaper, faster model while escalating hard queries—cutting cost and median latency sharply without sacrificing ceiling quality.

## Pitfalls

- **Benchmarking latency on 100-token toy prompts**: Real production prompts carrying schemas, few-shot examples, and retrieved documents are 5x–30x larger and exhibit completely different TTFT behavior.
- **Ignoring retries in cost and TPM math**: Naive retry storms on 429/5xx errors double or triple token burn right when systems are already degraded; use exponential backoff with jitter and strict retry caps.
- **Skipping response caching for high-frequency queries**: Exact-match or normalized-query caching at Redis/CDN level eliminates LLM cost and latency altogether for repeated prompts.

## Key takeaways

- Track TTFT (prefill + queueing) separately from E2E latency (`TTFT + output_tokens * ITL`) because streaming UIs and blocking APIs optimize different curves.
- Input tokens usually dwarf output tokens in RAG and agent loops, while output tokens carry higher per-token pricing and sequential decode time.
- Tight `max_tokens`, smaller models for classification/routing, prefix caching, and async Batch APIs routinely cut AI infrastructure bills by 5x–20x.
- Always run back-of-the-envelope daily token and dollar arithmetic during AI system design interviews before picking a model tier.
