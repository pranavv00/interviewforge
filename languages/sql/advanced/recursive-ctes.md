---
title: "SQL Advanced: Recursive CTEs"
description: "Write anchor-and-recursive CTEs for trees, BOM hierarchies, and date series while guarding against cycles."
difficulty: advanced
---

A **Recursive CTE** (Common Table Expression) is a temporary named query inside `WITH RECURSIVE` that references itself to traverse trees, graphs, org charts, bills of materials (BOM), or generated series of arbitrary depth. Senior SQL interviews use recursive CTEs to test whether you can navigate hierarchical data purely in SQL—and whether you remember to guard against infinite cycles.

## In plain English

Suppose you ask *"Find everyone in Alice's reporting chain—direct reports, their direct reports, all the way down to interns."* With a plain `SELF JOIN`, you can only go a fixed number of hops (`2` joins = depth 2, `3` joins = depth 3)—which breaks the moment a team adds a 4th or 7th management layer!

A **Recursive CTE** solves this iteratively like ripples on a pond:
1. Drop the stone (**Anchor query**): start at `Alice` (level 1).
2. Spread outward wave by wave (**Recursive query**): find everyone whose `manager_id` is in the *previous wave*, label them `level + 1`, and repeat.
3. Stop automatically the moment a wave finds **zero** new employees.

## How it works

### 1. Required anatomy of `WITH RECURSIVE`

The usual recursive CTE has **two** `SELECT` branches joined by `UNION ALL` (or `UNION` for full-row deduplication where supported):

```text
WITH RECURSIVE cte_name (col1, col2, ...) AS (
    -- 1. Anchor member (non-recursive base case; runs ONCE)
    SELECT ...
    UNION ALL
    -- 2. Recursive member (references cte_name; runs repeatedly)
    SELECT ... FROM base_table JOIN cte_name ON ...
)
SELECT * FROM cte_name;
```

SQL Server uses `WITH` without `RECURSIVE`. PostgreSQL and MySQL require `WITH RECURSIVE` for recursion. SQLite accepts either spelling.

### 2. How the query planner executes it (Working Table loop!)

PostgreSQL evaluates this recursive CTE iteratively with a working table. Other engines may use a queue or a different traversal order. Use an outer `ORDER BY` for predictable output.

```text
  Step 0: Run Anchor ──> put rows in Output Table AND Working Table
                                │
             ┌──────────────────▼──────────────────┐
             │  While Working Table is NOT empty:  │
             │   1. Run Recursive query reading    │
             │      ONLY current Working Table     │
             │   2. Append matches to Output Table │
             │   3. Replace Working Table with     │
             │      only the newly matched rows    │
             └──────────────────┬──────────────────┘
                                │ (Working Table empty)
                                ▼
                     Return Output Table
```

Notice why the recursive branch only ever reads **newly discovered rows from the immediately preceding step** (the Working Table), *not* the whole accumulated Output Table—otherwise level 1 would be re-joined endlessly forever!

> [!WARNING]
> If an unguarded `UNION ALL` traversal reaches a cycle (`A manages B` and `B manages A`), the Working Table never empties! Always guard graphs with a depth limit (`WHERE depth < 20`), visited path array (`NOT id = ANY(path)` in PostgreSQL), or `CYCLE` clause (ANSI SQL / PostgreSQL 14+)—and note MySQL defaults `cte_max_recursion_depth = 1000` while SQL Server defaults `MAXRECURSION 100`.

## Worked example

Trace PostgreSQL's **Working Table** and **Output Table** wave by wave on an `employees` org chart:

`(1, 'Alice', mgr=NULL)`, `(2, 'Bob', mgr=1)`, `(3, 'Cara', mgr=1)`, `(4, 'Dan', mgr=2)`

```sql
WITH RECURSIVE employees(id, name, manager_id) AS (
    VALUES (1, 'Alice', NULL), (2, 'Bob', 1), (3, 'Cara', 1), (4, 'Dan', 2)
), org AS (
    SELECT id, name, 1 AS lvl FROM employees WHERE manager_id IS NULL
    UNION ALL
    SELECT e.id, e.name, o.lvl + 1
    FROM employees e
    JOIN org o ON e.manager_id = o.id
)
SELECT * FROM org ORDER BY lvl, id;
```

