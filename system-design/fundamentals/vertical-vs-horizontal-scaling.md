---
title: "Vertical vs Horizontal Scaling"
description: "Compare scaling up a single machine versus scaling out across many servers—covering cost curves, statelessness, databases, and failover."
difficulty: beginner
---

When an application runs out of CPU, memory, or network capacity, engineers face a foundational architectural fork: upgrade to a stronger machine (**vertical scaling**) or spread the work across more machines (**horizontal scaling**). Interviewers test this decision constantly because choosing horizontal scaling too early wastes months on distributed complexity, while relying exclusively on vertical scaling hits hard hardware ceilings and single points of failure.

Understanding when compute should scale out horizontally and when databases can still scale up vertically separates pragmatic architects from textbook-only thinkers.

## In plain English

Imagine pulling a heavy wooden cart full of grain:

- **Vertical scaling (scale up)**: You unhook your regular horse and hitch a massive **Clydesdale draft horse** instead. It is simple—still just one horse to feed and steer, no complex ropes required—yet no matter how much you pay, there is a biological limit to how big one horse can get, and if that horse trips, the cart stops completely.
- **Horizontal scaling (scale out)**: You hitch **eight regular horses** side by side. Now you can keep adding horses to haul enormous loads, and if one horse pulls a muscle, the other seven keep moving. The catch is that you now need a multi-horse harness and driver (**load balancer**) to keep everyone pulling together without tangling.

## How it works

### Vertical scaling (scaling up)

Vertical scaling upgrades resources inside one server—more CPU cores, more RAM, larger NVMe storage, or faster NICs (network interface cards).

- **How applications see it**: Completely transparent. Code makes in-process calls, shares one OS memory space, and reads one local filesystem with zero network hops between threads.
- **Key weakness**: Requires downtime for physical hardware swaps (or brief cloud VM reboots), runs inside a single failure domain (one motherboard/power supply/Availability Zone), and follows a steep cost curve at extreme sizes.

### Horizontal scaling (scaling out)

Horizontal scaling runs many independent commodity servers in parallel behind a **load balancer** (traffic distributor) and keeps shared state outside the app nodes.

- **Stateless compute**: Web and API servers store zero local user sessions; instead, they read shared state from a cache (Redis) or database, so any server can handle any incoming request.
- **Stateful scaling is harder**: Scaling databases horizontally requires **replication** (copying data to handle more reads) or **sharding** (splitting data across servers by shard key to handle more writes and storage), each introducing lag, cross-node queries, or consistency trade-offs.

> [!TIP]
> In interviews, split your scaling plan cleanly into **Compute** (almost always scale out horizontally behind a load balancer) and **Storage** (often scale up vertically first, add read replicas next, and shard horizontally only when data size or write QPS forces it).

## Worked example

Trace a growing SaaS analytics product from `300 QPS` to `30,000 QPS` and `8 TB` of data, showing how the right scaling strategy shifts at each order of magnitude:

| Growth stage | Traffic & DB size | Scaling choice | Why this choice wins here |
| :--- | :--- | :--- | :--- |
| 1. Launch | `300 QPS`, `20 GB` | `2` small app servers + `1` small SQL VM (vertically scaled as needed) | Lowest cost and complexity; zero distributed state issues |
| 2. Early traction | `2,500 QPS`, `200 GB` | Scale compute **out** (`6` app nodes) + scale SQL DB **up** (`16 vCPU, 64 GB RAM`) | App nodes are stateless; upgrading one DB avoids sharding complexity |
| 3. Read-heavy scale | `15,000 QPS`, `1 TB` | Compute **out** (`30` nodes) + Redis cache + `3` DB read replicas | Offloads `85%` of reads from primary DB; preserves SQL joins on primary |
| 4. Massive writes | `30,000 QPS` (`40%` writes), `8 TB` | Scale DB **out** via horizontal **sharding** across `8` shards (`1 TB` each) | Single primary write I/O and disk size exceed practical vertical limits |

Notice that Stages 1–3 avoided database sharding completely! By scaling compute horizontally early and scaling the database vertically plus adding caching and read replicas, the team preserved simple SQL transactions until `8 TB` and `12,000` write QPS finally required sharding.

## Design

### Capacity and numbers

Let's compare provisioning `16,000 QPS` of stateless API compute (where each core handles `~125 QPS` at `60%` safe utilization):

