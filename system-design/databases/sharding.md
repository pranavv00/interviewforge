---
title: "Database Sharding"
description: "Scale write throughput and multi-terabyte storage horizontally across database shards using smart shard keys, routing, and rebalancing."
difficulty: intermediate
---

Database sharding is horizontal partitioning across **multiple independent database servers**: instead of storing all rows on one giant machine, you split the dataset into disjoint subsets (**shards**) so each server owns only a fraction of the rows, CPU load, RAM, and disk. It is the standard solution when data exceeds multi-terabyte single-disk limits or write traffic saturates one primary database.

Because sharding breaks single-node joins, cross-shard ACID transactions, and easy schema changes, interviewers treat it as a powerful **last resort**—expecting you to justify your **shard key**, handle **hotspots**, and plan **resharding** cleanly.

## In plain English

Imagine printing an enormous dictionary containing every word and definition in the English language:

1. One single 10,000-page volume weighs 40 pounds—too heavy to carry, and only one person can flip through it at a time.
2. **Sharding** splits the book into **26 separate volumes**, `A` through `Z`, placed on 26 tables across the room.
3. Looking up **"Apple"** sends you straight to Volume A without touching Volumes B–Z.
4. Better yet, 26 readers looking up words starting with different letters work simultaneously in parallel! The catch? If someone asks "List all words whose definition mentions *water*," a clerk now has to search all 26 books and combine the answers (**scatter-gather**).

## How it works

### Shard routing schemes

Every incoming query needs a fast way to determine *which* shard owns the data using the chosen **Shard Key** (Partition Key):

1. **Hash-Based Sharding**: Compute `hash(shard_key) % num_shards` (or map via **consistent hashing** / logical virtual buckets).
   - *Strength*: Spreads sequential IDs (`user_id = 1, 2, 3...`) evenly across every server, avoiding write hotspots.
   - *Weakness*: Destroys range locality—queries like `WHERE user_id BETWEEN 100 AND 200` must check all shards unless you query one key at a time.