| Wave | Action | Working Table (input to next step) | Newly matched rows | Accumulated Output Table |
| :--- | :--- | :--- | :--- | :--- |
| 0 | Run Anchor (`manager_id IS NULL`) | `[(1, 'Alice', 1)]` | `(1, 'Alice', 1)` | `[(1, 'Alice', 1)]` |
| 1 | Join `employees` to Working `[(1)]` | `[(2, 'Bob', 2), (3, 'Cara', 2)]` | `(2, 'Bob', 2)`, `(3, 'Cara', 2)` | `[(1,Alice,1), (2,Bob,2), (3,Cara,2)]` |
| 2 | Join `employees` to Working `[(2), (3)]` | `[(4, 'Dan', 3)]` | `(4, 'Dan', 3)` | `[(1,Alice,1), (2,Bob,2), (3,Cara,2), (4,Dan,3)]` |
| 3 | Join `employees` to Working `[(4)]` | **`[]` (empty!)** | `0 rows` | Stops loop and returns 4 rows! |

Look how clean that execution model is: each employee row is discovered once in level-order (BFS), and when Dan has no reports in Wave 3, the empty Working Table terminates execution cleanly.

## Code

### 1. Reproducible schema: Hierarchy path + cycle protection

Run this setup (using PostgreSQL/SQLite compatible string path tracking so cycle protection works across engines!) to build a full reporting path and defend against circular manager bugs:

```sql
CREATE TABLE employees (
    id INT PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    manager_id INT NULL
);

INSERT INTO employees (id, name, manager_id) VALUES
    (1, 'Alice', NULL),
    (2, 'Bob',   1),
    (3, 'Cara',  1),
    (4, 'Dan',   2),
    (5, 'Eve',   4);

WITH RECURSIVE org_tree AS (
    -- Anchor: start at top-level executive
    SELECT
        id,
        name,
        1 AS depth,
        CAST(name AS TEXT) AS path,
        '|' || CAST(id AS VARCHAR(20)) || '|' AS visited_ids
    FROM employees
    WHERE manager_id IS NULL

    UNION ALL

    -- Recursive: join children whose id is NOT already in visited_ids (cycle guard!)
    SELECT
        e.id,
        e.name,
        t.depth + 1,
        t.path || ' -> ' || e.name,
        t.visited_ids || CAST(e.id AS VARCHAR(20)) || '|'
    FROM employees e
    JOIN org_tree t ON e.manager_id = t.id
    WHERE t.depth < 10
      AND t.visited_ids NOT LIKE '%|' || CAST(e.id AS VARCHAR(20)) || '|%'
)
SELECT id, name, depth, path
FROM org_tree
ORDER BY depth, id;
```

Result table:

| id | name | depth | path |
| :--- | :--- | :--- | :--- |
| 1 | Alice | 1 | Alice |
| 2 | Bob | 2 | Alice -> Bob |
| 3 | Cara | 2 | Alice -> Cara |
| 4 | Dan | 3 | Alice -> Bob -> Dan |
| 5 | Eve | 4 | Alice -> Bob -> Dan -> Eve |

The `|1|` delimiters prevent accidental matches with `12`, and `t.depth < 10` caps the output at ten levels. In this single-manager schema a cycle cannot be reached from a root with a null manager. The path guard matters when starting from an arbitrary employee or traversing general graphs.

### 2. Generating a continuous date spine for sparse time-series reports

This example uses PostgreSQL date arithmetic. In SQLite, replace both `DATE '...'` literals with ISO date strings and use `date(dt, '+1 day')` for the increment.

When a `signups` table has zero rows on certain dates, `GROUP BY signup_date` skips those days completely—a recursive CTE generates the missing dates so `LEFT JOIN` fills `0` cleanly!

```sql
CREATE TABLE signups (
    signup_date DATE NOT NULL,
    user_id INT PRIMARY KEY
);

INSERT INTO signups (signup_date, user_id) VALUES
    ('2026-02-01', 101),
    ('2026-02-01', 102),
    ('2026-02-03', 103);

WITH RECURSIVE dates(dt) AS (
    SELECT DATE '2026-02-01'
    UNION ALL
    SELECT CAST(dt + INTERVAL '1 day' AS DATE) -- SQLite: DATE(dt, '+1 day'); MySQL: DATE_ADD(dt, INTERVAL 1 DAY)
    FROM dates
    WHERE dt < DATE '2026-02-04'
)
SELECT
    d.dt AS signup_date,
    COUNT(s.user_id) AS new_users
FROM dates d
LEFT JOIN signups s ON d.dt = s.signup_date
GROUP BY d.dt
ORDER BY d.dt;
```

