---
title: "Database Indexing"
description: "Accelerate database queries using B+Trees, composite indexes, covering indexes, and write-amplification trade-offs."
difficulty: intermediate
---

A database index is an auxiliary sorted data structure—most commonly a balanced **B+Tree**—that lets the query engine locate matching rows in logarithmic $O(\log N)$ time instead of scanning an entire table row by row in $O(N)$ time. On a 50-million-row table, the right index turns a 45-second timeout into a 1-millisecond response.

Interviewers expect you to know *why* indexes speed up reads, how composite column order works, why every extra index taxes writes and RAM, and how subtle SQL mistakes silently bypass an index completely.

## In plain English

Imagine walking into a huge university library holding 500,000 books with no catalog:

1. **Without an index (Full Table Scan)**: To find *Interstellar Gardening*, you walk shelf by shelf, inspecting every single spine from Aisle 1 to Aisle 100. It works, yet takes hours.
2. **With an index (the Card Catalog)**: You walk to a small wooden cabinet sorted alphabetically by title, flip to `I -> Interstellar Gardening` in three seconds, read the call number (`Row 42, Shelf B`), and walk straight to that exact book.
3. **The hidden cost**: Every time the library buys a new book (or moves one), the librarian doesn't just put the book on the shelf—they also have to file a new card into the Title Catalog, the Author Catalog, and the Subject Catalog. Adding 10 catalogs makes looking up books effortless while making stocking new arrivals much slower!

## How it works

### B+Tree anatomy

Most relational engines (PostgreSQL, MySQL InnoDB) default to **B+Tree** indexes tailored specifically to how SSDs and disks read fixed-size **pages** (`8 KB` in PostgreSQL, `16 KB` in InnoDB):

- **Wide, shallow tree**: Unlike a binary tree (`2` children per node), each B+Tree internal page holds hundreds of sorted divider keys (`fanout ~300–500`). Even **100 million rows** fit in a tree only **3 to 4 levels deep**!
- **All pointers at the leaves**: Internal pages hold only routing keys; leaf pages store `(indexed_key, row_pointer)` sorted in order and linked horizontally to neighbor leaves (`next/prev` pointers), making range queries (`WHERE created_at >= '2026-12-01'`) and `ORDER BY` lightning fast.

### Clustered vs. Secondary (Non-Clustered) Indexes

- **Clustered Index**: The table rows themselves are stored physically inside the B+Tree leaf nodes sorted by the Primary Key (MySQL InnoDB always clusters by Primary Key; PostgreSQL stores table rows in an unordered **heap** and uses `ctid` physical page pointers from indexes). There can be only **one** physical row order per table.
- **Secondary Index**: An independent B+Tree on another column (such as `email` or `user_id`). In InnoDB, secondary leaves store `(email, primary_key)`, requiring a second B+Tree lookup into the clustered index to fetch non-indexed columns (**double lookup**).
- **Covering Index**: Includes extra requested columns directly inside the secondary index leaf (e.g., `CREATE INDEX idx ON orders(user_id) INCLUDE (total_cents)`), letting queries run purely inside the index (**Index-Only Scan**) without touching the table heap!

### Composite indexes and the Leftmost Prefix Rule

A multi-column index on `(A, B, C)` sorts rows first by `A`, ties broken by `B`, ties broken by `C`. Because of that ordering:

- Queries filtering `A`, `(A, B)`, or `(A, B, C)` **can** use the index efficiently.
- Queries filtering only `B` or `(B, C)` without `A` **cannot** traverse the tree from the root efficiently (just as looking up a phone book sorted by `(Last Name, First Name)` doesn't help if you only know someone's first name `Maya`!).
- **Equality before Range**: Once a query uses a range operator (`>`, `<`, `BETWEEN`) on column `A`, subsequent columns (`B`, `C`) are no longer contiguous in that range. Always order composite indexes with **equality columns first, range/sort columns last**!

> [!TIP]
> When designing a composite index for `WHERE tenant_id = ? AND status = ? AND created_at > ? ORDER BY created_at DESC`, place the equality filters first and the range/sort column last: `(tenant_id, status, created_at)`.

## Worked example

Consider an `orders` table with `50 million` rows (`~400 bytes`/row = `20 GB` total data on `8 KB` pages) serving a user's order history page:

