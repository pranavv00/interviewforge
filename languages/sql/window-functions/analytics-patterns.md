---
title: "SQL Window Functions"
description: "Use ROW_NUMBER, RANK, DENSE_RANK, LAG/LEAD, running totals, and window frame bounds without collapsing rows."
importance: "⭐ Must Know"
emoji: "windows"
difficulty: intermediate
---

**Window functions** compute rankings, running totals, moving averages, and row-to-row comparisons across related rows *without* collapsing those rows into one summary row like `GROUP BY` does. Almost every mid-level and senior SQL interview includes at least one window-function question—commonly *"top N per category"*, *"month-over-month delta"*, or *"7-day rolling average"*.

## In plain English

Think of `GROUP BY` like blending each fruit basket into a single smoothie: you lose the individual apples and oranges and keep only one cup per basket.

A **window function** leaves every single fruit on the table untouched and merely sticks a small Post-it note next to each item—for example, *"you are the #2 heaviest apple in the Apple basket"* or *"the previous day's sale was $40 less than yours."* Each row keeps its own columns *plus* insight from its surrounding window.

## How it works

### 1. `GROUP BY` vs Window Functions

```text
  GROUP BY (collapses rows into 1 summary row per group):
    [Alice, Eng, 140] + [Bob, Eng, 100]  ──>  [Eng, avg=120]

  Window OVER (...) (keeps all detail rows + adds window metric):
    [Alice, Eng, 140]  ──>  [Alice, Eng, 140, dept_avg=120, rank=1]
    [Bob,   Eng, 100]  ──>  [Bob,   Eng, 100, dept_avg=120, rank=2]
```

### 2. Anatomy of `OVER (...)`

```text
fn() OVER (
    PARTITION BY dept        -- 1. Optional: split rows into independent groups
    ORDER BY salary DESC     -- 2. Optional: sort rows inside each partition
    ROWS BETWEEN ...         -- 3. Optional: explicit sliding frame (ROWS vs RANGE!)
)
```

### 3. Essential window functions

| Function | Behavior on ties (`140, 140, 100`) | Common interview use |
| :--- | :--- | :--- |
| **`ROW_NUMBER()`** | `1, 2, 3` (strictly unique, arbitrary tie break unless `ORDER BY` is deterministic) | Deduplicating rows, pagination, strict top-1 per group |
| **`RANK()`** | `1, 1, 3` (leaves gaps after ties) | Leaderboard rankings matching sports standings |
| **`DENSE_RANK()`** | `1, 1, 2` (no gaps after ties) | **"Top 3 highest salaries per department"** (keeps all ties!) |
| **`LAG(col, 1)` / `LEAD(col, 1)`** | Reads previous / next row in partition | Day-over-day delta, session gaps, consecutive streaks |
| **`SUM` / `AVG` / `COUNT` `OVER (...)`** | Aggregates across the window frame | Running totals, moving averages, % of group total |

> [!NOTE]
> Window functions run **after `WHERE`, `GROUP BY`, and `HAVING`** (during the `SELECT` / `ORDER BY` phase). That is why you cannot write `WHERE ROW_NUMBER() OVER (...) = 1` directly—wrap the window query inside a CTE (`WITH ranked AS (...)`) and filter `WHERE rn = 1` in the outer query.

## Worked example

Trace how the SQL engine evaluates **two** window expressions over `emp_salaries`:

`(Alice, Eng, 140)`, `(Bob, Eng, 140)`, `(Cara, Eng, 100)`, `(Dan, HR, 90)`

Query:
```sql
WITH emp_salaries(name, dept, salary) AS (
    VALUES ('Alice', 'Eng', 140), ('Bob', 'Eng', 140),
           ('Cara', 'Eng', 100), ('Dan', 'HR', 90)
)
SELECT
    name, dept, salary,
    DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) AS dr,
    SUM(salary)  OVER (PARTITION BY dept ORDER BY salary DESC) AS default_range_sum
FROM emp_salaries;
```

