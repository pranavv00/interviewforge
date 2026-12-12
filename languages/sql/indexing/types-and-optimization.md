---
title: "SQL Indexing & Performance"
description: "Understand B+Tree vs Hash indexes, clustered vs secondary lookups, composite key ordering, and SARGable predicates."
importance: "🔥 High Frequency"
emoji: "performance"
difficulty: intermediate
---

A **database index** is an auxiliary lookup structure stored on disk/memory that can locate the start of a matching B-tree range in `O(log n)` time, plus the cost of reading matches instead of scanning millions of rows page by page. Indexing is the #1 SQL performance topic in backend and system design interviews—spanning **B+Trees**, **clustered vs non-clustered lookups**, **composite index column ordering**, **selectivity**, and **SARGable** queries.

## In plain English

Imagine a 1,200-page encyclopedia printed without a table of contents or back-of-book index. Finding every mention of `"B-Tree"` forces you to read all 1,200 pages cover to cover (**Sequential / Full Table Scan**).

An **index** is the alphabetical index at the back of the book: sorted entries pointing directly to exact page numbers (`"B-Tree -> pages 42, 819"`). Instead of reading 1,200 pages, you jump in 3 hops straight to `"B"`, read `"B-Tree"`, and turn directly to page `42`. The trade-off? Every time a chapter is edited or new entries are inserted, you also have to update that back-of-book index!

## How it works

### 1. Why SQL databases use B+Trees (not binary trees or Hash alone)

PostgreSQL, MySQL InnoDB, SQL Server and SQLite commonly use B-tree variants. A B+Tree is a short, wide, balanced search tree organized around storage pages.

```text
  Root:              [ 40 | 80 ]
                    /     |     \
  Branch:     [10|25]  [50|65]  [90|120]
               ...       ...       ...
  Leaves: [10,12,15] <-> [25,30,38] <-> [40,44,50] ... (linked!)
          (Hold row pointers or clustered rows for fast ranges)
```

- **Shallow depth**. With fan-out 100, three internal levels can reach 100³ = 1,000,000 leaf pages. At 100 entries per leaf, four levels can hold 100 million entries. Fetching a table row may cost extra reads.
- **Doubly linked leaves**: Because leaf pages chain together in sorted key order, a B+Tree answers both **exact matches** (`=`) and **range / sort** queries (`>=`, `BETWEEN`, `LIKE 'abc%'`, `ORDER BY`, `MIN`/`MAX`) without re-walking the tree!
- **Hash indexes**: Support equality (`=`) only in `O(1)` average time—they **cannot** accelerate `<`, `>`, `BETWEEN`, prefix `LIKE`, or `ORDER BY`!

### 2. Clustered vs Non-Clustered (Secondary) indexes

| Index layout | Physical storage | Lookups & Cost | Examples |
| :--- | :--- | :--- | :--- |
| **Clustered index** | Actual table rows live directly inside the B+Tree leaf pages sorted by the clustered key (1 per table) | Lookup by clustered key reaches full row in **1 tree traversal** | MySQL **InnoDB** (`PRIMARY KEY`), SQL Server default PK |
| **Non-clustered (secondary) index** | Separate B+Tree storing `(indexed_cols, row_locator)` where locator is row TID `(page, slot)` or clustered PK | Requires **2 lookups** (secondary tree -> heap/PK lookup), *unless* **covering** (`Index-Only Scan`)! | PostgreSQL B-tree indexes on heap tables; secondary indexes in InnoDB |

### 3. The Leftmost Prefix Rule (Composite Indexes)

For a composite index `(a, b, c)`, entries are sorted first by `a`, ties by `b`, ties by `c`—just like a phonebook sorted by `(last_name, first_name)`.

- **Can use index**: `WHERE a = 1`, `WHERE a = 1 AND b = 2`, `WHERE a = 1 AND b > 5`, `WHERE a = 1 ORDER BY b`.
- **Missing the leading key**. `WHERE b = 2` lacks a single narrow range on `(a, b, c)`. A planner might scan the index, use repeated probes via skip scan, use another index, or scan the table.
- **Equality before Range**: On `WHERE status = 'paid' AND created_at >= '2026-01-01'`, index **`(status, created_at)`** (equality first, range second)—NOT `(created_at, status)`! Why? Once a range starts on the first column, values of the second column are no longer globally contiguous.