- **Required cores**: $16,000 / 125 = 128$ vCPUs total.
- **Vertical option**: `1` giant `128-vCPU / 512-GB` machine (plus `1` standby machine if you want failover = `256` vCPUs, half sitting completely idle). Rebooting or losing one host drops `100%` of live capacity until failover completes. Memory and lock contention inside a 128-core process often yields only `70–85%` efficiency across NUMA sockets, requiring an even bigger box.
- **Horizontal option**: `16` commodity `8-vCPU / 32-GB` servers spread across `3` Availability Zones (`~5–6` per AZ), plus `2` spare nodes (`18` total = `144` vCPUs).
  - Losing 1 node cuts only `1 / 18 ≈ 5.6%` of cluster capacity.
  - Rolling software upgrades replace `2` nodes at a time with **zero downtime**.
  - Auto-scaling can shut down `10` nodes overnight (`10 * 8 = 80` vCPUs off for 10 hours/day), cutting idle cloud spend dramatically.

### Architecture comparison

```text
VERTICAL SCALING (Scale Up)          HORIZONTAL SCALING (Scale Out)

      [Clients]                                [Clients]
          |                                        |
          v                                        v
   +-------------+                          [Load Balancer]
   |  1 GIANT    |                           /     |     \
   |   SERVER    |                          v      v      v
   | 128 vCPUs   |                       [App1] [App2] [App3]
   | 512 GB RAM  |                          \      |      /
   | (SPOF risk) |                           v     v     v
   +-------------+                        [Redis] + [DB Cluster]
```

### Configuration choices

- **Externalize session state**: Configure web frameworks to store sessions in Redis (`TTL = 24 hours`) or signed tokens rather than local memory/files.
- **Spread across failure domains**: When scaling horizontally, enforce anti-affinity / multi-AZ placement across at least `3` zones so a rack switch or datacenter power outage removes at most `33%` of capacity.
- **Keep local caches bounded**: If horizontally scaled app servers maintain tiny local in-memory caches (for example, static config flags), set short TTLs (`5–15 seconds`) so nodes stay consistent after updates.

### Failure modes

- **Vertical failure (total outage)**: Hardware fault, kernel panic, or OS patch reboot takes down `100%` of traffic. *Mitigation*: Even vertically scaled databases must pair with a hot standby replica for automated failover.
- **Horizontal failure (cascading overload or split state)**: When 1 of 3 Availability Zones fails, the remaining 2 zones suddenly take `150%` of previous per-node load (`33% -> 50%` each). If servers were running at `75%` CPU, `1.5 * 75% = 112%` crashes the survivors in a domino cascade! *Mitigation*: Run steady-state utilization below `60%` across `3+` AZs so remaining capacity still stays below `90%` during zone loss.

## Trade-offs

| Dimension | Vertical Scaling (Scale Up) | Horizontal Scaling (Scale Out) |
| :--- | :--- | :--- |
| Application complexity | Very low (single process, shared RAM) | Higher (LB, service discovery, distributed tracing) |
| Resilience / SPOF | Poor (single machine = single point of failure) | High (node failure affects only `1/N` capacity) |
| Hardware ceiling | Hard physical limits per motherboard/NIC | Virtually unlimited by adding nodes |
| Cost curve | Linear at first, then exponential at extreme specs | Roughly linear with commodity instances; supports auto-scaling off-peak |
| Communication latency | Nanoseconds (shared memory / in-process calls) | Sub-millisecond to milliseconds (network serialization + hop) |
| Data consistency | Simple ACID transactions on one node | Complex across shards (eventual consistency or 2PC overhead) |
| Upgrades & maintenance | Often needs brief downtime/failover | Zero-downtime rolling deployments |

## Common mistakes

- **Claiming "SQL cannot scale horizontally"**: SQL databases *can* scale out via read replicas and sharding (for example, Vitess on MySQL or Citus on PostgreSQL); what is true is that relational joins and multi-row ACID transactions run most naturally on a single vertically scaled primary before sharding becomes necessary.
- **Forgetting that vertical scaling still leaves a SPOF**: Upgrading a database to 96 vCPUs makes it fast, not fault-tolerant. Always pair a scaled-up primary with at least one replica in another Availability Zone.
- **Scaling compute out while leaving local state on disk**: Storing user avatars on `/var/uploads/` inside horizontally scaled containers means uploaded images vanish or return `404` depending on which server handles the download. Always write blobs to shared object storage (S3).
- **Splitting into horizontally scaled microservices prematurely**: Turning internal function calls into network RPCs adds serialization latency, partial failures, and deployment overhead when one modular monolith across 4 identical stateless nodes would handle `10,000 QPS` effortlessly.
- **Running horizontal clusters too hot**: Provisioning `3` zones at `80%` CPU leaves zero margin when one zone goes down—instantly overloading the surviving two zones.

