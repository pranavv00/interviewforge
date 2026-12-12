---
title: "Database Consistency Models"
description: "Navigate the consistency spectrum—from linearizability and serializability to causal, read-your-writes, and eventual consistency."
difficulty: advanced
---

In a distributed datastore with replicas spread across racks or continents, **consistency models** define the exact contract governing *when* and *in what order* reads reflect recent writes. Staff and senior interviewers test consistency models because the naive binary ("strong vs. eventual") breaks down quickly in real architectures—where choosing the wrong guarantee either causes subtle race-condition bugs or wastes 150 ms of cross-ocean latency on every click.

Understanding both the replication-ordering spectrum and transactional isolation lets you tune consistency per feature rather than over-paying globally.

## In plain English

Imagine posting breaking news across three branch offices in New York, London, and Tokyo:

- **Strong Consistency (Linearizability)**: Before announcing the story to *anyone*, headquarters calls all branch offices and blocks every visitor at the door until every single whiteboard worldwide reads the exact same update. Nobody ever sees outdated info, though callers wait longer!
- **Eventual Consistency**: Headquarters updates New York's whiteboard immediately and texts London and Tokyo to update theirs. For two seconds, someone peeking into Tokyo sees yesterday's headline while New York sees today's—yet within moments, **eventually**, every board matches.
- **Causal Consistency**: If someone writes "Why is the server down?" and another writes "Database disk filled up," *every* office guarantees the question appears before the answer, even if unrelated announcements arrive out of order.

## How it works

### Two distinct meanings of "Consistency"

First, separate **Replication Consistency** (single-object ordering across replicas—the "C" in CAP/PACELC) from **Transactional Isolation** (multi-object interleaving—the "I" in ACID, topped by **Serializability**). Combining both gives **Strict Serializability** (external consistency).

### The Consistency Spectrum (Weakest to Strongest)

1. **Eventual Consistency**: If writes stop, all replicas eventually converge to the latest state. Zero ordering guarantees during active updates.
2. **Session Guarantees**:
   - **Read-Your-Writes**: A user always sees their own prior writes, even if others still lag.
   - **Monotonic Reads**: Once a client reads value $v_2$, subsequent reads by that client will never flip back to older $v_1$.
3. **Causal Consistency**: Operations that have a cause-and-effect relationship ($A \to B$) are seen in that exact order by *every* node; concurrent unrelated operations may appear in different orders. Notably, causal consistency is the **strongest model achievable while staying 100% available during network partitions**!
4. **Sequential Consistency**: All nodes agree on one single global interleaving of operations respecting each individual client's program order, though not necessarily real-time wall clock order across independent clients.
5. **Linearizability (Strong Consistency)**: Real-time recency guarantee—the moment *any* client completes a write (or even observes a new value during a read), **every** subsequent read by *any* client worldwide must see that value (or a newer one), behaving as if there were only one single copy of the data!

### Quorum overlap ($W + R > N$) and its subtle trap

In leaderless Dynamo-style clusters storing $N$ replicas per key, clients write to $W$ nodes and read from $R$ nodes. Whenever **$W + R > N$**, the read quorum and write quorum share at least one overlapping node—so the reader detects a newer version if one exists.

> [!WARNING]
> **$W + R > N$ does NOT automatically guarantee strict Linearizability!** Even with $W + R > N$, if a slow write updated only 1 of 3 nodes so far, Client B reading `[Node 1 (new), Node 2 (old)]` could return `new`, and 1 ms later Client C reading `[Node 2 (old), Node 3 (old)]` returns `old`—going backward in time! True linearizability in leaderless stores requires **synchronous read-repair before returning** (or consensus like Raft/Paxos).

## Worked example

Trace `N = 3` replicas (`R1, R2, R3`) holding `seat_available = true (v=1)` as Client A books the seat (`seat_available = false, v=2`, using `W = 2`) while Client B (`R = 2`) and Client C (`R = 1`) read concurrently during an asymmetric slow write:

