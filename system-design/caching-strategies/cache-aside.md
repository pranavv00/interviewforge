---
title: "Cache Aside Pattern"
description: "Implement lazy-loading Cache Aside reads, invalidation-on-write flows, race-condition fixes, and stampede protection at scale."
difficulty: intermediate
---

The **Cache Aside** pattern (also called **Lazy Loading**) is the default caching architecture across backend systems: the application itself checks the cache first, queries the database only on a miss, populates the cache for future callers, and deletes stale entries when data changes. Interviewers test Cache Aside because it is simple to explain on the surface yet hides subtle race conditions and stampede hazards under concurrent traffic.

Unlike automated Read-Through or Write-Through proxies, Cache Aside keeps your database as the explicit primary path, letting your service survive cache failures gracefully.

## In plain English

Think of a diligent personal assistant managing your contacts:

1. You ask for Maya's phone number.
2. **Check the notepad (Cache)**: Your assistant glances at the small notepad on their desk first. If the number is right there (**cache hit**), they read it back in one second.
3. **Go to the filing cabinet (Database)**: If Maya isn't on the notepad (**cache miss**), the assistant walks across the room to the master filing cabinet, looks up Maya's folder, reads the number to you, and jots it down on the notepad for next time.
4. **When Maya changes her number (Invalidation)**: You update Maya's file in the cabinet and **cross her old entry off the notepad** (`DELETE`), rather than copying the new number immediately—so if nobody calls Maya for six months, you never waste notepad space!

## How it works

### Read path (Lazy Loading)

1. Application receives `GET /users/42`.
2. Application sends `GET user:42` to Redis/Memcached.
3. **Cache Hit**: Deserialize and return immediately (`<1 ms`).
4. **Cache Miss**: Query the database (`SELECT ... WHERE id = 42`), store the result in cache with a finite **TTL** (Time To Live), and return to the caller.

### Write path: Delete (`DEL`), don't overwrite (`SET`)

When updating `user:42`, applications update the database **first** and **delete** (`DEL user:42`) the cache key rather than issuing `SET user:42` with the new object:

- **Avoids wasted work on write-heavy keys**: If a record updates 20 times before anyone reads it, deleting skips 19 useless serializations and keeps cold records out of RAM.
- **Avoids out-of-order concurrent overwrites**: If Write Request A (`v1`) and Write Request B (`v2`) commit sequentially to the DB, a delayed network packet from Request A could overwrite `v2` in Redis with stale `v1`! Deleting forces the next reader to load the latest DB state cleanly.

> [!NOTE]
> Even `Update DB -> DEL Cache` is not 100% race-free! Under high concurrency, a slow read-miss loading old data can finish *after* a fast writer deleted the key—poisoning the cache until the TTL expires. Always combine invalidation with short jittered TTLs or versioned writes.

## Worked example

Trace both normal execution and the classic **concurrent read-miss vs. write race condition** on key `user:42` (`name = "Maya"`, `TTL = 300s`):

| Time | Actor | Operation | Redis (`user:42`) | PostgreSQL (`user 42`) | Outcome / Hazard |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `0 ms` | Reader 1 | `GET user:42` (cache empty) | `MISS` | `name = "Maya"` | Misses; queries DB |
| `2 ms` | Reader 1 | Reads DB (`SELECT` gets `"Maya"`), then stalls briefly on GC | `MISS` | `name = "Maya"` | Holding stale `"Maya"` in memory! |
| `4 ms` | Writer 2 | `UPDATE users SET name = 'Maya Lin'` (commits fast!) | `MISS` | **`name = "Maya Lin"`** | DB now authoritative |
| `6 ms` | Writer 2 | `DEL user:42` in Redis | `MISS` (no-op) | `name = "Maya Lin"` | Nothing was in cache to delete! |
| `12 ms` | Reader 1 | Wakes up and runs `SET user:42 "Maya" EX 300` | **`"Maya"` (STALE!)** | `name = "Maya Lin"` | **Cache poisoned with old value for 300s!** |

**How engineers prevent that 300-second poison**:
- **Cache Leases / Versioned `SET`**: Attach a monotonic `version` (or lease token) when reading DB (`version = 7`). Before writing to Redis, a tiny Lua script checks that the key wasn't invalidated/bumped since version `7`—rejecting Reader 1's stale `"Maya"` write!
- **Delayed Double Delete (Simple Pragmatic Mitigation)**: Writer 2 deletes Redis immediately after DB commit, waits `~200–500 ms` asynchronously, and fires a second `DEL user:42` to clean up any slow concurrent reader that finished late.

## Design

### Capacity and numbers

Suppose a social profile service runs Cache Aside for `60,000` read QPS and `500` write QPS (`120:1` read-to-write ratio) across `10 million` daily active profiles (`1.5 KB` JSON each):