> [!TIP]
> PostgreSQL and SQL Server support `INCLUDE (total)` on an index keyed by `user_id` to cover `SELECT total FROM orders WHERE user_id = 42`. PostgreSQL can still need heap visibility checks.

## Worked example

Assume separate indexes on `user_id` and `status` and scattered matching rows. Here is one possible comparison of an index scan vs sequential scan on a 1,000,000-row `orders` table (`~10,000` heap pages, ~100 rows/page):

Query A: `SELECT * FROM orders WHERE user_id = 42;` (12 matching rows — **high selectivity**: `0.0012%`)  
Query B: `SELECT * FROM orders WHERE status = 'paid';` (900,000 matching rows — **low selectivity**: `90%`)

| Step | Query A (`user_id = 42`, 12 rows) | Query B (`status = 'paid'`, 900,000 rows) |
| :--- | :--- | :--- |
| 1 | Planner reads column histogram statistics (`pg_stats` / InnoDB stats). | Estimates `90%` of the table (`~900,000` rows) matches `'paid'`. |
| 2 | Estimates ~3 B+Tree page hops + at most 12 heap page lookups (~15 pages total). | Estimates index scan would walk index pages *plus* chase random pointers across almost all `10,000` heap pages! |
| 3 | **Planner chooses `Index Scan`** on `idx_orders_user_id`. | **Planner intentionally IGNORES the index and chooses `Seq Scan`**! Sequential disk/buffer reads across 10,000 pages beat 900,000 random index->heap jumps. |

That explains why indexing a low-selectivity `boolean` column (`is_deleted = false` on 99% live rows) wastes write speed and RAM while getting ignored on common queries—unless you use a **partial index** (`CREATE INDEX ... WHERE is_deleted = true`) targeting only the rare 1% case!

## Code

### 1. Reproducible schema: Composite index, covering index, and partial index

Test index creation, composite key ordering, and `EXPLAIN` query plans cleanly (PostgreSQL syntax; note `INCLUDE` works in PostgreSQL 11+ and SQL Server):

```sql
CREATE TABLE orders (
    id INT PRIMARY KEY,
    user_id INT NOT NULL,
    status VARCHAR(20) NOT NULL,
    created_at DATE NOT NULL,
    amount INT NOT NULL
);

INSERT INTO orders (id, user_id, status, created_at, amount) VALUES
    (1, 10, 'paid',    '2026-01-01', 120),
    (2, 10, 'pending', '2026-01-05', 80),
    (3, 20, 'paid',    '2026-01-03', 200),
    (4, 10, 'paid',    '2026-01-10', 150);

-- Equality (user_id, status) BEFORE range (created_at) + INCLUDE amount for covering scan
CREATE INDEX idx_orders_user_status_date
    ON orders (user_id, status, created_at)
    INCLUDE (amount);

-- Partial index: tiny index covering ONLY rare pending orders!
CREATE INDEX idx_orders_pending
    ON orders (created_at)
    WHERE status = 'pending';

-- Query matching full leftmost prefix & covered by INCLUDE (amount):
SELECT created_at, amount
FROM orders
WHERE user_id = 10
  AND status = 'paid'
  AND created_at >= '2026-01-01'
ORDER BY created_at;
```

Result table:

| created_at | amount |
| :--- | :--- |
| 2026-01-01 | 120 |
| 2026-01-10 | 150 |

The index supports filtering and ordering and supplies `amount`. PostgreSQL may still prefer a sequential scan and sort on four rows. Check the chosen plan with `EXPLAIN`.

### 2. Rewriting non-SARGable predicates so the B+Tree index actually works

Wrapping a column in a function can prevent a search using a plain index on that column. A SARGable predicate permits an index search but does not force the optimizer to use one.

