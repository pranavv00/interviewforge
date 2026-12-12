---
title: "Embeddings and Vector Search"
description: "How dense embeddings, similarity metrics, HNSW approximate nearest neighbors, and hybrid sparse-dense retrieval work at scale."
difficulty: intermediate
---

Keyword search matches literal characters; semantic search matches meaning. Embedding models map text, code, or images into fixed-length floating-point vectors so that conceptually related passages sit close together in vector space. Knowing how those vectors are compared, indexed, and combined with lexical search is essential for every RAG architecture discussion.

## The core idea

An **embedding model** (typically a bi-encoder transformer trained with contrastive learning) compresses a passage of text into a single dense vector of `d` dimensions (commonly 384 to 3,072 floats). At query time, the user's question is embedded with the same model, and retrieval becomes finding the `k` stored document vectors closest to the query vector.

Because scanning millions of 1,536-dimensional vectors exhaustively (exact k-NN) takes tens or hundreds of milliseconds per query, production vector databases use **Approximate Nearest Neighbor (ANN)** indexes—most commonly **HNSW** (Hierarchical Navigable Small World) or **IVF-PQ**—to trade a tiny fraction of recall (e.g., 97–99% instead of 100%) for single-digit millisecond latency.

## Cosine similarity vs dot product vs Euclidean distance

Interviews frequently test whether you know when vector normalization makes similarity metrics equivalent:

| Metric | Formula intuition | Sensitive to magnitude? | When to use |
| :--- | :--- | :--- | :--- |
| **Cosine similarity** | `dot(a, b) / (norm(a) * norm(b))` | No (angle only) | Default for text embeddings when vectors are not guaranteed normalized |
| **Dot product (IP)** | `sum(a_i * b_i)` | Yes | Fastest at query time; identical ranking to cosine when vectors are L2-normalized (`norm = 1`) |
| **Euclidean (L2)** | `sqrt(sum((a_i - b_i)^2))` | Yes | Spatial/vision features or normalized vectors (`L2^2 = 2 - 2 * cosine`) |

> [!TIP]
> Most modern text embedding models output L2-normalized unit vectors (`||v|| = 1`). When vectors are unit-normalized, cosine similarity, dot product, and negative squared L2 produce the **exact same top-k ranking**, so choose dot product to skip square-root normalization work at query time.

### Bi-encoders vs cross-encoders

- **Bi-encoder (Embedding model)**: Encodes query and document **independently**. Fast (`O(1)` embedding per document indexed offline), enables vector search over millions of items, but loses fine-grained token-to-token cross-attention between query and passage.
- **Cross-encoder (Reranker)**: Concatenates `[query, document]` together through the transformer so every query token attends directly to every document token. Much higher precision, but `O(N)` calls at query time—feasible only on the top 20–100 candidates.

## Approximate nearest neighbor indexes (HNSW and IVF)

Why not run exact brute-force similarity? Computing 1M dot products of 1,536 floats requires ~1.5 billion multiply-adds (`~6 GB` of vector reads if uncompressed `float32`) per query. ANN indexes shrink the search space:

```
HNSW Multi-Layer Graph:
Layer 2 (sparse express lanes):   (A) ----------------> (M)
                                   |                     |
Layer 1 (medium hops):            (A) ----> (F) ------> (M) ----> (T)
                                   |         |           |         |
Layer 0 (all nodes, dense):       (A)-(B)-(C)-(F)-(H)-(M)-(P)-(S)-(T)
```

1. **HNSW (Hierarchical Navigable Small World)**: Builds a multi-layer proximity graph. Search starts at the top sparse layer, greedily jumps closer to the query vector, drops down a layer when reaching a local minimum, and inspects `efSearch` neighbors at Layer 0.
   - **Key knobs**: `M` (edges per node, controls memory & graph connectivity), `efConstruction` (build-time quality), `efSearch` (query-time recall vs latency trade-off).
   - **Trade-off**: Blazing fast (`1–10 ms` at high recall), supports incremental inserts, but RAM-heavy because the graph and vectors typically stay memory-resident (or quantized via scalar/binary/PQ quantization).
2. **IVF / IVF-PQ (Inverted File + Product Quantization)**: Clusters vectors with k-means into `nlist` Voronoi cells, scans only the `nprobe` closest centroids at query time, and optionally compresses vectors into compact PQ codebook bytes.
   - **Trade-off**: Much lower RAM footprint (disk-backed or compressed for 100M–1B+ vectors), slower incremental updates/re-clustering, slightly lower recall unless oversampling and rescoring.

### Filtered vector search gotcha

