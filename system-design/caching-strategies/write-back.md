---
title: "Write-Back (Write-Behind) Cache"
description: "Maximize write throughput with Write-Back caching—covering write coalescing, async batch flushing, and durability trade-offs."
difficulty: intermediate
---

In a **Write-Back** (also called **Write-Behind**) cache, applications write exclusively to high-speed cache memory and receive an immediate acknowledgment, while a background flusher batches and persists those dirty updates to the durable database asynchronously. It delivers the highest possible write throughput and lowest write latency of any caching pattern—by absorbing bursts and collapsing repeated updates to the same key in RAM.

Interviewers test Write-Back specifically to see if you recognize its steep durability risk: if the cache machine crashes before flushing dirty pages to disk, acknowledged writes vanish forever unless carefully engineered.

## In plain English

Think of a busy bartender working a packed Friday night crowd:

1. Customers shout drink orders nonstop. If the bartender stopped after every single beer to walk over to the register, tap in the order, and print a receipt (**Write-Through**), a line would stretch out the door.
2. Instead, the bartender grabs a **notepad** (**the Write-Back cache**) right beside the tap, jots quick tally marks (`Beer +1, Beer +1, Beer +1`), and pours drinks instantaneously.
3. Every few minutes during a breather, the bartender types the totaled batch (`35 Beers`) into the main computer register (**the database**) in one single entry (**write coalescing** and **batch flushing**).
4. Customers get blazingly fast service—*unless* the bartender spills soda over the notepad and destroys all un-entered tallies before typing them into the computer!

## How it works

### Execution lifecycle

1. **Write**: App writes `SET counter:501 = 1042` to the cache and marks key `counter:501` in a **dirty set** (records awaiting DB persistence). App gets `OK` in `<1 ms`.
2. **Read**: Reads hit the cache directly (`<1 ms`), always seeing the newest un-flushed value! (Note: external readers bypassing the cache straight to SQL see *older* pre-flush state!).
3. **Coalescing**: If `counter:501` increments `500` more times before flush, RAM overwrites `counter:501` in place (`1043 ... 1542`)—still just **1 dirty key**!
4. **Async Flush**: Triggered by a timer (`every 5s`), dirty queue threshold (`10,000 keys`), or **pre-eviction hook**, a background worker drains a batch of dirty keys and executes bulk SQL `INSERT ... ON CONFLICT DO UPDATE` into the database, clearing the dirty markers only *after* DB commit succeeds.

> [!WARNING]
> Never use a standard volatile Write-Back cache for **financial balances, payment charges, or legal audit records** where losing 2–5 seconds of acknowledged writes on power loss is unacceptable. Reserve it for high-velocity data where coalescing matters more than zero-loss durability—or back it with replicated persistent logs.

## Worked example

Trace a viral video's view counter (`video:501`, initial DB views `10,000`) under Write-Back configured with `flush_interval = 5s`, receiving bursts of views—and observe what happens if a crash hits mid-window!

| Time | Incoming Event | Cache (`video:501`) | Dirty Set | DB (`video 501`) | Writes Saved |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `0.0s` | Initial state | `10,000` | `{}` | `10,000` | `0` |
| `0.5s` | `+300` view increments | `10,300` | `{video:501}` | `10,000` (lags) | `300` buffered |
| `2.1s` | `+450` view increments | `10,750` | `{video:501}` | `10,000` (lags) | `750` coalesced into 1 key |
| `4.4s` | `+500` view increments | `11,250` | `{video:501}` | `10,000` (lags) | `1,250` coalesced into 1 key |
| `5.0s` | Background Flusher runs | `11,250` | `{}` (cleared after commit!) | **`11,250`** | **`1,250` DB writes -> `1` SQL update!** |

**What if the cache node crashes at `t = 3.2s`?**
- Cache held `10,750` (`750` un-flushed views).
- PostgreSQL still held `10,000`.
- Unless the cache wrote an append-only log (like Redis AOF `fsync everysec`) or replicated writes to a standby/Kafka before acknowledging, those **`750` views are permanently lost**!

## Design

### Capacity and numbers

Suppose you design an online multiplayer game tracking real-time player XP, kills, and leaderboard scores across `400,000` concurrent players generating `200,000` state updates/sec, backed by a PostgreSQL database capped at `6,000` single-row `UPDATE` TPS:

