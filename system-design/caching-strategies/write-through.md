---
title: "Write-Through Cache"
description: "Keep cache and database synchronized using synchronous Write-Through updates, paired with read-through and race-safe ordering."
difficulty: intermediate
---

In a **Write-Through** caching strategy, data is written synchronously to **both** the cache and the underlying database before the write operation returns success to the caller. Almost always paired with **Read-Through** (where the cache layer itself fetches from the database on a miss), Write-Through eliminates the common stale-window after updates and guarantees newly written items are immediately warm for subsequent reads.

Interviewers ask about Write-Through to see whether you understand the real cost of synchronous double-writes—higher write latency, cache pollution from cold writes, and subtle concurrency ordering pitfalls.

## In plain English

Think of a meticulous double-entry bookkeeper tracking cash payments:

1. You hand over a `$100` receipt.
2. The bookkeeper keeps two books: a **quick pocket notebook** on the desk (**the cache**) and a **heavy fireproof ledger** inside the vault (**the database**).
3. Under **Write-Through**, the bookkeeper refuses to hand you a stamped "Done" confirmation until the `$100` is recorded in **both** the pocket notebook *and* the fireproof ledger.
4. Writing takes an extra moment because two books must be updated, yet anyone glancing at the pocket notebook one second later is guaranteed to see the exact updated balance—and if the pocket notebook burns up, the vault ledger still holds every cent safely!

## How it works

### Unified Read-Through + Write-Through path

In pure Write-Through, the application interacts with the **cache provider** (or a unified data-access proxy like DynamoDB DAX, Hazelcast, or an internal repository service) rather than juggling cache and DB independently:

1. **Write flow**:
   - Application calls `put(key, value)`.
   - Cache layer commits `value` to the **Database** first (or wraps DB + Cache update safely).
   - Once the Database confirms durability, the cache updates `key -> value` in memory and returns `200 OK` to the application.
2. **Read flow (Read-Through companion)**:
   - Application calls `get(key)`.
   - If present in cache -> instant RAM hit (`<1 ms`).
   - If evicted or expired -> cache provider transparently queries the DB, populates RAM with a TTL, and returns `value`.

Here is a complete Python example illustrating Read-Through + Write-Through with monotonic versioning so out-of-order updates cannot regress cached state:

```python
class WriteThroughStore:
    def __init__(self):
        self.db = {"sku:77": {"price": 25, "ver": 1}}
        self.cache = {}

    def get(self, key: str) -> dict | None:
        if key in self.cache:
            return dict(self.cache[key])
        row = self.db.get(key)
        if row is not None:
            self.cache[key] = dict(row)
            return dict(row)
        return None

    def put(self, key: str, price: int) -> dict:
        if price <= 0:
            raise ValueError("price must be positive")
        # 1. Commit to durable DB first and advance monotonic version
        next_ver = self.db.get(key, {}).get("ver", 0) + 1
        row = {"price": price, "ver": next_ver}
        self.db[key] = dict(row)
        # 2. Only overwrite cache if version is strictly newer
        cached = self.cache.get(key)
        if cached is None or row["ver"] > cached["ver"]:
            self.cache[key] = dict(row)
        return dict(row)

if __name__ == "__main__":
    store = WriteThroughStore()
    print(store.get("sku:77"))       # {'price': 25, 'ver': 1} (Read-Through)
    print(store.put("sku:77", 30))   # {'price': 30, 'ver': 2} (DB + Cache)
```

### Why DB-first ordering matters

Even when both happen synchronously, writing to the database *before* updating the cache prevents **phantom data**: if a SQL `CHECK` constraint, unique index, or network drop aborts the DB write, the cache never exposes unpersisted garbage!

> [!TIP]
> Write-Through shines when **freshly written data is read heavily immediately afterward**—such as user profile edits, newly created posts, configuration flags, or e-commerce inventory prices—and write QPS is modest enough to tolerate a few milliseconds of synchronous latency.

## Worked example

Trace an e-commerce price service (`product:77`, initial price `$25`, `v1`) using Read-Through + Write-Through across `4` operations, including a failed invalid price update (`-$5`) rejected by a DB `CHECK (price > 0)` constraint:

| Step | Action | Cache (`product:77`) | Database (`product 77`) | Latency | Result & Why |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `get(77)` (cold start) | Miss -> loads from DB -> **`$25 (v1)`** | `$25 (v1)` | `7 ms` | Read-Through fills cache once |
| 2 | `put(77, $30)` | Waits for DB, then stores **`$30 (v2)`** | Updated to **`$30 (v2)`** | `8 ms` | Both cache and DB match synchronously |
| 3 | `get(77)` (next 1,000 reads) | **Hit -> `$30 (v2)`** | `$30 (v2)` (`0` DB queries) | `0.8 ms` | Zero cold-miss penalty after write! |
| 4 | `put(77, -$5)` (invalid!) | Unchanged: **`$30 (v2)`** | Rejects (`CHECK price > 0`) | `5 ms` | DB fails -> Cache NOT corrupted! Returns `400` |