2. **Range-Based Sharding**: Assign contiguous key ranges (`A–F -> Shard 1`, `G–M -> Shard 2`, or by timestamp).
   - *Strength*: Fast range scans on a single shard; intuitive boundaries.
   - *Weakness*: Vulnerable to **temporal hotspots** (sharding by `created_at` puts 100% of today's new writes on the single latest shard while older shards sit idle!).
3. **Directory-Based (Lookup) Sharding**: Maintain a separate routing table (`tenant_id -> shard_id`) cached in proxies/memory.
   - *Strength*: Complete placement flexibility—you can move one giant enterprise customer onto its own dedicated shard without changing any hash formula!
   - *Weakness*: Extra lookup dependency (the directory must be highly available and heavily cached).

### Where routing lives

Routing logic runs either inside a **smart client library**, a dedicated **routing proxy tier** (such as Vitess `vtgate` or Citus coordinator), or inside the distributed database cluster itself (DynamoDB, Cassandra, CockroachDB).

> [!WARNING]
> Always exhaust **query optimization, proper indexing, caching, read replicas, and vertical scaling** before sharding a relational database. Once you shard, cross-shard joins and multi-row transactions become dramatically harder to build and operate.

## Worked example

Why do production engineers avoid raw `shard = user_id % num_physical_shards`? Suppose you start with `3` physical database servers (`P0, P1, P2`) and later add a `4th` server (`P3`). Compare **naive modulo** (`user_id % N`) against **virtual buckets** (`12` fixed logical shards `V0..V11` mapped to `P0..P2` via a tiny routing table).

| User ID | `Naive % 3` -> `Naive % 4` | Relocated (Naive)? | `Virtual (id % 12)` | Before (`3` DBs) | After (`4` DBs) | Relocated (Virtual)? |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `101` | `P2 -> P1` | **YES** | `V5` | `P1` | `P1` | No |
| `102` | `P0 -> P2` | **YES** | `V6` | `P1` | `P1` | No |
| `103` | `P1 -> P3` | **YES** | `V7` | `P1` | **`P3`** | **YES** (`V7` moved) |
| `104` | `P2 -> P0` | **YES** | `V8` | `P2` | `P2` | No |
| `105` | `P0 -> P1` | **YES** | `V9` | `P2` | `P2` | No |
| `106` | `P1 -> P2` | **YES** | `V10` | `P2` | `P2` | No |
| `107` | `P2 -> P3` | **YES** | `V11` | `P2` | **`P3`** | **YES** (`V11` moved) |
| `108` | `P0 -> P0` | No | `V0` | `P0` | `P0` | No |

Look at the stark difference:
- **Naive `user_id % N`**: Adding 1 server forced **`7 out of 8`** sample rows to migrate (across all IDs, `75%` move, since only IDs with `id % 12` in `{0, 1, 2}` keep the same server) simultaneously—triggering massive network copy and cache storms!
- **Pre-split Virtual Shards (`V0..V11`)**: `P0` keeps `V0..V2` (`V3` moves), `P1` keeps `V4..V6` (`V7` moves), `P2` keeps `V8..V10` (`V11` moves). Only **`3` logical buckets (`25%` of data)** move cleanly one bucket at a time onto `P3`, matching the theoretical minimum!

## Design

### Capacity and numbers

Suppose you design storage for a messaging platform serving `200 million` active users generating `120,000` sustained write QPS (`240,000` peak QPS) and `80 TB` of message data over 5 years (`~44 GB/day`):

- **Single shard capacity**: Suppose one high-availability PostgreSQL shard pair (1 Primary + 1 Replica on fast NVMe) safely holds `2 TB` active data (leaving headroom for vacuuming, indexes, and backup snapshots) and sustains `15,000` peak write QPS at `<60%` IOPS utilization.
- **Shard count by storage**: $80\text{ TB} / 2\text{ TB} = \mathbf{40}$ shards.
- **Shard count by peak write QPS**: $240,000 / 15,000 = \mathbf{16}$ shards.
- **Decision**: Storage drives capacity! Provision **`64` physical shards** (a clean power of two, giving `~1.25 TB` data and `~3,750` peak write QPS per shard—plenty of room for burst growth and skewed channels).
- **Logical virtual shards**: Pre-create **`4,096` logical shards** (`64` virtual buckets per physical host). Years later, scaling from `64` to `128` physical hosts simply shifts `32` logical buckets off each host cleanly without re-hashing a single key!

### Architecture

```text
                    [Stateless App Servers]
                              |
                              v
               [Shard Router / Proxy Pool]
             (Virtual Map: key -> V_bucket -> Physical)
             /                |                  \
            v                 v                   v
    +---------------+  +---------------+   +---------------+
    | Phys Shard 0  |  | Phys Shard 1  |   | Phys Shard 63 |
    | (V0..V63)     |  | (V64..V127)   |   | (V4032..4095) |
    | Primary+Repl  |  | Primary+Repl  |   | Primary+Repl  |
    +---------------+  +---------------+   +---------------+
```

### Configuration choices

- **Choose the Shard Key around your dominant query**:
  - For **Chat**: Shard `messages` by `channel_id` (not `message_id` or `user_id`!), so opening a room and loading the last 50 messages hits **1 single shard** cleanly.
  - For **Multi-tenant B2B SaaS**: Shard by `tenant_id` (co-locating `users`, `projects`, and `tasks` for a customer on one shard so intra-tenant SQL joins and ACID transactions continue working natively!).
- **Unique ID generation**: Auto-increment sequences collide across 64 independent shards! Use globally unique 64-bit IDs like **Snowflake IDs** (timestamp + shard/worker ID + sequence) or **UUIDv7** so primary keys remain unique and roughly time-ordered across shards.
- **High availability per shard**: Every shard is still a physical database—give each shard at least 1 synchronous/semi-sync standby replica in another Availability Zone so losing one shard host doesn't take down `1/64` of your users!

### Failure modes

- **Celebrity / Hot Shard**: One massive public Discord/Slack channel (`channel_id = 1`) or one Fortune-500 tenant receives `50,000` QPS while other shards idle at `2,000` QPS. *Mitigation*: Compound sharding `(channel_id, day_bucket)` or **key salting** (`channel_id#0..9`) for write spreading, or directory-based pinning that moves huge VIP tenants onto dedicated isolated hardware.
- **Scatter-Gather meltdown**: An endpoint searches by an un-sharded column (such as `WHERE username = 'maya'` when sharded by `user_id`), forcing the router to query all `64` shards simultaneously—so if **one** shard slows down, the entire request stalls at P99! *Mitigation*: Maintain a separate sharded **Global Secondary Index / Lookup Table** (`username -> user_id`, sharded by `hash(username)`), or push cross-shard search to Elasticsearch.
- **Partial shard outage**: Shard 17 loses both primary and replica temporarily. *Mitigation*: Return graceful shard-scoped errors for users on Shard 17 without letting retries starve proxy connection pools meant for the other 63 healthy shards (**bulkheads**).

## Trade-offs

| Sharding Scheme | Data Distribution | Range Scans | Resharding Effort | Best Fit |
| :--- | :--- | :--- | :--- | :--- |
| Hash + Virtual Buckets | Uniform (for high-cardinality keys) | Poor (must query shards individually) | Low (move logical buckets incrementally) | User profiles, URL shorteners, key-value workloads |
| Range-based | Prone to hotspots on recent ranges | Fast on single shard | Moderate (split hot ranges dynamically) | Time-series archives, alphabetically partitioned directories |
| Directory / Lookup Map | Fully customizable (isolate whales) | Depends on key mapping | Low (update directory row after copying) | Multi-tenant B2B SaaS with huge enterprise vs small users |
| Compound (`entity_id + bucket`) | Balances entity locality with bounded size | Fast within an entity bucket | Low | Huge chat rooms, IoT devices, celebrity timelines |

## Common mistakes

- **Using naive `key % N` on physical server count**: Adding a 9th shard forces moving `~89%` of existing rows across the network. Always decouple **logical shards** (e.g., `1,024` or `4,096` virtual partitions or consistent hashing rings) from **physical servers**.
- **Choosing a bad shard key**: Sharding a US-centric app by `country` overloads the US shard; sharding orders by `created_at` sends 100% of current inserts to one shard; sharding `users` by `user_id` and `orders` by `order_id` breaks single-shard user order history!
- **Expecting cross-shard `JOIN` and `ORDER BY LIMIT` to stay fast**: Scatter-gather joins across 64 shards blow up tail latency and memory. Co-locate related entities under one shared shard key or denormalize cleanly.
- **Forgetting global secondary lookups**: When `users` is sharded by `user_id`, logging in via `email` requires either a separate `email -> user_id` lookup table sharded by `email` or hitting every shard.
- **Thinking sharding removes the need for replication**: Sharding scales writes and storage across `64` machines—it actually *multiplies* the chance that at least one machine fails on any given day! Every shard still needs replicas for failover.

## Go deeper

Staff engineers dig into how real systems reshard online with near-zero downtime and keep global indexes fresh:

- **Zero-Downtime Online Resharding (Vitess VReplication / Citus / Spanner Splits)**: How do you move Virtual Bucket `V7` (`50 GB`) from Shard `P1` to `P3` while users are actively inserting and updating rows?
  1. Take a consistent snapshot of `V7` at a known binlog/WAL position (`LSN_0`) and copy it to `P3`.
  2. Start streaming live binlog/WAL events for `V7` from `P1` to `P3` (`CDC`) until `P3` lags by `<50 ms`.
  3. Briefly freeze writes for `V7` only (`~50–200 ms`), wait for final WAL catch-up, atomically flip the routing map (`V7 -> P3`), and resume writes on `P3`! Users notice at most a sub-second hiccup.
- **Global Secondary Indexes (Synchronous vs. Asynchronous)**: When maintaining a lookup index sharded differently from the main table (say `email -> user_id`), updating both atomically requires distributed two-phase commit (2PC—adds latency and blocks during partitions, used in Spanner/CockroachDB) or **asynchronous CDC updates** (eventual consistency—great for analytics/search, dangerous if two users simultaneously claim the same email!). For strict uniqueness like emails, systems either make `email` a synchronously locked separate transactional store or hash-partition the auth credential check separately before issuing `user_id`.
- **Key Salting for Mega-Hot Keys**: If one celebrity user or mega-channel generates `100,000` QPS, append a deterministic suffix `0..9` (`celebrity_id#3`) to spread writes across 10 shards. Reads must fan out across all 10 sub-keys and merge—a clean trade-off only for the top `0.01%` hot keys identified dynamically!

## Interview questions

**Q:** Why should you delay database sharding until vertical scaling, indexing, caching, and read replicas are no longer enough?
**A:** Sharding adds severe architectural complexity: cross-shard joins disappear or become slow scatter-gather calls, distributed transactions require expensive 2PC or Sagas, auto-increment IDs must be replaced, and schema migrations and resharding require specialized operational tooling.

**Q:** What makes a good shard key? Give a bad example and a good example for a multi-tenant SaaS app.
**A:** A good shard key has **high cardinality**, distributes reads and writes **evenly** without hotspots, and matches your **most frequent queries** so requests hit just 1 shard. A bad key is `plan_tier` (`free/pro/enterprise`—only 3 buckets, huge skew!). A good key is `organization_id` (or `user_id` for consumer apps), co-locating each tenant's records on one shard.

**Q:** How do you solve the problem of migrating data when adding new physical shards?
**A:** Never mod directly by the physical server count (`id % N`). Instead, hash keys into a large fixed number of **logical virtual shards** (say `4,096` buckets) or use **consistent hashing**. Adding a new server simply transfers a small fraction of logical buckets via snapshot + WAL tailing with a millisecond routing cutover.

**Q:** If your `users` table is sharded by `user_id`, how do you efficiently support `SELECT * FROM users WHERE email = ?` during login?
**A:** Maintain a separate lookup index table (`email_lookup(email PRIMARY KEY, user_id)`) sharded by `hash(email)`. Login checks the email shard in `O(1)` to retrieve `user_id`, then fetches the full profile from the `user_id` shard—avoiding a scatter-gather across every shard.

**Q:** How do you handle a "celebrity" hot shard when one single shard key receives 50x more traffic than all others?
**A:** Use **directory-based isolation** to move that heavy tenant onto dedicated hardware, or use **key salting** (appending `#0..#k` to split that specific key across `k` shards for writes, while reads merge those `k` partitions).

## Practice

- [Data Partitioning](/system-design/scalability-patterns/partitioning)
- [Consistent Hashing](/system-design/scalability-patterns/consistent-hashing)
- [Database Replication](/system-design/databases/replication)
- [SQL vs NoSQL](/system-design/databases/sql-vs-nosql)
- Practice designing sharded schemas in [AI Mock Interview](/mock).

## Key takeaways

- **Sharding** distributes rows horizontally across independent database servers to scale **writes** and **multi-terabyte storage** beyond one node's ceiling.
- Pick a **shard key** with high cardinality that aligns with dominant queries so single requests avoid expensive **scatter-gather** across all shards.
- Separate **logical virtual shards** from physical hosts so scaling the cluster moves only `1/N` of data cleanly online via snapshot + WAL catch-up.
- Even when sharded, every physical shard still requires **replication** for high availability and **Snowflake / UUIDv7 IDs** instead of local auto-increment counters.
