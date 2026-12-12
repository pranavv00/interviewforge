---
title: "SQL vs NoSQL"
description: "Choose between relational SQL and NoSQL databases by evaluating data models, ACID needs, query patterns, and horizontal scaling."
difficulty: beginner
---

Choosing between a relational (**SQL**) database and a non-relational (**NoSQL**) database is one of the earliest architectural forks in nearly every system design interview. Candidates often answer from habit ("just use MongoDB for scale" or "always pick Postgres"), whereas interviewers want to hear how data relationships, write throughput, transaction guarantees, and query flexibility drive the choice.

Neither category is universally faster or more scalable—each makes deliberate structural trade-offs around joins, schemas, consistency, and distributed partitioning.

## In plain English

Imagine organizing all customer orders for a growing business:

- **SQL (the organized accountant)**: Works like a tightly structured ledger with separate linked tabs for `Customers`, `Orders`, and `Products`. Every row obeys strict column rules (an order cannot belong to a nonexistent customer), and you can ask complex cross-tab questions instantly ("total revenue from repeat buyers in Seattle last month").
- **NoSQL (the specialized filing drawer)**: Instead of forcing everything into linked tables, you store data in the exact shape your app reads it—like putting a customer's entire order receipt in one self-contained folder (**Document DB**) or filing millions of fast sensor pings in numbered slots (**Key-Value / Wide-Column DB**). Looking up one folder by ID is blazing fast, though answering unexpected cross-folder questions later takes extra work.

## How it works

### Relational (SQL) databases

Relational databases (PostgreSQL, MySQL, SQL Server) store data in normalized tables linked by **primary keys** and **foreign keys**, enforcing **schema-on-write** (the engine rejects invalid types or broken references at write time) and **ACID** multi-row transactions. Because data is normalized—stored once without duplication—you query flexibly with `JOIN`, `GROUP BY`, and ad-hoc `WHERE` filters even for questions you did not anticipate on day one.

### The four NoSQL families

"NoSQL" is not one architecture—it covers four distinct storage models optimized for specific access patterns:

1. **Key-Value stores** (DynamoDB simple KV, Redis): Treat values as opaque payloads indexed by a single primary key. Deliver predictable sub-millisecond to single-digit millisecond lookups at enormous horizontal scale.
2. **Document stores** (MongoDB, Firestore): Store nested JSON/BSON documents where related child items (like order line items or comments) sit embedded together, eliminating joins on primary reads.
3. **Wide-Column stores** (Apache Cassandra, ScyllaDB, Google Bigtable): Group rows by a **partition key** and sort them on disk by **clustering keys** using LSM-Trees (Log-Structured Merge-trees)—built for gigantic write volume and time-series queries across dozens of nodes.
4. **Graph databases** (Neo4j, Amazon Neptune): Store entities as nodes and relationships as first-class edges (`index-free adjacency`), turning 4-hop friend-of-friend or fraud-ring queries into fast pointer traversals rather than massive SQL self-joins.

> [!NOTE]
> **Schema-on-Write vs. Schema-on-Read:** Document NoSQL databases do not eliminate schemas—they push schema validation out of the database engine into your application code. Every service reading old and new document shapes must still handle missing or renamed fields gracefully.

## Worked example

Consider designing an **E-Commerce Checkout & Order History** service where a user purchases the *last remaining* jacket (`sku=99`, `stock=1`) while another user browses the exact same SKU simultaneously.

| Operation | SQL (PostgreSQL) execution | NoSQL (Document / KV) execution | Trade-off revealed |
| :--- | :--- | :--- | :--- |
| 1. Check & deduct stock | `BEGIN; UPDATE inventory SET stock = stock - 1 WHERE sku = 99 AND stock > 0;` (row lock prevents negative stock) | Requires explicit conditional write (`ConditionExpression: stock > 0`) on single item; cross-item cart checks need DynamoDB transactions | SQL handles multi-row atomic inventory + order creation naturally |
| 2. Create order record | Inserts into `orders` and `order_items` in the **same ACID transaction**; either both succeed or both roll back | Writes one self-contained `Order` document containing embedded `items: [...]` array + snapshot of price/title | Embedded NoSQL doc reads back in 1 fast key lookup (`0` joins) |
| 3. User updates shipping address later | `UPDATE users SET address = ...` (only 1 row changes; foreign key keeps past order snapshots separate if copied) | If `user_name` was duplicated inside 500 past documents, either keep historical snapshots or fan out 500 background updates | Denormalization speeds reads at the cost of write amplification on shared edits |
| 4. Ad-hoc finance report ("refunds by category in Q4") | Single SQL `JOIN` across `orders`, `order_items`, and `products` | Cannot easily `JOIN` across documents; must stream CDC events to a separate analytics warehouse | SQL thrives on unplanned analytical queries; NoSQL requires pre-planned access patterns |

## Design

### Capacity and numbers

Why do engineers use both SQL and NoSQL inside the same architecture (**Polyglot Persistence**)? Compare two real workloads:

