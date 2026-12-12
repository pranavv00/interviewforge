---
title: "Caching"
description: "Speed up reads and offload databases using multi-layer caching, TTL strategies, eviction, and stampede protection."
difficulty: beginner
---

Caching stores copies of frequently accessed data in faster, temporary storage—usually RAM or geographically close edge servers—so repeated requests skip expensive disk reads, network hops, or heavy recomputation. It is the highest-leverage tool in system design for cutting latency by an order of magnitude while shielding databases from overwhelming read traffic.

Interviewers expect more than "just put Redis in front of the database." You need to size cache memory realistically, reason about hit ratios, plan cache invalidation, and prevent catastrophic failures like cache stampedes.

## In plain English

Think of studying for a challenging closed-book physics exam (with one sheet of notes allowed):

1. All 1,000 formulas live inside a thick **textbook** (**the database**). Flipping to the right chapter and page works every time, yet takes 30 seconds per lookup.
2. So you copy the 15 formulas you use constantly onto a **one-page cheat sheet** (**the cache**) taped to your desk.
3. Whenever a problem needs a formula, you glance at your cheat sheet first. Finding it there (**cache hit**) takes half a second.
4. If the formula isn't on the sheet (**cache miss**), you open the textbook, find it, and squeeze it onto your sheet—erasing an old formula you haven't needed all week (**eviction**) if the page is full.

## How it works

### Locality of reference

Caching works because real-world traffic is heavily skewed, obeying **temporal locality** (items accessed recently will likely be accessed again soon) and the **80/20 rule** (often `80%+` of reads hit `20%` or fewer of total records—like viral posts, active users, or popular products).

### The multi-layer cache hierarchy

A modern request passes through several caches before touching durable database storage:

1. **Client / Browser cache**: Stores images, CSS, JS, and API responses locally (`Cache-Control` headers) at `0 ms` network latency.
2. **CDN edge cache**: Serves static assets and cacheable public pages from regional POPs tens of miles from users (`5–20 ms`).
3. **In-process local (L1) cache**: Tiny dictionary inside the app server's own RAM (`~100 nanoseconds`—zero network cost, ideal for static config or ultra-hot read-only keys).
4. **Distributed in-memory (L2) cache**: Shared cluster like **Redis** or **Memcached** (`~0.5–1 ms` over datacenter network), consistent across all stateless app nodes.
5. **Database buffer pool**: The database engine's own RAM cache of hot disk pages.

### Why Cache Hit Ratio matters so much

$$\text{Cache Hit Ratio} = \frac{\text{Cache Hits}}{\text{Cache Hits} + \text{Cache Misses}}$$

Notice the inverse effect on the database (**Cache Miss Rate** $= 1 - \text{Hit Ratio}$): dropping from a `99%` hit rate (`1%` misses) to a `90%` hit rate (`10%` misses) doesn't feel 9% worse—it multiplies database read traffic by **10x**!

> [!TIP]
> Caching transforms both **latency** (RAM takes `<1 ms` vs `10–50 ms` for complex SQL queries) and **cost** (serving `100,000 QPS` from a small Redis cluster costs a fraction of scaling 20 relational read replicas).

## Worked example

Consider a product detail endpoint receiving `10,000 QPS`. Without caching, every query takes `20 ms` on PostgreSQL, which tops out at `1,200 QPS` before saturating. Now introduce a Redis cache (`0.8 ms` hit latency) achieving a `95%` cache hit ratio, with a `300-second` TTL (Time To Live).

| Scenario | Frequency | Execution path | Latency | DB QPS generated |
| :--- | :--- | :--- | :--- | :--- |
| Cache Hit (`95%`) | `9,500 QPS` | App checks Redis -> found `product:88` -> returns JSON | `~1.0 ms` | `0 QPS` |
| Cache Miss (`5%`) | `500 QPS` | App checks Redis (miss) -> queries PostgreSQL (`20 ms`) -> writes Redis (`TTL 300s`) | `~22 ms` | `500 QPS` |
| Product Price Edit | `~1 QPS` | Admin updates PostgreSQL -> deletes `product:88` from Redis (`DEL`) | `~12 ms` | `1 write QPS` |

Look at the combined impact:
- **Database load**: Drops from `10,000 QPS` (instant meltdown) to **`500 QPS`** (comfortably under the `1,200 QPS` ceiling).
- **Average latency**: $(0.95 \times 1.0\text{ ms}) + (0.05 \times 22\text{ ms}) = 0.95 + 1.10 = 2.05\text{ ms}$—nearly **10x faster** than hitting PostgreSQL directly!

## Design

### Capacity and numbers

Let's size a Redis cluster for a social app with `50 million` total user profiles (`2 KB` JSON each = `100 GB` total DB data) serving `80,000` profile read QPS:

- **Working set sizing (80/20 rule)**: Caching the hottest `20%` of profiles covers most traffic: $0.20 \times 50\text{ million} = 10\text{ million}$ active user profiles.
- **Raw memory**: $10,000,000 \times 2\text{ KB} = 20\text{ GB}$.
- **Overhead + fragmentation**: Redis key/value metadata, jemalloc fragmentation, and replication buffers typically add `~25–30%` overhead: $20\text{ GB} \times 1.3 = 26\text{ GB}$.
- **Target `70%` max memory utilization**: Keep headroom so eviction stays smooth and copy-on-write snapshots don't trigger OOM crashes: $26\text{ GB} / 0.70 \approx 37\text{ GB}$ usable RAM.
- **Cluster layout**: Provision `3` primary shards of `16 GB` RAM each (`48 GB` total usable primary RAM), each paired with `1` replica (`6` nodes total across `3` AZs). Each shard handles `80,000 / 3 ≈ 26,700 QPS`—well within a single Redis node's `~80,000–100,000` simple `GET` ops/sec limit—and holds `26 GB / 3 ≈ 8.7 GB` of data, about `54%` of its `16 GB`.

### Architecture

```text
                        [App Servers (Stateless)]
                          /         |         \
                (L1 local)          | (L2 shared)
                    v               v
            [In-Memory Map]   [Redis Cluster (3 Shards)]
             (top 1k hot       (consistent hashing /
              keys, 2s TTL)     hash slots, 16GB each)
                                    |
                               (5% misses)
                                    v
                          [PostgreSQL + Replicas]
```

### Configuration choices

- **Eviction policy**: Set `maxmemory-policy allkeys-lru` (evict Least Recently Used keys when full) or `allkeys-lfu` (evict Least Frequently Used for highly skewed read patterns).
- **TTL with jitter**: Instead of fixed `TTL = 300s`, set `TTL = 300s + random(0, 60s)` so keys loaded during a morning surge don't all expire on the exact same second later.
- **Store compact serialization**: Serialize objects with `MessagePack`, `Protobuf`, or compressed JSON (`zstd` if payloads exceed `2–4 KB`) to double effective cache capacity and cut network bandwidth.

### Failure modes

Every distributed cache faces three classic production failure modes:

1. **Cache Stampede (Thundering Herd)**: A viral key (`celebrity_profile`) expires or gets invalidated, and `5,000` concurrent requests miss simultaneously and fire the same expensive SQL query at the DB.
   - *Mitigation*: Use **request coalescing** (`singleflight` / distributed mutex so only 1 caller queries DB while others wait), **probabilistic early expiration** (recompute asynchronously slightly before TTL ends), or serve slightly stale data while refreshing in the background.
2. **Cache Penetration**: Malicious bots or broken clients request keys that do not exist in the DB (`GET /users/-999`). Because nothing exists to cache, 100% of those misses punch straight through Redis to PostgreSQL!
   - *Mitigation*: Cache explicit null/not-found markers (`"__NULL__"` with a short `30–60s` TTL) or place an in-memory **Bloom filter** in front of the DB to reject impossible keys in microseconds.
3. **Hot Key Saturation**: One mega-viral key receives `200,000 QPS`, overwhelming the single Redis shard owning that key's hash slot even though other shards sit at 5% CPU.
   - *Mitigation*: Put an L1 local in-process cache (`1–3s` TTL) on app servers for hot keys, or replicate the hot key across `N` sub-keys (`post:99#0` .. `post:99#9`) and read one at random.

> [!WARNING]
> Never let Redis run completely dry on failover recovery if your database cannot survive cold-cache traffic! When a cold cache restarts with `0%` hit rate, protect the database with **cache warming** (pre-loading top keys), gradual traffic ramp-up, and DB concurrency rate limiters.

## Trade-offs

| Cache Type | Typical Latency | Shared across nodes? | Max practical size | Best fit |
| :--- | :--- | :--- | :--- | :--- |
| L1 In-Process RAM | `~100 ns` | No (each server diverges briefly) | `~100 MB – 2 GB` per node | Immutable configs, extreme hot keys (`1–5s` TTL) |
| Redis (L2) | `~0.5 – 1.5 ms` | Yes | Tens of GB to TBs (sharded) | Rich structures (sorted sets, hashes, rate limits, leaderboards) |
| Memcached (L2) | `~0.4 – 1 ms` | Yes | Tens of GB to TBs (sharded) | Multi-threaded pure string/blob caching at massive QPS |
| CDN Edge | `~5 – 25 ms` | Globally per POP | TBs across edge POPs | Static assets, images, public API responses |

## Common mistakes