```sql
SELECT order_id, total_cents
FROM orders
WHERE user_id = 42 AND created_at >= '2026-11-01'
ORDER BY created_at DESC
LIMIT 20;
```

Suppose power-user `42` has `8,000` lifetime orders, `600` of which are since `2026-11-01`. Trace how four indexing choices behave step by step:

| Index Strategy | Tree / Pages Examined | Extra Operations Required | Approx. Latency |
| :--- | :--- | :--- | :--- |
| 1. No index | Scans all `2.5M` table pages (`20 GB` sequential read) | Filter + sort in temp disk | `30–60 seconds` |
| 2. Single index `(user_id)` | Traverses 3 levels, scans `8,000` user entries | `8,000` random table lookups + in-memory sort to pick top 20 | `25–80 ms` |
| 3. Composite `(user_id, created_at)` | Jumps straight to `(42, end)` and walks backward `20` leaf entries | `20` random table lookups (for `order_id, total_cents`), **no sort!** | `2–5 ms` |
| 4. Covering `(user_id, created_at) INCLUDE (order_id, total_cents)` | Jumps to `(42, end)`, reads `20` leaf entries backward | **`0` table heap lookups!** (`Index-Only Scan`) | **`< 0.5 ms`** |

Look at Step 3 vs Step 2: putting `(user_id, created_at)` in one composite index eliminated `7,980` wasted table lookups *and* eliminated sorting completely! Step 4 removed the remaining `20` heap reads.

## Design

### Capacity and numbers

Let's size a secondary B+Tree index on `100 million` rows for `(user_id BIGINT, created_at TIMESTAMP)` + 8-byte row pointer + ~8-byte tuple header = `~32 bytes` per leaf entry:

- **Leaf pages**: An `8 KB` (`8,192 B`) page at `~70%` target fill (`~5,730 B` payload) holds `5,730 / 32 ≈ 179` entries. Total leaf pages: $100,000,000 / 179 \approx 558,659$ pages $\times 8,192\text{ B} \approx \mathbf{4.6\text{ GB}}$.
- **Internal upper tree levels** (routing pointers of `~24 bytes`, `~300` fanout per page):
  - Level 2 (parents of leaves): $558,659 / 300 \approx 1,863$ pages $\approx \mathbf{15.3\text{ MB}}$.
  - Level 1: $1,863 / 300 \rightarrow 7$ pages (`56 KB`).
  - Level 0 (Root): `1` page (`8 KB`).
- **Why it is so fast**: The entire upper navigation tree (`Level 0 + 1 + 2`) is just **`~15 MB`**! It sits permanently hot inside the database RAM buffer pool, so even on a `100M`-row table, descending to the exact leaf page costs at most `1` SSD read (`0.1 ms`)—or `0 ms` if the leaf page is cached too!
- **Write amplification math**: If a table has `7` secondary indexes, inserting `1,000` rows/sec actually updates `1` table heap + `7` B+Tree leaf pages = **`8,000` page modifications/sec**, generating extra WAL traffic and evicting clean data pages from RAM.

### Architecture

```text
Query: WHERE user_id = 42 AND created_at >= '2026-11-01'

                 [Root Page (in RAM, 8 KB)]
                  /                       \
         [Internal Page]            [Internal Page]
          (user 1..39)               (user 40..99)
                                        |
                                        v
[Leaf: user 41] <-> [Leaf: user 42, dates] <-> [Leaf: user 43]
                         |
         (Covered? Done!) \ (Need non-indexed col?)
                           v
                   [Table Heap / PK Lookup]
```

### Configuration choices

- **Covering indexes sparingly**: Add `INCLUDE (col1, col2)` only to ultra-high-QPS read queries where index-only scans eliminate millions of random heap fetches—never duplicate an entire wide row into every index.
- **Partial indexes for skewed filters**: If `98%` of jobs have `status = 'DONE'` and workers constantly poll `WHERE status = 'PENDING' ORDER BY created_at`, create a **partial index** (`WHERE status = 'PENDING'`)! It stays tiny (just the `2%` active rows), fits cleanly in RAM, and adds zero write overhead once rows mark `'DONE'`.
- **Concurrent builds in production**: Always run `CREATE INDEX CONCURRENTLY` (PostgreSQL) or online DDL (`ALGORITHM=INPLACE, LOCK=NONE` in MySQL) so index creation does not freeze live writes.

