---
title: "SQL Joins: Combining Data"
description: "Master INNER, LEFT, RIGHT, FULL OUTER, CROSS, and SELF joins, anti-joins, and where ON vs WHERE filtering diverges."
importance: "🔥 High Frequency"
emoji: "joins"
difficulty: beginner
---

Relational databases normalize entities across separate tables (`users`, `orders`, `products`) to avoid duplicating data, and **joins** stitch matching rows back together at query time. SQL coding interviews test joins relentlessly—especially distinguishing `INNER` vs `LEFT JOIN`, writing `LEFT JOIN ... WHERE right.id IS NULL` anti-joins, and knowing why putting a right-table filter in `WHERE` silently breaks a `LEFT JOIN`.

## In plain English

Suppose you have two lists on your desk: a roster of **Users** (`Alice, Bob, Cara`) and a receipt log of **Orders** (`Alice bought #101`, `Alice bought #102`, `Bob bought #103`). Notice Cara has never placed an order.

- **`INNER JOIN`**: Show *only* users who actually have a matching receipt (`Alice` twice, `Bob` once; `Cara` vanishes).
- **`LEFT JOIN`**: Keep **every** user on the left roster (`Alice`, `Bob`, `Cara`), attaching receipts where they exist and writing `NULL` in the receipt columns for `Cara`.
- **`FULL OUTER JOIN`**: Keep every user on the left AND any orphan receipt on the right with no valid user, filling missing sides with `NULL`.
- **`CROSS JOIN`**: Pair every user with every receipt blindly (`3 users * 3 orders = 9 pairs`).

## How it works

### Join types visualized

```text
  Users (L)    Orders (R)
  [1 Alice]    [#101 user=1]
  [2 Bob  ]    [#102 user=1]
  [3 Cara ]    [#103 user=99] (orphan)

  INNER JOIN: (1 Alice, #101), (1 Alice, #102)
  LEFT JOIN:  + (2 Bob, NULL), (3 Cara, NULL)
  RIGHT JOIN: (1 Alice, #101), (1 Alice, #102), (NULL, #103)
  FULL OUTER: Combines LEFT + RIGHT (pads missing sides w/ NULL)
```

### Physical join algorithms inside the query planner

When you write `A JOIN B ON A.id = B.user_id`, a planner such as PostgreSQL's can choose among three common execution strategies based on table sizes, indexes, and sort order:

| Physical algorithm | How the engine executes it | Best when |
| :--- | :--- | :--- |
| **Nested Loop Join** | For each row in outer table `A`, probe index on `B.user_id` | Outer set is small and inner join key is **indexed** |
| **Hash Join** | Hash smaller table into RAM hash table, then stream larger table and probe | Unsorted medium/large tables without covering indexes; equality joins `=` |
| **Sort-Merge Join** | Scan both sides already sorted by join key (via B-Tree or sort) and zip together | Large, pre-sorted inputs with compatible equality keys |

> [!TIP]
> You rarely need `RIGHT JOIN` in clean production SQL—simply put the preserved table on the left and use `LEFT JOIN` consistently so teammates read top-to-bottom naturally.

## Worked example

Trace the classic **"`ON` vs `WHERE` trap"** on a `LEFT JOIN` step by step! Compare these two queries joining `users` (`1:Alice, 2:Bob, 3:Cara`) and `orders` (`#101: user=1, status='paid'`, `#102: user=2, status='cancelled'`):

- **Query A (filter in `ON`)**: `SELECT u.name, o.id FROM users u LEFT JOIN orders o ON u.id = o.user_id AND o.status = 'paid';`
- **Query B (filter in `WHERE`)**: `SELECT u.name, o.id FROM users u LEFT JOIN orders o ON u.id = o.user_id WHERE o.status = 'paid';`

| Step | Execution phase | Query A (`AND o.status = 'paid'` in `ON`) | Query B (`WHERE o.status = 'paid'`) |
| :--- | :--- | :--- | :--- |
| 1 | `ON` match | Alice matches `#101` (`paid`); Bob's `#102` fails `o.status = 'paid'`; Cara has no order. | Alice matches `#101`; Bob matches `#102` (`cancelled`); Cara has no order. |
| 2 | `LEFT JOIN` null-padding | Preserves **all 3 left rows**: `(Alice, 101)`, **`(Bob, NULL)`**, **`(Cara, NULL)`**! | Emits `(Alice, 101)`, `(Bob, 102)`, `(Cara, NULL)`. |
| 3 | `WHERE` post-filter | No `WHERE` filter -> **keeps Bob & Cara** with `NULL` orders! | Evaluates `o.status = 'paid'` -> drops Bob (`cancelled`) AND drops Cara (`NULL = 'paid'` is `UNKNOWN`)! **Silently turned into an `INNER JOIN`!** |

Look at that result: Query A returns **3 rows** (all users plus only their paid orders); Query B returns **1 row** (`Alice`) because `WHERE` rejected the `NULL`-padded rows after the `LEFT JOIN` had already padded them!

## Code

