---
title: "SQL Syntax: DDL vs DML"
description: "Distinguish SQL DDL vs DML vs DCL/TCL, TRUNCATE vs DELETE transactions, and SQL's logical execution order."
importance: "⭐ Must Know"
emoji: "sql"
difficulty: beginner
---

SQL is a declarative language: you tell the database *what* result you want rather than writing step-by-step loops to fetch it. Interviews almost always open SQL rounds with two fundamentals—**DDL vs DML** (especially `TRUNCATE` vs `DELETE`) and **SQL's logical execution order**, which explains why aliases defined in `SELECT` fail in `WHERE` and why `NULL` behaves unlike normal values.

## In plain English

Think of managing a library's card catalog:

- **DDL (Data Definition Language)** builds and reshapes the **cabinets and schema** (`CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`, `TRUNCATE TABLE`). You are changing the storage structure itself.
- **DML (Data Manipulation Language)** reads and edits the **cards inside the cabinets** (`SELECT`, `INSERT`, `UPDATE`, `DELETE`).
- **TCL (Transaction Control Language)** wraps edits in safety envelopes (`BEGIN`, `COMMIT`, `ROLLBACK`) so a crash mid-transfer never leaves half an update saved.

## How it works

### 1. SQL's four sub-languages

| Sub-language | Purpose | Core commands |
| :--- | :--- | :--- |
| **DDL** (Definition) | Define, alter, or wipe schema structures | `CREATE`, `ALTER`, `DROP`, `TRUNCATE` |
| **DML** (Manipulation) | Query and modify rows inside tables | `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `MERGE` |
| **DCL** (Control) | Manage permissions and access | `GRANT`, `REVOKE` |
| **TCL** (Transaction) | Group statements atomically | `BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT` |

*(Note: some textbooks separate `SELECT` into DQL—Data Query Language—while PostgreSQL and SQL standards group query + write operations under DML.)*

### 2. SQL's logical execution order

Even though you *write* `SELECT` on line 1, SQL defines a different logical sequence. Physical execution plans may reorder operations:

```text
  1. FROM / JOIN    ──> Gather and combine source tables
  2. WHERE          ──> Filter individual rows BEFORE grouping
  3. GROUP BY       ──> Collapse rows into groups
  4. HAVING         ──> Filter groups AFTER aggregation
  5. SELECT (+ Window fns) ──> Compute output expressions & aliases
  6. DISTINCT       ──> Deduplicate output rows
  7. ORDER BY       ──> Sort rows (SELECT aliases are now visible!)
  8. LIMIT / OFFSET ──> Slice final page
```

### 3. `DELETE` vs `TRUNCATE` vs `DROP`

| Feature | `DELETE FROM t WHERE ...` | `TRUNCATE TABLE t` | `DROP TABLE t` |
| :--- | :--- | :--- | :--- |
| Category | DML | DDL | DDL |
| Row filtering (`WHERE`)? | Yes | **No** (wipes all rows) | Removes the table definition and its indexes |
| Typical work | Visits matching rows and can fire row triggers | Can release storage without scanning rows | Removes table metadata and storage, subject to locks |
| Rollback inside transaction? | Yes on transactional tables before commit | **Engine-dependent**: transactional in PostgreSQL/SQL Server; **auto-commits** in MySQL/Oracle! | Engine-dependent (transactional in PostgreSQL; auto-commits in MySQL/Oracle) |
| Auto-increment / Identity reset? | Keeps current counter | Depends on engine. PostgreSQL defaults to `CONTINUE IDENTITY` | Removes sequence/column |

> [!TIP]
> Explaining that **`TRUNCATE` can be rolled back in PostgreSQL and SQL Server, yet causes an implicit `COMMIT` in MySQL and Oracle**, immediately distinguishes practical production SQL knowledge from memorized flashcards.

## Worked example

Trace the logical evaluation step by step on this query:

```sql
WITH employees(id, department, status) AS (
    VALUES (1, 'Eng', 'active'), (2, 'Eng', 'active'),
           (3, 'Eng', 'inactive'), (4, 'HR', 'active')
)
SELECT department, COUNT(*) AS headcount
FROM employees
WHERE status = 'active'
GROUP BY department
HAVING COUNT(*) >= 2
ORDER BY headcount DESC;
```

Assuming `employees` has 4 rows: `(1, 'Eng', 'active')`, `(2, 'Eng', 'active')`, `(3, 'Eng', 'inactive')`, `(4, 'HR', 'active')`:

| Execution step | Clause evaluated | Intermediate state / Planner work |
| :--- | :--- | :--- |
| 1 | `FROM employees` | Starts with the four rows in `employees`. |
| 2 | `WHERE status = 'active'` | Drops row `(3, 'Eng', 'inactive')`; **3 rows** remain (`1, 2, 4`). Notice `headcount` alias doesn't exist yet! |
| 3 | `GROUP BY department` | Buckets rows into 2 groups: `'Eng'` (rows 1, 2) and `'HR'` (row 4). |
| 4 | `HAVING COUNT(*) >= 2` | Computes group counts (`Eng: 2`, `HR: 1`), drops `'HR'`. |
| 5 | `SELECT department, COUNT(*) AS headcount` | Emits `('Eng', 2)` and binds output alias `headcount`. |
| 6 | `ORDER BY headcount DESC` | Sorts final rows—`ORDER BY` *can* use `headcount` because `SELECT` already ran! |

## Code

### 1. Reproducible schema setup (`CREATE TABLE`, `INSERT`, constraints)

Run this standard SQL setup (compatible with PostgreSQL and SQLite) to test constraints, `NULL` checks, and transactions cleanly:

```sql
CREATE TABLE accounts (
    id INT PRIMARY KEY,
    owner VARCHAR(50) NOT NULL,
    balance INT NOT NULL CHECK (balance >= 0),
    manager_id INT NULL
);