| Time | Event | `R1` | `R2` | `R3` | Client Response & Model Observation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `0 ms` | Initial state | `true (v1)` | `true (v1)` | `true (v1)` | All replicas converged |
| `5 ms` | Client A sends `SET false (v2)` (`W=2`); `R1` writes first, `R2` delayed | **`false (v2)`** | `true (v1)` | `true (v1)` | Write still in flight (only 1 ack so far) |
| `8 ms` | Client B reads with `R=2` from `[R1, R2]` | `false (v2)` | `true (v1)` | `true (v1)` | Sees `v2 > v1`! If B returns `false` *without* repairing `R2` first... |
| `10 ms` | Client C reads with `R=1` (fast eventual) from `R3` | `false (v2)` | `true (v1)` | `true (v1)` | C gets `true (v1)`! Even worse, if C read `R=2` `[R2, R3]` before `R2` got A's write, C gets `true` AFTER B already saw `false`! |
| `15 ms` | `R2` receives A's write; `W=2` ACKs Client A | **`false (v2)`** | **`false (v2)`** | `true (v1)` | Write finishes; now *any* `R=2` read hits either `R1` or `R2` (`W+R > N`) |

Notice two things:
1. Once Client A's `W=2` finishes at `t=15ms`, any `R=2` read intersects `R1` or `R2`—whereas `R=1` hitting `R3` can still return stale `true (v1)` until background anti-entropy syncs `R3`.
2. During the overlap window `t=8–15ms`, **without synchronous read-repair before returning**, Client B observed `false` and then Client C (even with `R=2` hitting `[R2, R3]`) observed `true`—violating **Linearizability**!

## Design

### Capacity and numbers

Why don't systems make *everything* strongly consistent? Speed-of-light physics across global regions answers immediately (PACELC's `E -> L vs C`):

- Suppose replicas live in `us-east` (Virginia), `eu-west` (Ireland, `~75 ms` RTT from VA), and `ap-northeast` (Tokyo, `~160 ms` RTT from VA).
- **Strong Consistency (Multi-Region Raft Quorum, `2 of 3` continents)**: Every write in Virginia must wait for Ireland (`75 ms` RTT) before committing!
  - Single-key sequential write latency: **`~75–85 ms`** minimum!
  - Max throughput on a single contended counter/row (`1 / 0.08 s`): capped at **`~12.5` serialized updates/sec** globally!
- **Tiered / Local-Quorum + Eventual Cross-Region**: Commit locally across `3` Availability Zones inside `us-east` (`~1.5 ms` cross-AZ RTT) and replicate asynchronously to Ireland/Tokyo:
  - Write latency: **`~2–4 ms`** (`25x` faster!).
  - Contended key throughput jumps **`25x+`**, trading `~75–160 ms` cross-region read lag for global dashboards.

### Architecture: The Consistency Spectrum & Tiered Routing

```text
Weak / Fast (Zero Coord.)               Strong / Slower (Consensus RTT)
<--------------------------------------------------------------------->
Eventual  ->  Read-Your-Writes  ->  Causal  ->  Linearizable / Strict
(Counters,    (User edits,          (Chat       (Balances, locks,
 views)        profiles)             replies)    inventory)

Tiered Service Design:
  [Checkout / Ledger] ----> [Raft / Single-Leader Sync (Linearizable)]
  [Profile / Comments] ---> [Primary-Sticky Session (Read-Your-Writes)]
  [Likes / View Counts] --> [Local Quorum / Redis Async (Eventual)]
```

### Configuration choices

