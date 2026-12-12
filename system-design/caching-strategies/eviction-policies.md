---
title: "Cache Eviction Policies"
description: "Maximize cache hit rates with LRU, LFU, TinyLFU, and FIFO eviction—covering O(1) structures, scan resistance, and Redis internals."
difficulty: intermediate
---

Because RAM costs far more per gigabyte than SSD storage, caches hold only a small fraction of your total dataset. An **eviction policy** decides which existing item gets kicked out when memory fills up and a new item needs space. Picking the wrong policy—or configuring Redis with mismatched TTL settings—can crash your cache hit rate, trigger out-of-memory write errors, or send sudden spikes of misses straight to your database.

Interviewers test eviction policies at two levels simultaneously: the classic coding design of an $O(1)$ LRU cache, and the distributed-systems trade-offs of scan resistance, frequency decay, and memory overhead.

## In plain English

Imagine a small bedside bookshelf that holds at most **10 books**, and you just bought an **11th book**:

- **FIFO (First-In, First-Out)**: Throw away whichever book you bought earliest—even if it is your favorite cookbook that you open every morning!
- **LRU (Least Recently Used)**: Look at when you last opened each book and throw away the one gathering dust the longest. Great most of the time, *except* if you bring home 10 random travel brochures for a 5-minute glance—LRU throws away your favorite daily cookbook to make room for brochures!
- **LFU (Least Frequently Used)**: Tally how many times you've read each book and throw away the one with the lowest tally. Your daily cookbook (`200` reads) stays completely safe during a 10-brochure scan, *unless* an old school textbook you read `500` times years ago blocks new favorites forever!

## How it works

### Core eviction strategies

1. **LRU (Least Recently Used)**: Evicts the key whose last access timestamp is oldest. Captures **recency** (temporal locality) nicely and is simple to understand, yet suffers from **scan pollution** (a one-time sequential sweep touches many cold keys and flushes the entire hot working set!).
2. **LFU (Least Frequently Used)**: Evicts the key with the lowest access count. Excels on highly skewed workloads (Zipfian distributions where the top 1% stays hot for hours) and resists one-off scans, yet struggles when popularity shifts unless frequency counts **decay** over time.
3. **FIFO (First-In, First-Out)**: Evicts strictly by insertion age regardless of subsequent hits. Zero update cost on reads, though frequently hit old items get evicted continuously.
4. **Random Replacement (RR)**: Picks a victim randomly. Zero tracking overhead, surprisingly competitive under uniform traffic, yet sub-optimal under skewed hot-key traffic.

### How exact $O(1)$ LRU works internally

To both look up a key and promote it to "most recently used" in **$O(1)$ constant time**, classic LRU combines two data structures:

- A **Hash Map** (`key -> Node*`) for $O(1)$ key lookup.
- A **Doubly Linked List** keeping items ordered from **Head (Most Recently Used)** to **Tail (Least Recently Used)** for $O(1)$ removal and re-insertion at the head.

```text
HashMap:  { "A": ptrA, "D": ptrD, "E": ptrE }
                 |          |          |
                 v          v          v
DLL:   HEAD <-> [E]   <->  [D]   <->  [A] <-> TAIL
               (MRU)                 (LRU: evict next!)
```

> [!TIP]
> On a cache hit in classic LRU, we locate `ptrA` via the HashMap in $O(1)$, unlink `A` from its neighbors in $O(1)$, and re-insert `A` right after `HEAD` in $O(1)$. When capacity overflows, we pop the node right before `TAIL` and delete its key from the HashMap.

## Worked example

Trace a cache with capacity `3` processing the request stream **`[A, B, C, A, D, E, A]`** under **FIFO**, **LRU**, and **LFU** (breaking LFU frequency ties by evicting the least recently used item):

