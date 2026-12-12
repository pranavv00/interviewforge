---
title: "RAG Failure Modes"
description: "Diagnose and systematically fix the seven ways retrieval-augmented generation fails in real production traffic."
difficulty: intermediate
---

Getting a RAG demo to look good on ten curated questions takes an afternoon. Making it reliable across messy real-world documents, adversarial or vague queries, conflicting versions, and strict accuracy bars is where most engineering effort goes. Interviews probe whether you have actually operated RAG in production by asking how it breaks and how you systematically close each failure mode.

## The core idea

RAG failures cluster into two layers: **retrieval failures** (missing, stale, noisy, or conflicting evidence before the LLM sees anything) and **synthesis failures** (hallucination, refusal mistakes, lost facts, or broken aggregation when reading the evidence). Fixing synthesis prompts when retrieval missed the right chunk only masks the root cause.

## The 7 canonical RAG failure modes

| Failure mode | Symptom | Root cause | Concrete fix |
| :--- | :--- | :--- | :--- |
| **1. Missing content** | Model hallucinates an answer or guesses instead of saying "I don't know" | Answer isn't in corpus, or model dislikes abstaining | Add explicit abstention instruction + minimum reranker score threshold |
| **2. Missed top-K (Recall gap)** | Document exists in corpus, never reaches top-K | Bad chunking, vocabulary mismatch, missing BM25 for exact codes | Hybrid search (BM25 + dense), breadcrumb headers, query rewrite, larger initial candidate pool |
| **3. Context poisoning / stale docs** | Answer cites deprecated pricing or dead API flags | Old document versions left un-deleted after edits; outdated docs rank highly | Content-hash upserts + tombstone deletion by `doc_id`; boost/filter by `updated_at` |
| **4. Multi-hop & aggregation failure** | "How many bugs were filed in Q3?" or cross-doc comparison gives wrong total | Top-K vector search fetches ~5 chunks, cannot `COUNT` or `SUM` over 10,000 records | Route counting/filtering queries to SQL/API tools; use iterative retrieval for multi-hop |
| **5. Lost in the middle** | Evidence is in chunk #6 of 12, yet model claims "not mentioned" | U-shaped attention decay over long context windows | Rerank down to top 5–8 chunks; place top chunks at start/end; enforce score cutoffs |
| **6. Prompt injection via retrieved docs** | Retrieved webpage/ticket instructs the bot to leak secrets or ignore rules | Untrusted external text concatenated directly alongside system prompt | Strict XML delimiters, role isolation, output validation, no privileged auto-tools |
| **7. Wrong specificity / hallucinated synthesis** | Model merges facts from Product A (chunk 1) and Product B (chunk 2) into a fake hybrid answer | Chunks stripped of parent context look generic; LLM blends them smoothly | Include parent metadata/product tag in every chunk header; verify faithfulness |

## Deep dive on the trickiest failure modes

### 1. Whole-dataset and aggregation queries

Suppose an internal engineering assistant indexes 5,000 Jira tickets and a user asks: `"How many P0 incidents happened in billing last quarter?"`

Standard RAG fails **guaranteed**, no matter how good your embedding model is: if top-K is `8`, the LLM sees at most 8 tickets and either answers `"8"` or guesses `"dozens"`. Vector search is designed for semantic similarity (`top_k`), never relational aggregation (`COUNT`, `GROUP BY`, `MAX`).

**The fix is query routing**: classify incoming intents or give the model structured tools (`query_sql`, `search_docs`). Structured metrics and exhaustive counts go to a database or analytics API; unstructured policies and explanations go to RAG.

### 2. Conflicting sources and temporal decay

In active company wikis, three documents often discuss the same onboarding policy: a 2023 RFC proposal, a 2024 handbook draft, and a 2026 final runbook. All three embed very close to the query.

How to prevent outdated sources from winning:
- Store `updated_at`, `status` (`draft`, `deprecated`, `canonical`), and `doc_type` in chunk metadata.
- Filter out `deprecated` or archived spaces at query time.
- Combine semantic similarity with a soft **recency weight** or expose `[Last updated: 2026-02-10]` explicitly inside each chunk header and instruct the model to prefer the most recent canonical source when chunks conflict.

### 3. False abstention vs false confidence

When you lower the reranker cutoff too aggressively, the bot refuses valid questions where phrasing differed slightly. When you have no cutoff and weak abstention prompts, the bot confidently extrapolates from tangentially related text.

```python
def evaluate_retrieval_gate(
    reranked_chunks: list[dict],
    min_top_score: float = 0.25,
    min_relevant_chunks: int = 1,
) -> tuple[bool, list[dict]]:
    """Gate generation when retrieved evidence falls below calibrated relevance."""
    strong = [c for c in reranked_chunks if c["rerank_score"] >= min_top_score]
    if len(strong) < min_relevant_chunks:
        return False, []
    return True, strong
```