Result table:

| signup_date | new_users |
| :--- | :--- |
| 2026-02-01 | 2 |
| 2026-02-02 | 0 |
| 2026-02-03 | 1 |
| 2026-02-04 | 0 |

Notice `COUNT(s.user_id)` (not `COUNT(*)`!): on `2026-02-02` and `2026-02-04`, the `LEFT JOIN` produces 1 `NULL`-padded row, so `COUNT(s.user_id)` returns `0` accurately while `COUNT(*)` would mistakenly return `1`!

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| Infinite recursion from a cycle | `A -> B -> A` loops until server `MAXRECURSION` or `cte_max_recursion_depth` aborts the query | Track visited path (`NOT id = ANY(path)`) and cap `depth < max_depth` |
| Recursive string width | MySQL infers width from the anchor. SQL Server requires matching types and lengths. | Use a sufficiently wide `CHAR(n)` cast in MySQL, or cast both terms to the same `varchar(n)` in SQL Server |
| `UNION` vs `UNION ALL` | `UNION` deduplicates full rows. `UNION ALL` may enumerate exponentially many paths in a DAG. | For unique reachable nodes, project just the node ID with `UNION` where supported |
| Aggregates or outer joins in recursion | Restrictions vary. PostgreSQL forbids a recursive reference on the nullable side of an outer join. | Keep the recursive branch simple and aggregate afterward |

```sql
-- PostgreSQL and SQLite both support TEXT for a growing path.
WITH RECURSIVE paths(path, depth) AS (
    SELECT CAST('Alice' AS TEXT), 1
    UNION ALL
    SELECT path || ' -> Bob', depth + 1 FROM paths WHERE depth < 2
)
SELECT path FROM paths ORDER BY depth;
```

Result table:

| path |
| :--- |
| Alice |
| Alice -> Bob |

> [!TIP]
> With one start at the root, `UNION ALL` visits every node in a tree once. On graphs, `UNION` only discards identical rows. A changing depth or path can keep repeated visits distinct.

## Common mistakes

1. **Forgetting cycle protection on user-edited parent pointers**: Production org charts and folder trees inevitably develop accidental `A -> B -> A` cycles from concurrent updates or bugs; without path checking or a depth cap, a reachable cycle can exhaust resources or hit an engine limit.
2. **Joining the wrong direction (`ON e.id = t.manager_id` vs `ON e.manager_id = t.id`)**: Swapping the join condition walks **upward** to ancestors instead of **downward** to subordinates—always verify one step on paper!
3. **Using `COUNT(*)` instead of `COUNT(child.id)` when `LEFT JOIN`ing onto a generated date spine**: Counts `NULL`-padded missing days as `1` instead of `0`.
4. **Ignoring path types**. Match the anchor and recursive types. For PostgreSQL concatenation, use `text` in the anchor. In MySQL, allow enough width for the longest path.
5. **Filtering the anchor too late in the outer `WHERE` instead of inside the anchor**: Starting the anchor at *all* rows (`SELECT id, id AS root_id`) generates an `O(N * depth)` transitive closure across the whole table—filter the starting root (`WHERE id = 1` or `WHERE manager_id IS NULL`) directly inside the anchor whenever querying a subtree!

## Go deeper

Look at two senior-level performance patterns for hierarchies in relational databases:
1. **PostgreSQL `SEARCH` and `CYCLE` clauses (SQL:1999 / PostgreSQL 14+)**: Instead of hand-rolling string paths and delimiter checks, modern standard SQL supports declarative graph controls directly on the recursive CTE:
   ```sql
   WITH RECURSIVE org(id, name) AS (
       SELECT id, name FROM employees WHERE manager_id IS NULL
       UNION ALL
       SELECT e.id, e.name FROM employees e JOIN org o ON e.manager_id = o.id
   )
   SEARCH DEPTH FIRST BY id SET ordercol
   CYCLE id SET is_cycle USING path
   SELECT * FROM org WHERE NOT is_cycle ORDER BY ordercol;
   ```
   `SEARCH DEPTH FIRST` creates a sort key. The outer `ORDER BY ordercol` uses it to display depth-first order, and `CYCLE` automatically tracks the visited key tuple and stops traversing any cyclic branch!
