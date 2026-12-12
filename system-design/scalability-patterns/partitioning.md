---
title: "Data Partitioning"
description: "Split big datasets into partitions by range, hash or lookup; handle hot keys, secondary indexes, rebalancing and cross-partition queries."
difficulty: intermediate
---

Partitioning splits a large dataset into smaller pieces so that each piece can be stored, queried and maintained on its own, often on different machines. It is how databases grow beyond one server and how huge tables stay fast. Interviewers want to hear you pick a partition key from the access pattern, predict hot spots, and explain what gets harder: cross-partition queries, secondary indexes and rebalancing.

## In plain English

A city phone book gets too heavy to carry, so the publisher splits it into volumes: A to F, G to L, and so on. Each volume is light, and to find "Garcia" you only open the G to L volume. That is **horizontal partitioning**: splitting rows.

A passport holds your photo and name, plus pages of every stamp you have ever received. Most of the time a border agent only needs the photo page. If you could carry a slim photo card and leave the stamp book at home, everyday checks would be faster. That is **vertical partitioning**: splitting columns that are used differently.

The trick is choosing how to split. Split the phone book by first letter and some volumes are thick (S) while others are thin (X). Split by something random and every volume is even, but you can no longer flip to "all names starting with G" in one place.

## How it works

### Vertical versus horizontal

| | Vertical partitioning | Horizontal partitioning |
| --- | --- | --- |
| Splits | Columns (or whole tables by feature) | Rows |
| Example | `users` core columns in one table, large `profile_bio` and preferences in another | Users 1 to 10M on partition 0, 10,000,001 to 20M on partition 1 |
| Helps with | Wide rows, columns with very different access frequency | Data too large or too busy for one node |