| Step | Planner stage | Partition `Eng` (`140, 140, 100`) | Partition `HR` (`90`) | Key detail |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Partition and order | Alice and Bob (`140`, either order), then Cara (`100`). | Dan (`90`). | PostgreSQL can feed both windows from one ordered input. |
| 2 | `DENSE_RANK()` | Alice -> `1`, Bob -> `1` (tie!), Cara -> `2` (no gap). | Dan -> `1`. | Ties receive identical rank |
| 3 | `SUM(...) OVER (ORDER BY ...)` | Because no frame was specified, SQL defaults to **`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`**! | Dan -> `90`. | `RANGE` groups peers (`140` + `140`) together! |
| 4 | Emitted running sums | Alice -> **`280`**, Bob -> **`280`**, Cara -> `380`! | Dan -> `90`. | Use **`ROWS`** and a unique tie-breaker for row-by-row running totals (`140`, `280`, `380`)! |

Look at Step 3–4: defaulting to `RANGE` when `ORDER BY` is given inside `OVER` surprises even experienced engineers—tied sort keys receive the **combined** peer sum (`280` for both Alice and Bob!) with this ordering. For deterministic row-by-row sums, order the sum by `salary DESC, name` here and use `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`. Keep the ranking order on salary alone to preserve ties.

## Code

### 1. Reproducible schema: Top-N per group (`DENSE_RANK`) and `ROW_NUMBER`

Run this setup to compare `ROW_NUMBER`, `RANK`, and `DENSE_RANK` cleanly on ties and pick the top 2 salary tiers per department:

```sql
CREATE TABLE emp_salaries (
    id INT PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    dept VARCHAR(20) NOT NULL,
    salary INT NOT NULL
);

INSERT INTO emp_salaries (id, name, dept, salary) VALUES
    (1, 'Alice', 'Eng', 140),
    (2, 'Bob',   'Eng', 140),
    (3, 'Cara',  'Eng', 100),
    (4, 'Eli',   'Eng', 80),
    (5, 'Dan',   'HR',  90);

WITH ranked AS (
    SELECT
        name,
        dept,
        salary,
        ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary DESC, id ASC) AS rn,
        RANK()       OVER (PARTITION BY dept ORDER BY salary DESC) AS rnk,
        DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) AS drnk
    FROM emp_salaries
)
SELECT name, dept, salary, rn, rnk, drnk
FROM ranked
WHERE drnk <= 2
ORDER BY dept, salary DESC, name;
```

Result table:

| name | dept | salary | rn | rnk | drnk |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Alice | Eng | 140 | 1 | 1 | 1 |
| Bob | Eng | 140 | 2 | 1 | 1 |
| Cara | Eng | 100 | 3 | 3 | 2 |
| Dan | HR | 90 | 1 | 1 | 1 |

Notice how `rn` breaks the `140` tie deterministically using `, id ASC`, while `drnk <= 2` includes *both* top earners (`140`) plus the second-highest tier (`100`)!

### 2. Running totals (`ROWS`) and period-over-period growth (`LAG`)

Compare strict row-by-row running totals (`ROWS`) and compute day-over-day revenue change with `LAG`:

```sql
CREATE TABLE daily_sales (
    sale_date DATE PRIMARY KEY,
    revenue INT NOT NULL
);

INSERT INTO daily_sales (sale_date, revenue) VALUES
    ('2026-01-01', 100),
    ('2026-01-02', 150),
    ('2026-01-03', 120),
    ('2026-01-04', 200);

SELECT
    sale_date,
    revenue,
    SUM(revenue) OVER (
        ORDER BY sale_date
        ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ) AS running_total,
    ROUND(AVG(revenue) OVER (
        ORDER BY sale_date
        ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
    ), 1) AS two_day_moving_avg,
    revenue - LAG(revenue, 1) OVER (ORDER BY sale_date) AS delta_prev_day
FROM daily_sales
ORDER BY sale_date;
```

Result table:

| sale_date | revenue | running_total | two_day_moving_avg | delta_prev_day |
| :--- | :--- | :--- | :--- | :--- |
| 2026-01-01 | 100 | 100 | 100.0 | NULL |
| 2026-01-02 | 150 | 250 | 125.0 | 50 |
| 2026-01-03 | 120 | 370 | 135.0 | -30 |
| 2026-01-04 | 200 | 570 | 160.0 | 80 |