2. **Read-heavy hierarchies**. Traversal cost depends on depth, branching, indexing and the chosen plan. If repeated ancestor queries are expensive, consider these alternatives.
   - **Materialized Path** (`path = '/1/4/19/'` indexed with B-Tree `LIKE '/1/4/%'` or `ltree` GiST in PostgreSQL) -> ancestor & subtree checks run in a prefix range scan with a compatible index and collation.
   - **Closure Table** (`ancestor_id, descendant_id, depth`) -> `O(log n)` B-tree probes for a single ancestor/descendant pair among `n` stored pairs at the cost of maintaining transitive rows on subtree moves.

## Interview questions

**Q:** What are the two required parts of a Recursive CTE, and how are they combined?
A recursive CTE requires an **anchor member** (the non-recursive base query executed once) and a **recursive member** (which references the CTE itself and joins onto new data), combined with `UNION ALL` (or `UNION` when deduplicating graphs).

**Q:** How does the SQL engine know when to stop executing a recursive CTE?
At each step, the recursive member queries only the rows produced by the **immediately preceding step** (the Working Table). When an iteration produces zero new rows, the Working Table is empty and execution terminates automatically.

**Q:** When should you use `UNION` instead of `UNION ALL` in a recursive CTE?
Use `UNION ALL` on trees (no cycles or multiple paths to the same node) to avoid unnecessary duplicate-removal sorting/hashing. Use `UNION` when traversing general graphs/DAGs where multiple paths reach the same node—remembering that `UNION` stops only when the exact entire row matches, so exclude changing columns like `depth` or `path` if you want per-node deduplication!

**Q:** What happens if a table has a cycle (`A -> B -> A`), and how do you guard against it?
A reachable cycle under unguarded `UNION ALL` can run until stopped by a limit or failure (`MAXRECURSION` in SQL Server, `cte_max_recursion_depth` in MySQL, or memory/statement timeout in PostgreSQL). Guard against it by recording visited node IDs in a path array/string and filtering `NOT node_id = ANY(path)`, adding a `WHERE depth < max_limit` bound, or using PostgreSQL's `CYCLE` clause.

**Q:** What is a non-hierarchical practical use case for a recursive CTE?
Generating a sequential **number or calendar date spine** (`1..100` or every day in a quarter) so `LEFT JOIN` reports show `0` for dates with zero transactions—or calculating compound running balances / iterative state transitions when window functions cannot depend on prior computed outputs.

**Q:** When would you replace a recursive CTE with a Materialized Path or Closure Table in production?
When subtree or ancestor checks sit on ultra-high-QPS read paths or very deep/wide graphs where running multi-wave joins on every request hurts p99 latency. Materialized paths (`'/1/4/19/'`) and closure tables trade extra write maintenance for single-index-lookup reads.

## Practice

- Review pre-aggregation joins used with date spines in [SQL Joins: Combining Data](/languages/sql/joins/inner-left-outer).
- Connect graph traversal logic to algorithms in [Graph BFS & DFS](/dsa/graphs/bfs-dfs) and [Cycle Detection](/dsa/graphs/cycle-detection).
- Combine generated date series with rolling metrics in [SQL Window Functions](/languages/sql/window-functions/analytics-patterns).

## Key takeaways

- A recursive CTE runs **Anchor (`UNION ALL`) Recursive** iteratively via a Working Table holding only the previous wave's rows until empty.
- Always guard against circular data with a visited-path check (`NOT id = ANY(path)` / `CYCLE`) and a `depth` ceiling.
- Use `UNION ALL` for strict trees, `UNION` (without changing `depth`/`path` columns) to deduplicate graph visits, and cast string path columns in the anchor.
- Recursive CTEs are ideal for ad-hoc trees, BOM hierarchies, and missing-date spines; switch to Materialized Path or Closure Tables on high-QPS subtree reads.