### Failure modes

- **Non-SARGable queries silently defeat indexes**: Wrapping the indexed column in a function or expression (`WHERE LOWER(email) = 'a@b.com'`, `WHERE amount * 1.1 > 100`, `WHERE name LIKE '%smith'`) prevents tree traversal and forces a full table scan! *Mitigation*: Rewrite expressions onto the literal side (`amount > 100 / 1.1`), create functional indexes (`ON users(LOWER(email))`), or use trigram/full-text indexes for substring search.
- **Outdated planner statistics**: After bulk-loading 5M rows, the query planner thinks the table still has 50 rows and picks a sequential scan, or picks the wrong index. *Mitigation*: Trigger `ANALYZE` after bulk imports and inspect `EXPLAIN ANALYZE` output regularly.
- **Implicit type mismatch**: Querying a `VARCHAR` phone column with an integer (`WHERE phone = 5551234` without quotes) casts every row to a number in MySQL, bypassing the string index completely (PostgreSQL rejects the comparison with a type error instead).

## Trade-offs

| Index Type | Supported Queries | Read Speed | Write & RAM Overhead | Best Use Case |
| :--- | :--- | :--- | :--- | :--- |
| B+Tree (Standard / Composite) | `=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, `ORDER BY`, prefix `LIKE 'abc%'` | $O(\log N)$ (`<1–3 ms`) | Moderate (updates sorted pages on every write) | Primary keys, foreign keys, time-sorted feeds, general filters |
| Covering Index (`INCLUDE`) | Same as B+Tree + eliminates table heap fetch | Fastest (zero heap I/O) | Higher (stores payload copies in index leaves) | Ultra-hot API endpoints reading 2–3 narrow columns |
| Partial Index (`WHERE ...`) | Queries matching the exact `WHERE` predicate | $O(\log K)$ on small subset $K \ll N$ | Tiny (skips non-matching rows completely) | Queues (`status = 'PENDING'`), soft deletes (`deleted_at IS NULL`) |
| Hash Index | Strict equality (`=`) only; **no** ranges or sorting | $O(1)$ (`~1` hash bucket probe) | Low-moderate (historically less WAL-safe in old DBs; fine in modern Postgres) | Huge strings/URLs where only exact equality matters |
| Inverted / GIN Index | Full-text tokens, array containment (`@>`), JSONB keys | Very fast for multi-term matching | **High write cost** (must tokenize and post lists) | Search bars, JSONB attributes, tag filtering |

## Common mistakes

- **Putting a range column first in a composite index**: Creating `(created_at, user_id)` for `WHERE user_id = 42 AND created_at > ...` forces the DB to scan every single user's recent events after that timestamp instead of jumping straight to `user_id = 42`. Put equality first!
- **Indexing low-cardinality columns directly**: Indexing `is_verified` or `country = 'US'` when `60%` of rows match makes index lookups slower than a sequential scan (random I/O across 60% of pages costs more than reading sequentially), so the planner ignores the index while writes still pay to maintain it.
- **Adding duplicate prefix indexes**: Creating both `(user_id)` and `(user_id, created_at)` wastes storage and doubles write updates—`(user_id, created_at)` already satisfies queries on `user_id` alone!
- **Leaving unindexed foreign keys**: Many databases (including PostgreSQL) do **not** automatically create an index on `FOREIGN KEY` columns. Deleting a parent `user` triggers a full table scan on `orders` to check orphaned children!
- **Forgetting `OFFSET` pagination degradation**: Even with a great index on `(created_at DESC)`, `OFFSET 1000000 LIMIT 20` forces the engine to walk and discard `1,000,000` index entries! Use **keyset (cursor) pagination** (`WHERE created_at < last_seen_ts ORDER BY created_at DESC LIMIT 20`).

## Go deeper

Staff engineers examine how storage engines update indexes under concurrent load:

- **PostgreSQL HOT (Heap-Only Tuple) Updates**: Normally, updating *any* column in a PostgreSQL MVCC row writes a new tuple at a new physical offset (`ctid`), forcing updates to *every* secondary index on that table—even if none of those indexed columns changed! **Exception**: If none of the indexed columns changed *and* free space remains on the same `8 KB` heap page, PostgreSQL performs a **HOT update** (chaining old $\rightarrow$ new tuple inside the page) and skips updating **all** indexes. That is why indexing a frequently-updated column like `last_login_at` or `view_count` breaks HOT updates and unexpectedly slows down *every* unrelated write!
- **Index Fragmentation & Random UUIDs**: B+Trees split full leaf pages (`50/50`) when inserts land in the middle of the key space. Inserting monotonically increasing `BIGINT` or `UUIDv7` keys appends cleanly at the rightmost edge—keeping leaf pages `~90–100%` dense in RAM. Inserting random `UUIDv4` keys scatters writes across the entire tree, triggering constant page splits that leave leaf pages only `~70%` full on average (each split creates two half-empty pages), so the index bloats RAM and every insert risks a disk read once the index exceeds memory!
- **B+Tree vs. LSM-Tree Inverted/Secondary Indexes**: In LSM engines (like RocksDB/Cassandra), maintaining distributed or local secondary indexes differs sharply from B+Trees; read queries may check multiple SSTable levels via Bloom filters, making high-fanout secondary queries across shards expensive unless co-located on the partition key.

## Interview questions

**Q:** Why do relational databases use B+Trees instead of standard Binary Search Trees or Hash Tables for default indexes?
**A:** Disks and SSDs read data in fixed `4–16 KB` pages, not single bytes. A B+Tree packs hundreds of sorted keys into each page so even 100M rows take only 3–4 page hops (minimizing disk I/O), and linked leaf pages support range queries (`>`, `BETWEEN`, `ORDER BY`), which hash tables cannot handle.

**Q:** Given a query `WHERE org_id = 5 AND status = 'OPEN' AND created_at >= '2026-01-01' ORDER BY created_at`, what is the optimal composite index and why?
**A:** `(org_id, status, created_at)` (or `(status, org_id, created_at)`—putting whichever equality filter has higher selectivity or matches other prefix queries first, with `created_at` strictly last). Placing equality columns before the range/sort column narrows down to one contiguous slice already sorted by `created_at`.

**Q:** What is a Covering Index, and when is it worth the extra storage?
**A:** A covering index includes every column referenced by a query inside the index leaf (via `INCLUDE` or trailing key columns), enabling an **Index-Only Scan** that skips reading the main table heap. It is ideal for ultra-high-QPS queries fetching narrow subsets of wide tables (like fetching `(id, status, total)` from a 40-column `orders` table).

**Q:** Why does indexing a frequently incremented column (like `view_count`) hurt write performance across the whole table?
**A:** Every update to an indexed column forces the engine to remove/re-insert keys in that B+Tree (generating WAL and page splits) and, in PostgreSQL, prevents **HOT (Heap-Only Tuple) updates**, forcing updates to *all* other indexes on the table too.

**Q:** Why does `WHERE LOWER(email) = 'maya@example.com'` ignore a standard index on `email`, and how do you fix it?
**A:** Wrapping the column in `LOWER()` transforms values at query time so they no longer match the raw sorted strings stored in the B+Tree (non-SARGable). Fix it by normalizing emails to lowercase on write, using a case-insensitive collation, or creating a functional index `ON users (LOWER(email))`.

## Practice

- [Database Basics](/system-design/core-components/database-basics)
- [SQL vs NoSQL](/system-design/databases/sql-vs-nosql)
- [Database Sharding](/system-design/databases/sharding)
- Practice spotting slow queries in [Debug Drills](/debug) or test concepts in [Arena](/arena).

## Key takeaways

- **B+Tree indexes** keep tree depth at `3–4` levels even for `100M+` rows, letting internal navigation pages sit in RAM while cutting queries from seconds to `<1–3 ms`.
- Design composite indexes using **Equality first, Range/Sort last** (the Leftmost Prefix Rule), and consider **Partial** or **Covering** indexes for skewed filters and hot narrow reads.
- Every index accelerates specific reads while imposing **write amplification, WAL overhead, and buffer pool RAM pressure** on inserts/updates.
- Avoid **non-SARGable** column expressions, `UUIDv4` clustered keys, unindexed foreign keys, and deep `OFFSET` pagination.