Notice Step 3: unlike Cache Aside (which deleted the key on write, forcing the very next reader to suffer a slow DB miss), Write-Through keeps `product:77` immediately hot in cache (`0.8 ms`). Notice Step 4: updating DB before cache ensures failed transactions never pollute RAM.

## Design

### Capacity and numbers

Consider a product catalog service receiving `30,000` read QPS and `400` write QPS across `5 million` active SKUs (`1 KB` each = `5 GB` total catalog):

- **Write latency calculation**: Cache update (`0.8 ms`) + PostgreSQL update (`6 ms`) = **`~6.8 ms`** sequential write latency. At `400` writes/sec, synchronous DB writes consume very little DB capacity (`~400` TPS).
- **Read acceleration**: Because `400` writes/s automatically keep updated SKUs warm in cache alongside Read-Through, hit ratio reaches `~99%` (`300` miss QPS on long-tail cold SKUs). Total DB load = `400` writes + `300` miss reads = `700` QPS!
- **The Cache Pollution trap (math check!)**: Now suppose once a night an ERP batch job imports `4 million` dormant seasonal SKUs (`4M * 1 KB = 4 GB`) through that exact same Write-Through API while your Redis cluster holds `6 GB` (`4.2 GB` safe max at 70% utilization):
  - Overnight, `4 GB` of cold items nobody searches get written straight into Redis!
  - Under LRU eviction, those `4 GB` of cold writes **evict almost your entire active hot catalog**—dropping morning hit rate from `99%` down to `40%` (`18,000` read misses/sec hitting PostgreSQL and melting it down!).
  - **Fix**: Never route bulk/cold writes blindly into a Write-Through cache without a `bypass_cache` or `invalidate_only` flag!

### Architecture

```text
                        [App Servers]
                              |
                   (get / put API calls)
                              v
                 +-------------------------+
                 | Write-Through / Read-   |
                 | Through Data Layer      |
                 +-------------------------+
                    |                   ^
       (1. Sync DB  |                   | (or 2. Sync
        Write/Read) v                   |  Cache Set)
             [Database]           [Redis Cluster]
          (System of Record)      (Hot RAM Copy)
```

### Configuration choices

- **Pair with LRU/LFU eviction + TTL**: Even though Write-Through keeps cache synced on writes, always attach a finite **TTL** (e.g., `1–24 hours`) as a self-healing safety net in case external processes mutate the database directly.
- **Versioned conditional cache updates**: Include a monotonically increasing `version` or updated timestamp (`updated_at`) from the DB commit, using a tiny Redis Lua script (`if new_version > existing_version then SET`) so two concurrent writers finishing out of order never overwrite newer state with older state!
- **Bypass flag for batch migrations**: Allow admin/ETL endpoints to pass `cache_mode = invalidate_only` (`DEL` instead of `SET`) so bulk backfills don't evict hot user data.

### Failure modes

- **Database commits, Cache `SET` fails (Split update)**: DB saves `$30`, then network hiccup prevents updating Redis (which still holds `$25`!). *Mitigation*: On cache-write failure, immediately attempt a lightweight `DEL` retry (or enqueue async invalidation to Kafka) or fail/alert so the stale cache entry doesn't linger silently for hours!
- **Concurrent write reordering**: Writer A commits `v1` to DB, stalls `20 ms`; Writer B commits `v2` to DB and sets `v2` in Redis; Writer A wakes up and blindly overwrites Redis with `v1`! *Mitigation*: Versioned conditional `SET` via Lua script or holding short per-key ordering/locks inside the write-through proxy.
- **Inline cache proxy outage blocks writes**: If the cache service sits physically inline in front of the DB and goes down, *both* reads and writes fail unless the library gracefully degrades straight to the DB (logging invalidations or temporarily letting TTLs expire).

## Trade-offs

| Dimension | Write-Through | Cache Aside (Lazy Load) | Write-Back (Write-Behind) |
| :--- | :--- | :--- | :--- |
| Write Latency | Moderate (`Cache + DB` sync) | Moderate (`DB + DEL` sync) | **Lowest** (`RAM` write only) |
| Write Throughput | Limited by DB write ceiling | Limited by DB write ceiling | **Highest** (write coalescing + batching) |
| Freshness on Read | **Immediate warm hit** (`<1 ms`) | First read after write misses (`DB RTT`) | Immediate from cache (DB lags behind) |
| Cache Pollution Risk | **High** (writes unseen data into RAM) | **Zero** (only read data enters RAM) | High (all dirty writes buffer in RAM) |
| Durability on Cache Crash | Safe (DB already persisted) | Safe (DB already persisted) | **Data loss risk** on un-flushed window |

## Common mistakes

