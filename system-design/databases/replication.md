---
title: "Database Replication"
description: "Achieve high availability and read scalability with single-leader, multi-leader, and leaderless replication—handling lag and failover."
difficulty: intermediate
---

Database replication maintains live copies of your dataset on multiple machines so a crashed server never takes down your application or erases user data, and heavy read traffic can spread across multiple replicas. In system design interviews, replication is foundational for achieving "four nines" (`99.99%`) availability and scaling read-heavy services like social feeds or e-commerce catalogs.

Understanding the critical difference between synchronous and asynchronous replication—plus replication lag anomalies and split-brain failover hazards—separates surface-level boxes from reliable production designs.

## In plain English

Think of a live concert with a **Lead Singer** and three **Backup Singers**:

1. Every brand-new lyric comes exclusively from the **Lead Singer** (**the Primary database** handling writes).
2. The three **Backup Singers** (**Read Replicas**) listen continuously and repeat everything the Lead sings.
3. Because thousands of people in the back of the stadium want to hear the song (**Read traffic**), they listen to the nearest Backup Singer so the Lead doesn't get drowned out.
4. If the Lead Singer suddenly loses their voice mid-song (**Primary crash**), one Backup Singer steps straight up to the center microphone (**Failover**) so the concert goes on!

## How it works

### Three replication topologies

1. **Single-Leader (Primary-Replica)**: One Primary accepts all writes and streams an ordered log of changes (WAL/binlog) to Replicas, which serve read queries. Simple, zero write conflicts, standard for PostgreSQL/MySQL.
2. **Multi-Leader (Active-Active)**: Multiple primaries (typically one per continent) accept local writes simultaneously and replicate asynchronously to one another. Delivers fast local writes worldwide, at the painful cost of **write conflicts** when two users edit the same record concurrently!
3. **Leaderless (Dynamo-style, e.g., Cassandra)**: Clients send reads and writes in parallel to multiple peer replicas using configurable **quorums** (`W` write acks + `R` read responses across `N` replicas). Survives individual node outages seamlessly without waiting for leader failover.

### Synchronous vs. Semi-Synchronous vs. Asynchronous

- **Synchronous**: Primary waits until **all** replicas flush the commit to disk before returning success to the client. Guarantees zero data loss, yet adds network round-trip latency and **freezes all writes if even one replica crashes**!
- **Semi-Synchronous**: Primary waits for **at least one** standby replica (usually in a second Availability Zone) to acknowledge receipt, while streaming asynchronously to remaining read replicas. Protects against single-node data loss without hurting availability if a read replica drops.
- **Asynchronous**: Primary commits locally and responds to the client immediately, shipping logs to replicas in the background. Lowest write latency, though any unshipped commits in the last few milliseconds are **lost** if the primary's disk melts, and readers can see stale data (**replication lag**).

> [!NOTE]
> **Replication scales READS, not WRITES.** In single-leader replication, every replica must still replay 100% of writes arriving at the primary. If write QPS saturates one machine, you need **sharding** rather than adding more replicas.

## Worked example

Trace the classic **Read-Your-Own-Writes anomaly** when User Maya updates her bio (`POST /profile`) against an asynchronous Primary-Replica database experiencing `200 ms` of replication lag:

| Time | Client / DB Event | Primary State | Replica 1 State | User Experience |
| :--- | :--- | :--- | :--- | :--- |
| `0 ms` | Maya submits `"New Bio"` to Primary | `bio = "Old Bio"` | `bio = "Old Bio"` | Request arrives at Primary |
| `8 ms` | Primary flushes WAL & replies `200 OK` | **`bio = "New Bio"`** | `bio = "Old Bio"` (WAL in transit) | App shows "Saved!" and redirects |
| `35 ms` | Browser auto-loads `GET /profile` -> Load Balancer picks Replica 1 | `bio = "New Bio"` | **`bio = "Old Bio"`** (lagging!) | **Maya sees `"Old Bio"`!** Thinks save failed! |
| `208 ms` | Replica 1 applies WAL from Primary | `bio = "New Bio"` | `bio = "New Bio"` | Too late—Maya already clicked Save twice! |

**Two clean fixes**:
1. **Route author's own reads to Primary** for a short window (`5–10 seconds` after their write, tracked via a signed cookie/session flag), OR
2. **Track LSN / Log Sequence Number**: Primary returns `lsn = 90412` with `200 OK`; Maya's subsequent read sends `min_lsn = 90412`, and the replica either already passed `90412` or waits milliseconds until it catches up before answering!

## Design

### Capacity and numbers

Suppose a media catalog receives `45,000` read QPS and `2,000` write QPS. Each database instance comfortably supports `8,000` read QPS or `4,000` write QPS (remembering every replica also spends CPU/IOPS applying the `2,000` replicated writes!):