INSERT INTO accounts (id, owner, balance, manager_id) VALUES
    (1, 'Alice', 500, NULL),
    (2, 'Bob', 300, 1),
    (3, 'Cara', 0, 1);

-- DML: Query using IS NULL (never = NULL!)
SELECT id, owner, balance
FROM accounts
WHERE manager_id IS NULL OR balance > 100
ORDER BY id;
```

Result table:

| id | owner | balance |
| :--- | :--- | :--- |
| 1 | Alice | 500 |
| 2 | Bob | 300 |

Notice why `balance` has `CHECK (balance >= 0)`: enforcing invariants inside DDL stops buggy application writes even if multiple services access the database.

### 2. Atomic DML updates with transactions and `UPDATE` / `DELETE`

Wrap dependent writes inside an explicit transaction so concurrent failures roll back cleanly rather than corrupting balances.

```sql
BEGIN;

UPDATE accounts SET balance = balance - 100 WHERE id = 1;
UPDATE accounts SET balance = balance + 100 WHERE id = 2;

-- Inspect updated rows before commit
SELECT id, owner, balance FROM accounts ORDER BY id;

COMMIT;
```

Result table:

| id | owner | balance |
| :--- | :--- | :--- |
| 1 | Alice | 400 |
| 2 | Bob | 400 |
| 3 | Cara | 0 |

The example assumes both accounts exist. Check that each update affects exactly one row and issue `ROLLBACK` on any failure before committing. Updating a missing account normally affects zero rows without raising an error.

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| Three-valued logic | For a null manager, `manager_id = NULL` and `manager_id != 1` are both `UNKNOWN`. `WHERE` retains only `TRUE`. | Use `IS NULL`, `IS NOT NULL` or `IS DISTINCT FROM` as appropriate |
| Referencing `SELECT` aliases in `WHERE` | `SELECT price * 1.1 AS total FROM items WHERE total > 50` fails in PostgreSQL because `WHERE` logically precedes `SELECT` | Repeat expression in `WHERE` or wrap in a CTE/subquery |
| `UPDATE` / `DELETE` without `WHERE` | Silently updates or deletes **every single row** in the table! | Write `SELECT` with your `WHERE` clause first, or run inside `BEGIN; ...` before `COMMIT;` |
| Unquoted reserved keywords | Naming columns `user`, `order`, `date` breaks queries across dialects | Use descriptive snake_case names (`account_user`, `order_date`) |

```sql
-- Trap: WHERE manager_id <> 1 silently drops Alice (whose manager_id is NULL)!
-- Because (NULL <> 1) evaluates to UNKNOWN, which WHERE filters out!
SELECT id, owner
FROM accounts
WHERE manager_id <> 1;
```

Result table (0 rows! Alice is missing because `NULL <> 1` is `UNKNOWN`, not `TRUE`!):

| id | owner |
| :--- | :--- |
| *(empty)* | *(0 rows)* |

> [!WARNING]
> In SQL's three-valued logic (`TRUE`, `FALSE`, `UNKNOWN`), comparing **anything** to `NULL` with `=`, `<>`, `<`, or `>` evaluates to `UNKNOWN`, and `WHERE` drops both `FALSE` and `UNKNOWN` rows! Use `WHERE manager_id IS DISTINCT FROM 1` (standard SQL / PostgreSQL) or `WHERE manager_id <> 1 OR manager_id IS NULL`.

## Common mistakes

1. **Writing `WHERE col = NULL` or `WHERE col != NULL`**: Always evaluates to `UNKNOWN`, returning zero rows. Use `IS NULL` and `IS NOT NULL`.
2. **Expecting `WHERE` to see output aliases**. PostgreSQL allows them in `ORDER BY` and `GROUP BY` but not `WHERE` or `HAVING`. MySQL also permits them in `HAVING`. SQLite allows some aliases in `WHERE` as an extension. Wrap the query in a CTE for portability.
3. **Claiming "`TRUNCATE` can never be rolled back"**: True in MySQL and Oracle (implicit commit on DDL), **false** in PostgreSQL and SQL Server where `TRUNCATE` is fully transactional inside `BEGIN ... ROLLBACK`.
4. **Storing floating-point `FLOAT`/`DOUBLE` for money**: Just like Java/Python floats, binary floats introduce rounding pennies (`0.1 + 0.2`); define monetary columns as `DECIMAL(12, 2)` or `NUMERIC` (or integer cents `BIGINT`).
5. **Running `UPDATE` or `DELETE` in production consoles without a transaction or preview**: Always verify row counts with `SELECT COUNT(*)` using the exact `WHERE` predicate before executing destructive DML.

## Go deeper

Why is `TRUNCATE` orders of magnitude faster than an unfiltered `DELETE FROM huge_table`—and when can `TRUNCATE` still block or fail?
- In PostgreSQL, **`DELETE`** marks individual rows as deleted and fires applicable row triggers. Old row versions and index entries can remain until cleanup by `VACUUM`.
- PostgreSQL **`TRUNCATE`** takes an `ACCESS EXCLUSIVE` lock and can wait for readers of that table. It avoids scanning individual rows and fires `TRUNCATE` triggers instead of row-level `DELETE` triggers. Include referencing tables in the same command or use `CASCADE`, which also truncates dependent tables.

Also keep **three-valued logic** straight across predicates: `NOT (UNKNOWN)` is still `UNKNOWN`! That exact algebraic rule is also why `WHERE id NOT IN (1, NULL)` returns zero rows across the entire table (discussed further in [SQL Subqueries](/languages/sql/subqueries/correlated-vs-noncorrelated)).

## Interview questions

**Q:** What is the difference between DDL and DML in SQL?
**DDL** (Data Definition Language: `CREATE`, `ALTER`, `DROP`, `TRUNCATE`) defines or changes schema structures and table metadata. **DML** (Data Manipulation Language: `SELECT`, `INSERT`, `UPDATE`, `DELETE`) queries and modifies the data rows inside tables.

**Q:** What is the difference between `DELETE`, `TRUNCATE`, and `DROP`?
`DELETE` (DML) removes filtered or all rows one by one with row logging, fires triggers, and can be rolled back on transactional tables before commit. `TRUNCATE` (DDL) wipes all rows rapidly by deallocating data pages without row triggers (transactional in PostgreSQL/SQL Server, implicit commit in MySQL/Oracle). `DROP` removes the entire table definition, indexes, constraints, and data.

**Q:** Why can you use a `SELECT` column alias inside `ORDER BY`, yet not inside `WHERE`?
SQL's logical execution order runs `FROM` -> `WHERE` -> `GROUP BY` -> `HAVING` -> `SELECT` -> `ORDER BY` -> `LIMIT`. Because `WHERE` runs before `SELECT`, `SELECT` aliases do not exist yet during filtering; `ORDER BY` runs after `SELECT`, so aliases are available.

**Q:** Why does `WHERE email != 'a@b.com'` omit rows where `email` is `NULL`?
SQL uses three-valued logic (`TRUE`, `FALSE`, `UNKNOWN`). Any comparison against `NULL` with `=`, `!=`, or `<` yields `UNKNOWN`, and `WHERE` only keeps rows where the predicate evaluates to `TRUE`. Include `OR email IS NULL` or use `IS DISTINCT FROM`.

**Q:** What is a transaction (`ACID`), and why wrap multi-statement DML in `BEGIN ... COMMIT`?
A transaction groups multiple reads/writes into an atomic all-or-nothing unit (**Atomicity**, **Consistency**, **Isolation**, **Durability**). If a balance deduction succeeds and the corresponding credit fails, `ROLLBACK` undoes the partial write so balances never drift.

**Q:** Why should you use `NUMERIC`/`DECIMAL` instead of `FLOAT` for financial columns?
`FLOAT` uses base-2 floating-point approximation and cannot store exact base-10 fractions like `$0.10` or `$19.99`, causing penny drift during aggregations. PostgreSQL `NUMERIC(p, s)` stores exact decimals within its precision and scale. SQLite uses type affinity, so prefer integer cents there.

## Practice

- Combine tables next in [SQL Joins: Combining Data](/languages/sql/joins/inner-left-outer).
- Master grouping and filtering order in [Aggregation: GROUP BY & HAVING](/languages/sql/aggregations/group-by-having).
- Connect relational storage to architecture in [Database Basics](/system-design/core-components/database-basics).

## Key takeaways

- DDL (`CREATE`, `ALTER`, `DROP`, `TRUNCATE`) manages schema structures; DML (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) manipulates row data.
- Know SQL's logical execution order (`FROM -> WHERE -> GROUP BY -> HAVING -> SELECT -> DISTINCT -> ORDER BY -> LIMIT`) to debug alias and filtering errors instantly.
- `TRUNCATE` deallocates storage pages rapidly without `WHERE` or row triggers; it is transactional in PostgreSQL/SQL Server and auto-commits in MySQL/Oracle.
- Guard every nullable comparison against three-valued logic (`IS NULL`, `IS DISTINCT FROM`) and store money in `DECIMAL`/`NUMERIC` or integer cents.