- **Treating cache as primary durable storage**: In-memory caches can evict keys anytime under memory pressure or lose recent writes on crash. Always treat the database as the source of truth (or carefully understand Redis AOF/RDB durability boundaries).
- **Skipping TTLs on cached entries**: Storing keys without expiration lets obsolete records accumulate forever until eviction starts kicking out actively needed hot keys.
- **Caching giant unsplit objects (`5–10 MB`)**: Fetching a 10 MB blob from Redis saturates network cards and stalls Redis's single-threaded command loop for every other client. Split large collections or store compressed chunks.
- **Using `KEYS *` or unbounded `HGETALL` in production Redis**: Redis executes commands sequentially on its main event loop thread; an `O(N)` scan over 10 million keys freezes the entire cache for seconds, causing global timeouts. Always use bounded pagination or `SCAN`.
- **Ignoring the cold-cache startup cliff**: An empty cache after a regional outage routes `100%` of reads straight to the database—design capacity headroom or rate-limit misses so the DB stays alive while the cache refills.

## Go deeper

Senior engineers look past simple `GET`/`SET` usage to cache internals and resilience patterns:

- **Redis vs. Memcached internals**: Classic Redis runs request execution on a **single main thread** with an async I/O event loop (newer versions add threaded socket I/O, yet command execution remains single-threaded). That eliminates lock contention and allows atomic Lua scripts and rich data structures (`ZSET`, `HyperLogLog`, `Streams`), though one slow command blocks everyone. **Memcached** uses a multi-threaded **slab allocator** (pre-dividing RAM into size-classed chunks to avoid fragmentation), scaling vertically across many CPU cores for pure `get/set` blob workloads.
- **Probabilistic Early Expiration (XFetch)**: Instead of coordinating distributed locks to stop stampedes when a key expires at `t = 300s`, each reader checks locally if `current_time - delta * beta * ln(rand()) >= expiry_time` (where `delta` is how long computing the value takes). As expiry nears, a single random request smoothly refreshes the cache *before* the key actually disappears—zero locks, zero stampedes!
- **Negative caching & Bloom filters**: When defending against random-ID enumeration attacks, caching `null` keys works until attackers spray millions of unique random IDs, polluting cache memory (`cache pollution`). A compact **Bloom filter** (`~1.2 bytes` per existing item at `1%` false-positive rate) holds `100 million` valid IDs in just **`~120 MB` of RAM**, rejecting bogus lookups before touching either Redis or PostgreSQL.

## Interview questions

**Q:** Why can a drop from 99% to 90% cache hit ratio overload a database?
**A:** Database traffic comes from cache *misses*, not hits. Going from `99%` to `90%` hits raises the miss rate from `1%` to `10%`—a **10x jump** in queries hitting your database.

**Q:** What is a cache stampede (thundering herd), and how do you prevent it?
**A:** It occurs when a heavily requested key expires (or gets evicted) and thousands of concurrent requests miss simultaneously, sending identical heavy queries to the database. Prevent it with request coalescing (`singleflight`), probabilistic early expiration, background refresh before TTL expiry, or jittered TTLs.

**Q:** How do you handle "cache penetration" when users request non-existent IDs repeatedly?
**A:** Cache empty/not-found results with a short TTL (`30–60s`), or check incoming IDs against an in-memory Bloom filter before querying the database.

**Q:** When would you add an in-process local cache in front of Redis?
**A:** When a few ultra-hot keys (such as viral posts, global feature flags, or celebrity profiles) would otherwise saturate one Redis shard's single thread or network interface. Keeping a `1–3 second` local RAM copy absorbs massive read QPS at nanosecond speed while bounding staleness.

**Q:** Why is `Redis` single-threaded for command execution, and what pitfall does that create?
**A:** Single-threaded execution avoids lock overhead and guarantees atomic operations like `INCR` and Lua scripts. The pitfall is that slow `O(N)` commands (`KEYS *`, huge `LRANGE`, or reading multi-megabyte values) block the entire Redis instance and spike latency for all clients.

## Practice

- [Cache Aside Pattern](/system-design/caching-strategies/cache-aside)
- [Write-Through Cache](/system-design/caching-strategies/write-through)
- [Write-Back (Write-Behind) Cache](/system-design/caching-strategies/write-back)
- [Cache Eviction Policies](/system-design/caching-strategies/eviction-policies)
- Practice cache sizing and invalidation in [AI Mock Interview](/mock) or [Arena](/arena).

## Key takeaways

- Caching leverages **locality of reference** (`80/20` skew) across browser, CDN, local RAM, Redis/Memcached, and DB buffer layers to slash latency and DB load.
- Size cache memory from the **active working set**, add `~30%` metadata overhead, target `<70%` utilization, and always jitter TTLs.
- Defend against the three classic cache hazards: **stampedes** (singleflight/early refresh), **penetration** (null caching/Bloom filters), and **hot keys** (L1 micro-cache/key splitting).
- Treat the cache as **ephemeral performance acceleration**, never as your durable system of record unless persistence and recovery bounds are explicitly engineered.