The rest of this lesson is about horizontal partitioning, the harder and more common topic. When partitions live on different servers, people usually call them **shards**; "partitioning" also covers splitting a table within one database server (as PostgreSQL's declarative partitioning does). The terms are often used interchangeably.

### Strategies

| Strategy | How a row is placed | Good at | Weak at |
| --- | --- | --- | --- |
| Range | By key range: dates, IDs, alphabet | Range scans ("orders this week"), easy archiving | Hot spots when new writes all go to the latest range |
| Hash | `hash(key)` decides the partition | Even spread of data and load | Range queries must hit every partition |
| List | Explicit values: country = 'DE' goes to EU partition | Data residency, regional locality | Uneven sizes; new values need mapping |
| Directory (lookup) | A mapping table records where each key lives | Moving individual tenants, very flexible | The directory is a dependency to scale and cache |
| Composite | Hash on one column, range on another: e.g. hash(user_id) then by month | Per-user time-ordered data | More complex routing |

### Choosing a partition key

The partition key should satisfy two goals at once:

1. **Most queries include it**, so they touch one partition. If you shard orders by `customer_id`, "show my orders" hits one shard, but "all orders for product 42" hits all of them.
2. **Load spreads evenly.** A key with few distinct values (country), or with skewed popularity (celebrity user IDs), concentrates traffic.

> [!TIP]
> Choose the partition key around transactional boundaries. Co-locate everything a transaction touches, including indexes, to avoid cross-shard commits.

### Secondary indexes

Efficient lookup by another field often uses a secondary index, and there are two designs:

- **Local (document-partitioned) index:** each partition indexes only its own rows. Writes stay local, but a query by the indexed field must ask every partition and merge the results (**scatter-gather**), and the slowest partition sets the latency.
- **Global (term-partitioned) index:** the index itself is partitioned by the indexed value, so an equality query hits one index partition but may still fetch rows from many data partitions. A write may update index partitions on other nodes. Synchronous updates add coordination, while asynchronous updates can leave the index briefly stale.

## Worked example

An e-commerce company stores orders: 2 billion rows of about 1 KB each, growing by 3 million per day. Queries: "a customer's orders" (most traffic), "orders in a date range" (reporting), and deletion of orders older than 3 years.

**Size it.**

```text
current data       = 2,000,000,000 x 1 KB = 2 TB
growth per year    = 3,000,000 x 365 x 1 KB = about 1.1 TB
3 years retained: 3 x 1.095 TB x 1.5 with indexes = 4.9275 TB
```

If one node comfortably holds 1 TB with room for maintenance, three years of retained orders need at least 5 nodes before replication, assuming even placement. Whole-month drops can retain an extra month (up to 31 x 3M x 1 KB x 1.5 = 139.5 GB), pushing the minimum to 6. Without deletions, (2 + 3.285) x 1.5 = 7.9275 TB. Use 8 nodes for the routing example, leaving headroom for skew.

**Option A: range partition by `created_at` (monthly).** Reporting by date is fast and deleting a month is a cheap `DROP`. But all of today's 3 million writes go to the current month's partition: a write hot spot. "Customer's orders" must search every month.

**Option B: hash partition by `customer_id`.** Writes and the main query spread evenly; each customer's orders are on one shard. Date-range reports scatter to every shard, which is acceptable for reporting, ideally served from a data warehouse.

**Choice:** hash by `customer_id` across shards for the online workload, and within each shard, range-partition by month so retention is a cheap `DROP` of old partitions. Reporting runs on a warehouse fed by change data capture.

**Plan for growth.** Do not use `hash(customer_id) mod 8`. Create a fixed, larger number of logical partitions, say 256, and map them to physical nodes:

```text
partition = hash(customer_id) mod 256
node      = lookup[partition]   (256 over 8 nodes = 32 each)
```

To grow to 16 nodes, move 16 partitions from each old node to a new node. Only those partitions are copied, about half the data, and the hash function never changes. Compare naive `hash mod 8` changing to `hash mod 16`: half the keys must move, and they all change owner the instant the formula changes, so the move cannot be done gradually. Growing from 8 to 9 nodes would be worse: a key stays only if `hash mod 8` equals `hash mod 9`, which holds for 1/9 of keys, so 8/9 of the data moves.

**Hot key.** One wholesale customer generates 5% of all orders:

```text
5% of 3,000,000 per day = 150,000 orders per day on one partition,
while an average partition gets 3,000,000 / 256 = about 11,700
```

That customer alone contributes 12.8 times the average partition load. With the other 95% spread evenly, the partition gets about 13.75 times the average. Fix it by splitting the hot key: choose a suffix from 0 to 9 per order (`customer_id#3`) and map the ten sub-keys to distinct partitions, and make reads for that customer query all 10 and merge. You pay 10x read fan-out for that one customer only.

## Design: partitioning in PostgreSQL

Declarative range partitioning within one PostgreSQL server:

```sql
CREATE TABLE orders (
    order_id    bigint      NOT NULL,
    customer_id bigint      NOT NULL,
    created_at  timestamptz NOT NULL,
    total_cents bigint      NOT NULL,
    PRIMARY KEY (order_id, created_at)
) PARTITION BY RANGE (created_at);

CREATE TABLE orders_2026_11 PARTITION OF orders
    FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE orders_2026_12 PARTITION OF orders
    FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

-- Partition pruning: the plan scans only orders_2026_12
EXPLAIN SELECT * FROM orders
WHERE created_at >= '2026-12-01' AND created_at < '2026-12-08';

-- Retention: drop a whole month instead of deleting row by row
DROP TABLE orders_2026_11;
```

Two details matter. The primary key must include the partition column (`created_at`), because PostgreSQL enforces uniqueness per partition. And the upper bound in `FOR VALUES ... TO` is exclusive, so consecutive months do not overlap. Dropping a partition avoids the bloat and long-running transactions that a massive `DELETE` would cause, though `DROP TABLE` on the partition requires an `ACCESS EXCLUSIVE` lock on the parent. The composite primary key allows the same `order_id` at different timestamps.

### Request routing

Something must know which partition holds a key:

```text
 client --> app (library knows the partition map)  --> shard 3
 client --> routing proxy / query router            --> shard 3
 client --> any node, which forwards to the owner   --> shard 3
```

The partition map usually lives in a coordination service or configuration store, and routers cache it. During a move, the router must handle a key whose partition is in transit, typically by having the old owner reject or forward requests until the map updates.

## Trade-offs

| Decision | Option A | Option B |
| --- | --- | --- |
| Strategy | Range: efficient scans, risk of hot latest range | Hash: even load, scans become scatter-gather |
| Partition count | Few large: simple, coarse rebalancing | Many small: smooth rebalancing, more metadata and per-partition overhead |
| Secondary index | Local: cheap writes, scatter-gather reads | Global: single-partition reads, async or costly writes |
| Routing | Client library: no extra hop | Proxy: simple clients, one more component |
| Cross-partition transactions | Avoid by design | Distributed transactions: correct but slow and complex |

## Common mistakes

- **Choosing a key the queries do not use.** If most queries filter by `customer_id` but you partition by `order_date`, every customer page fans out to all partitions. Start from the access patterns.
- **Monotonic keys with range partitioning.** Auto-increment IDs or timestamps send every new write to the last partition. Use hash partitioning for write-heavy keys or prefix the key with a hash.
- **Low-cardinality keys.** Partitioning by country gives one enormous partition for the biggest country. The key needs many distinct, evenly used values.
- **Modulo over physical nodes.** `hash mod N` with N equal to the node count forces a reshuffle on every resize. Use many fixed logical partitions or [consistent hashing](/system-design/scalability-patterns/consistent-hashing).
- **Ignoring cross-partition operations.** Joins, unique constraints across partitions and multi-row transactions get much harder. Design so the common operations stay inside one partition, and denormalize when needed.

## Go deeper

**Rebalancing strategies.** Three common approaches: a fixed number of partitions far larger than node count, moved whole between nodes; dynamic splitting, where a range partition splits when it exceeds a size threshold and halves are moved independently (common in range-partitioned stores); and partitions proportional to nodes, where each new node splits some existing partitions. Automatic rebalancing is convenient but dangerous during incidents: moving data adds load exactly when a node is struggling, and a slow node misdiagnosed as dead can trigger a cascade of moves. Many operators keep a human in the loop.

**Hot spots are dynamic.** A partition can become hot because of a viral item, a time-of-day pattern, or a tenant's batch job. Mitigations include splitting hot ranges, caching hot keys in front of the store, write sharding with suffixes (as in the worked example), and per-tenant rate limits.

**Cross-partition consistency.** A transfer between two accounts on different partitions needs a distributed transaction (two-phase commit, with its blocking failure modes) or a saga with compensation. Designs that keep invariants inside one partition (all of one customer's data together) avoid this entirely, which is the strongest argument for choosing the partition key around transactional boundaries.

**Locality and data residency.** List or directory partitioning can keep European users' data in EU regions for legal reasons, or place data near users for latency. This turns partitioning from a performance concern into a compliance one, and moving a user between regions becomes a migration workflow.

**Partition pruning is a contract.** Queries that wrap the partition column in a function, or compare it to a value only known at runtime in ways the planner cannot use, may scan every partition. Check query plans, not just schema.

## Interview questions

**Q: What is the difference between partitioning and sharding?**
Both split data. "Partitioning" is the general term and also covers splitting within one server; "sharding" usually means partitions spread across multiple servers. Many people use them interchangeably.

**Q: Range or hash partitioning for a write-heavy log keyed by timestamp?**
Hash (or hash prefix plus time), because range partitioning by time sends every new write to the latest partition. Use range within each hash partition if time-range queries and retention matter.

**Q: How do you handle a celebrity or hot key?**
Split it across several sub-keys with a suffix and fan out reads for that key, cache it aggressively, or give it a dedicated partition. Measure skew first.

**Q: How would you add nodes without moving most data?**
Use many fixed logical partitions mapped to nodes, or consistent hashing, so that only the reassigned partitions move.

**Q: How do you query by a field that is not the partition key?**
With a local secondary index and scatter-gather across partitions, or a global secondary index partitioned by that field and updated asynchronously. Alternatively, maintain a separate denormalized table keyed by that field.

**Q: Why might a database partitioned by month speed up data retention?**
Dropping an entire partition is a metadata operation, avoiding huge deletes that bloat tables, generate heavy write-ahead log traffic and hold long transactions.

## Practice

- Go deeper on distribution in [Sharding](/system-design/databases/sharding).
- Learn resize-friendly key placement in [Consistent Hashing](/system-design/scalability-patterns/consistent-hashing).
- Review how partitions are indexed in [Indexing](/system-design/databases/indexing).

## Key takeaways

- Pick the partition key from the dominant access pattern and check it spreads load evenly.
- Range partitioning serves scans; hash partitioning spreads load.
- Use many logical partitions mapped to nodes so growth moves only some data.
- Hot keys need explicit handling: splitting, caching or isolation.
- Secondary indexes and cross-partition transactions are where partitioning costs show up.