- **Without Write-Back**: `200,000` TPS exceeds SQL capacity by **33x**—instant deadlock and connection collapse.
- **With Write-Back (`flush_interval = 5s`)**:
  - Over a `5-second` window, $200,000 \times 5 = 1,000,000$ raw score mutations occur, touching roughly `~100,000` distinct active players (`10` updates per active player every 5s!).
  - **Coalescing factor**: `1,000,000` mutations collapse into **`100,000` distinct dirty rows** every `5 seconds` (`20,000` rows/sec).
  - **Multi-row batching**: Instead of `20,000` separate single-row SQL transactions/sec, the background worker groups `1,000` player updates per `INSERT INTO player_stats ... ON CONFLICT (player_id) DO UPDATE` statement (`20` SQL batch commits/sec, taking `~10–15 ms` each!).
  - **Total DB write load**: Drops from `200,000` transactions/sec down to **`20` batch transactions/sec**—a **`10,000x` reduction** in SQL transaction overhead!
- **Memory overhead**: `400,000` active player objects at `1 KB` = `400 MB` + `~30%` overhead + dirty index = **`<1 GB` RAM**! Even `10x` larger player pools fit comfortably in a single `16 GB` primary+replica Redis pair.

### Architecture

```text
   [Game / App Servers]
     |              ^
 (1. write 0.5ms)   | (2. instant ACK!)
     v              |
+-------------------------------------+
| Write-Back Cache (RAM + Dirty Set)  |--(async/sync)--> [Replica]
+-------------------------------------+
     |
     | (3. Flush every 5s / 1,000 dirty keys in 1 SQL batch)
     v
[Background Flusher Pool] ---> [PostgreSQL / Storage DB]
```

### Configuration choices

- **Never evict an un-flushed dirty key!** Configure eviction logic so any dirty key chosen for LRU/LFU eviction is **synchronously flushed to DB first** before removal from RAM—or lock dirty keys against eviction while throttling new writes via backpressure if dirty memory reaches `80%`.
- **Two flush triggers**: Flush whichever hits first—`max_age = 5s` (bounds staleness/loss window) OR `max_batch = 1,000` keys (bounds memory growth during sudden surges).
- **Double-buffering / atomic snapshot swap**: When flushing `counter:501 = 11,250`, track a version or `SET` copy-on-write state so if new increments arrive *while* the SQL batch is in flight (`11,250 -> 11,300`), the flusher does **not** wipe out the dirty flag for `11,300`!

### Failure modes

- **Database slows down or drops offline**: Dirty keys accumulate rapidly in cache RAM because flushers keep failing and retrying. Within minutes, RAM fills to `100%`! *Mitigation*: Cap dirty queue size (`max_dirty_memory`), pause/reject new non-critical writes cleanly (backpressure/`503`), and never let LRU silently drop dirty data.
- **Thundering flush spikes**: Flushing `100,000` dirty rows all at `t = 5.000s` creates periodic `100%` CPU spikes on the database every 5 seconds! *Mitigation*: Use a **ring buffer / paced scheduler** that flushes `~2,000` dirty keys smoothly every `100 ms` instead of one giant spike every `5s`.
- **Cache crashes before flush**: Unpersisted updates vanish. *Mitigation*: Replicate cache writes to a standby replica (`WAIT` or async replication) or log writes to a durable append-only stream (**Kafka / Redis AOF**) before acknowledging!

## Trade-offs

| Property | Write-Back | Write-Through | Cache Aside |
| :--- | :--- | :--- | :--- |
| Write speed | **Fastest** (`<1 ms` RAM write) | Slowest (`Cache + DB` RTT) | Medium (`DB + DEL`) |
| Write coalescing | **Yes** (massive DB write savings) | No (`1:1` DB writes) | No (`1:1` DB writes) |
| Durability risk | **Highest** (un-flushed RAM window at risk) | Low (DB persisted sync) | Low (DB persisted sync) |
| Direct DB consistency | DB lags cache by flush interval | Always consistent | DB always authoritative |
| Implementation difficulty | **Complex** (dirty tracking, pre-eviction flush, crash recovery) | Moderate | Simple |

## Common mistakes

- **Allowing eviction to drop dirty un-flushed keys**: If RAM fills up and standard Redis `allkeys-lru` evicts a dirty key before the flusher runs, data disappears silently with zero error logs! Write-Back requires explicit dirty protection or separate non-evicting dirty buffers.
- **Clearing the dirty flag before DB commit finishes (lost-update bug)**: Reading `val = 100` to flush, letting another client update `val = 105`, and then clearing `dirty = false` once `100` commits leaves `105` stranded in cache forever! Always clear dirty flags conditionally (`only if version unchanged`) or re-queue if modified mid-flush.
- **Using Write-Back for billing, auth tokens, or order checkouts**: Saving `2 ms` on checkout is never worth telling a user "Order Confirmed" and losing the order if a server reboots 1 second later.
- **Letting background batch flushes saturate the DB**: Firing huge unpaced `10,000`-row updates blocks interactive user queries on the database. Rate-limit and pace flush batches smoothly.
- **Running external reports directly against SQL expecting real-time state**: Any analytics query hitting SQL directly misses the un-flushed window sitting inside cache RAM.