| Step | Request | FIFO State (`oldest -> newest`) | LRU State (`LRU -> MRU`) | LFU State (`key(freq)`, oldest tie first) |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `A` | Miss: `[A]` | Miss: `[A]` | Miss: `[A(1)]` |
| 2 | `B` | Miss: `[A, B]` | Miss: `[A, B]` | Miss: `[A(1), B(1)]` |
| 3 | `C` | Miss: `[A, B, C]` | Miss: `[A, B, C]` | Miss: `[A(1), B(1), C(1)]` |
| 4 | `A` | **Hit**: `[A, B, C]` (`A` stays oldest!) | **Hit**: `[B, C, A]` (`A` moved to MRU) | **Hit**: `[B(1), C(1), A(2)]` |
| 5 | `D` | Miss: evicts `A` -> `[B, C, D]` | Miss: evicts `B` -> `[C, A, D]` | Miss: evicts `B(1)` -> `[C(1), D(1), A(2)]` |
| 6 | `E` | Miss: evicts `B` -> `[C, D, E]` | Miss: evicts `C` -> `[A, D, E]` | Miss: evicts `C(1)` -> `[D(1), E(1), A(2)]` |
| 7 | `A` | **Miss**: evicts `C` -> `[D, E, A]` (`1/7` hits) | **Hit**: `[D, E, A]` (`2/7` hits) | **Hit**: `[D(1), E(1), A(3)]` (`2/7` hits) |

Look closely at Step 7: FIFO evicted `A` even though `A` had just been accessed at Step 4, causing an unnecessary miss! Meanwhile, notice what would happen if `F` and `G` arrived next: LRU would kick out `D` then `E`, whereas if `B, C, D, E, F, G` were a 6-item sequential scan, LRU would eventually purge `A` too—while LFU keeps `A(3)` safely pinned!

## Design

### Capacity and numbers

Suppose you run a `32 GB` cache holding `10 million` objects (`~2.5 KB` average payload = `25 GB` raw values):

- **Pointer overhead of exact Doubly-Linked-List LRU**: Every cached entry requires a hash table entry plus two 64-bit pointers (`prev`, `next`) and node allocation headers: `~48–64 bytes` per entry = `10M * 56 B ≈ 560 MB` pure pointer overhead—and **every single `GET` hit must mutate pointers under a lock** (hurting CPU cache lines and multi-core concurrency!).
- **How Redis saves `560 MB` with Approximated Eviction**: Instead of maintaining a giant global linked list, Redis stores just a **24-bit clock/counter (`lru`)** inside every existing `robj` struct header (`0` extra pointer bytes!). When memory exceeds `maxmemory`, Redis samples **`N = 5` random keys** (configurable via `maxmemory-samples 10`) and evicts the worst key among that tiny pool! Increasing samples to `10` approximates true LRU nearly identically while saving hundreds of megabytes of RAM and avoiding linked-list pointer churn.
- **Working-set cliff ("Thrashing")**: If your genuinely hot working set is `28 GB` and cache capacity is `25 GB`, hit rate doesn't drop gracefully by 10%—under sequential reuse or LRU, items can get evicted *just* before their next hit, causing hit rate to plummet sharply (**cache thrashing**)! Always size cache RAM `20–30%` larger than the active working set.

### Architecture: Exact LRU vs. Admission-Filtered Cache (W-TinyLFU)

```text
Classic LRU:
  [Miss] ---> [Insert at MRU Head] ---> (Scans flush hot keys!)

Scan-Resistant W-TinyLFU (e.g. Caffeine):
  [Miss] -> [1% Window LRU] -> [Sketch Filter] -> [99% Main SLRU]
                                (Admit if freq     (Protected +
                                 > main victim)     Probation)
```

### Configuration choices

- **Redis `maxmemory-policy`**:
  - Use `allkeys-lru` for general caching where any key can safely regenerate from DB.
  - Use `allkeys-lfu` for heavily skewed traffic (news, product catalogs, short URLs) where viral items shouldn't get flushed by batch scans.
  - Use `volatile-lru` / `volatile-lfu` **only** when mixing persistent session/lock keys (no TTL) with cacheable keys (with TTL) in one Redis instance—**never** pick `volatile-*` if most keys lack TTLs!
- **Tune LFU decay**: Keep `lfu-decay-time` (minutes to decrement counter, e.g., `1`) enabled so yesterday's viral meme gracefully loses priority to today's breaking news.
- **Monitor `evicted_keys/sec` & `keyspace_misses`**: Sudden spikes in eviction rate signal either an undersized working set or an accidental un-capped data dump entering the cache.

### Failure modes