```sql
-- PostgreSQL example. EXTRACT can prevent a plain date range search.
-- SELECT id FROM orders WHERE EXTRACT(YEAR FROM created_at) = 2026;

-- A leading date key makes the range searchable. The sample matches every row.
CREATE INDEX idx_orders_date ON orders (created_at);
SELECT id, created_at, amount
FROM orders
WHERE created_at >= '2026-01-01'
  AND created_at <  '2027-01-01'
ORDER BY created_at, id;
```

Result table:

| id | created_at | amount |
| :--- | :--- | :--- |
| 1 | 2026-01-01 | 120 |
| 3 | 2026-01-03 | 200 |
| 2 | 2026-01-05 | 80 |
| 4 | 2026-01-10 | 150 |

The same idea applies to arithmetic (`WHERE amount * 2 > 300` becomes `WHERE amount > 150` if overflow is excluded). A compatible collation and operator class may allow a prefix search for `LIKE 'ali%'`. A leading wildcard gives no fixed prefix.

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| Leading wildcard `LIKE '%foo'` | B+Tree sorts from the *start* of strings, so leading `%` provides no prefix to seek | For suffix matching, consider a PostgreSQL `pg_trgm` index. Prefix and full-text searches have different semantics |
| Mismatched types | `WHERE varchar_phone = 5551234` can prevent a string index lookup in MySQL. PostgreSQL normally rejects this comparison. | Match the column type with `'5551234'` |
| Indexing every column ("just in case") | Adds index maintenance on writes, bloats RAM buffer pool, causes B+Tree page splits | Index selectively based on actual `EXPLAIN ANALYZE` bottlenecks |
| Unindexed referencing columns | A parent deletion may require scanning the child table to check references. | Consider an index on child foreign keys, especially on large tables |

```sql
-- Arithmetic and function examples on indexed columns
-- 1. BAD:  WHERE user_id + 0 = 10        -> disables index on user_id
--    GOOD: WHERE user_id = 10
-- 2. BAD:  WHERE LOWER(email) = 'a@b.c'  -> disables plain index on (email)
--    GOOD: CREATE INDEX idx_email_lower ON users (LOWER(email));  -- expression index!
SELECT id, status FROM orders WHERE user_id = 20;
```

Result table:

| id | status |
| :--- | :--- |
| 3 | paid |

> [!WARNING]
> **PostgreSQL does NOT automatically create indexes on `FOREIGN KEY` columns** (unlike MySQL InnoDB, which creates one if missing). Leaving a child table's `user_id` foreign key unindexed can make `DELETE FROM users WHERE id = 10` scan the entire child `orders` table to verify integrity!

## Common mistakes