Passing a 3rd argument to `LAG(revenue, 1, 0)` substitutes `0` instead of `NULL` on the first day when convenient (though keeping `NULL` on day 1 avoids misleading `"100% growth"` reports!).

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| `LAST_VALUE(x) OVER (ORDER BY y)` default frame | Default frame stops at `CURRENT ROW`, so `LAST_VALUE` returns the *current* row (or peers) instead of the partition's true end! | Add `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` (or reverse sort with `FIRST_VALUE`) |
| Filtering a window function in `WHERE` | `WHERE ROW_NUMBER() OVER (...) = 1` fails compilation because window functions run *after* `WHERE` | Wrap in a CTE (`WITH w AS (...) SELECT ... WHERE rn = 1`) |
| `RANGE` vs `ROWS` on duplicate sort keys | `SUM(x) OVER (ORDER BY dt)` sums duplicate dates together (`RANGE` default!) | Always specify `ROWS BETWEEN ...` for row-count windows or strict running sums |
| Mixing `GROUP BY` and window functions | Window expressions run *after* `GROUP BY`, so they can only reference grouped columns or aggregates (e.g., `SUM(SUM(rev)) OVER (...)`) | Know that `SUM(rev)` inside `OVER` operates on the post-`GROUP BY` rows! |

```sql
-- Trap vs Fix for LAST_VALUE on emp_salaries:
SELECT
    name, dept, salary,
    LAST_VALUE(name) OVER (PARTITION BY dept ORDER BY salary ASC, id ASC) AS wrong_highest_name,
    LAST_VALUE(name) OVER (
        PARTITION BY dept ORDER BY salary ASC, id ASC
        ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
    ) AS true_highest_name
FROM emp_salaries
WHERE dept = 'Eng'
ORDER BY salary ASC, id ASC;
```

Result table (notice `wrong_highest_name` stops at each row's current frame instead of reading to the partition end!):

| name | dept | salary | wrong_highest_name | true_highest_name |
| :--- | :--- | :--- | :--- | :--- |
| Eli | Eng | 80 | Eli | Bob |
| Cara | Eng | 100 | Cara | Bob |
| Alice | Eng | 140 | Alice | Bob |
| Bob | Eng | 140 | Bob | Bob |

> [!WARNING]
> In PostgreSQL and SQLite, an ordered window defaults to `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, ending at the last peer. Here `id` makes each row its own peer group. With a full frame, Bob wins the salary tie because his ID sorts last.

## Common mistakes

1. **Attempting to filter `ROW_NUMBER()` inside `WHERE` or `HAVING`**: Standard SQL forbids window functions in `WHERE`/`HAVING` because windows evaluate during `SELECT`. Use a CTE or subquery (note: analytical engines like BigQuery, Snowflake, and DuckDB also support a non-ANSI `QUALIFY` clause as shorthand).
2. **Using `ROW_NUMBER()` without a unique tie-breaker in `ORDER BY`**: If two rows tie on `salary`, `ROW_NUMBER()` assigns `1` and `2` non-deterministically unless you add `, id ASC`.
3. **Confusing rank with distinct salary tier**. Both `RANK` and `DENSE_RANK` preserve ties. Only `RANK` leaves gaps. With ranks 1, 1, 3, filtering to rank ≤ 2 omits the second distinct salary. Use `DENSE_RANK` for tiers or `ROW_NUMBER` with a unique tie-breaker for a strict row limit.
4. **Assuming `SUM(amt) OVER (ORDER BY date)` advances row by row when dates repeat**: Default `RANGE` includes all peers sharing the same `date` at once; specify `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`.
5. **Assuming each window requires its own sort**. Compatible windows can share sorted input. Incompatible orders can add sorts, so inspect the plan. A named `WINDOW` clause helps keep definitions consistent.

## Go deeper

Look at how the query planner executes window functions—and when a composite index eliminates sorting completely:
- **Sort elimination**. An index on `(dept, salary DESC)` can feed `DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC)` in the required order. The optimizer may still prefer a scan and sort. Even with ordered input, some window functions need to buffer partition rows.
- **Logical `GROUP BY` + Window composition**: You *can* combine `GROUP BY` and window functions cleanly in one query because `GROUP BY` runs first! For example:
  ```sql
  SELECT dept, SUM(salary) AS dept_total,
         SUM(SUM(salary)) OVER () AS company_total
  FROM emp_salaries
  GROUP BY dept;
  ```
  Here `SUM(salary)` computes each department's grouped total, and `SUM(...) OVER ()` sums those grouped department totals across the whole company—saving an extra CTE!
- **Named `WINDOW` clause**: ANSI SQL lets you define `WINDOW w AS (PARTITION BY dept ORDER BY salary DESC)` once after `HAVING` and reuse `OVER w` across multiple columns cleanly.

## Interview questions

**Q:** What is the core difference between `GROUP BY` and a Window Function (`OVER`)?
`GROUP BY` collapses all rows sharing the same key into one single summary row per group. A window function computes an aggregate or ranking across related rows while keeping every individual input row intact in the output.

**Q:** Explain the exact difference between `ROW_NUMBER()`, `RANK()`, and `DENSE_RANK()` on values `[100, 100, 90]`.
`ROW_NUMBER()` assigns unique sequential integers `1, 2, 3`. `RANK()` assigns ties the same rank and skips the next number (`1, 1, 3`). `DENSE_RANK()` assigns ties the same rank with **no gaps** (`1, 1, 2`).

**Q:** Why can't you put `ROW_NUMBER() OVER (...) = 1` inside a `WHERE` clause?
SQL evaluates `WHERE` before `SELECT`, and window functions are evaluated during `SELECT` or `ORDER BY` (after `WHERE`, `GROUP BY`, and `HAVING`). Wrap the window query inside a CTE or subquery and filter in the outer `WHERE`.

**Q:** Why does `LAST_VALUE(x) OVER (PARTITION BY p ORDER BY k)` often return the wrong answer without an explicit frame clause?
In PostgreSQL and SQLite, when `ORDER BY` appears inside `OVER (...)` without a frame specification, SQL defaults to `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, which excludes rows after the current row's peer group. Add `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` to include the whole partition.