- **Hit ratio impact**: At a `98%` hit rate (`2%` miss rate):
  - Redis read load: `60,000` `GET`s/s + `1,200` `SET`s/s + `500` `DEL`s/s = `61,700` ops/sec.
  - Database read load: drops from `60,000` QPS to **`1,200` miss QPS** (+ `500` writes = `1,700` DB QPS total!). One SQL primary + 1–2 read replicas absorbs that easily.
- **Network bandwidth**: `60,000 * 1.5 KB = 90 MB/s` (`720 Mbps`) out of Redis—comfortably under a single `10 Gbps` NIC, and spread nicely across `2–3` Redis shards (`~240 Mbps` and `~20k` ops/s per shard).
- **Memory sizing**: Active working set (`10M` profiles $\times$ `1.5 KB` = `15 GB`) + `~30%` Redis key/allocator overhead (`~19.5 GB`). Provision **`2` primary shards of `16 GB` RAM each** (`32 GB` total usable primary RAM, ~`61%` full—leaving plenty of headroom below `75%`) plus `1` replica per shard (`4` nodes total across AZs).

### Architecture

```text
   [Read Request]                            [Write Request]
         |                                          |
         v                                          v
   [App Server]                               [App Server]
     |       \                                  |        |
 (1. GET)  (2. miss: query)               (1. UPDATE)  (2. DEL)
     v         \                                v        v
[Redis Cluster] +---> [PostgreSQL] <------------+   [Redis Cluster]
     ^                     |
     +---(3. SET + TTL)----+
```

### Configuration choices

- **Set finite jittered TTLs on every key**: e.g., `TTL = 300 + random(0, 60)` seconds. Even if an invalidation `DEL` fails silently due to a transient Redis blip, stale data heals automatically within minutes, and jitter prevents simultaneous mass expiration.
- **Add request coalescing (`singleflight`)**: When 500 concurrent requests miss `celebrity:1` simultaneously, let only **1** goroutine/thread query PostgreSQL and fill Redis while the other 499 wait in-process for that shared result—turning a 500x stampede into 1 DB query!
- **Cache negative misses briefly**: Store `"__NOT_FOUND__"` with a short `30s` TTL for missing IDs (or check a Bloom filter) so malicious scans for bogus IDs don't bypass Redis directly into SQL.

### Failure modes

- **Redis cluster unreachable**: *What happens*: Every read misses and falls back to PostgreSQL, jumping DB load from `1,200` QPS to `60,000` QPS (`50x` spike!), threatening an immediate database meltdown! *Mitigation*: Enforce short Redis socket timeouts (`20–50 ms`—never default 5s!), protect the DB with strict connection/concurrency limits (`circuit breaker` + `429/503` load shedding), and keep a tiny `2–5s` L1 in-process RAM cache on app servers for ultra-hot keys.
- **Write succeeds in DB, `DEL` fails in Redis**: Network blip drops the `DEL` packet, leaving stale cached data until TTL expiry. *Mitigation*: Retry `DEL` asynchronously via a queue, keep TTLs bounded, or adopt **CDC-based invalidation** (tailing the DB WAL!).

## Trade-offs

| Strategy | Cache Pollution (Unused Writes) | Write Latency | Stale Data Risk | DB Resilience if Cache Dies |
| :--- | :--- | :--- | :--- | :--- |
| Cache Aside (Lazy Load + `DEL`) | Zero (only read items enter cache) | Fast (`1` DB write + `1` Redis `DEL`) | Low-moderate (brief miss/write race; bounded by TTL) | High (app continues reading DB directly, subject to capacity) |
| Read-Through + Write-Through | Higher (every write populates cache even if unread) | Slower (sync cache + DB write) | Very low (cache updated inline) | Lower if cache proxy is inline SPOF |
| Write-Back | Higher (buffers dirty writes in RAM) | Fastest (`1` RAM write) | High for direct DB readers until flush | **Critical risk** (unflushed RAM writes lost on crash!) |

## Common mistakes

- **Deleting the cache key *before* updating the database**: If you run `DEL user:42` first and then update PostgreSQL (`10 ms`), any reader arriving during those `10 ms` immediately reloads the *old* database row back into Redis! Always commit the DB write first, *then* invalidate Redis.
- **Issuing `SET` on write without version checks**: Blindly updating Redis from application writes causes out-of-order concurrent requests to leave old data in cache indefinitely.
- **Failing the API request when Redis times out**: Cache Aside's biggest strength is resilience—catch Redis exceptions, log an alert, and fall back safely to the database (within DB rate-limit guardrails).
- **Skipping TTLs ("we'll invalidate manually everywhere")**: Someone will eventually add an admin script, migration, or new microservice that edits the DB without calling `DEL`. A TTL guarantees eventual self-healing.
- **Reading from a lagging Read Replica to fill Cache Aside right after a DB write**: Updating Primary $\rightarrow$ `DEL` cache $\rightarrow$ next reader hits a lagging Replica (`lag = 200 ms`) and writes the *stale* replica row into Redis for the full TTL! Route cache-miss fills to Primary (or wait briefly / use CDC).

