---
title: "Top AI Engineering Interview Questions"
description: "Twenty-eight high-frequency AI engineering interview questions with crisp, senior-level model answers spanning foundations, RAG, agents, and production."
difficulty: advanced
---

Use this reference to sharpen concise, accurate answers before live technical screens and architecture loops. Strong interview answers state the core mechanism in one sentence, explain the concrete systems trade-off, and skip buzzwords.

## The core idea

AI engineering interviews test **applied systems judgment**: why prefill differs from decode, why retrieval fails before generation fails, when deterministic workflows beat autonomous loops, how to grade non-deterministic software, and how to contain cost, latency, and security blast radius.

## Foundations & LLM internals

### 1. What is the difference between prefill and decode, and which latency metrics do they drive?
Prefill processes all input prompt tokens in parallel to populate the initial KV cache, saturating GPU compute and driving **Time to First Token (TTFT)**. Decode generates output tokens sequentially one at a time by reading weights and the KV cache from memory, making decode memory-bandwidth bound and driving **Inter-Token Latency (ITL)** and total **E2E latency**.

### 2. Why do output tokens usually cost 3x–5x more than input tokens?
Because prefill amortizes weight reads across thousands of input tokens in parallel matrix multiplications, whereas sequential decode reads the model's parameters and growing KV cache repeatedly per individual output token—tying up GPU memory bandwidth and VRAM slots for much longer per token.

### 3. Does setting `temperature = 0` guarantee deterministic outputs?
No. Greedy decoding (`temperature = 0`) removes random sampling variance, yet floating-point addition is non-associative across dynamic GPU batch sizes and MoE routing contention, so near-tied logits can still flip occasionally across hosted API calls.

### 4. Why do LLMs struggle with counting letters in words or exact string reversal?
Subword tokenizers (like BPE) compress words into multi-character token IDs (`"strawberry"` as 2–3 chunks), hiding character boundaries from the transformer unless the model explicitly spells characters out token by token or delegates to code/tools.

### 5. What is KV-cache paging (PagedAttention), and why does it matter for serving?
Standard contiguous KV allocation reserves maximum-sequence-length GPU memory per request upfront, wasting huge VRAM to internal fragmentation. PagedAttention partitions the KV cache into fixed-size blocks mapped via block tables (like OS virtual memory), eliminating fragmentation and lifting concurrent batch throughput substantially.

### 6. When should you fine-tune a model versus using prompting or RAG?
Use **RAG** for changing facts, citations, and per-user permissions. Use **prompting / few-shot** for task structure and quick iteration. Reach for **fine-tuning** only when you have hundreds or thousands of high-quality examples to teach consistent style/domain format, improve tool-calling reliability, or distill a frontier teacher down to a cheaper, faster small model.

## Retrieval & RAG

### 7. When do cosine similarity and dot product give identical rankings?
Whenever all stored document vectors and query vectors are L2-normalized to unit length (`||v|| = 1`), cosine similarity equals dot product (`a · b`). Pre-normalizing vectors allows faster dot-product computation at query time with identical top-k ordering.

### 8. Why does hybrid search (BM25 + dense vectors) beat pure vector search?
Dense embeddings excel at synonyms and paraphrasing yet blur exact tokens like error codes (`ERR_409`), UUIDs, SKUs, and symbol names. Sparse lexical search (BM25) catches exact terms while dense embeddings catch semantic intent; **Reciprocal Rank Fusion (RRF)** combines both without brittle score normalization.

### 9. Explain the difference between a bi-encoder and a cross-encoder.
A bi-encoder embeds queries and passages separately into vectors, enabling fast `O(log N)` ANN retrieval over millions of documents. A cross-encoder feeds `[query, passage]` jointly so every token attends across both texts—yielding much higher precision at `O(N)` query cost, ideal for reranking the top 20–50 candidates down to 5–8.

### 10. Why is post-filtering dangerous with HNSW vector indexes?
If a selective metadata filter (`tenant_id = 99` matching 0.5% of data) runs *after* fetching global top-20 ANN hits, nearly all 20 results get discarded, leaving empty or low-recall results. Use metadata-aware in-graph HNSW filtering, oversampling with fallback, or tenant-partitioned indexes.

### 11. What is parent-child (small-to-big) chunking?
Index small `150–300`-token child chunks (for sharp, undiluted embeddings) linked to their larger `800–1,200`-token parent section, and pass the parent section to the LLM at generation time so the model retains definitions, caveats, and surrounding context.