**Q:** What is the difference between `ROWS` and `RANGE` in a window frame?
`ROWS` counts exact physical row offsets relative to the current row (`1 PRECEDING`, `CURRENT ROW`), treating tied rows separately. `RANGE` groups logical peer rows sharing identical `ORDER BY` values together (and supports value offsets like `RANGE BETWEEN INTERVAL '7 days' PRECEDING AND CURRENT ROW` in modern PostgreSQL/SQL).

**Q:** How do you compute a 7-day rolling average in SQL when some calendar days might have zero rows?
First aggregate to one row per day. To include zero-sales days in the divisor, generate every date, left join daily totals, replace missing totals with `COALESCE(total, 0)` and average over `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`. Include six preceding dates for a full first window. To average only observed days, PostgreSQL supports `RANGE BETWEEN INTERVAL '6 days' PRECEDING AND CURRENT ROW` on a date key.

## Practice

- Contrast row-collapsing aggregation in [Aggregation: GROUP BY & HAVING](/languages/sql/aggregations/group-by-having).
- Learn how indexes speed up partitioned window sorts in [SQL Indexing & Performance](/languages/sql/indexing/types-and-optimization).
- Build date spines for rolling windows in [SQL Advanced: Recursive CTEs](/languages/sql/advanced/recursive-ctes).

## Key takeaways

- Window functions compute rankings, offsets (`LAG`/`LEAD`), and sliding aggregates across `PARTITION BY` / `ORDER BY` slices while keeping every input row.
- Filter window outputs in an outer query / CTE because `WHERE` runs before window calculation.
- Always know `ROW_NUMBER` (unique) vs `RANK` (gaps on ties) vs `DENSE_RANK` (no gaps), and include a deterministic tie-breaker for `ROW_NUMBER`.
- Specify `ROWS BETWEEN ...` explicitly when doing running totals or `LAST_VALUE` to override SQL's surprising `RANGE ... CURRENT ROW` default frame.