- **Updating the cache *before* committing to the database**: If the DB rejects the write (constraint error, deadlock, timeout), the cache now serves fake data that does not exist in storage! Always commit DB first (or use a safe coordinator).
- **Running bulk imports through Write-Through**: Backfilling 1 million archival rows pushes cold data straight into expensive RAM and evicts your active working set, triggering a morning DB stampede.
- **Skipping version guards on concurrent writes**: Two overlapping `put(key, val)` requests can commit to DB in order `A -> B` and hit Redis in order `B -> A`, leaving `A` stuck in cache until TTL expiry.
- **Treating Write-Through as magical immunity from external DB edits**: If an analytics script, support admin tool, or second microservice updates the SQL table directly, the Write-Through cache has no idea and serves stale values until its TTL expires (unless paired with CDC invalidation!).
- **Confusing Write-Through with `fsync` synchronous disk safety**: Write-Through protects consistency *between cache and database*; durability still depends on how the underlying database commits to disk (WAL/replication).

## Go deeper

Senior engineers look closely at how Write-Through behaves in distributed clusters and hardware layers:

- **Concurrent Write Serialization without Distributed Locks**: Suppose `put(k, val)` executes `UPDATE items SET val = :v, ver = ver + 1 WHERE id = :k RETURNING ver` in SQL. The SQL row lock serializes concurrent updates atomically and returns exact monotonically ordered `ver = 42` vs `ver = 43`! Then the application calls a 4-line Redis Lua script:
  ```lua
  -- Only update cache if incoming version is strictly newer
  local cur = tonumber(redis.call("HGET", KEYS[1], "ver") or "0")
  if tonumber(ARGV[1]) > cur then
    redis.call("HSET", KEYS[1], "val", ARGV[2], "ver", ARGV[1])
  end
  ```
  Even if network packets reorder completely between Thread 1 (`ver=42`) and Thread 2 (`ver=43`), Redis **never** regresses from `43` back to `42`!
- **Hardware & Storage Engine Analogy**: Storage controllers and OS filesystems expose the exact same Write-Through vs Write-Back flag! For example, opening a file or RAID array in **Write-Through** mode disables volatile RAM write buffering and waits for non-volatile media acknowledgment before returning—crucial for database WAL files where losing acknowledged bytes corrupts ACID durability.
- **Hybrid Write-Through + Write-Invalidate**: Systems with massive write volume for cold records yet hot reads for active records often check `if EXISTS(key)` inside Redis on write (or let an explicit `warm=true` flag decide): if the key is already hot in cache, **Write-Through** updates it synchronously with version check; if the key isn't cached yet, skip populating Redis (`don't pollute`)!

## Interview questions

**Q:** How does Write-Through caching work, and what problem does it solve compared to Cache Aside?
**A:** In Write-Through, every write updates the database and the cache synchronously before returning success. Compared to Cache Aside (which deletes the key on write, causing a cold cache miss on the next read), Write-Through ensures newly written records are immediately available in cache with zero stale window or cold-read penalty.

**Q:** What is "cache pollution" in a Write-Through cache, and how do you avoid it?
**A:** Because *every* write gets placed in the cache—even records nobody will ever read—bulk updates or rare records consume finite RAM and evict genuinely hot keys, dropping overall hit rate. Mitigate it by setting TTLs, using LFU/TinyLFU admission policies, bypassing cache on batch jobs, or updating only keys already present in cache.

**Q:** Should a Write-Through layer write to the cache first or the database first?
**A:** Write to the database first (unless using an atomic transactional proxy). If the database rejects the write due to a constraint violation or failure, writing to cache first would leave nonexistent "phantom" data in RAM.

**Q:** How can two concurrent requests still leave stale data in a Write-Through cache?
**A:** Request 1 writes `v1` to the DB and stalls briefly before updating Redis; Request 2 writes `v2` to the DB and updates Redis to `v2`; Request 1 resumes and overwrites Redis back to `v1`. Fix this using monotonic DB version numbers with a conditional Lua `SET` check (`only if new_ver > cached_ver`).

**Q:** When would you reject Write-Through in favor of Write-Back?
**A:** When write throughput is far higher than the database can sustain synchronously (such as high-frequency telemetry, view counters, or gaming state) and the business can accept asynchronous persistence and brief recovery windows in exchange for microsecond RAM write latency and write coalescing.

## Practice

- [Cache Aside Pattern](/system-design/caching-strategies/cache-aside)
- [Write-Back (Write-Behind) Cache](/system-design/caching-strategies/write-back)
- [Caching](/system-design/core-components/caching)
- [Cache Eviction Policies](/system-design/caching-strategies/eviction-policies)
- Test caching architecture choices in [Arena](/arena) or [AI Mock Interview](/mock).

## Key takeaways

- **Write-Through** synchronously updates both database and cache on every write—keeping fresh data immediately warm in RAM and simplifying invalidation when paired with **Read-Through**.
- Expect **higher write latency** (waiting for durable DB commit) and guard against **cache pollution** from cold/batch writes.
- Always **commit to the database before updating the cache**, and protect against out-of-order concurrent updates with **monotonic version checks**.
- Pair Write-Through with a fallback **TTL** (or CDC) so out-of-band database modifications never remain stale forever.