### 1. Reproducible schema: `LEFT JOIN`, `ON` vs `WHERE`, and anti-join

Run this setup to verify `LEFT JOIN`, finding unmatched users (**anti-join**), and avoiding `ON` vs `WHERE` corruption:

```sql
CREATE TABLE users (
    id INT PRIMARY KEY,
    name VARCHAR(50) NOT NULL
);

CREATE TABLE orders (
    id INT PRIMARY KEY,
    user_id INT NOT NULL,
    status VARCHAR(20) NOT NULL,
    amount INT NOT NULL
);

INSERT INTO users (id, name) VALUES
    (1, 'Alice'),
    (2, 'Bob'),
    (3, 'Cara');

INSERT INTO orders (id, user_id, status, amount) VALUES
    (101, 1, 'paid', 120),
    (102, 1, 'paid', 80),
    (103, 2, 'cancelled', 50);

-- 1. Keep ALL users, attach only 'paid' orders (filter right table inside ON!)
SELECT u.name, o.id AS paid_order_id, o.amount
FROM users u
LEFT JOIN orders o
    ON u.id = o.user_id AND o.status = 'paid'
ORDER BY u.id, o.id;
```

Result table:

| name | paid_order_id | amount |
| :--- | :--- | :--- |
| Alice | 101 | 120 |
| Alice | 102 | 80 |
| Bob | NULL | NULL |
| Cara | NULL | NULL |

Now find **users who have zero orders** using the `LEFT JOIN ... WHERE o.id IS NULL` anti-join pattern:

```sql
SELECT u.id, u.name
FROM users u
LEFT JOIN orders o ON u.id = o.user_id
WHERE o.id IS NULL;
```

Result table:

| id | name |
| :--- | :--- |
| 3 | Cara |

Why filter `o.id IS NULL` on `o`'s non-null primary key (not a nullable column like `o.notes`)? Because if an order existed with a `NULL` note, `WHERE o.notes IS NULL` would falsely treat a matched user as unmatched!

### 2. Self join for hierarchical or pair comparisons

A `SELF JOIN` joins a table to itself under two distinct aliases—classic for employee-manager pairs or consecutive rows.

```sql
CREATE TABLE staff (
    id INT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    manager_id INT NULL
);

INSERT INTO staff (id, name, manager_id) VALUES
    (1, 'Elena', NULL),
    (2, 'Marcus', 1),
    (3, 'Priya', 1);

SELECT e.name AS employee, COALESCE(m.name, 'Top Exec') AS manager
FROM staff e
LEFT JOIN staff m ON e.manager_id = m.id
ORDER BY e.id;
```

Result table:

| employee | manager |
| :--- | :--- |
| Elena | Top Exec |
| Marcus | Elena |
| Priya | Elena |

Using `LEFT JOIN` instead of `INNER JOIN` ensures the CEO (`Elena`, whose `manager_id` is `NULL`) isn't dropped from the roster.

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| Null-rejecting filters after a `LEFT JOIN` | `WHERE o.status = 'paid'` drops unmatched users. Adding `OR o.id IS NULL` still loses users with only cancelled orders. | Put the paid-order condition in `ON` to keep all users |
| Many-to-many join row multiplication | Joining `users -> orders` (2 rows) and `users -> tickets` (3 rows) multiplies rows (`2 * 3 = 6`), inflating `SUM(orders.amount)` **3x**! | Aggregate each child table in a CTE *before* joining |
| Joining on nullable columns (`a.code = b.code`) | Two `NULL` keys do **not** match (`NULL = NULL` is `UNKNOWN`!) | Use `IS NOT DISTINCT FROM` if `NULL` should match `NULL` |
| Missing `ON` clause or accidental `CROSS JOIN` | Multiplies `N * M` rows, blowing up memory and query runtime | Always check join cardinality and foreign keys |

```sql
-- Trap: Joining TWO 1-to-many tables before aggregating inflates sums!
-- Suppose Alice has 2 paid orders ($120, $80 -> real total $200) and 2 support tickets.
-- Joining both raw tables produces 2 * 2 = 4 rows, making SUM(amount) = $400!
-- Safe pattern: pre-aggregate per user_id first:
WITH order_totals AS (
    SELECT user_id, SUM(amount) AS total_spent
    FROM orders
    WHERE status = 'paid'
    GROUP BY user_id
)
SELECT u.name, COALESCE(ot.total_spent, 0) AS total_spent
FROM users u
LEFT JOIN order_totals ot ON u.id = ot.user_id
ORDER BY u.id;
```

Result table:

| name | total_spent |
| :--- | :--- |
| Alice | 200 |
| Bob | 0 |
| Cara | 0 |

> [!WARNING]
> **Row explosion (fan-out) across two 1-to-many joins** is one of the most common SQL data bugs in analytics interviews! Whenever you join `orders` AND `returns` (or `tickets`) to `users` and aggregate `SUM()`, aggregate each child table separately first in CTEs or subqueries before joining.

## Common mistakes

