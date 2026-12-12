---
title: "SQL Subqueries: Correlated vs Non-Correlated"
description: "Compare correlated vs non-correlated subqueries, EXISTS vs IN performance, LATERAL joins, and the NOT IN NULL trap."
difficulty: intermediate
---

A **subquery** nests one `SELECT` inside another query (`WHERE`, `FROM`, `SELECT`, or `HAVING`) to express multi-step filtering or derived tables cleanly. Interviewers test subqueries heavily on two questions: **correlated vs non-correlated execution**, and the infamous **`NOT IN` with `NULL`** trap that silently breaks queries in production.

## In plain English

Suppose you ask two questions about employee salaries:

1. **Non-correlated**: *"Who earns more than the **company-wide** average?"* You compute the company average **once** (`$95,000`), write it on a sticky note, and check every employee against `$95,000`. The inner step doesn't care which employee you are currently reading.
2. **Correlated**: *"Who earns more than **their own department's** average?"* Every time you inspect an employee (`Alice` in `Eng`, then `Bob` in `Sales`), the inner question depends on *that employee's* `dept_id`—conceptually running like a nested loop unless the planner rewrites it into a join.

## How it works

### Non-correlated vs Correlated vs CTE / Join

| Type | References outer columns? | Conceptual evaluation | Typical rewrite / Alternative |
| :--- | :--- | :--- | :--- |
| **Non-correlated** | No | Independent query can run once; yields scalar, list, or derived table | CTE (`WITH ...`) or `CROSS JOIN` scalar |
| **Correlated** | **Yes** (`e2.dept = e1.dept`) | Evaluated logically once per candidate outer row (or **de-correlated** into a Hash/Semi-Join by modern planners) | `JOIN` to pre-aggregated CTE, Window function, or `LATERAL` join |

```text
  Non-correlated:
    [Inner Query] ─(runs once)─> fixed value ─> [Outer Query]

  Correlated:
    Outer row e1 ─> [Inner Query using e1.dept]
          ▲                     │
          └─── repeat per row (or planner un-nests to Hash Join)
```

### `EXISTS` vs `IN` vs `JOIN`

- **`IN (subquery)`**: Compares a value against a list returned by the subquery. Beware `NOT IN` when **any `NULL`** can appear!
- **`EXISTS (SELECT 1 ... WHERE ...)`**: Returns `TRUE` the instant the inner query finds **at least one** matching row (short-circuiting **semi-join**), and handles `NULL`s safely in `NOT EXISTS`.
- **Window functions vs Correlated aggregates**: For *"earns above department average"*, `AVG(salary) OVER (PARTITION BY dept_id)` computes an average per partition, possibly after sorting, instead of re-aggregating per row!

> [!WARNING]
> **The `NOT IN` + `NULL` trap**: If `SELECT manager_id FROM staff` returns `(1, 2, NULL)`, then `WHERE id NOT IN (1, 2, NULL)` evaluates `id != 1 AND id != 2 AND id != NULL`. Since `id != NULL` is **`UNKNOWN`**, the entire `AND` expression can **never** be `TRUE`—returning **0 rows for the entire query**! Always prefer `NOT EXISTS` (or filter `WHERE manager_id IS NOT NULL` inside `NOT IN`).

## Worked example

Trace how the query planner handles **correlated `EXISTS`** vs **dangerous `NOT IN`** on small sample tables:

`departments`: `(1, 'Eng'), (2, 'HR')`  
`employees`: `(10, 'Alice', dept=1, mgr=NULL), (11, 'Bob', dept=1, mgr=10)`

Compare:
1. `SELECT d.id, d.name FROM departments d WHERE NOT EXISTS (SELECT 1 FROM employees e WHERE e.dept = d.id);`
2. `SELECT id, name FROM employees WHERE id NOT IN (SELECT mgr FROM employees);`

| Step | Query 1 (`NOT EXISTS`) | Query 2 (`NOT IN` with `NULL` in `mgr`) |
| :--- | :--- | :--- |
| 1 | Inspects `d = (1, 'Eng')`: scans index for `e.dept = 1`, hits row `10` -> stops inner scan immediately (`EXISTS` = `TRUE`), so `NOT EXISTS` = `FALSE` (drops `Eng`). | Inner query emits `(NULL, 10)`! |
| 2 | Inspects `d = (2, 'HR')`: finds 0 rows with `e.dept = 2` -> `EXISTS` = `FALSE`, so `NOT EXISTS` = **`TRUE`** (emits `(2, 'HR')`). | For row `11` (`Bob`): `11 != NULL AND 11 != 10` -> `UNKNOWN AND TRUE` -> **`UNKNOWN`** -> dropped! |
| Final | Returns **`(2, 'HR')`** accurately. | Returns **`0 rows`**—even though `Bob` (`id=11`) manages nobody! |

A planner may turn `NOT EXISTS` into an anti-join. Rewriting `NOT IN` the same way requires accounting for nullable values on both sides.