- **Tune consistency per endpoint (Tiered Consistency)**:
  - Inventory deduction, bank transfers, username uniqueness: **Linearizable + Serializable** (single-leader or Raft consensus).
  - User profile edits, posting a comment: **Read-Your-Writes + Monotonic Reads** (route the user's own reads to primary for `5s` or pass an LSN token).
  - View counters, social feed rankings, analytics: **Eventual Consistency** (`LOCAL_ONE` or `LOCAL_QUORUM` + async caches).
- **Never use raw wall-clock timestamps (`LWW`) for distributed conflict resolution** without synchronization safeguards—use **Lamport Clocks**, **Hybrid Logical Clocks (HLC)**, or **Version Vectors / CRDTs**.

### Failure modes

- **NTP clock skew drops writes under Last-Write-Wins**: Server B's OS clock runs `400 ms` fast; Server A updates `status = 'PAID'` at real time `12:00:00.200`, Server B wrote `status = 'CANCELLED'` earlier at real time `12:00:00.100` stamped `12:00:00.500` -> B's stale cancel silently overwrites A's valid payment! *Mitigation*: Avoid LWW for state transitions; use consensus/single-leader ordering or **CRDTs / Version Vectors**.
- **Sloppy Quorums break $W+R>N$ overlap**: During a partition, Cassandra/Dynamo "hinted handoff" or sloppy quorums let writes succeed on *substitute* nodes outside the key's `N` home replicas—providing high write availability while temporarily breaking $W+R>N$ guarantees until hints replay.
- **Hidden stale reads on "Consistent" services**: Application puts a `60s` Redis cache in front of a strongly consistent Spanner/Postgres database! Even though the DB is linearizable, the whole system behaves **eventually consistent** unless invalidations are transactional or reads bypass cache for critical paths.

## Trade-offs

| Model | Latency (Multi-AZ / Multi-Region) | Survives Partition (CAP)? | Complexity | Canonical Use Cases |
| :--- | :--- | :--- | :--- | :--- |
| Linearizable (Strong) | Higher (`1–2` consensus RTTs; `75+ ms` cross-region) | Chooses **CP** (blocks minority partition) | High (Raft/Paxos or strict sync primary) | Distributed locks, leader election, bank balances, seat booking |
| Causal | Low (`1` local write + vector/HLC metadata) | **AP** (stays writable during partitions!) | Moderate-high (metadata tracking) | Comment threads, chat messages, collaborative metadata |
| Session (Read-Your-Writes / Monotonic) | Low (`1` local write; sticky reads or LSN check) | Depends on primary availability | Low-moderate (session cookies / LSN headers) | User profiles, CMS editing, shopping carts |
| Eventual | Lowest (`local` node write + async gossip/WAL) | **AP** (highest availability) | Lowest infra, harder app conflict UX | View/like counts, DNS, CDN assets, telemetry |

## Common mistakes

- **Treating consistency as all-or-nothing across an entire app**: Insisting the entire social network needs linearizability forces cross-continent latency on harmless "like" counts; insisting everything is eventual lets two people buy the last concert ticket. Tier consistency by feature!
- **Equating $W + R > N$ with Linearizability**: In Dynamo/Cassandra, overlapping quorums without synchronous read-repair-before-return, version vectors, or consensus still permit stale flips during concurrent writes and sloppy quorums.
- **Forgetting caching layers break DB consistency**: Bragging about strict serializable PostgreSQL while reading stale data from a `300s` Redis cache gives your users eventual consistency!
- **Using wall clocks (`Date.now()`) to order distributed writes**: Physical clocks drift across servers (`NTP` slews or jumps backward on leap seconds/sync). Rely on logical clocks (`Lamport`/`HLC`) or single-leader sequence numbers.
- **Confusing Serializability (ACID I) with Linearizability (CAP C)**: A system can be serializable across multi-row transactions yet still return slightly stale snapshots (not linearizable), or linearizable on single-key reads while failing multi-key transactional isolation!

## Go deeper

Staff engineers master three advanced distributed-systems building blocks around consistency:

- **PACELC Theorem in Practice**: CAP describes only what happens during a rare network **Partition (P)**: choose Availability (`A`) or Consistency (`C`). Daniel Abadi's **PACELC** points out the daily trade-off **Else (E)** when the network is completely healthy: choose lower **Latency (L)** or higher **Consistency (C)**!
  - **DynamoDB / Cassandra default**: **PA/EL** (available during partitions, low-latency async/local normally).
  - **Google Spanner / CockroachDB / etcd**: **PC/EC** (halt minority partitions to preserve consistency, wait for quorum RTTs even when healthy).
  - **MongoDB (default write concern majority + read primary)**: **PC/EC** (or tunable to **PC/EL** if reading from secondaries).
- **Google Spanner's TrueTime vs. CockroachDB's Hybrid Logical Clocks (HLC)**: How does Spanner achieve global **External Consistency (Strict Serializability)** without locking the world? Every datacenter has GPS + atomic clocks bounding global clock uncertainty to $\epsilon \approx 1\text{–}7\text{ ms}$. When committing a write, Spanner performs a **commit wait** of $2\epsilon$ before releasing locks—mathematically guaranteeing that any later transaction worldwide starts at a physically higher timestamp! CockroachDB runs on ordinary cloud VMs without atomic clocks, using **Hybrid Logical Clocks (HLC)** plus a configured maximum clock offset: if a read encounters a value whose timestamp falls inside its uncertainty window, it restarts at a higher timestamp. That yields serializable transactions and no stale reads on any single key, though not Spanner's full strict serializability across unrelated keys.
- **CRDTs (Conflict-free Replicated Data Types)**: Mathematical data structures (`G-Counter`, `PN-Counter`, `OR-Set`, `LWW-Element-Set`) whose merge operation is commutative, associative, and idempotent. Two disconnected replicas can accept thousands of concurrent writes offline and merge cleanly with zero conflicts and zero consensus locks!

## Interview questions

**Q:** What is the exact difference between Linearizability and Eventual Consistency?
**A:** Linearizability guarantees real-time global recency: once a write finishes (or once any client reads the new value), every subsequent read from any client worldwide must return that new value or a later one. Eventual consistency guarantees only that if writes stop, all replicas will *eventually* converge—providing no bound on staleness or cross-client ordering in the meantime.

**Q:** Why doesn't $W + R > N$ alone guarantee strict Linearizability in leaderless databases?
**A:** Because during a partially completed write across $N$ replicas, one reader can hit the updated node and observe the new value, while a second reader moments later hits un-updated nodes (especially under sloppy quorums or without synchronous read-repair before returning to the caller) and observes the old value—violating real-time monotonicity.

**Q:** How does the PACELC theorem improve on the CAP theorem?
**A:** CAP only considers behavior during a network partition (`P -> A or C`). PACELC adds the everyday healthy-network case (`Else -> Latency or Consistency`), explaining why strongly consistent systems still pay round-trip latency costs even when zero partitions exist.

**Q:** What is Causal Consistency, and why is it special theoretically?
**A:** Causal consistency ensures that causally linked operations (like a parent post followed by a reply) appear in order for every viewer, while unrelated concurrent events can reorder. It is the strongest consistency model proved possible while remaining **100% available (AP)** during network partitions.

**Q:** Why is using server wall-clock timestamps (`Last-Write-Wins`) dangerous for resolving concurrent write conflicts?
**A:** Physical clocks drift across machines even with NTP (`tens or hundreds of milliseconds`). A slower clock on a server writing *later* in real life can get stamped with an *earlier* timestamp and silently discarded in favor of an older update from a clock running fast.

## Practice

- [Database Replication](/system-design/databases/replication)
- [CAP Theorem](/system-design/advanced/cap-theorem)
- [PACELC Theorem](/system-design/advanced/pacelc-theorem)
- [Distributed Systems Basics](/system-design/advanced/distributed-systems-basics)
- Test distributed trade-offs in [AI Mock Interview](/mock) or [Arena](/arena).

## Key takeaways

- Separate **replication consistency** (how replicas reflect writes over time, topped by **Linearizability**) from **transactional isolation** (how multi-key transactions interleave, topped by **Serializability**).
- Apply **tiered consistency**: enforce **Linearizability** for money, locks, and inventory; **Read-Your-Writes** for user edits; and **Eventual Consistency** for counters and feeds.
- **PACELC** captures the real daily trade-off: strong consistency costs cross-node latency even when networks are completely healthy.
- **$W + R > N$** ensures quorum overlap on completed writes, yet true linearizability still requires consensus or synchronous read-repair and safe logical clocks (`HLC`/`TrueTime`).