1. **Applying a null-rejecting filter to the right table in `WHERE` after a `LEFT JOIN`**: Silently converts the outer join into an inner join by discarding `NULL`-padded rows. Put non-null constraints on the right table inside `ON`.
2. **Joining multiple one-to-many tables directly before `SUM` / `COUNT`**: Causes Cartesian fan-out per parent key (`orders * payments`), multiplying totals silently.
3. **Forgetting to check `NULL` match semantics on `JOIN` keys**: `NULL` never equals `NULL` in `ON a.k = b.k`.
4. **Testing `LEFT JOIN ... WHERE b.nullable_col IS NULL` for anti-joins**: Always test `WHERE b.primary_key IS NULL` (or a `NOT NULL` join column), or prefer `NOT EXISTS (...)`.
5. **Assuming every join needs a foreign-key index**. An index can speed up selective nested loops. When most rows participate, scanning both tables for a hash join can be cheaper.

## Go deeper

Understanding **NULL behavior** and **planner rewrites** separates senior engineers in SQL performance reviews:
- **Outer join reordering limits**: Unlike `INNER JOIN` (which is associative and commutative, letting the optimizer freely join `(A JOIN B) JOIN C` in any order—starting with whichever table filters down to 10 rows first!), **`LEFT JOIN` is NOT freely reorderable**. Swapping `A LEFT JOIN B` changes results, constraining the planner's join tree choices unless the planner proves an outer join can safely simplify into an inner join (which happens automatically when your `WHERE` clause includes `b.col = 'x'`!).
- **Anti-join optimization**. A planner may implement `NOT EXISTS` or a suitable `LEFT JOIN ... IS NULL` as an anti-join. An indexed nested loop can stop probing after a match. A hash anti-join may first read the entire inner input to build its hash table. Compare actual plans.

## Interview questions

**Q:** What is the difference between `INNER JOIN`, `LEFT JOIN`, `RIGHT JOIN`, and `FULL OUTER JOIN`?
`INNER JOIN` returns only pairs matching the `ON` predicate on both sides. `LEFT JOIN` keeps all rows from the left table and fills unmatched right columns with `NULL`. `RIGHT JOIN` keeps all right-table rows and pads left columns with `NULL`. `FULL OUTER JOIN` preserves unmatched rows from both sides padded with `NULL`.

**Q:** Why does `FROM users u LEFT JOIN orders o ON u.id = o.user_id WHERE o.status = 'paid'` drop users who have no orders?
Because `LEFT JOIN` runs before `WHERE`. Unmatched users receive `o.status = NULL`, and then `WHERE o.status = 'paid'` evaluates `NULL = 'paid'` as `UNKNOWN` and filters those users out—turning the `LEFT JOIN` into an `INNER JOIN`. Move `AND o.status = 'paid'` into the `ON` clause.

**Q:** How do you find all users who have never placed an order?
Two standard approaches: (1) an anti-join via `LEFT JOIN orders o ON u.id = o.user_id WHERE o.id IS NULL` (filtering on a non-nullable key), or (2) `WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id)`—which avoids duplicate-row multiplication if `orders` matches multiple rows.

**Q:** What happens to `SUM(orders.amount)` if you join `users` to both `orders` and `support_tickets` in one query?
If a user has 3 orders and 4 tickets, joining both produces `3 * 4 = 12` rows for that user—counting each order amount 4 times! Pre-aggregate `orders` and `support_tickets` separately by `user_id` inside CTEs before joining.

**Q:** When does a database choose a Hash Join vs Nested Loop Join vs Sort-Merge Join?
**Nested Loop** shines when the outer filtered set is tiny and the inner join column has an index. **Hash Join** excels on medium-to-large unsorted tables with `=` join keys by hashing the smaller side in memory. **Sort-Merge** wins when both sides are huge or already sorted by the join key.

**Q:** Can two rows join if both join keys are `NULL`?
No—under standard `ON a.k = b.k`, `NULL = NULL` evaluates to `UNKNOWN`, so `NULL` keys never match. Use `IS NOT DISTINCT FROM` when `NULL` values must join together.

## Practice

- Review logical clause execution order in [SQL Syntax: DDL vs DML](/languages/sql/basics/syntax-dml-ddl).
- Learn how pre-aggregation interacts with `GROUP BY` in [Aggregation: GROUP BY & HAVING](/languages/sql/aggregations/group-by-having).
- Compare `LEFT JOIN` anti-joins with `EXISTS` in [SQL Subqueries](/languages/sql/subqueries/correlated-vs-noncorrelated).

## Key takeaways

- `INNER JOIN` returns matching pairs only; `LEFT JOIN` keeps every left row (padding missing right fields with `NULL`).
- Put right-side match conditions in `ON` to keep unmatched left rows. A null-rejecting `WHERE` predicate removes those rows.
- Aggregate one-to-many child tables in CTEs *before* joining multiple child tables to prevent row multiplication bugs.
- Use `LEFT JOIN ... WHERE right.pk IS NULL` or `NOT EXISTS` for clean anti-joins, and remember `NULL = NULL` never joins.
