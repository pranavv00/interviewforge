---
title: "Chunking and Retrieval Quality"
description: "Choose chunking strategies, preserve hierarchy, apply query rewriting and reranking, and guarantee verifiable citations."
difficulty: intermediate
---

Retrieval quality is the highest-leverage variable in a RAG pipeline. An average model reading the exact three paragraphs that answer a question outperforms a frontier model digging through twenty noisy fragments. Improving retrieval comes down to four interlocking techniques: smart chunking, contextual enrichment, query transformation, and precision reranking.

## The core idea

Chunking solves a fundamental tension: **small chunks** (`150–300` tokens) create focused, sharp embeddings with minimal topic dilution, whereas **larger contexts** (`600–1,200` tokens) give the LLM enough surrounding setup, definitions, and edge-case caveats to answer accurately. Modern pipelines resolve that tension by decoupling **what you embed for search** from **what you feed to the generator**.

```
Document ──> Parent Section (1,000 tokens, stored in Doc Store)
                ├── Child Chunk A (200 tokens, embedded in Vector Store)
                ├── Child Chunk B (200 tokens, embedded in Vector Store)
                └── Child Chunk C (200 tokens, embedded in Vector Store)

Query matches Child Chunk B ──> Fetch Parent Section ──> Pass full context to LLM
```

## Chunking strategies compared

| Strategy | How it splits | Strengths | Weaknesses | Best for |
| :--- | :--- | :--- | :--- | :--- |
| **Fixed-size + overlap** | Every `N` tokens (e.g., 400 tokens, 50 overlap) | Simple, predictable sizes | Cuts mid-sentence, splits tables and code blocks | Raw unstructured text fallback |
| **Recursive character / structural** | Splits on `# headings`, `\n\n`, `\n`, spaces in priority order | Respects paragraphs and Markdown sections | Still oblivious to sudden topic shifts inside long prose | Markdown docs, wikis, articles |
| **AST / syntax-aware** | Splits source files on functions, classes, methods | Never breaks a function signature from its body | Language-specific parser required | Code search and coding assistants |
| **Parent-child (Small-to-Big)** | Indexes small child chunks, returns parent section | Sharp search embeddings + complete generation context | Requires second lookup by `parent_id` | Technical docs, policies, manuals |
| **Contextual chunking** | Prepends doc title + brief LLM summary of section role to each chunk before embedding | Resolves pronouns ("the feature", "it") and section scope | Extra offline indexing cost per chunk | Dense legal, financial, or multi-product specs |

### Preserving context with contextual headers

Consider a bare chunk extracted from a SaaS pricing page:
`"Enterprise plans include SAML SSO and 90-day audit logs. Overages cost $20 per 10k events."`
If the page covers three different products, a standalone vector embedding has no idea *which* product this chunk describes. Prepending a lightweight breadcrumb header before indexing fixes the ambiguity cheaply and deterministically:

```python
def chunk_markdown_with_breadcrumbs(
    doc_title: str,
    sections: list[tuple[str, str]],
    max_chars: int = 1200,
    overlap_chars: int = 150,
) -> list[dict]:
    chunks = []
    for heading_path, body in sections:
        prefix = f"Document: {doc_title}\nSection: {heading_path}\n---\n"
        start = 0
        while start < len(body):
            end = min(len(body), start + max_chars)
            # Snap forward/back to nearest paragraph or newline boundary when possible
            if end < len(body):
                nl = body.rfind("\n", start + max_chars // 2, end)
                if nl != -1:
                    end = nl
            snippet = body[start:end].strip()
            if snippet:
                chunks.append({
                    "embedding_text": prefix + snippet,
                    "display_text": snippet,
                    "section": heading_path,
                })
            if end >= len(body):
                break
            start = max(end - overlap_chars, start + 1)
    return chunks
```

Notice the separation between `embedding_text` (enriched with document title and section breadcrumb for sharp search) and `display_text` (or parent section) when rendering snippets to users.

> [!TIP]
> Never split Markdown tables or fenced code blocks across chunk boundaries if they fit under your max limit. Keep tables intact with their column headers, or repeat the header row in every split slice.

## Query transformation before retrieval

Users rarely type self-contained queries suited for vector search. Three lightweight query rewrites dramatically lift recall:

1. **Conversational contextualization (coreference resolution)**: Turn `"How much does it cost?"` (following a question about Enterprise Tier) into `"How much does the Enterprise Tier cost?"` using the last 2–4 conversation turns before running retrieval.
2. **Multi-query expansion**: For broad or underspecified questions, generate 2–3 distinct search queries (one keyword-oriented, one conceptual), run them in parallel, and fuse results with RRF.
3. **Metadata extraction (self-querying)**: Extract structured filters automatically from natural language (`"postmortems from Q4 2025"` -> `doc_type="postmortem", date >= "2025-10-01"`).
4. **HyDE (Hypothetical Document Embeddings)**: Ask a compact model to draft a brief plausible answer paragraph, then embed that hypothetical answer instead of the short question. Useful when user questions are phrased very differently from reference documents—at the cost of an extra pre-retrieval LLM call and risk of hallucinated jargon skewing search.

> [!WARNING]
> Skip query rewriting or HyDE when the query is already an exact identifier (`"ENG-4120"` or `"HTTP 429 retry-after"`). Rewriting exact IDs can paraphrase them away and destroy BM25 exact matching.

## Reranking and context packing

First-stage hybrid retrieval returns noisy top-30 to top-50 candidates in ~20 ms. A **cross-encoder reranker** inspects `(query, chunk)` pairs jointly, promoting chunks that directly answer the question while demoting chunks that merely share vocabulary.

Two practical rules when packing reranked chunks into the final prompt:

- **Deduplicate overlapping chunks**: If two adjacent overlapping chunks from the same section both score in the top-5, merge them into one contiguous block instead of wasting tokens on duplicate text.
- **Keep chunks bounded and ordered intentionally**: 5–8 high-signal chunks (`~2,000–4,000` tokens) usually beat 25 mediocre chunks (`15,000` tokens). Put the highest-scoring chunk first and second-highest last if context is long to mitigate lost-in-the-middle effects.

## Verifiable citations in production

Users distrust RAG answers they cannot verify in one click. To make citations trustworthy:

- Require **inline source tags** (`[1]`, `[2]`) on factual sentences, not just a vague "Sources:" footer at the bottom (which often lists unused documents).
- **Post-process citation IDs**: Strip or flag any `[9]` tag if only 6 chunks were provided, and filter out unused source links from the UI list.
- **Span-level verification (high-stakes domains)**: For legal, healthcare, or compliance systems, run a lightweight entailment/NLI or secondary grounding check confirming each cited sentence is entailed by its referenced chunk before displaying it.

## Common interview questions

1. **Explain the small-to-big (parent-child) chunking pattern and why it improves RAG.**
   Small chunks (`~200` tokens) avoid embedding dilution so cosine similarity matches the exact concept accurately, while returning the larger parent section (`~1,000` tokens) ensures the LLM receives surrounding definitions, preconditions, and caveats needed to synthesize an accurate answer.
2. **Why does chunk overlap exist, and what problem does it fail to solve?**
   Overlap (`10–20%`) prevents splitting a single sentence or argument cleanly in half across chunk boundaries. However, overlap cannot fix missing document-level context (like knowing which product a table applies to); for that you need section breadcrumbs or contextual headers.
3. **When does HyDE help, and when does it hurt?**
   HyDE bridges vocabulary mismatch between short, naive user questions and dense technical documentation by embedding a synthetic answer passage. It hurts on exact-match queries (error codes, API names, proper nouns) and adds extra TTFT latency before retrieval even starts.
4. **How do you decide optimal `top_k` after reranking?**
   Measure `Recall@K` and faithfulness across `K = 3, 5, 8, 12` on an offline eval set, and combine `top_k` with a minimum reranker score threshold (`min_score`) so irrelevant chunks are dropped even if fewer than `K` chunks qualify.

## Pitfalls

- **Arbitrary chunk sizes picked without reading sample chunks**: Always inspect 20 randomly sampled chunks from your ingestion pipeline visually; broken headings, empty boilerplate nav bars, and split tables immediately jump out.
- **Sending all 50 retrieved chunks without reranking**: Increases TTFT and distracts the model with topically similar but irrelevant passages.
- **Unresolved pronouns in multi-turn chat**: Embedding `"Does it support SSO?"` directly yields garbage matches without conversational query rewriting first.

## Key takeaways

- Match chunking to document structure (headings, AST boundaries, intact tables) and enrich embeddings with document + section breadcrumbs.
- Use small-to-big (parent-child) retrieval to get both crisp vector matching and complete LLM context.
- Rewrite conversational follow-up queries for coreference before retrieval, while preserving exact IDs for BM25.
- Run a two-stage funnel—fast hybrid retrieval (top 30–50) followed by cross-encoder reranking (top 5–8) with score thresholds and verifiable inline citations.