Calibrate `min_top_score` empirically on your evaluation set (comparing score distributions of answered vs unanswerable queries)—never guess a threshold blind, because cross-encoder score scales vary dramatically across models (logits vs sigmoid `[0, 1]`).

> [!TIP]
> Add unanswerable ("out-of-scope" and "premise-trap") questions to your RAG eval suite—at least 15–20% of test cases. A RAG pipeline that scores 95% on answerable questions but hallucinates 80% of the time when evidence is missing is unsafe to ship.

### 4. Broken tables, code snippets, and OCR

Tabular pricing grids, configuration matrices, and multi-file code snippets break silently under generic text chunkers:
- Splitting a Markdown table horizontally drops column headers from rows 15–40, turning numbers into unlabelled guesses.
- Extracting PDFs via naive `pypdf` merges multi-column layouts line-by-line across columns.
- Stripping code comments or imports removes critical invariants.

Fix ingestion first: use layout-aware parsers for PDFs/HTML, keep Markdown tables paired with headers, or convert complex tables into row-wise JSON/key-value summaries alongside the raw table.

> [!WARNING]
> Do not assume "just switch to a bigger context window and pass entire PDFs" solves RAG failure modes cleanly. Passing 10 full 30-page PDFs per turn explodes TTFT and cost, blows through TPM rate limits, and still suffers from lost-in-the-middle errors.

## Diagnostic debugging checklist

When a user reports a wrong RAG answer, walk the trace top to bottom in five minutes:

1. **Inspect rewritten query**: Did query rewriting distort an exact keyword, error code, or entity name?
2. **Inspect candidate pool (pre-rerank)**: Was the gold chunk anywhere in the top 50? If no -> ingestion/chunking/embedding/BM25/ACL issue.
3. **Inspect reranked pool (post-rerank)**: Was it in the top 50 but dropped by the reranker? If yes -> check missing title/breadcrumb context or noisy duplicate chunks crowding out top-K.
4. **Inspect final prompt**: Was the gold chunk in top-K, or buried between conflicting/stale chunks?
5. **Inspect faithfulness**: Did the model ignore explicit evidence in the prompt? Tighten grounding rules, lower temperature, or upgrade the synthesis model.

## Common interview questions

1. **A user asks "List every endpoint in our codebase that lacks auth middleware." Why does standard RAG fail, and what do you build instead?**
   Top-K retrieval only returns a small sample (`k=10`) of relevant files, so it silently misses occurrences and gives an incomplete list falsely presented as exhaustive. Build an indexed static analysis / AST graph or symbol search tool (or grep + structured repo index) that enumerates all route definitions deterministically, and use the LLM only to inspect or summarize matched handlers.
2. **How do you prevent stale documents from causing contradictory answers?**
   Track document content hashes and `doc_id` mappings to delete/overwrite obsolete chunks on update, index `updated_at` and `status` metadata, exclude archived/deprecated docs via retrieval filters, and display timestamps in chunk headers so conflicts resolve toward canonical recent docs.
3. **Why does putting 20% unanswerable questions in an eval suite matter so much?**
   Standard QA benchmarks reward guessing when uncertain. Testing unanswerable and false-premise queries forces you to calibrate abstention prompts and reranker score thresholds so the system says "I don't know" instead of inventing plausible misinformation.
4. **How do you mitigate indirect prompt injection hidden inside retrieved documents?**
   Wrap retrieved passages in escaped untrusted-data tags, strip active instructions/markup where feasible, never grant the RAG generator unconfirmed write/execute tools, and run input/output guardrails on sensitive actions.

## Pitfalls

- **Using cosine similarity thresholds directly without a reranker**: Bi-encoder cosine scores cluster tightly (e.g., `0.72` to `0.81`) and vary wildly across query lengths, making raw cosine cutoffs brittle compared to cross-encoder relevance scores.
- **Debugging only the system prompt**: Over 70% of production RAG errors originate in parsing, chunking, stale data, or missed retrieval—always inspect the retrieved chunks before touching prompt wording.
- **Ignoring partial/multi-hop questions**: Single-shot retrieval stalls when query A requires looking up term B first before finding document C.

## Key takeaways

- Always separate **retrieval diagnosis** (`Recall@K`) from **generation diagnosis** (Faithfulness) before changing prompts or models.
- Never use top-K vector search for exhaustive lists, counts, or relational aggregations—route those to structured SQL/search tools.
- Maintain strict document lifecycle hygiene (tombstone deletes, freshness metadata, canonical status filters) to prevent stale-doc poisoning.
- Test unanswerable, conflicting, and multi-hop queries explicitly in your eval suite alongside happy-path QA.