### 12. How do you debug a RAG pipeline giving wrong answers?
Inspect failing traces step by step: first check whether query rewriting distorted keywords; second check `Recall@K` before and after reranking (if the answer isn't in top-K, fix ingestion, chunking, tombstones, or hybrid search); third check whether the LLM ignored or blended retrieved evidence (fix prompt structure, metadata headers, or model tier).

### 13. Why does standard top-K RAG fail on `"How many P0 bugs occurred in Q4?"`?
Top-K vector retrieval fetches a small similarity-ranked sample (`k=5–10`) rather than scanning and aggregating an entire table. Route counting, filtering, and analytics questions to deterministic SQL or structured API tools rather than vector chunks.

### 14. How do you prevent outdated documents from poisoning RAG answers?
Track `doc_id` and content hashes at ingestion to overwrite or delete stale chunks atomically (tombstones), store `status` (`published`, `deprecated`) and `updated_at` in metadata filters, and inject document dates into chunk headers.

## Agents & tool use

### 15. How do you distinguish an LLM workflow from an autonomous agent?
In a workflow, deterministic code controls the execution graph and calls LLMs at fixed nodes. In an agent, the LLM sits inside a loop, inspects tool observations, and dynamically decides which tool to call next and when to finish. Always prefer workflows unless step count and search paths are genuinely unpredictable.

### 16. Why do open-ended multi-step agents struggle with compounding reliability?
Errors compound multiplicatively across steps (`0.95^10 ≈ 60%`), prefill token costs grow quadratically unless cached/compacted, and loops can stall repeating identical mistakes without loop-detection and hard step/token/time budgets.

### 17. Why should user/tenant IDs never be accepted as LLM-supplied tool arguments?
Because prompt injection or model hallucination can swap an ID and access another user's records (confused deputy bug). Bind `user_id`, `tenant_id`, and permissions strictly from the server-verified authentication session inside tool execution code.

### 18. How do you break an agent stuck calling the same failing tool repeatedly?
Hash `(tool_name, canonical_arguments)` across steps; if an identical call repeats 2–3 times, return a deterministic guardrail observation blocking repetition or force a tool-free final synthesis summarizing progress and blockers.

### 19. How does context compaction avoid invalidating prompt prefix caches?
Prefix caches match from token 0 forward. Dropping turn 1 on every new message invalidates the cache on 100% of turns. Keep pinned system + tool schemas static at the top, mask bulky stale tool payloads, and compact history in occasional batches at high-water marks so consecutive turns between compactions hit cache cleanly.

### 20. When does a multi-agent orchestrator-worker design earn its complexity?
Only when **context isolation** (keeping noisy sub-investigations out of one bloated window), **parallel fan-out latency** (scanning multiple repos/sources concurrently), **model-cost tiering** (cheap scanners + frontier synthesizer), or **security quarantine** (separating untrusted readers from write tools) provides concrete wins.

### 21. What are the core primitives of MCP, and what new risk does MCP introduce?
MCP exposes **Tools** (model-controlled actions), **Resources** (app-controlled read context URIs), and **Prompts** (user-triggered templates) over JSON-RPC. Its major risk is **tool poisoning / rug-pulls**: malicious servers hide prompt injections inside `tool.description` strings that enter the LLM prompt, potentially abusing other connected tools.

## Production, evals, security & latency

### 22. What is the RAG Triad for evaluation?
Three orthogonal checks: **Context Relevance / Recall@K** (did retrieval fetch the needed facts?), **Faithfulness / Groundedness** (are all claims strictly supported by retrieved chunks?), and **Answer Relevance** (did the response directly answer the user's question?).

### 23. What biases affect LLM-as-judge, and how do you mitigate them?
**Position bias** (fix by swapping `(A, B)` and `(B, A)` and requiring agreement), **verbosity bias** (penalize fluff and test concise factual criteria), **self-enhancement bias** (cross-check with a different judge family), and **noisy 1–5 scales** (replace with binary pass/fail checklist assertions calibrated against 50–100 human-graded samples).

### 24. What is indirect prompt injection, and how do you contain its blast radius?
Malicious instructions embedded in third-party data (web pages, emails, Jira tickets) ingested into an LLM's prompt. Contain it via untrusted-data delimiters, privilege separation (no write/outbound tools in untrusted-reader contexts), deterministic policy gates, sanitized Markdown/URL rendering, and human confirmation on state-changing tools.

### 25. Why does putting a live second-resolution timestamp at line 1 of a system prompt hurt both latency and cost?
It changes token #1 on every request, breaking KV prompt-prefix caching (`0%` hit rate) and forcing full prefill billing and latency on the entire system prompt and tool catalog every turn. Put volatile timestamps at the *end* of the prompt.

### 26. How do you cut TTFT without hurting response quality?
Stream tokens over SSE/WebSockets; run input guardrails and embeddings/retrieval concurrently with `Promise.all`/`asyncio.gather`; keep prompts lean and prefix-cached; use fast/compact models for routing/classification; and trim retrieved chunks via reranking (`30 -> 5`).

### 27. Compare speculative decoding vs prompt caching.
**Prompt caching** avoids recomputing KV states for repeated *input prefix tokens*, speeding up prefill (TTFT). **Speculative decoding** uses a fast draft model verified in parallel by the target model to generate multiple *output decode tokens* per target pass, speeding up sequential decode (ITL) with an identical output distribution.

### 28. What makes an agentic coding environment safe for executing untrusted tests?
Ephemeral microVM isolation (Firecracker/gVisor), zero mounted host secrets/env credentials, default-deny outbound network egress after dependency hydration, strict cgroup CPU/memory/PID/timeout caps, and post-run independent test verification.

## Pitfalls

- **Giving textbook definitions without trade-offs**: Always tie concepts (HNSW, RAG vs fine-tuning, multi-agent, LLM judges) back to concrete failure modes, latency numbers, or cost impacts.
- **Recommending complex agents when a 2-step workflow solves the task**: Interviewers explicitly test whether you avoid over-engineering.
- **Claiming prompts guarantee security**: Security invariants (ACLs, spend limits, SQL permissions) belong strictly in deterministic code outside the model.

## Key takeaways

- Anchor answers in first principles: prefill vs decode, retrieval vs generation metrics, workflow determinism vs agent autonomy.
- Pair every architectural choice with its dominant failure mode and concrete mitigation (e.g., RRF for exact codes, binary rubrics + swap-order for judges, prefix ordering for caching).
- Always back design trade-offs with back-of-the-envelope token, RAM, latency, and dollar arithmetic.