- **Workload A — Financial Payments Ledger**:
  - Scale: `20M` users, `2,500` peak TPS, `500 bytes` per transaction row.
  - Daily storage: Say `20M` transactions/day $\times$ `500 B` = `10 GB/day` (`~18.25 TB` over 5 years, compressible or archival-partitioned after 1 year to keep hot working data `<2 TB`).
  - Verdict: **SQL (PostgreSQL)** primary (`64 GB` RAM, fast NVMe) + `2` read replicas handles `2,500` TPS effortlessly while enforcing strict multi-row ACID debits and credits.
- **Workload B — Global Fleet IoT Telemetry**:
  - Scale: `5 million` connected devices reporting `1 KB` telemetry every `10 seconds` = **`500,000` writes/sec** sustained!
  - Storage: $500,000 \times 86,400 \times 1\text{ KB} = 43.2\text{ TB/day}$!
  - Verdict: A single SQL primary would choke at `~10k–30k` sustained transactional writes/sec and run out of disk in hours. **Wide-Column NoSQL (Cassandra / ScyllaDB)** partitioned by `(device_id, day_bucket)` across `~100` nodes (`500,000` writes/sec `* RF=3` = `1.5M` replica writes/sec, at `~15,000` writes/sec per node) absorbs `500,000` writes/sec horizontally using append-only LSM disk I/O!

### Architecture: Polyglot Persistence

```text
                       [API Gateway / Services]
                        /         |          \
                       v          v           v
              [Order/Pay Svc] [Catalog]  [Telemetry Svc]
                     |            |            |
                     v            v            v
               [PostgreSQL]  [MongoDB /   [Cassandra /
               (ACID + JOINs) DynamoDB]    Wide-Column]
               (Primary+Repl) (Doc/KV)    (500k writes/s)
```

### Configuration choices

- **SQL production baseline**: Use `BIGINT` or `UUIDv7` primary keys, explicit foreign keys, PgBouncer connection pooling, and read replicas for analytical/dashboard reads.
- **NoSQL partition design**: Design tables **access-pattern first**—define every exact query (`get_orders_by_user_sorted_by_date`) before creating tables, and pick high-cardinality partition keys (`device_id#2026-12-13`, never low-cardinality `country`) so traffic spreads evenly across shards.
- **Quorum tuning (Wide-Column)**: Configure `LOCAL_QUORUM` on writes and reads across `RF = 3` replicas within each region so reads reflect recent writes without paying cross-ocean latency.

### Failure modes

- **N+1 / application-side joins in NoSQL**: A team stores `users` and `posts` in separate MongoDB/DynamoDB collections and runs `100` sequential `get_user(id)` queries inside a loop for every feed render. *Mitigation*: Denormalize display fields (`author_name`, `avatar`) into `posts`, or batch keys (`BatchGetItem`), or pick SQL when relational joins dominate.
- **NoSQL hot partition meltdown**: Using `status = 'ACTIVE'` or `date = '2026-12-13'` as the sole partition key routes `100%` of writes onto **1 node** of a 40-node cluster. *Mitigation*: Add high-cardinality prefixes or composite keys (`tenant_id#date` or random shard suffix `date#0..15`).
- **Unsharded SQL write exhaustion**: Reaching `30k+` sustained indexed writes/sec on one primary saturates disk IOPS and WAL locks. *Mitigation*: Archive cold rows, batch/queue non-critical writes, or shard horizontally by `tenant_id`/`user_id`.

## Trade-offs

| Database Type | Data Model | Joins & Ad-Hoc Queries | Horizontal Write Scale | Transactions | Best Fit |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Relational (PostgreSQL, MySQL) | Normalized tables | Native, flexible, optimizer-driven | Harder (requires explicit sharding) | Full multi-row ACID | Payments, bookings, SaaS core, relational integrity |
| Document (MongoDB, Firestore) | Nested JSON/BSON docs | Limited `$lookup` (best avoided at scale) | Built-in sharding | Multi-doc ACID (slower across shards) | Product catalogs, user profiles, CMS, rapid schema iteration |
| Key-Value (DynamoDB KV, Redis) | Key $\rightarrow$ Value | None (lookup by key only) | Massive (auto-partitioned) | Single-item atomic / small Tx limits | Sessions, shopping carts, feature flags, high-QPS lookups |
| Wide-Column (Cassandra, Bigtable) | Partition + clustered sorted rows | None (must pre-model per query) | Massive (linear masterless nodes) | Lightweight per-partition only (LWT) | Time-series logs, IoT, messaging history, audit streams |
| Graph (Neo4j) | Nodes + directed edges | Fast multi-hop traversals | Harder (graph partitioning is tricky) | ACID on single cluster | Fraud detection, knowledge graphs, social recommendations |

## Common mistakes