- **Misconfigured `volatile-lru` OOM lockout**: Team sets `maxmemory-policy volatile-lru` in Redis, then writes millions of keys *without* setting a TTL (`EX`). Once `maxmemory` fills up, Redis finds zero evictable keys and starts **rejecting every write with `OOM command not allowed`**—breaking logins and writes across the site! *Mitigation*: Default to `allkeys-lru`/`allkeys-lfu` for pure caches, or strictly enforce TTLs on every cached key.
- **Scan pollution outage**: An overnight reporting script or crawler scans 2M cold user profiles through a cache-aside endpoint under pure LRU, flushing the hot top-100k user profiles and triggering a morning DB spike. *Mitigation*: Bypass cache for known batch crawls, or use LFU / W-TinyLFU / S3-FIFO.

## Trade-offs

| Policy | Skewed Hit Rate | Scan Resistance | Tracking Overhead | Multi-Core Lock Cost | Best Fit |
| :--- | :--- | :--- | :--- | :--- | :--- |
| LRU (Exact / Sampled) | Good | Poor (scans flush hot keys) | High (exact DLL) or Low (Redis sampled 24-bit) | High for exact DLL; Low for sampled | Uniform recency workloads, coding interview classic |
| LFU (with Decay) | **Excellent** | **High** (1-hit scans stay at freq 1) | Low (Redis 8-bit Morris counter + 16-bit decay clock) | Low (sampled) | Viral feeds, CDNs, URL shorteners, skewed catalogs |
| W-TinyLFU | **Best-in-class** | **Excellent** (Sketch admission filter) | Moderate (1% window + Count-Min Sketch) | Low (batched ring buffers) | In-process high-concurrency caches (Caffeine, Go/Rust libs) |
| FIFO / S3-FIFO | Poor (plain FIFO); Excellent (S3-FIFO) | Poor (FIFO); High (S3-FIFO) | Minimal (no pointer moves on hits!) | **Very low** | High-throughput queues; S3-FIFO is a newer, simpler alternative to LRU being adopted in some caches |
| Random Replacement | Moderate | Moderate | **Zero** | **Zero** | Tiny embedded caches, ultra-low overhead buffers |

## Common mistakes

- **Choosing `volatile-lru` in Redis without ensuring every key has a TTL**: When RAM fills with non-TTL keys, Redis stops evicting and rejects writes with `OOM` errors instead of dropping old cache entries.
- **Implementing LFU without frequency decay or aging**: If item X got `100,000` hits last Tuesday and zero hits today, naive LFU pins item X in RAM forever while actively needed new keys (`freq = 5`) get evicted immediately!
- **Assuming LRU beats LFU everywhere**: When a background batch job or web scraper sweeps sequentially through millions of old records, LRU evicts your entire active working set—whereas LFU/TinyLFU keeps high-frequency items untouched.
- **Forgetting lock contention in multi-threaded in-memory LRU**: Updating a global doubly-linked list on every single `GET` request serializes CPU cores on one mutex! Real in-memory caches shard into 16–64 striped segments, sample approximations, or buffer hit updates asynchronously in ring buffers (Caffeine / S3-FIFO).
- **Ignoring fragmentation and variable object sizes**: Evicting ten `100-byte` keys doesn't make room for one `50-KB` value in slab-allocated caches like Memcached, causing early evictions in specific slab classes (**slab calcification**).

## Go deeper

Production caching engines rely on clever probabilistic structures to bypass exact LRU/LFU bottlenecks:

- **Redis Approximated LFU & the Morris Counter**: How does Redis fit a frequency counter up to millions *and* a decay clock into just **24 bits** per object (`16 bits` last-decrement timestamp + `8 bits` frequency counter `0–255`)? It uses a **probabilistic logarithmic Morris Counter**! Every key starts at `5` (so brand-new items aren't evicted immediately before getting a second hit!). Incrementing `counter` doesn't add `1` every time—it increments with probability $1 / ((counter - 5) \times \text{lfu-log-factor} + 1)$. So climbing from `5 -> 6` happens on every hit, whereas with the default `lfu-log-factor` of `10`, climbing from `200 -> 255` takes over **100,000** more hits, and a key needs roughly **300,000** hits on average to saturate at `255`! Meanwhile, every `lfu-decay-time` minute elapsed without hits decrements the counter smoothly.
- **W-TinyLFU (Window TinyLFU)**: Used in high-throughput libraries like Java's **Caffeine** (Go's **Ristretto** uses the related TinyLFU admission filter). Instead of admitting every cold key directly into the main cache, incoming misses enter a tiny `1%` **Admission Window (LRU)**. Only when evicted from that window does the item compete against the main cache's eviction victim using a compact **Count-Min Sketch** (4-bit frequency counters hashed across multiple rows—taking tiny bytes for millions of tracked historical frequencies!): if the newcomer's historical frequency exceeds the victim's, it enters the **Main Cache (Segmented LRU)**; otherwise, it is rejected cleanly—giving near-optimal Belady hit ratios!
- **S3-FIFO (2023+ modern replacement for LRU)**: Recent systems research showed, across large sets of production traces, that three static FIFO queues (`Small` 10% + `Main` 90% + `Ghost` frequency filter) achieve better hit rates *and* scan resistance than LRU with **zero pointer updates on cache hits**, unlocking huge multi-core throughput!

## Interview questions

**Q:** How do you design an $O(1)$ LRU cache data structure, and why do both structures matter?
**A:** Combine a **Hash Map** (mapping `key -> doubly-linked-list node`) with a **Doubly Linked List** (ordered MRU at head to LRU at tail). The Hash Map gives $O(1)$ lookup, while doubly linked pointers (`prev` and `next`) let you unlink an arbitrary node on a hit and re-attach it to the head in $O(1)$, and pop the tail in $O(1)$ during eviction.

**Q:** Why does classic LRU perform terribly during a sequential table scan or web-crawler sweep, and how do you fix it?
**A:** A one-time scan touches $N > \text{capacity}$ cold items sequentially, pushing every genuinely hot item down to the tail and evicting them. Fix it with **LFU with time decay**, **W-TinyLFU** (Count-Min Sketch admission filter), **Segmented LRU (SLRU)**, or **S3-FIFO**.

**Q:** What happens in naive LFU when a once-viral item goes cold, and how does Redis solve it?
**A:** Without aging, the old viral item's huge access count permanently blocks fresh items from staying cached (**frequency pollution**). Redis solves this with a `16-bit` last-access minute timer (`lfu-decay-time`) that decrements the counter periodically during idle periods, paired with an 8-bit logarithmic Morris counter.

**Q:** Why doesn't Redis use an exact doubly linked list for `allkeys-lru`?
**A:** Storing two 64-bit pointers on every single key wastes ~16+ bytes per object (hundreds of megabytes across millions of keys) and slows down allocations. Instead, Redis stores a 24-bit clock in each object header and samples `N` random keys (`maxmemory-samples`) at eviction time, evicting the oldest sample.

**Q:** What is the difference between `allkeys-lru` and `volatile-lru` in Redis, and what production trap does `volatile-lru` have?
**A:** `allkeys-lru` considers every key in Redis for eviction, whereas `volatile-lru` only evicts keys that have an explicit TTL (`EXPIRE`) set. If you pick `volatile-lru` and store keys without TTLs, Redis will fill up and fail all new writes with `OOM` errors instead of evicting old keys.

## Practice

- [Caching](/system-design/core-components/caching)
- [Cache Aside Pattern](/system-design/caching-strategies/cache-aside)
- [Write-Through Cache](/system-design/caching-strategies/write-through)
- [Write-Back (Write-Behind) Cache](/system-design/caching-strategies/write-back)
- Drill data-structure fundamentals in [Arena](/arena) or [AI Mock Interview](/mock).

## Key takeaways

- **LRU** favors recent items ($O(1)$ via HashMap + Doubly Linked List) yet loses hot working sets during one-off sequential scans (**scan pollution**).
- **LFU** protects persistently popular items during scans, provided you include **frequency decay** so stale viral keys eventually fade.
- Production systems avoid pointer/lock overhead using **approximated sampling** (Redis 24-bit header + random sampling), **Count-Min Sketch admission** (**W-TinyLFU**), or **S3-FIFO**.
- Always size cache RAM above your active working set (avoiding **thrashing**), monitor `evicted_keys/sec`, and ensure Redis `maxmemory-policy` matches whether keys carry TTLs (`allkeys-*` vs `volatile-*`).