## Code

### 1. Reproducible schema: Non-correlated vs Correlated vs `NOT EXISTS`

Run this setup to compare all three patterns and see the `NOT IN` `NULL` trap in action:

```sql
CREATE TABLE departments (
    id INT PRIMARY KEY,
    name VARCHAR(30) NOT NULL
);

CREATE TABLE employees (
    id INT PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    dept_id INT NOT NULL,
    salary INT NOT NULL,
    manager_id INT NULL
);

INSERT INTO departments (id, name) VALUES (1, 'Eng'), (2, 'HR'), (3, 'Legal');

INSERT INTO employees (id, name, dept_id, salary, manager_id) VALUES
    (10, 'Alice', 1, 140, NULL),
    (11, 'Bob',   1, 100, 10),
    (12, 'Cara',  2, 90,  10),
    (13, 'Dan',   2, 70,  12);

-- 1. Non-correlated scalar subquery: above company average (100)
SELECT name, salary
FROM employees
WHERE salary > (SELECT AVG(salary) FROM employees)
ORDER BY id;

-- 2. Correlated subquery: above OWN department average
SELECT e1.name, e1.dept_id, e1.salary
FROM employees e1
WHERE e1.salary > (
    SELECT AVG(e2.salary)
    FROM employees e2
    WHERE e2.dept_id = e1.dept_id
)
ORDER BY e1.id;

-- 3. Anti-join with NOT EXISTS: departments with zero employees
SELECT d.id, d.name
FROM departments d
WHERE NOT EXISTS (
    SELECT 1 FROM employees e WHERE e.dept_id = d.id
);
```

Result tables:

Query 1 (above company avg `100`):

| name | salary |
| :--- | :--- |
| Alice | 140 |

Query 2 (above own department avg: Eng `120`, HR `80`):

| name | dept_id | salary |
| :--- | :--- | :--- |
| Alice | 1 | 140 |
| Cara | 2 | 90 |

Query 3 (departments with zero employees):

| id | name |
| :--- | :--- |
| 3 | Legal |

### 2. Fixing the `NOT IN` `NULL` trap & `LATERAL` / Top-1-per-group rewrite

Find employees who are **not managers** safely with `NOT EXISTS`, and see how a join to a grouped CTE avoids repeated correlated scans.

```sql
-- Safe anti-query (unlike WHERE id NOT IN (SELECT manager_id FROM employees), which returns 0 rows!)
SELECT e.id, e.name
FROM employees e
WHERE NOT EXISTS (
    SELECT 1 FROM employees sub WHERE sub.manager_id = e.id
)
ORDER BY e.id;

-- De-correlated equivalent of Query 2 using a CTE (single scan of employees per side)
WITH dept_avg AS (
    SELECT dept_id, AVG(salary) AS avg_sal
    FROM employees
    GROUP BY dept_id
)
SELECT e.name, e.dept_id, e.salary
FROM employees e
JOIN dept_avg da ON e.dept_id = da.dept_id
WHERE e.salary > da.avg_sal
ORDER BY e.id;
```

Result tables:

Non-managers (`Alice` id `10` and `Cara` id `12` appear as `manager_id`, leaving `Bob` and `Dan`):

| id | name |
| :--- | :--- |
| 11 | Bob |
| 13 | Dan |

Above department avg (identical result to Query 2, executed via one aggregation + join):

| name | dept_id | salary |
| :--- | :--- | :--- |
| Alice | 1 | 140 |
| Cara | 2 | 90 |

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| `NOT IN (subquery)` containing any `NULL` | Returns **zero rows** across the entire table due to `x != NULL` yielding `UNKNOWN` | Use `NOT EXISTS` or add `WHERE col IS NOT NULL` inside `NOT IN` |
| Scalar subquery returning multiple rows | PostgreSQL, MySQL and SQL Server raise an error. SQLite uses the first row. | Enforce uniqueness, aggregate, or use `IN` for membership |
| Unaliased derived table | MySQL and SQL Server require an alias. PostgreSQL 16+ permits omission. | Use `FROM (SELECT ...) AS sub` for portability |
| Correlated subquery inside `SELECT` | Repeated full scans can cost `O(N * M)`. Indexed probes can be much cheaper. | Check the plan and compare a grouped join or window function |

```sql
-- Trap demonstration on the same employees table:
-- manager_id column contains NULL (Alice has no manager), so NOT IN returns 0 rows!
SELECT id, name
FROM employees
WHERE id NOT IN (SELECT manager_id FROM employees);
```

Result table:

| id | name |
| :--- | :--- |
| *(empty)* | *(0 rows)* |

> [!TIP]
> Think twice before putting a scalar subquery in the `SELECT` list (`SELECT d.name, (SELECT COUNT(*) FROM employees e WHERE e.dept_id = d.id) FROM departments d`): if the optimizer fails to de-correlate it, it degrades to nested loops on big tables. When replacing this count with a grouped `LEFT JOIN`, use `COALESCE` to return zero for absent groups.