## Go deeper

Two production architectures push Cache Aside from "good interview answer" to rock-solid staff-level engineering:

- **CDC-Based Cache Invalidation (Eliminating App Coupling)**: Instead of sprinkling `redis.delete(...)` across 12 microservices and worrying about crashes between DB commit and Redis `DEL`, tail the database's Write-Ahead Log directly using **Change Data Capture (CDC)** (such as Debezium reading PostgreSQL WAL / MySQL binlog -> Kafka -> lightweight invalidator workers). Even direct SQL migrations or third-party billing webhooks trigger automatic, ordered, guaranteed-at-least-once cache invalidation within `~10–50 ms`!
- **Memcache Leases (Nishtala et al., Facebook NSDI '13)**: Under Cache Aside, a single mechanism solves *both* thundering herds and stale-set race conditions:
  1. When `GET k` misses, the cache issues a unique 64-bit **lease token** to the first client—and rejects issuing new leases for `k` for a brief window (`~10s`, telling other concurrent callers to wait `10 ms` and retry `GET` instead of hammering the DB!).
  2. If a writer modifies the DB and calls `DEL k` while the first reader is still querying SQL, the cache invalidates that lease token.
  3. When the slow reader finally tries `SET(k, stale_val, lease_token)`, the cache rejects the `SET` cleanly because its lease was revoked!
- **Read-After-Write Replica Poisoning**: Watch closely for the hidden 3-way race between Primary, Replica, and Cache Aside! If Writer updates Primary and runs `DEL`, and Reader immediately misses cache and reads a lagging Read Replica, Reader writes *stale* replica data into Redis (`TTL 300s`). Either fill misses from Primary on recently written keys (tracked via a short tombstone/lease) or delay invalidation slightly past max replication lag via CDC from the replica stream itself.

## Interview questions

**Q:** Walk through the read and write paths of the Cache Aside pattern.
**A:** On read, the application checks the cache first; on a hit it returns immediately, and on a miss it queries the database, writes the result to the cache with a TTL, and returns it. On write, the application commits the update to the database first and then deletes (`DEL`) the corresponding cache entry so the next read loads fresh state lazily.

**Q:** Why is it usually better to delete (`DEL`) the cache key on write instead of updating (`SET`) it?
**A:** Deleting avoids caching records that may never be read again (or get updated five times in a row before being read) and prevents out-of-order concurrent write threads from overwriting newer data in the cache with an older payload.

**Q:** Describe the classic Cache Aside race condition between a concurrent reader and writer, and how to fix it.
**A:** Reader A misses the cache and reads old value `v1` from the DB; before Reader A writes to cache, Writer B updates DB to `v2` and runs `DEL` (no-op); then Reader A wakes up and sets `v1` in cache until TTL expiry. Fix it with cache leases/version checks, delayed double deletion, short jittered TTLs, or CDC-based invalidation.

**Q:** What happens when a Cache Aside Redis cluster dies, and how do you stop your database from crashing too?
**A:** Cache misses shoot to 100%, sending the entire read QPS straight to the database. Protect the database with short Redis timeouts, `singleflight` request coalescing, strict DB connection/concurrency rate limits (circuit breaker shedding non-critical requests with `503`), and pre-provisioned read replicas or small L1 local emergency caches.

**Q:** How does reading from a lagging database read replica create a subtle bug in Cache Aside?
**A:** After Writer updates the Primary and deletes the cache key, an immediate Reader misses cache, queries a lagging Read Replica that hasn't received the update yet, and writes the stale value into the cache for the full TTL. Mitigate by tracking recent invalidations or triggering cache deletes from the replica's replication stream.

## Practice

- [Caching](/system-design/core-components/caching)
- [Write-Through Cache](/system-design/caching-strategies/write-through)
- [Write-Back (Write-Behind) Cache](/system-design/caching-strategies/write-back)
- [Database Replication](/system-design/databases/replication)
- Practice cache consistency scenarios in [AI Mock Interview](/mock).

## Key takeaways

- **Cache Aside** gives you lean memory usage (only read items enter cache) and survival when the cache goes down (app reads DB directly).
- Always **update the database first, then `DEL` the cache key**—never delete before DB commit and never omit a jittered TTL.
- Protect databases against **cache stampedes** (`singleflight` / leases), **cache penetration** (null caching / Bloom filters), and **stale read-miss races** (versions, leases, or CDC invalidation).
- Watch out for **replica-lag poisoning**, where filling a Cache Aside miss from an async replica caches stale data right after a Primary write.