1. **Saying "indexes speed up all queries" without discussing write & memory trade-offs**: Additional indexes can increase write I/O (`INSERT`, non-HOT `UPDATE`, `DELETE`), increase WAL volume, and compete for precious RAM in the buffer pool.
2. **Putting range columns before equality columns in a composite index**: `(created_at, status)` lets the planner scan the entire date range and filter `status` late, whereas `(status, created_at)` jumps straight to the exact status slice!
3. **Wrapping indexed columns in functions (MySQL's `YEAR(dt) = 2026`, `LOWER(email) = ...`)**: Can prevent a plain B+Tree seek unless you rewrite as an explicit range or build a matching **functional / expression index**.
4. **Creating separate single-column indexes `(a)` and `(b)` instead of `(a, b)` when queries always filter `WHERE a = ? AND b = ?`**: Combining two single indexes requires expensive bitmap intersections or falls back to scanning one selective column only.
5. **Running `SELECT *` when an Index-Only Scan could satisfy the query**: Fetching unneeded columns forces extra random lookups back into heap/clustered pages.

## Go deeper

Look beneath basic B+Trees at two senior database realities:
1. **Random versus sequential keys**. UUIDv4 inserts can scatter writes across many leaves, increasing cache misses and page splits. Increasing integers and time-ordered UUIDv7 values tend to concentrate writes near the right edge, improving locality but potentially increasing contention. Page occupancy depends on the engine and workload.
2. **PostgreSQL MVCC & `Index-Only Scan` Visibility Map**: Why can't PostgreSQL always answer `SELECT user_id FROM orders WHERE user_id = 10` purely from the index? Because PostgreSQL's B+Tree leaves do **not** store MVCC transaction visibility (`xmin`/`xmax` live on the heap tuple)! To verify a row isn't uncommitted or deleted by a concurrent transaction, PostgreSQL must still check the heap page—*unless* the background **Visibility Map** bit proves all tuples on that heap page are visible to all transactions (kept updated by `VACUUM`)! An `Index-Only Scan` can therefore report nonzero `Heap Fetches` when pages are not marked all-visible.

## Interview questions

**Q:** How does a B+Tree index speed up SQL queries, and why is it preferred over a Hash index?
A B+Tree keeps keys sorted in balanced multi-way pages (typically 3–4 levels deep for tens of millions of rows) with doubly linked leaf nodes. It supports `O(log n)` equality lookups *plus* range queries (`<`, `>`, `BETWEEN`), prefix `LIKE 'abc%'`, and pre-sorted `ORDER BY` scans—whereas a Hash index supports equality (`=`) only.

**Q:** What is the difference between a clustered index and a non-clustered (secondary) index?
A **clustered index** organizes the actual table data rows physically inside the index leaf pages (only one per table, e.g., InnoDB's `PRIMARY KEY`). A **non-clustered index** stores sorted key copies alongside pointers (row ID or primary key) back to the full table row, requiring a second lookup unless the index covers all selected columns.

**Q:** What is a composite index, and how should you order its columns?
A composite index indexes multiple columns together `(a, b, c)` following the **leftmost prefix rule** (`a`, `(a, b)`, `(a, b, c)` can use the index cleanly). Order **high-selectivity equality (`=`) columns before range (`>`, `BETWEEN`) columns** (and `ORDER BY` columns appropriately) so the engine narrows to one contiguous slice.

**Q:** What does "selectivity" mean, and why might the database ignore an index you created?
**Selectivity** measures how small a fraction of rows a predicate matches (high selectivity = few matching rows, like `email`; low selectivity = many rows, like `is_active = true`). There is no fixed percentage cutoff. The planner compares expected costs using selectivity, clustering, coverage, page costs and other statistics.

**Q:** What makes a SQL predicate "SARGable", and what breaks it?
A predicate is **SARGable** when the indexed column appears bare on one side of an indexable comparison (`created_at >= '2026-01-01'`). Wrapping the column in functions (MySQL's `YEAR(created_at) = 2026`), arithmetic (`price + 10 > 50`), implicit type casts, or leading wildcards (`LIKE '%abc'`) can prevent a search on a plain B-tree.

**Q:** What is a covering index (Index-Only Scan), and what is the cost of adding indexes?
A covering index contains all columns referenced in a query (`SELECT`, `WHERE`, `ORDER BY`—often via `INCLUDE`), allowing the engine to satisfy the query entirely from the index without reading table heap pages. The cost of adding indexes is slower writes (`INSERT`/`UPDATE`/`DELETE`), higher disk/WAL usage, and less buffer-pool RAM for hot data.

## Practice

- Connect database indexing to large-scale systems in [Database Indexing](/system-design/databases/indexing).
- See how indexes prevent full scans in joins in [SQL Joins: Combining Data](/languages/sql/joins/inner-left-outer).
- Revisit window sort elimination in [SQL Window Functions](/languages/sql/window-functions/analytics-patterns).

## Key takeaways

- B+Tree indexes keep shallow, sorted, doubly linked leaf pages enabling `O(log n)` equality, range scans, and sorted `ORDER BY` without sorting.
- A clustered index stores rows in leaf order. Secondary B-trees store row locators and may also cover a query.
- Follow the **leftmost prefix** and **equality-before-range** rules for composite indexes, and keep predicates **SARGable** (`col >= ...` instead of `FUNC(col)`).
- Every index has maintenance costs and consumes buffer RAM—avoid low-selectivity indexes (or use partial indexes) and always inspect real queries with `EXPLAIN ANALYZE`.