## Common mistakes

1. **Using `NOT IN (SELECT nullable_col ...)`**: One `NULL` in the subquery wipes out every single result row silently. Always choose `NOT EXISTS`.
2. **Filtering on a window result in the same query's `WHERE`** fails. Compute `AVG(salary) OVER (PARTITION BY dept_id) AS dept_avg` in a CTE, then filter on `salary > dept_avg` outside it.
3. **Expecting a scalar result from multiple rows**. Enforce uniqueness or choose a deterministic ordering and limit if one particular row is required.
4. **Omitting derived-table aliases** reduces portability. Use `AS sub` even when your engine permits omission.
5. **Assuming `EXISTS (SELECT * ...)` is slower than `EXISTS (SELECT 1 ...)`**: Modern query planners discard the `SELECT` list inside `EXISTS` completely—they only test row existence, so `SELECT 1` is purely a readability convention.

## Go deeper

A planner can turn correlated `EXISTS` into a semi-join, or `NOT EXISTS` into an anti-join. In PostgreSQL, inspect `EXPLAIN ANALYZE` for a repeated `SubPlan`. Multiply its actual rows per loop by its loop count and check for repeated scans. A parameterized index lookup may be efficient even with many loops.

That is where **`CROSS JOIN LATERAL` / `LEFT JOIN LATERAL`** (PostgreSQL, MySQL 8.0.14+, SQL Server `CROSS APPLY` / `OUTER APPLY`) shines: unlike regular subqueries in `FROM`, a `LATERAL` subquery *can* legally reference columns from preceding tables in `FROM`, letting you fetch *"top 3 most recent orders per customer"* efficiently using an index `(customer_id, created_at DESC)`—performing `N` tiny index seeks instead of scanning and sorting the entire 100M-row `orders` table!

## Interview questions

**Q:** What is the difference between a correlated and a non-correlated subquery?
A **non-correlated** subquery is independent of the outer query—it can execute once on its own and feed its result to the outer query. A **correlated** subquery references a column from the outer query, so its inner answer depends on each candidate outer row (unless the optimizer de-correlates it into a join).

**Q:** Why is `NOT EXISTS` almost always preferred over `NOT IN` with a subquery?
If the subquery inside `NOT IN` returns even a single `NULL` value, `x NOT IN (a, NULL)` evaluates to `x != a AND x != NULL`, which is `FALSE` for a match and `UNKNOWN` otherwise and returns an empty result set. `NOT EXISTS` checks only row existence via join predicates and handles `NULL`s safely—and lets the planner use an efficient anti-join.

**Q:** Does `SELECT *` vs `SELECT 1` inside `EXISTS (...)` affect performance?
For a simple existence check, `SELECT 1` and `SELECT *` usually have the same plan. Only the existence of a row matters. An indexed probe may stop at the first match, while a hash plan may build the entire inner side.

**Q:** How can you rewrite a correlated aggregate subquery like *"employees earning above their department average"* for better performance?
Either pre-aggregate `dept_id, AVG(salary)` in a CTE and `JOIN` it to `employees`, or use a window function inside a CTE (`AVG(salary) OVER (PARTITION BY dept_id) AS dept_avg`) and filter `WHERE salary > dept_avg` in the outer query.

**Q:** What happens when a scalar subquery in `WHERE col = (SELECT ...)` returns 0 rows vs 2 rows?
With zero rows, the scalar result is `NULL`, so an equality comparison yields `UNKNOWN`. With multiple rows, PostgreSQL, MySQL and SQL Server raise an error. SQLite takes the first row, which can be arbitrary without `ORDER BY`.

**Q:** What is a `LATERAL` join (`CROSS APPLY`), and when is it useful?
A `LATERAL` subquery in `FROM` can reference columns from tables earlier in the `FROM` clause, running logically per outer row. It is ideal for top-K-per-group lookups (`LIMIT 3` per user) backed by a composite index.

## Practice

- Review three-valued logic and `IS NULL` in [SQL Syntax: DDL vs DML](/languages/sql/basics/syntax-dml-ddl).
- Compare correlated subqueries against single-pass analytics in [SQL Window Functions](/languages/sql/window-functions/analytics-patterns).
- Practice anti-joins and fan-out prevention in [SQL Joins: Combining Data](/languages/sql/joins/inner-left-outer).

## Key takeaways

- Non-correlated subqueries can be evaluated independently; correlated subqueries depend on outer columns and risk `O(N * M)` nested loops if not de-correlated.
- **Never** use `NOT IN (subquery)` on nullable columns—one `NULL` wipes out all results; use `NOT EXISTS`.
- Always alias derived tables in `FROM`, and replace correlated `SELECT`/`WHERE` aggregates with CTE joins or window functions.
- Use `LATERAL` joins (`APPLY`) when you need indexed top-K-per-parent queries without full-table window sorts.