## Go deeper

Senior engineers weigh hardware physics and data locality before scaling out blindly:

- **The "Scale-Up" comeback on modern hardware**: Single servers today are far more powerful than in 2010—cloud instances offer 128+ cores, terabytes of RAM, and NVMe SSDs pushing millions of IOPS. Companies like Stack Overflow famously served hundreds of millions of monthly page views on a handful of aggressively scaled-up SQL servers because avoiding network serialization, distributed consensus, and cross-shard joins made every query dramatically faster and simpler.
- **NUMA (Non-Uniform Memory Access) effects**: On very large multi-socket servers (vertical scaling extreme), CPU socket 0 accessing RAM attached to CPU socket 1 incurs noticeably higher latency than accessing its own local RAM. Unless processes and database buffers are pinned carefully (NUMA-aware tuning), vertical scaling hits unexpected throughput plateaus.
- **Horizontal scaling for stateful systems**: Stateless compute scales effortlessly in `O(1)` coordination, whereas horizontal storage requires **consistent hashing** (to avoid reshuffling all keys when adding a server), **distributed consensus** (Raft/Paxos) for leader election, and **two-phase commit (2PC)** or Saga workflows for cross-shard writes. Keeping data unsharded as long as practical saves immense engineering effort.

## Interview questions

**Q:** When would you deliberately prefer vertical scaling over horizontal scaling?
**A:** For an early-stage product with modest traffic, or for the primary transactional SQL database when data fits comfortably on one large server (`<1–2 TB`) and write QPS is manageable—because keeping data on one primary preserves simple ACID transactions, foreign keys, and fast joins without sharding overhead.

**Q:** Why does horizontal scaling cost grow more linearly than vertical scaling at massive scale?
**A:** Cloud providers assemble commodity mid-size servers in bulk, so doubling from 10 to 20 standard instances roughly doubles cost. At the top of vertical hardware tiers, specialized multi-socket motherboards, ultra-dense RAM sticks, and high-speed interconnects carry steep price premiums per core.

**Q:** What changes in application code are required before an app can scale horizontally?
**A:** You must make application nodes stateless: move session data to Redis or signed tokens, move uploaded files to shared object storage (S3), replace local in-process cron jobs with distributed locks or a centralized job queue, and use external logging/metrics aggregation.

**Q:** If horizontal compute scales linearly, why does scaling a cluster from 20 to 40 servers sometimes slow down the system?
**A:** Downstream shared dependencies—like a single unsharded database, exhausted connection pool, or global distributed lock—become saturated. Adding more front-end callers simply intensifies lock contention and connection exhaustion.

**Q:** How do you perform a vertical database upgrade with minimal downtime?
**A:** Use a blue-green or replica-promotion strategy: provision a larger replica synced via replication, catch it up to within milliseconds of the primary, briefly pause writes (seconds), promote the larger replica as the new primary, switch DNS/proxy routing, and retire the old smaller box.

## Practice

- [Scalability Basics](/system-design/fundamentals/scalability-basics)
- [Horizontal Scaling](/system-design/scalability-patterns/horizontal-scaling)
- [Database Sharding](/system-design/databases/sharding)
- [Database Replication](/system-design/databases/replication)
- Test trade-off intuition in [Review Queue](/review) or [AI Mock Interview](/mock).

## Key takeaways

- **Vertical scaling** (bigger box) is simple and avoids network hops, yet hits hardware ceilings and leaves a single point of failure.
- **Horizontal scaling** (more boxes) enables high availability, rolling zero-downtime deploys, and elastic auto-scaling, provided servers stay **stateless**.
- Scale **stateless compute horizontally** early; scale **stateful databases vertically** (plus indexes, caching, and read replicas) before paying the steep complexity tax of horizontal **sharding**.
- Size multi-AZ horizontal clusters below `~60%` utilization so surviving zones absorb traffic without cascading failure when one zone drops.
