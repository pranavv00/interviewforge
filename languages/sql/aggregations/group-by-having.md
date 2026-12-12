---
title: "Aggregation: GROUP BY & HAVING"
description: "Group rows with GROUP BY, filter groups with HAVING vs WHERE, handle NULLs in aggregates, and spot grouping bugs."
importance: "⭐ Must Know"
emoji: "aggregations"
difficulty: beginner
---

`GROUP BY` and aggregate functions (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`) collapse many detail rows into summary metrics per category, cohort, or day. Nearly every analytics SQL interview tests **WHERE vs HAVING**, how aggregates handle `NULL` (`COUNT(*)` vs `COUNT(col)`), and the rules around non-aggregated `SELECT` columns.

## In plain English

Imagine sorting a deck of sales receipts into separate piles by department (`Engineering`, `Sales`, `Support`), then writing a single summary index card for each pile:

- **`WHERE`** decides which individual receipts even make it onto the sorting table (for example, throwing away voided receipts *before* sorting into piles).
- **`GROUP BY`** sorts the surviving receipts into piles—one pile per unique department (plus a separate pile for receipts whose department is blank `NULL`!).
- **Aggregate functions** summarize each pile into one number (`COUNT`, `SUM`, `AVG`).
- **`HAVING`** checks the finished summary cards and throws away whole piles whose summary fails a rule (such as *"only keep departments with total sales > $10,000"*).

## How it works

### 1. `WHERE` vs `HAVING` at a glance

| Aspect | `WHERE` | `HAVING` |
| :--- | :--- | :--- |
| Runs when? | **Before** `GROUP BY` (step 2) | **After** `GROUP BY` (step 4) |
| Operates on | Individual raw rows | Collapsed groups |
| Can use `SUM()`, `COUNT()`, `AVG()`? | **No** (syntax error) | **Yes** |
| Index impact | Can skip irrelevant rows early via B-Tree index! | Group-key predicates may be pushed below aggregation |

```text
  Raw rows ─> [ WHERE ] ─> [ GROUP BY buckets ] ─> [ HAVING ]
              (row filter;  (1 row/group; NULLs     (drops summary
               uses index)   share 1 group)          groups only)
```

### 2. How `NULL` behaves in `GROUP BY` and aggregates

- **`GROUP BY` treats all `NULL`s as equal**: Unlike `WHERE NULL = NULL` (`UNKNOWN`), `GROUP BY dept` places *every* row with `dept IS NULL` into **one single `NULL` group**!
- **`COUNT(*)` vs `COUNT(col)`**: `COUNT(*)` counts **all rows** (including rows where columns are `NULL`). `COUNT(col)`, `SUM(col)`, `AVG(col)`, `MIN(col)`, and `MAX(col)` **ignore `NULL` values completely**!
- **All `NULL` inputs**: `COUNT(col)` returns `0` if every value in a group is `NULL`—whereas `SUM(col)`, `AVG(col)`, `MIN(col)`, and `MAX(col)` return **`NULL`** (not `0`!) if a group has zero non-null values (use `COALESCE(SUM(col), 0)` when you want `0`).

> [!TIP]
> You *can* put a plain non-aggregate column condition like `HAVING dept = 'Eng'` in `HAVING` and it technically runs—**don't do it!** Filtering `'Eng'` in `WHERE` drops non-matching rows *before* grouping and allows indexes to prune rows immediately.

## Worked example

Trace how the SQL engine evaluates `WHERE`, `GROUP BY`, `AVG(bonus)`, `COUNT(*)`, `COUNT(bonus)`, and `HAVING` on 5 employee rows:

| id | dept | salary | bonus |
| :--- | :--- | :--- | :--- |
| 1 | Eng | 100 | 20 |
| 2 | Eng | 120 | `NULL` |
| 3 | Eng | 80 | 10 |
| 4 | HR | 90 | `NULL` |
| 5 | Sales | 70 | 5 |

Run the `staff_pay` setup in the Code section below before this query.
```sql
SELECT dept, COUNT(*) AS rows_in_dept, COUNT(bonus) AS bonus_count, AVG(bonus) AS avg_bonus
FROM staff_pay
WHERE salary >= 80
GROUP BY dept
HAVING COUNT(*) >= 2;
```

| Step | Clause | Engine state / Calculation |
| :--- | :--- | :--- |
| 1 | `FROM staff_pay` | Reads 5 rows (`id` 1–5). |
| 2 | `WHERE salary >= 80` | Drops row `5` (`Sales`, salary `70`). 4 rows survive (`1, 2, 3, 4`). |
| 3 | `GROUP BY dept` | Forms 2 buckets: `Eng` (`1, 2, 3`) and `HR` (`4`). |
| 4 | `HAVING COUNT(*) >= 2` | `Eng` has 3 rows (`>= 2` -> keep); `HR` has 1 row (`< 2` -> drop!). |
| 5 | `SELECT` aggregates on `Eng` | `COUNT(*) = 3`; `COUNT(bonus) = 2` (ignores `NULL` on row 2!); `AVG(bonus) = (20 + 10) / 2 = 15` (divides by **2**, *not* 3!). |

Look closely at `AVG(bonus)`: because row 2 has `bonus = NULL`, SQL divides `30 / 2 = 15`, **not** `30 / 3 = 10`! If missing bonuses truly mean `$0` rather than unknown, write `AVG(COALESCE(bonus, 0))`!

## Code

### 1. Reproducible schema: `WHERE` vs `HAVING` and `NULL` aggregate behavior

Verify `COUNT(*)` vs `COUNT(bonus)`, `AVG` skipping `NULL`, and `COALESCE` on a clean dataset:

```sql
CREATE TABLE staff_pay (
    id INT PRIMARY KEY,
    dept VARCHAR(30) NOT NULL,
    salary INT NOT NULL,
    bonus INT NULL
);

INSERT INTO staff_pay (id, dept, salary, bonus) VALUES
    (1, 'Eng', 100, 20),
    (2, 'Eng', 120, NULL),
    (3, 'Eng', 80, 10),
    (4, 'HR', 90, NULL),
    (5, 'Sales', 70, 5);

SELECT
    dept,
    COUNT(*) AS total_staff,
    COUNT(bonus) AS paid_bonuses,
    AVG(bonus) AS avg_of_paid_bonuses,
    ROUND(AVG(COALESCE(bonus, 0)), 2) AS avg_treating_null_as_zero
FROM staff_pay
WHERE salary >= 80
GROUP BY dept
HAVING COUNT(*) >= 2
ORDER BY dept;
```

Result table:

| dept | total_staff | paid_bonuses | avg_of_paid_bonuses | avg_treating_null_as_zero |
| :--- | :--- | :--- | :--- | :--- |
| Eng | 3 | 2 | 15.0 | 10.00 |

*(Note: display precision for unrounded `AVG` varies by dialect—PostgreSQL prints `15.0000...`, while SQLite prints `15.0`; `ROUND(AVG(...), 2)` rounds numerically but does not guarantee trailing zeros.)*

### 2. Conditional aggregation (`COUNT` / `SUM` with `CASE WHEN` or `FILTER`)

Instead of running three separate queries or awkward self-joins, compute multiple conditional metrics in **one single table scan** using `CASE WHEN`:

```sql
SELECT
    dept,
    COUNT(*) AS headcount,
    SUM(CASE WHEN bonus IS NOT NULL THEN 1 ELSE 0 END) AS got_bonus,
    SUM(CASE WHEN salary >= 100 THEN salary ELSE 0 END) AS senior_payroll
FROM staff_pay
GROUP BY dept
ORDER BY dept;
```

Result table:

| dept | headcount | got_bonus | senior_payroll |
| :--- | :--- | :--- | :--- |
| Eng | 3 | 2 | 220 |
| HR | 1 | 0 | 0 |
| Sales | 1 | 1 | 0 |

Notice PostgreSQL and SQLite also support the cleaner ANSI syntax `COUNT(*) FILTER (WHERE bonus IS NOT NULL)` alongside standard `CASE WHEN`.

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| Selecting ungrouped columns | `SELECT id, dept, MAX(salary) FROM staff_pay GROUP BY dept` fails in strict SQL (or picks an arbitrary `id` in permissive MySQL modes!) | Only select columns in `GROUP BY` or wrapped in aggregates (or use [Window Functions](/languages/sql/window-functions/analytics-patterns)!) |
| `GROUP BY` on zero matching rows | `SELECT COUNT(*) FROM t WHERE 1 = 0` returns `1 row` (`0`); **adding `GROUP BY dept`** returns **`0 rows`**! | Remember ungrouped aggregates always emit 1 row; `GROUP BY` emits 0 rows if input is empty |
| Integer division in ratios | In PostgreSQL or SQL Server, `COUNT(bonus) / COUNT(*)` truncates 2 / 3 to 0. Empty inputs can cause division by zero. | Use `1.0 * COUNT(bonus) / NULLIF(COUNT(*), 0)` |
| `COUNT(DISTINCT col)` memory/speed | Computing distinct counts across multi-million-row partitions cannot simply sum partial counts | Pre-aggregate or use approximate HyperLogLog when exactness isn't required |

```sql
-- Subtle empty-input difference:
-- Query 1 (no GROUP BY): ALWAYS returns 1 row (count = 0, sum = NULL)
SELECT COUNT(*) AS n, SUM(salary) AS total FROM staff_pay WHERE salary > 9999;

-- Query 2 (with GROUP BY): returns 0 rows when no rows match WHERE!
SELECT dept, COUNT(*) AS n FROM staff_pay WHERE salary > 9999 GROUP BY dept;
```

Result tables:

Query 1:

| n | total |
| :--- | :--- |
| 0 | NULL |

Query 2:

| dept | n |
| :--- | :--- |
| *(empty)* | *(0 rows)* |

> [!WARNING]
> Select grouped columns and aggregates, or expressions built from them. Some engines also allow functionally dependent columns. With MySQL's `ONLY_FULL_GROUP_BY` disabled, ungrouped values may come from an arbitrary row.

## Common mistakes

1. **Using `WHERE` with `SUM(...)` or `COUNT(...)`**: Triggers a syntax error because `WHERE` executes before groups exist. Move aggregate conditions to `HAVING`, and keep row-level conditions in `WHERE`.
2. **Putting row filters in `HAVING`** can cause unnecessary aggregation if the optimizer cannot push them down. Put row predicates in `WHERE`.
3. **Forgetting `AVG(col)` ignores `NULL`s**: Computing average bonus across employees drops employees with `NULL` bonus from *both* numerator and denominator. Wrap with `COALESCE(col, 0)` when `NULL` means zero.
4. **Using `GROUP BY` when you actually want row-level details alongside group totals**: `GROUP BY` collapses rows; to show each employee *alongside* their department average, use a [window function](/languages/sql/window-functions/analytics-patterns) (`AVG(salary) OVER (PARTITION BY dept)`).
5. **Forgetting `HAVING` can reference aggregates not listed in `SELECT`**: You *don't* have to put `COUNT(*)` in `SELECT` just to filter on `HAVING COUNT(*) > 5`.

## Go deeper

How does a database engine execute `GROUP BY` physically under the hood? Look at `EXPLAIN` plans in PostgreSQL. Two common plans illustrate two main strategies:
1. **HashAggregate**: Builds an in-memory hash table keyed by the `GROUP BY` columns, updating running aggregate accumulators (`count`, `sum`) on the fly in expected `O(n)` time. Fast when the number of distinct groups fits the hash memory budget (if groups exceed memory, it spills hash partitions to temporary disk files).
2. **GroupAggregate (Sort + Stream)**: Sorts the input rows by the `GROUP BY` columns (or reads an **already-sorted B-Tree index** on those exact columns!), then streams sequentially emitting each group as soon as the key changes—using constant aggregate state for simple `COUNT` or `SUM`, excluding sorting!

That explains why `GROUP BY` output order is **not guaranteed** across engines: `HashAggregate` returns groups in hash-bucket order, whereas older MySQL engines implicitly sorted during `GROUP BY` (removed in MySQL 8!). Always include an explicit `ORDER BY` whenever result order matters.

## Interview questions

**Q:** What is the difference between `WHERE` and `HAVING`?
`WHERE` filters individual rows **before** `GROUP BY` runs and cannot directly reference same-level aggregate functions (`SUM`, `COUNT`). `HAVING` filters grouped rows **after** `GROUP BY` and aggregates have been computed. Row-level predicates belong in `WHERE` so indexes can prune rows early.

**Q:** What is the difference between `COUNT(*)`, `COUNT(1)`, and `COUNT(column_name)`?
`COUNT(*)` and `COUNT(1)` both count all rows in the group—including rows containing `NULL`s—though execution costs can vary (`COUNT(*)` is standard and clearer). `COUNT(column_name)` counts only rows where `column_name IS NOT NULL`.

**Q:** How does `AVG(col)` treat `NULL` values, and when does that cause bugs?
`AVG(col)` ignores `NULL` rows completely in both sum and divisor (`SUM(col) / COUNT(col)`). If `NULL` represents "missing/zero" (like `0` purchases for inactive users) rather than "not applicable", `AVG` can overestimate a positive mean unless you write `AVG(COALESCE(col, 0))`.

**Q:** How does `GROUP BY` handle `NULL` values in the grouping column?
Even though `NULL = NULL` is `UNKNOWN` in `WHERE`, `GROUP BY` considers all `NULL` values to be in the **same single group**, producing one summary row for `NULL`.

**Q:** Why does `SELECT name, dept, MAX(salary) FROM employees GROUP BY dept` fail in standard SQL?
Because `name` is neither in the `GROUP BY` clause nor aggregated, leaving ambiguity over which employee's `name` represents the department group. Either group by `(dept, name)` (which changes granularity), wrap `name` in an aggregate, or use `ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary DESC)` to return the top earner's row cleanly.

**Q:** When does `SELECT COUNT(*) FROM t` return 1 row vs 0 rows?
Without `GROUP BY`, `SELECT COUNT(*) FROM t WHERE ...` **always** returns exactly 1 row (`0` if empty). Adding `GROUP BY col` returns 1 row per existing group—so an empty filtered set returns **0 rows**!

## Practice

- Review SQL's full clause order in [SQL Syntax: DDL vs DML](/languages/sql/basics/syntax-dml-ddl).
- Keep detail rows while computing group metrics in [SQL Window Functions](/languages/sql/window-functions/analytics-patterns).
- Learn why pre-aggregation prevents join blowups in [SQL Joins: Combining Data](/languages/sql/joins/inner-left-outer).

## Key takeaways

- `WHERE` filters individual rows before grouping; `HAVING` filters groups after aggregation.
- `COUNT(*)` counts every row, whereas `COUNT(col)`, `SUM`, `AVG`, `MIN`, and `MAX` ignore `NULL`s (`SUM`/`AVG` return `NULL` when all values are `NULL`).
- Every non-aggregated column in `SELECT` must be functionally dependent on or listed inside `GROUP BY`—otherwise use window functions (`OVER (...)`).
- Use `CASE WHEN` / `FILTER` inside aggregates for multi-metric pivots in one pass, and always add `ORDER BY` rather than relying on `GROUP BY` ordering.
