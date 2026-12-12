---
title: "RAG Fundamentals"
description: "Build Retrieval-Augmented Generation pipelines from ingestion through grounded generation, access control, and evaluation."
difficulty: beginner
---

Retrieval-Augmented Generation (RAG) gives a frozen language model timely, private, verifiable knowledge at inference time without retraining model weights. Instead of hoping the model memorized internal runbooks or yesterday's ticket updates, your application fetches relevant source passages, injects them into the prompt, and constrains the model to answer strictly from that evidence.

## The core idea

A RAG system splits into two decoupled pipelines: an **offline indexing pipeline** that turns raw documents into searchable chunks, and an **online query pipeline** that retrieves evidence, optionally reranks it, and generates a cited response.

```
OFFLINE INGESTION
  Docs (PDF/MD/DB) -> Parse & Clean -> Chunk + Metadata -> Embed + BM25 Index -> Vector/Search Store

ONLINE QUERY
  User Question -> Access-Control Scope + Rewrite -> Hybrid Retrieve (Top 40)
        -> Rerank (Top 6) -> Grounded Prompt + Citations -> LLM -> Verified Answer
```

Decoupling storage from model weights solves three problems fine-tuning cannot: **instant data freshness** (update/delete a document in seconds), **document-level permissions** (enforce ACLs before tokens reach the LLM), and **verifiable attribution** (cite exact source sections).

## RAG vs fine-tuning vs long context

Interviewers often open with "Why use RAG instead of fine-tuning or stuffing everything into a 1M-token context window?"

| Approach | Best suited for | Weaknesses | Typical verdict |
| :--- | :--- | :--- | :--- |
| **RAG** | Changing facts, private docs, citations, per-user permissions | Retrieval misses hurt ceiling; extra retrieval latency | Default first choice for knowledge-grounded apps |
| **Fine-tuning (SFT / LoRA)** | Teaching style, tone, domain jargon, tool format, distilling smaller models | Poor for mutable facts, cannot enforce row-level ACLs, expensive data curation | Complement to RAG for behavior/cost, not a knowledge store |
| **Long Context (Full-file)** | Analyzing 1–5 known documents (a contract, one PR diff, a single spec) | Expensive + slow at scale (`O(N)` per query), lost-in-the-middle recall dips | Great when corpus is tiny and fits in one request; pair with caching |

> [!TIP]
> The cleanest framing in an interview: fine-tuning teaches **how to act** (format, voice, domain reasoning); RAG supplies **what to know right now** (live, permission-scoped facts).

## End-to-end online RAG pipeline

Below is a clean, vendor-neutral Python blueprint showing the stages every production RAG endpoint actually runs—including tenant filtering, hybrid retrieval, grounding instructions, and source mapping:

```python
from dataclasses import dataclass

@dataclass
class Chunk:
    id: str
    doc_id: str
    title: str
    text: str
    score: float

def answer_with_rag(
    user_query: str,
    user_tenant_id: str,
    user_groups: list[str],
    search_client,
    reranker,
    llm_client,
) -> dict:
    # 1. Enforce permissions BEFORE retrieval reaches the LLM
    acl_filter = {
        "tenant_id": user_tenant_id,
        "allowed_groups_any": user_groups,
    }

    # 2. Hybrid search (dense + BM25 fused) over candidate pool
    candidates: list[Chunk] = search_client.hybrid_search(
        query=user_query,
        filters=acl_filter,
        top_k=30,
    )
    if not candidates:
        return {"answer": "I could not find matching internal documentation.", "citations": []}

    # 3. Cross-encoder rerank down to compact high-precision evidence
    top_chunks = reranker.rerank(query=user_query, chunks=candidates, top_n=6)

    # 4. Build numbered context block so citations map unambiguously
    context_blocks = [
        f"[{i}] Title: {c.title} (chunk_id={c.id})\n{c.text}"
        for i, c in enumerate(top_chunks, start=1)
    ]
    system_prompt = (
        "Answer ONLY using the numbered <sources> below. "
        "Cite factual claims inline like [1] or [2]. "
        "If the sources do not contain enough evidence, reply exactly: "
        "'Insufficient evidence in available documents.'"
    )
    user_prompt = f"<sources>\n{'\n\n'.join(context_blocks)}\n</sources>\n\nQuestion: {user_query}"

    reply = llm_client.complete(system=system_prompt, user=user_prompt, temperature=0.1)
    return {
        "answer": reply,
        "citations": [{"ref": i, "doc_id": c.doc_id, "title": c.title} for i, c in enumerate(top_chunks, start=1)],
    }
```