## Go deeper

Write-Back is far more ubiquitous than most engineers realize—it runs inside operating systems, CPU caches, and distributed streaming hybrids:

- **OS Page Cache & Hardware RAID Write-Back**: Every time your application calls `write()` to a Linux file without `O_DIRECT` or `fsync()`, Linux doesn't touch your SSD immediately! It writes into the **Linux Page Cache** in RAM (marking pages `dirty`) and flushes asynchronously via kernel flusher threads (formerly `pdflush`, paced by settings like `dirty_writeback_centisecs`)—literally Write-Back caching! That is why databases explicitly call `fsync()` on WAL segments (forcing Write-Through to non-volatile storage) and why enterprise RAID controllers use **battery-backed write caches (BBU)** so dirty RAM survives power failure!
- **Kafka + Redis Hybrid "Durable Write-Behind"**: How do high-scale systems get Write-Back speed *without* single-node RAM loss risk?
  - Writers push mutations simultaneously (or sequentially via a fast stream) to **Kafka** (`acks=all` with `min.insync.replicas=2` across 3 replicas, sequential disk append in `~1–2 ms`; `acks=1` would reopen a small loss window) **and** update Redis in RAM for `<1 ms` live reads.
  - A Flink/Kafka consumer reads `5-second` micro-windows from Kafka, coalesces duplicate keys in memory (`10,000` updates $\rightarrow$ `1` latest state), and batch-upserts into PostgreSQL/Cassandra. Even if Redis completely dies, Kafka replays the un-flushed window with **zero data loss**!
- **Write-Around Variant**: Sometimes paired with Write-Back/Cache-Aside: write heavy append-only logs straight to the database (bypassing cache altogether so cold writes never pollute RAM) and only cache items lazily when actually read.

## Interview questions

**Q:** How does Write-Back caching achieve dramatically higher write throughput than Write-Through?
**A:** Write-Back responds immediately after writing to fast RAM without waiting for disk/DB round trips, and uses **write coalescing** and **batch flushing**—collapsing hundreds of updates to the same key into a single batched SQL write periodically.

**Q:** What happens if a Write-Back cache node crashes before its background flusher runs?
**A:** Any dirty updates sitting only in volatile RAM since the last flush are permanently lost, leaving the database stale relative to what the application acknowledged to clients.

**Q:** What subtle race condition occurs if an item is updated *while* the Write-Back flusher is persisting it to the database?
**A:** If the flusher captures `value = 10`, writes `10` to the DB (`15 ms`), and unconditionally clears the key's `dirty` flag afterwards—while an application thread updated the cache to `15` during those `15 ms`—the value `15` will mistakenly look clean and never flush to the DB! Fix this by checking a monotonic dirty version/sequence token before clearing the dirty bit.

**Q:** What happens if the cache hits `maxmemory` while storing un-flushed dirty entries?
**A:** A normal LRU eviction policy would delete dirty data permanently! A Write-Back engine must either flush dirty entries synchronously before evicting them or reject/backpressure incoming writes until background flushers clear space in the database.

**Q:** How can you eliminate the data-loss risk of Write-Back while preserving batching and coalescing?
**A:** Combine fast cache reads with a durable, replicated append-only log like Kafka (or Redis Streams + `AOF` / synchronous replication). Producers append updates in `~1–2 ms` sequentially, a stream consumer coalesces keys over short windows into batched DB upserts, and the cache serves low-latency reads.

## Practice

- [Write-Through Cache](/system-design/caching-strategies/write-through)
- [Cache Aside Pattern](/system-design/caching-strategies/cache-aside)
- [Message Queue](/system-design/core-components/message-queue)
- [Caching](/system-design/core-components/caching)
- Practice high-throughput write architectures in [Pattern Trainer](/patterns) or [AI Mock Interview](/mock).

## Key takeaways

- **Write-Back** delivers sub-millisecond write latency and massive database offload via **write coalescing** and **batched async flushing**.
- Its primary hazard is **data loss on crash** during the un-flushed window—never use naive volatile Write-Back for money, orders, or critical audit state.
- Guard against **dirty eviction** (flush before evict), **mid-flush lost updates** (versioned dirty flags), and **DB overload spikes** (paced batching + backpressure).
- For mission-critical workloads needing coalescing *and* durability, pair fast cache reads with a **Kafka/log-backed write-behind** pipeline.