- **Saying "SQL cannot scale"**: Relational databases routinely handle tens of thousands of QPS vertically and scale horizontally via Vitess (MySQL) or Citus (PostgreSQL). Say instead: "SQL optimizes for ACID integrity and joins on one node, while NoSQL partitions across commodity nodes out of the box."
- **Choosing NoSQL while still needing complex multi-table queries**: Picking Cassandra or DynamoDB and then discovering product requirements need sorting by 5 arbitrary filters forces painful secondary tables or full-cluster scans.
- **Ignoring PostgreSQL `JSONB` for hybrid data**: Teams migrate an entire relational stack to MongoDB just because `user_preferences` has variable keys, when a `JSONB` column with a `GIN` index inside PostgreSQL handles 95% relational + 5% dynamic attributes cleanly.
- **Assuming NoSQL means "zero schema planning"**: Actually, NoSQL demands *stricter* upfront query planning than SQL because changing access patterns later often requires backfilling millions of denormalized records.
- **Equating "eventual consistency" with every NoSQL engine**: Many modern NoSQL stores offer tunable consistency (`ConsistentRead=true` in DynamoDB, `ALL`/`QUORUM` in Cassandra, `majority` write concern plus `linearizable` read concern in MongoDB)—at the price of latency and partition availability.

## Go deeper

Senior architects evaluate storage engines by disk layout and global coordination costs rather than query syntax alone:

- **B-Trees (SQL defaults) vs. LSM-Trees (Wide-Column/Dynamo defaults)**: Most SQL engines store pages in **B+Trees**, performing in-place page updates—great for consistent point and range reads, though random updates incur write amplification and page splits. Wide-column engines like Cassandra (and embedded engines like RocksDB) use **LSM-Trees** (Log-Structured Merge-trees): writes append sequentially to a commit log + in-memory `memtable`, then flush as immutable sorted `SSTables` merged asynchronously in background **compaction**. That turns random writes into pure sequential throughput (`10x+` faster writes!), while trading slightly slower reads (which must check `memtable` + multiple `SSTables` guarded by Bloom filters) and periodic compaction disk I/O spikes.
- **DynamoDB Single-Table Design**: Rather than replicating SQL tables one-to-one, DynamoDB experts co-locate distinct entity types (`USER#42`, `ORDER#901`) inside a single physical table using generic `PK` (Partition Key) and `SK` (Sort Key) attributes—allowing one single `Query` network call to fetch a user's profile *and* their last 10 orders simultaneously without joins.
- **Distributed SQL ("NewSQL" — Spanner, CockroachDB, TiDB)**: Combines familiar relational SQL + ACID transactions *and* automatic Raft-sharded horizontal scaling. You gain serializable ACID transactions across shards (Spanner goes further, to strict serializability), at the cost of higher write latency (`1–2` cross-node consensus RTTs per commit) and careful attention to hot range keys.

## Interview questions

**Q:** When would you confidently choose a relational SQL database over NoSQL?
**A:** Choose SQL when your data has clear many-to-many relationships, requires multi-row ACID transactions (financial ledgers, seat bookings, inventory), demands flexible ad-hoc queries/reporting, and fits within a single primary's write ceiling (or scales easily with read replicas and caching).

**Q:** Why can Wide-Column stores like Cassandra handle far higher sustained write rates than traditional SQL engines?
**A:** First, Cassandra partitions data across many leaderless nodes by partition key so there is no single primary write bottleneck. Second, each node uses an LSM-Tree engine that appends writes sequentially to a commit log and in-memory `memtable` instead of updating scattered B-Tree disk pages randomly.

**Q:** What happens if you pick a NoSQL document store for data that turns out to be heavily relational and interconnected?
**A:** You end up performing joins inside application code (`N+1` queries, slowing latency and inflating network traffic) or duplicating fields everywhere—causing complex synchronization bugs whenever shared fields (like usernames or prices) change.

**Q:** How does "access-pattern-first" modeling in DynamoDB or Cassandra differ from SQL modeling?
**A:** In SQL, you normalize entities around their intrinsic relationships first and write new `JOIN` queries later. In DynamoDB or Cassandra, you list your exact read queries first and shape partition keys, sort keys, and denormalized duplicates specifically to satisfy each query in a single partition lookup.

**Q:** When does a Graph database outperform both SQL and Document stores?
**A:** Whenever queries traverse `3+` variable-depth hops across interconnected entities (such as "find all accounts within 4 degrees of a known fraudster sharing a device or IP"). SQL requires expensive multi-way self-joins that degrade exponentially with depth, whereas graph engines follow direct node-to-edge memory pointers in constant time per hop.

## Practice

- [Database Basics](/system-design/core-components/database-basics)
- [Database Indexing](/system-design/databases/indexing)
- [Database Sharding](/system-design/databases/sharding)
- [Database Consistency Models](/system-design/databases/consistency-models)
- Drill database trade-offs in [Pattern Trainer](/patterns) or [AI Mock Interview](/mock).

## Key takeaways

- **SQL databases** optimize for normalized schemas, ad-hoc joins, and multi-row ACID integrity; **NoSQL families** optimize for specific access patterns and native horizontal partitioning.
- Understand all four NoSQL models (**Key-Value, Document, Wide-Column, Graph**) rather than lumping them together.
- Production systems often combine both (**Polyglot Persistence**): ACID SQL for core transactional state paired with Redis/KV or Wide-Column stores for high-velocity telemetry or timelines.
- Always design NoSQL partition keys for **high cardinality and uniform write distribution**—a single hot partition defeats horizontal scaling.