Look closely at three critical production choices inside this code:
1. **ACLs in the search query, not post-LLM**: Never let unauthorized chunks enter the prompt hoping the model obeys "don't mention restricted docs."
2. **Oversample then rerank (`30 -> 6`)**: Vector search casts a wide net; reranking filters out false positives before paying LLM input token costs.
3. **Numbered citations with abstention**: Short numeric IDs (`[1]`, `[2]`) are vastly less error-prone for models to emit accurately than long raw URLs or UUIDs, and your application resolves `[1]` back to the verified `doc_id` deterministically.

## Ingestion hygiene: Garbage in, garbage out

Most RAG bugs start during ingestion, long before any prompt runs:

- **Format extraction matters more than embedding choice**: Naive PDF text extraction scrambles multi-column layouts, strips table column headers, and merges footnotes into body paragraphs. Preserve Markdown headings, table structure (Markdown or HTML tables), and code fences.
- **Metadata enrichment**: Attach `doc_id`, `source_url`, `updated_at`, `section_heading`, and `acl_groups` to every chunk so retrieval can filter by freshness and permissions, and answers can surface breadcrumbs.
- **Incremental sync and tombstones**: Real corpora edit and delete documents daily. Track content hashes (`sha256`) per document so unchanged files aren't re-embedded, and delete stale chunk IDs whenever a document is updated or removed.

> [!WARNING]
> Failing to delete old chunks when a policy or API doc updates creates "split-brain retrieval": the old deprecated rule and the new rule both rank in the top-5 chunks, causing the LLM to contradict itself or pick the outdated version.

## Evaluating RAG with the RAG Triad

Because a RAG pipeline has two independent failure surfaces (did we fetch the right chunks, and did the LLM faithfully use them?), evaluate them separately using the **RAG Triad**:

1. **Context Relevance / Recall@K**: Did the retrieved chunks contain the information required to answer the question? (Deterministic IR metric when ground-truth `doc_id`/`chunk_id` labels exist.)
2. **Faithfulness (Groundedness)**: Are every claim and number in the generated answer strictly supported by the retrieved context, with zero outside fabrication?
3. **Answer Relevance**: Does the generated answer actually address the user's question directly and completely?

Separating retrieval metrics from generation metrics immediately isolates whether you need better chunking/hybrid search (low Context Recall) or stricter prompting/a stronger model (low Faithfulness despite high Recall).

## Common interview questions

1. **If your RAG system gives wrong answers, how do you diagnose whether the bug is in retrieval or generation?**
   Inspect the retrieved top-k chunks for failing queries from your eval set. If the ground-truth answer isn't present in the retrieved chunks, it is a retrieval/ingestion/chunking bug (`Recall@K` failure). If the answer *is* clearly present in the chunks yet the model missed or contradicted it, it is a prompt/context-ordering/generation bug (Faithfulness failure).
2. **How do you handle document permissions (ACLs) in a multi-tenant or enterprise RAG app?**
   Store allowed tenant/group IDs in chunk metadata and push permission predicates down into the retrieval index filter *before* any chunks are selected or sent to the LLM. For synced external sources (Slack, Google Drive, Jira), synchronize ACL changes via webhooks or periodic crawls with short TTLs.
3. **Why shouldn't you ask the LLM to output raw source URLs directly in its answer?**
   LLMs frequently hallucinate subtle typos in URLs or mix up parameters. Map chunks to short index tokens (`[1]`, `[2]`) in the prompt, and resolve those indices back to verified metadata URLs deterministically in your backend.
4. **When is naive single-pass RAG insufficient?**
   When questions require comparing documents across a whole corpus ("list every customer contract missing clause X"), aggregating structured counts ("how many open P0 tickets last quarter?"), or multi-hop reasoning where hop #2 depends on what hop #1 uncovered. Those need SQL/analytics tools or iterative agentic retrieval.

## Pitfalls

- **Optimizing LLM model choice before auditing parsed documents**: Upgrading to a more expensive frontier model cannot fix broken PDF table parsing or missing chunks.
- **Leaving stale versions of documents in the vector store**: Without strict document-level upsert + delete-by-`doc_id`, old revisions poison retrieval forever.
- **Forgetting non-semantic queries**: Users will ask "Summarize the latest policy" or "What changed yesterday?"—pure vector similarity ignores recency unless metadata filtering or time-decay boosting is built in.

## Key takeaways

- RAG solves data freshness, source attribution, and permission isolation by decoupling live knowledge retrieval from frozen model weights.
- Push tenant and group ACL filters directly into the retrieval query before text ever reaches the LLM prompt.
- Invest first in clean parsing (tables, headings, code), metadata/tombstone syncing, hybrid search, and reranking before tuning prompt wording.
- Always measure Context Recall separately from Faithfulness so you debug retrieval vs generation independently.
