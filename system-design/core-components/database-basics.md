---
title: "Database Basics"
description: "Understand persistent storage engines, CRUD, schemas, indexes, transactions, and ACID guarantees from disk blocks to locks."
difficulty: beginner
---

A database is the durable heart of any stateful system—storing structured records safely on persistent storage so data survives crashes, restarts, and concurrent updates from thousands of users. In system design interviews, understanding what happens inside a database engine explains why transactions are safe, why unindexed queries crawl, and when a single machine reaches its limits.

Even before you talk about SQL versus NoSQL or sharding, you need a rock-solid grasp of persistence logs, indexes, connection limits, and ACID guarantees.

## In plain English

Think of a bank's master accounting ledger inside a fireproof vault:

1. **CRUD (Create, Read, Update, Delete)**: You open new accounts, look up balances, record deposits, and close old accounts.
2. **An index (the book tabs)**: Instead of flipping page by page through 50,000 customer records to find "Maya Lin," labeled alphabetical tabs let you jump straight to her page in two seconds.
3. **A transaction & WAL (the scratch-proof ink journal)**: Before erasing and rewriting numbers during a transfer from Alice to Bob, the clerk writes down the whole planned swap in an append-only ink logbook. If the lights go out halfway through updating Alice's and Bob's pages, the clerk wakes up, checks the logbook, and either completes both updates or cleanly erases the half-finished change—never leaving money vanished into thin air!

## How it works

### Schemas, keys, and CRUD

Relational databases organize data into **tables** (entities like `users` or `orders`) with typed **columns** and **rows**:

- **Primary Key**: A column (or combination) uniquely identifying each row (such as `user_id`), automatically backed by an index.
- **Foreign Key**: A column referencing a primary key in another table (such as `orders.user_id`), enforcing **referential integrity** so orders cannot point to nonexistent users.
- **Normalization vs. Denormalization**: Normalizing splits data across tables to prevent duplicate updates; denormalizing deliberately duplicates fields (like storing `author_name` directly on `posts`) to skip expensive runtime `JOIN` queries on heavy read paths.

### Transactions and ACID

A **transaction** groups multiple reads and writes into one logical unit of work. Databases guarantee **ACID** properties:

1. **Atomicity** (*All or nothing*): Every operation in the transaction commits, or none take effect—achieved using the **Write-Ahead Log (WAL)** and rollback/undo logs.
2. **Consistency** (*Valid invariants*): Every committed transaction leaves the database satisfying declared rules—unique constraints, `NOT NULL`, foreign keys, and `CHECK (balance >= 0)`.
3. **Isolation** (*Concurrency safety*): Concurrent transactions behave as if they did not corrupt each other mid-flight—controlled via row locks or **MVCC** (Multi-Version Concurrency Control, keeping snapshots of rows so readers don't block writers).
4. **Durability** (*Survives crashes*): Once `COMMIT` returns success, changes are flushed (`fsync`) to non-volatile SSD/disk logs so a power cut cannot erase them.

> [!NOTE]
> The "C" in **ACID** (database invariants like foreign keys and check constraints) means something completely different from the "C" in the **CAP theorem** (linearizability across distributed replicas)! Never mix them up in an interview.

## Worked example

Trace an atomic `$100` transfer from Alice (`balance = $500`) to Bob (`balance = $200`) inside a transactional engine when power cuts out immediately after debiting Alice in RAM:

```sql
BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 'alice';
UPDATE accounts SET balance = balance + 100 WHERE id = 'bob';
COMMIT;
```

| Step | Action | Buffer Pool (RAM) | WAL (Disk Append Log) | Data Pages (Disk) | Outcome if crash occurs here |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `BEGIN` (`tx=71`) | Unchanged | `START tx=71` | `Alice: 500, Bob: 200` | Clean, nothing committed |
| 2 | Debit Alice `-$100` | `Alice: 400` (dirty) | `tx=71 Alice: 500->400` | `Alice: 500, Bob: 200` | On reboot: no `COMMIT` for `tx=71`, so Alice stays `$500`! |
| 3 | Credit Bob `+$100` | `Bob: 300` (dirty) | `tx=71 Bob: 200->300` | `Alice: 500, Bob: 200` | On reboot: no `COMMIT`, `tx=71` rolled back completely |
| 4 | `COMMIT` (`fsync`) | `Alice: 400, Bob: 300` | `COMMIT tx=71` flushed! | May still say `500, 200` | On reboot: `COMMIT` exists in WAL -> database replays `tx=71`! |

Because the database appends to the **WAL** and calls `fsync` on `COMMIT` *before* worrying about flushing scattered data pages to disk, a crash at Step 2 or Step 3 leaves balances untouched (`$500, $200`), while a crash right after Step 4 recovers both updates (`$400, $300`).

## Design

### Capacity and numbers

Why do indexes, RAM buffer pools, and disk types change database speed by 1,000x? Look at the hardware math:

- **Table scan vs. Index lookup**: Suppose an `orders` table holds `100 million` rows at `500 bytes` each = **`50 GB`**.
  - Without an index on `user_id`, reading `50 GB` sequentially at `500 MB/s` takes **`100 seconds`** per query!
  - With a **B-Tree index** (typically `~3–4` levels deep for `100M` keys, `8 KB` pages): internal tree levels (`~1–2%` of index size) sit cached in the RAM buffer pool, leaving only `1–2` SSD page reads (`~0.1 ms` each) + row fetch = **`< 1–2 ms`**, a **50,000x** speedup!
- **RAM Buffer Pool sizing**: Index size for a `100M`-row integer/UUID key + pointer (~`24–32 bytes` per entry) is `~3 GB`. To keep hot working data and all active B-Tree indexes resident in RAM, size instance memory at `~32–64 GB` (`2–3x` hot index/working set).
- **Connection overhead**: Each active PostgreSQL backend process uses `~5–10 MB` RAM plus OS scheduling cost. Opening `2,000` direct connections from 50 app servers consumes `10–20 GB` RAM and thrashes CPU context switches. Always front relational databases with a connection pooler like **PgBouncer** capping active DB backends around `2x–4x` CPU cores (`e.g. 64–128` active connections on a 32-core DB).

### Architecture

```text
          [App Servers (50 nodes, 2,000 app threads)]
                               |
                               v
         [Connection Pooler (PgBouncer: 100 DB conns)]
                               |
                               v
+-------------------------------------------------------------+
| Database Engine (e.g., PostgreSQL / MySQL InnoDB)           |
|   [SQL Parser & Cost-Based Query Planner]                   |
|                      |                                      |
|                      v                                      |
|   [Execution Engine] ---> [Buffer Pool (Hot Pages in RAM)]  |
|          |                             |                    |
|     (append + fsync)             (async flush)              |
|          v                             v                    |
|   [WAL (Sequential Log)]     [B-Tree / Table Data on SSD]   |
+-------------------------------------------------------------+
```

### Configuration choices

- **Primary keys**: Use sequentially ordered keys (`BIGINT` auto-increment or time-ordered **UUIDv7** / ULID) for B-Tree primary indexes rather than random `UUIDv4`. Random `UUIDv4` inserts bounce across random B-Tree leaf pages on disk, causing cache misses and page splits (`write amplification`).
- **Monetary values**: Always store money as integer minor units (`BIGINT` cents) paired with a currency code—never IEEE-754 `FLOAT`/`DOUBLE` where `0.1 + 0.2 != 0.3`.
- **Isolation level**: Understand your DB default (`READ COMMITTED` in PostgreSQL, `REPEATABLE READ` in MySQL InnoDB) and explicitly guard balance/inventory read-modify-write updates with `SELECT ... FOR UPDATE` or atomic `UPDATE accounts SET balance = balance - 100 WHERE id = 'alice' AND balance >= 100`.

### Failure modes

- **Read-modify-write race condition**: Two concurrent requests read `balance = $100`, both see `$100 >= $80`, and both subtract `$80`, leaving `-$60`! *Mitigation*: Atomic conditional `UPDATE`, pessimistic row lock (`FOR UPDATE`), or optimistic concurrency check (`WHERE version = old_version`).
- **Missing index / query plan regression**: Adding a millionth row flips the planner or leaves a new query doing a full table scan, burning 100% disk IOPS. *Mitigation*: Monitor slow query logs (`>100 ms`), run `EXPLAIN ANALYZE` in staging, and create indexes `CONCURRENTLY` so live writes aren't locked.
- **Disk fills up**: WAL cannot append new entries, freezing every write immediately. *Mitigation*: Alert at `70%` disk utilization and configure automated storage scaling / old log pruning.

## Trade-offs

| Isolation Level | Dirty Reads? | Non-Repeatable Reads? | Phantom Reads / Write Skew? | Performance & Concurrency |
| :--- | :--- | :--- | :--- | :--- |
| `READ UNCOMMITTED` | Possible | Possible | Possible | Highest concurrency, almost never used in production |
| `READ COMMITTED` | Prevented | Possible | Possible | Fast; default in PostgreSQL (fine with atomic updates or `FOR UPDATE`) |
| `REPEATABLE READ` | Prevented | Prevented | Write skew still possible under MVCC snapshot isolation! | Good balance; default in MySQL InnoDB |
| `SERIALIZABLE` | Prevented | Prevented | Prevented | Strictest correctness; higher retry rate on contended transactions |

## Common mistakes

- **Using app-level `if balance >= amount:` without DB locking**: Checking balance in Python, waiting 2 ms, then updating the DB creates a classic **Time-of-Check to Time-of-Use (TOCTOU)** race condition under concurrent requests. Enforce checks atomically in SQL (`WHERE balance >= amount`) or with `SELECT ... FOR UPDATE`.
- **Creating indexes on every column**: Every extra index accelerates reads while slowing down every `INSERT`, `UPDATE`, and `DELETE` (because the DB must update every index B-Tree too) and bloating RAM buffer pool usage.
- **Opening unpooled DB connections per serverless function or request**: A traffic spike opens thousands of TCP/TLS + DB worker sessions, crashing database RAM before CPU saturates. Always route through a connection pool.
- **Trusting `UUIDv4` as a clustered primary key on large tables**: Random UUIDs destroy B-Tree cache locality once tables outgrow RAM, turning fast sequential page appends into slow random disk I/O. Prefer `BIGINT` or time-ordered `UUIDv7`.
- **Running `CREATE INDEX` without `CONCURRENTLY` (PostgreSQL) in production**: Standard index creation takes a write lock on the table, blocking all live inserts/updates for minutes while scanning millions of rows.

## Go deeper

Senior engineers look underneath SQL syntax to the storage engine mechanics that dictate production behavior:

- **WAL & `fsync` physics**: Updating a random B-Tree page scattered across a 100 GB file on every commit would force slow random disk writes. Instead, databases append sequential redo/undo records to the **Write-Ahead Log (WAL)** (`fsync` sequentially at ~microseconds-to-1ms) and mark dirty pages in the **RAM Buffer Pool**, flushing dirty pages in background checkpoints. That turns random write performance into sequential append speed while keeping full durability!
- **MVCC (Multi-Version Concurrency Control) and Vacuuming**: In engines like PostgreSQL, `UPDATE` doesn't overwrite a row in place—it marks the old tuple with an expiration transaction ID (`xmax`) and writes a new version (`xmin`). That means long `SELECT` reports read a consistent old snapshot without ever blocking live `INSERT`/`UPDATE` writers! The hidden operational price: old dead row versions accumulate and cause **table bloat** unless background **Autovacuum** sweeps reclaim space and "freeze" old transaction IDs to prevent transaction ID wraparound.
- **Write Skew under Snapshot Isolation**: Even at `REPEATABLE READ` (MVCC Snapshot Isolation), two concurrent doctors could check "is at least 1 doctor still on call?" (both read `count = 2`), and each remove *themselves* in two separate rows—leaving `0` doctors on call! Because neither transaction modified the *same* row, row locks don't collide. Only true **`SERIALIZABLE`** (Serializable Snapshot Isolation / SSI) or explicit table/advisory locking catches write skew across disjoint rows.

## Interview questions

**Q:** What does each letter in ACID stand for, and how do databases actually achieve Atomicity and Durability?
**A:** Atomicity (all-or-nothing), Consistency (schema/constraint invariants hold), Isolation (concurrent transactions don't corrupt each other), and Durability (committed writes survive crashes). Databases achieve Atomicity and Durability primarily via a **Write-Ahead Log (WAL)**: modifications are logged sequentially and flushed (`fsync`) to disk before commit completes, letting the engine undo partial transactions or redo committed ones after a crash.

**Q:** Why can a read-modify-write balance check fail under PostgreSQL's default `READ COMMITTED` isolation?
**A:** Two concurrent transactions can both read `balance = $100`, validate that `$100 >= $80`, and then issue `SET balance = 20`, silently losing one withdrawal. Fix this with an atomic conditional update (`SET balance = balance - 80 WHERE balance >= 80`), `SELECT ... FOR UPDATE`, or optimistic versioning (`WHERE version = v`).

**Q:** Why does adding an index speed up reads yet slow down writes?
**A:** An index maintains a sorted auxiliary structure (usually a B-Tree) mapping key values to row pointers, turning `O(N)` full table scans into `O(log N)` lookups. However, every `INSERT`, `UPDATE` (on indexed columns), or `DELETE` must also modify and rebalance every affected index, consuming extra CPU, WAL bytes, and disk I/O.

**Q:** Why do production systems put PgBouncer or RDS Proxy in front of a relational database?
**A:** Relational database processes consume significant RAM and OS context-switching overhead per connection. A connection pooler multiplexes thousands of mostly-idle application sockets over a small, bounded pool of active database connections sized to available CPU cores.

**Q:** What is Write Skew, and why doesn't standard Snapshot Isolation prevent it?
**A:** Write Skew happens when two concurrent transactions read an overlapping precondition (such as two on-call doctors checking that someone else stays on duty) and then update *disjoint* rows—breaking a shared invariant. Because they modify different rows, no row-level write lock conflicts; preventing it requires `SERIALIZABLE` isolation or locking a shared parent/guard record.

## Practice

- [SQL vs NoSQL](/system-design/databases/sql-vs-nosql)
- [Database Indexing](/system-design/databases/indexing)
- [Database Replication](/system-design/databases/replication)
- [Database Sharding](/system-design/databases/sharding)
- Spot concurrency and query bugs in [Debug Drills](/debug).

## Key takeaways

- Databases ensure crash-safe persistence using an append-only **Write-Ahead Log (WAL)** paired with an in-memory **Buffer Pool** and background disk checkpoints.
- **ACID** protects data integrity across failures and concurrent users, though default isolation (`READ COMMITTED`) still requires explicit atomic updates or locking for read-modify-write invariants.
- **Indexes** cut queries from seconds to milliseconds by replacing `O(N)` scans with `O(log N)` B-Tree traversals, at the cost of extra disk space and write amplification.
- Always pair relational databases with **connection pooling** and time-ordered primary keys (`BIGINT` or `UUIDv7`) for predictable production scaling.