- **Capacity left for reads on replicas**: Each replica spends `2,000 / 4,000 = 50%` of its capacity replaying WAL from the Primary, leaving the other `50%` for reads: `0.5 * 8,000 = 4,000` read QPS per replica.
- **Replica count needed**: $45,000 / 4,000 = 11.25 \rightarrow 12$ active read replicas, plus `3` spares (`15` read replicas across `3` Availability Zones = `5` per AZ) plus `1` Primary (`16` DB nodes total, where 1 designated standby runs semi-sync in a different AZ from the Primary).
- **Replication bandwidth**: Suppose each write generates `2 KB` of WAL records: $2,000\text{ writes/s} \times 2\text{ KB} = 4\text{ MB/s}$ (`32 Mbps`) per replica stream. Across `15` replicas, Primary ships $15 \times 32\text{ Mbps} = \mathbf{480\text{ Mbps}}$ total outbound WAL traffic. (If you scaled to `100` replicas, `3.2 Gbps` outbound fan-out would saturate the Primary's NIC—requiring **cascading replication** where Primary feeds 5 regional relays that each feed 20 leaf replicas!).

### Architecture

```text
           [API Tier: Read/Write Splitting Proxy]
                 /                       \
     (writes + read-after-write)      (general reads)
               /                           \
              v                             v
    +-------------------+         +--------------------+
    | Primary [AZ-1]    |         | Read Replicas Pool |
    +-------------------+         | (AZ-1, AZ-2, AZ-3) |
       |            \             +--------------------+
  (semi-sync)     (async WAL)               ^
       v              \_____________________|
+-------------------+
| Hot Standby [AZ-2]| <--- [Consensus Failover (etcd/Patroni)]
+-------------------+
```

### Configuration choices

- **Hybrid Sync + Async Standby**: Set `synchronous_standby_names` (PostgreSQL) to require acknowledgment from **1** designated standby in another AZ (`semi-sync`) while keeping the remaining read replicas **asynchronous**. If the Primary burns down, the standby holds `100%` of committed data; if a read replica lags or crashes, writes don't stall!
- **Row-based / Physical WAL replication**: Prefer physical WAL or row-based binary logs over statement-based SQL logs (which break when statements run non-deterministic functions like `NOW()`, `RAND()`, or `UUID()`).
- **Failover fencing**: Run failover orchestration using a 3-node quorum (**Patroni + etcd/Consul**), never a single health-check script, and fence the demoted old Primary before promoting the standby.

### Failure modes

- **Split-Brain (Dual Primaries)**: A network glitch isolates the Primary from the monitor (not from some clients!). The monitor promotes the Standby to New Primary, while isolated clients keep writing to the Old Primary—leaving two diverging histories that corrupt data! *Mitigation*: Require **Raft/etcd lease renewal** for a Primary to accept writes (if Primary loses quorum lease, it voluntarily steps down to read-only!) plus **STONITH** / network fencing.
- **Mass batch update spikes replication lag**: Someone runs `DELETE FROM events WHERE year = 2024;` deleting `10 million` rows in one giant transaction, generating `5 GB` of WAL that takes replicas 4 minutes to replay sequentially. *Mitigation*: Throttle bulk mutations into tiny batches (`1,000` rows every `50 ms`) and route lagging-sensitive reads away from any replica exceeding a `1–2s` lag threshold!
- **Diverged timeline after sudden crash**: Old async Primary restarts after failover carrying `3` seconds of commits that never reached the New Primary. *Mitigation*: Quarantine or rewind (`pg_rewind`) those orphan transactions into an audit log for reconciliation before reattaching the node as a replica.

## Trade-offs

| Topology | Write Latency | Read Scalability | Data Loss on Primary Crash | Write Conflicts? | Typical Use Case |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Single-Leader (Async) | Lowest (`1` local disk flush) | High (add read replicas) | Possible (last milliseconds of unshipped WAL) | None | Standard read-heavy web apps, feeds, catalogs |
| Single-Leader (Semi-Sync) | Moderate (+1 cross-AZ RTT `~1–2 ms`) | High | Zero (assuming 1 standby alive) | None | Banking, orders, core SaaS metadata |
| Multi-Leader (Multi-Region) | Ultra-low globally (local writes) | High globally | Possible per region | **Yes** (LWW, CRDTs, or merge hooks required) | Multi-region collaborative editing, offline-first mobile apps |
| Leaderless (Quorum $W+R>N$) | Low-moderate (parallel writes) | High | Very low when $W \ge 2$ | Possible on concurrent updates (resolved via read-repair/vectors) | High-availability telemetry, carts, Cassandra/Dynamo workloads |

## Common mistakes

- **Claiming replication scales write throughput**: Adding 10 read replicas never increases write capacity in single-leader setups—every replica applies the same write log, and heavy read replicas can even slow the primary with WAL shipping load. Scale writes with **sharding**.
- **Choosing purely synchronous replication across multiple replicas**: Waiting for *every* replica on every `INSERT` means a single lagging replica or OS patch reboot freezes writes across your entire company! Sync to *one* standby (`semi-sync` or quorum `2 of 3`), never `all`.
- **Ignoring Monotonic Reads**: Sending User A's first feed refresh to Replica 1 (`lag = 10 ms`) and their second refresh 1 second later to Replica 2 (`lag = 5,000 ms`) makes recently posted items **disappear**, making the app look broken.
- **Building failover without quorum**: Having a single monitoring box promote a replica during a partial network partition creates **split-brain** two-primary corruption. Always use consensus (`etcd`/`ZooKeeper`/`Raft`) with fencing leases.
- **Letting slow analytics queries kill production replicas**: A heavy `GROUP BY` report on a replica can delay WAL replay (or get cancelled by it), so live users reading from that replica see growing lag. Isolate BI analytics onto a dedicated analytics replica!

## Go deeper

Senior engineers look closely at subtle replication guarantees and multi-leader hazards:

- **Session Guarantees beyond Read-Your-Writes**:
  - **Monotonic Reads**: Once a user sees state at timestamp $T$, they must never read older state $< T$ on a subsequent request. Fix by hashing `user_id` consistently to a sticky replica (falling back only if that replica fails) or enforcing an LSN watermark.
  - **Consistent Prefix Reads**: In partitioned/multi-leader systems, if Observer C watches Comment ("What's for lunch?") replicate slowly from Region 1 while Reply ("Pizza!") replicates fast from Region 2, Observer C sees the answer *before* the question! Preserving causal order requires causal dependency tracking (vector clocks / Lamport timestamps).
- **Why Last-Write-Wins (LWW) drops data silently in Multi-Leader / Leaderless DBs**: Picking the write with the higher wall-clock timestamp fails whenever two servers' clocks drift (`NTP` skew of `50–200 ms`)—an *older* concurrent edit can silently overwrite a *newer* edit! Production multi-leader systems either avoid concurrent edits via sticky user-region routing, use **CRDTs** (Conflict-free Replicated Data Types like G-Counters or OR-Sets that merge mathematically), or store conflicting siblings for application merge.
- **Logical vs. Physical Replication**: Physical WAL replication copies exact byte offsets on disk pages—ultra-fast, yet both Primary and Replicas must run the *exact same* major database version and architecture. **Logical replication** streams row-level `(table, op, new_values)` changes, enabling **zero-downtime major database upgrades** (for example, from one PostgreSQL major version to the next), selective table replication, and streaming changes into Kafka via CDC!

## Interview questions

**Q:** What are the two main reasons we add database replication?
**A:** First, **High Availability and Durability**—if the primary crashes or loses a disk, a replica already holds the data and can take over via failover. Second, **Read Scalability and Geographic Latency**—read-heavy traffic scales horizontally across replicas, and replicas placed near global users serve reads locally.

**Q:** Why does adding read replicas NOT scale write throughput?
**A:** In single-leader replication, every write still flows through one primary, and every replica must independently replay the full write stream to stay in sync. Beyond a primary's IOPS ceiling, only partitioning/sharding splits writes across machines.

**Q:** How do you prevent a user from updating their profile and immediately seeing the old version on page refresh (Read-Your-Writes violation)?
**A:** Route reads for a user's own mutable data (or all reads from that user for a `5–10 second` window after a write) straight to the Primary, or attach the write's Log Sequence Number (LSN) to the user's session so any replica waits until it has applied that LSN before replying.

**Q:** What is split-brain during database failover, and how do consensus tools like Patroni prevent it?
**A:** Split-brain occurs when an isolated old Primary continues accepting writes after a Replica was mistakenly promoted to Primary, creating two conflicting histories. Patroni prevents it via a distributed `etcd`/`Consul` quorum lease: a Primary only stays read-write while holding an active consensus lock, and steps down immediately if it loses quorum contact.

**Q:** Why is multi-leader replication across continents risky compared to single-leader replication?
**A:** Concurrent writes to the same record in two regions cause write conflicts that cannot simply be blocked without paying cross-ocean round trips. Resolving conflicts automatically (like Last-Write-Wins) risks silently losing updates due to clock skew, forcing complex CRDTs or application-specific merge logic.

## Practice

- [Database Consistency Models](/system-design/databases/consistency-models)
- [Database Sharding](/system-design/databases/sharding)
- [Fault Tolerance](/system-design/system-reliability/fault-tolerance)
- [CAP Theorem](/system-design/advanced/cap-theorem)
- Practice designing multi-AZ failover in [AI Mock Interview](/mock) or test edge cases in [Arena](/arena).

## Key takeaways

- **Single-leader replication** eliminates write conflicts and scales reads horizontally, yet leaves one primary as the write ceiling.
- Pair **1 semi-sync standby** (zero data loss across AZs) with **async read replicas** (low latency, high read QPS) plus quorum-backed **fencing** against split-brain.
- Guard user UX against **replication lag anomalies** (**Read-Your-Writes**, **Monotonic Reads**) using primary read-back windows, sticky replicas, or LSN watermarks.
- Avoid multi-leader active-active unless global low-latency writes truly justify complex **conflict resolution** (CRDTs or domain merge rules).