Real applications filter by tenant, permissions, or date (`WHERE org_id = 42 AND year >= 2025`). Filtering *after* ANN retrieval ("post-filtering") collapses recall when only 1% of documents match the filter—you ask for top-10, filter, and end up with 0 results! Filtering *before* ANN ("pre-filtering") skips the graph index and falls back to brute force unless the index supports **filtered HNSW traversal** (checking metadata predicates while walking edges, or partitioning indexes by tenant).

## Why dense embeddings alone fail: Hybrid search

Dense semantic vectors capture synonyms ("car" <-> "automobile", "outage" <-> "downtime") brilliantly, yet fail predictably on:

- Exact error codes (`ERR_CONNECTION_RESET_409`), UUIDs, SKUs, and function names (`useSyncExternalStore`)
- Rare proper nouns or brand names absent from pretraining
- Negation subtleties ("without authentication" matching "with authentication")

**Hybrid search** runs **sparse lexical retrieval** (BM25 / inverted index) alongside **dense vector retrieval**, then merges both ranked lists using **Reciprocal Rank Fusion (RRF)**:

```python
def reciprocal_rank_fusion(
    ranked_lists: list[list[str]],
    k: int = 60,
    weights: list[float] | None = None,
) -> list[tuple[str, float]]:
    if weights is None:
        weights = [1.0] * len(ranked_lists)

    scores: dict[str, float] = {}
    for w, doc_ids in zip(weights, ranked_lists):
        for rank, doc_id in enumerate(doc_ids, start=1):
            scores[doc_id] = scores.get(doc_id, 0.0) + w / (k + rank)

    return sorted(scores.items(), key=lambda item: item[1], reverse=True)
```

Notice why RRF is preferred over summing raw scores directly: BM25 scores are unbounded (e.g., `0.0` to `35.0+`) while cosine similarity stays in `[-1, 1]`. RRF normalizes via `1 / (k + rank)` (with smoothing constant `k = 60`), promoting documents that perform solidly across either or both signals without fragile score calibration.

> [!WARNING]
> Never reuse the same vector database collection across different embedding models or dimensions without re-indexing from scratch. Vectors from two models occupy unrelated coordinate spaces, making similarity comparisons meaningless.

## Common interview questions

1. **When are cosine similarity and dot product mathematically equivalent?**
   When all vectors are L2-normalized to unit length (`||v|| = 1`), `dot(a, b) = cos(theta) * 1 * 1 = cos(theta)`. Pre-normalizing documents once at ingestion lets you query with cheaper dot product.
2. **Why is post-filtering on metadata dangerous with HNSW?**
   If only 0.5% of documents satisfy `tenant_id = X`, retrieving top-20 global nearest neighbors first and filtering afterward often leaves zero surviving documents. You need metadata-aware graph traversal (in-graph filtering), oversampling with fallback, or tenant-partitioned indexes.
3. **Why does hybrid search (BM25 + dense vectors) beat dense-only retrieval on engineering docs?**
   Dense embeddings compress semantics well but smear exact identifiers like error codes, API flags, ticket IDs, and symbol names. BM25 nails exact lexical matches while dense retrieval captures paraphrased intent; RRF merges both cleanly.
4. **How do you reduce vector index RAM usage by 4x–32x without losing too much recall?**
   Use **quantization** (e.g., `float32` -> `int8` scalar quantization for ~4x compression, or binary / product quantization for ~16x–32x) to store the HNSW index in RAM, retrieve top-`4k` candidates quickly, and rescore those candidates using full-precision vectors read from disk (oversample + rescore).
5. **What happens if you upgrade your embedding model in production?**
   You must dual-write or re-embed the entire corpus into a new index/namespace before switching queries, because embeddings from model v1 and model v2 are incompatible coordinate spaces.

## Pitfalls

- **Treating embedding models as universal across asymmetric tasks**: Query-to-passage models sometimes require explicit instruction prefixes (`"query: ..."` vs `"passage: ..."`); omitting them silently drops recall.
- **Ignoring embedding truncation limits**: Many embedding models silently truncate inputs beyond 512 or 8,192 tokens, losing the second half of oversized chunks.
- **Benchmarking HNSW only on static inserts**: Heavy deletes and updates fragment HNSW graphs over time unless your store runs background compaction/re-indexing.

## Key takeaways

- Dense bi-encoders retrieve semantic candidates at scale; cross-encoders rerank top candidates precisely; BM25 captures exact codes and rare identifiers.
- HNSW delivers millisecond ANN search at high recall (`M`, `efConstruction`, `efSearch`), while quantization + disk rescoring controls memory cost.
- Always pair dense retrieval with sparse BM25 via Reciprocal Rank Fusion (RRF) for real-world knowledge bases.
- Plan for metadata filtering and embedding-model migrations (re-indexing) from day one.
