---
title: "What is System Design?"
description: "Learn how engineers scope requirements, estimate capacity, choose components, and reason about trade-offs in distributed systems."
difficulty: beginner
---

System design is the discipline of turning vague product goals into a concrete architecture—choosing the servers, databases, caches, queues, and network boundaries needed to run reliably at scale. In interviews, it tests whether you can reason systematically under ambiguity rather than recite memorized box diagrams.

No single design fits every workload. Strong engineers clarify constraints first, do quick math to find real bottlenecks, and justify every trade-off against cost, latency, availability, and team complexity.

## In plain English

Imagine you start a small neighborhood bakery:

1. **Day 1 (10 customers a day)**: You take orders at the window, bake loaves in one oven, write orders in a notebook, and hand bread directly to customers. That is a **single-server application** with one local database.
2. **Month 6 (10,000 customers a day)**: One oven and one notebook cannot keep up. Lines stretch down the block, and if you catch the flu, the bakery closes completely.
3. **The scaled bakery**:
   - You hire **multiple bakers** doing the same work in parallel (**horizontal scaling**).
   - You put a **host at the door** routing customers to whichever baker is free (**load balancer**).
   - You move recipes and accounting into a **central pantry and ledger** (**database**) with a backup copy (**replication**).
   - You keep the top five pastries on a **warm front counter** for instant pickup (**cache**).
   - You open **pickup kiosks across town** stocked with pre-baked goods (**CDN**).
   - For custom wedding cakes that take hours, you hand customers a **claim ticket** and bake them in the back (**message queue**).

System design is the blueprint for deciding *when* to add each piece, *how big* it needs to be, and *what breaks* if one baker or oven stops working.

## How it works

Every system design interview—and every real architecture review—follows four structured phases. Skipping Phase 1 or Phase 2 is the fastest way to build the wrong system.

### 1. Clarify requirements

Separate what the system **does** from how well it **performs**:

- **Functional requirements**: Core user actions (for example, "create a post," "follow users," "read a home timeline"). Narrow scope explicitly to the top 2–3 features you can design deeply in 45 minutes.
- **Non-functional requirements**: Target scale (**DAU**—Daily Active Users), read-to-write ratio, **latency** budget (how fast requests return, measured at P95 or P99), **availability** target, **consistency** needs (can a feed lag by 2 seconds, vs. a bank transfer that cannot?), and data retention.

### 2. Back-of-the-envelope estimation

Convert user counts into engineering units—**QPS** (Queries Per Second), **storage** per day/year, **memory** for hot cache, and **bandwidth** (Mbps/Gbps). Rough powers-of-ten math tells you immediately whether one PostgreSQL server handles the workload or whether you need caching, read replicas, or sharding.

### 3. High-level design

Define the API contract (endpoints and payloads), choose a data model, and sketch the path of a write request and a read request from client to storage. Keep components minimal until numbers force complexity.

### 4. Deep dive and reliability

Identify the tightest bottlenecks (usually database I/O, network bandwidth, or fan-out), resolve single points of failure (**SPOFs**—components whose crash takes down the whole service), and walk through failure scenarios.

### Measuring reliability: the "nines" of availability

Availability is the percentage of time a system responds successfully:

$$\text{Availability} = \frac{\text{Uptime}}{\text{Uptime} + \text{Downtime}}$$

| Availability target | Allowed downtime / year | Allowed downtime / month | Typical architecture requirement |
| :--- | :--- | :--- | :--- |
| `99%` (two nines) | `3.65 days` | `7.3 hours` | Single server with nightly backups |
| `99.9%` (three nines) | `8.76 hours` | `43.8 minutes` | Multiple app servers + DB replica |
| `99.99%` (four nines) | `52.6 minutes` | `4.38 minutes` | Multi-AZ redundancy + automated failover |
| `99.999%` (five nines) | `5.26 minutes` | `26.3 seconds` | Multi-region active-active + strict isolation |

> [!NOTE]
> Adding one extra "nine" of availability roughly multiplies engineering complexity and infrastructure cost. Never promise `99.999%` unless the problem truly justifies multi-region active-active replication and automated chaos testing.

## Worked example

Suppose an interviewer says: **"Design a tech link-sharing feed where users submit links with short notes and browse the latest feed."** Let's trace the 4-step workflow for `10 million` DAU.

| Phase | Question / Input | Arithmetic or Decision | Resulting Design Constraint |
| :--- | :--- | :--- | :--- |
| 1. Scope | Read/write behavior? | Assume `20` feed reads/day and `1` post/day for 10% of users | Read-heavy system (`200M` reads vs `1M` writes = `200:1`) |
| 2. Traffic | Average and peak QPS? | `1M / 86,400 ≈ 12` write QPS; `200M / 86,400 ≈ 2,315` read QPS | At `3x` peak: `~36` write QPS, `~7,000` read QPS |
| 2. Storage | Daily & 5-year DB size? | `1M` posts/day $\times$ `1 KB` (text + metadata) = `1 GB/day` | `1 GB * 365 * 5 = 1,825 GB ≈ 1.8 TB` over 5 years |
| 3. Core path | How to serve `7,000` read QPS? | One DB suffices for `36` writes/s, but cache hot feed pages | Redis caches top feed slices; DB primary + 2 read replicas |
| 4. Failure | What if Redis dies? | `7,000` read QPS suddenly hits PostgreSQL | Add local 5-second in-process micro-cache + rate limiter |

Look at what that single table prevented: instead of over-engineering Kafka and 32 database shards for `36` writes per second, the math proved a single primary PostgreSQL database handles writes easily while caching and read replicas solve the `7,000` read QPS bottleneck.

## Design

### Capacity and numbers

Keep these anchor numbers in mind so your arithmetic stays fast and grounded:

- **Seconds in a day**: `86,400` ($\approx 10^5$ for fast mental estimates, or `86,400` when precision matters). `1 million` requests/day $\approx 11.6$ QPS; `100 million` requests/day $\approx 1,157$ QPS.
- **Peak-to-average multiplier**: Most consumer traffic peaks at `2x–3x` average QPS during evening hours; flash events can hit `10x+`.
- **Latency anchors**: L1 CPU cache `~1 ns`; RAM read `~100 ns`; Redis/Memcached network hop inside one datacenter `~0.5–1 ms`; NVMe SSD random read `~0.1 ms`; indexed SQL query `~1–10 ms`; cross-continent fiber RTT `~60–150 ms`.

Let's apply full arithmetic to our link-sharing system at `10M` DAU:

- **Write bandwidth**: `36` peak writes/sec $\times$ `1 KB` = `36 KB/s` (trivial).
- **Read bandwidth**: `7,000` peak reads/sec $\times$ `20` posts per page $\times$ `1 KB` = `140 MB/s` = `1.12 Gbps` egress.
- **Cache memory sizing**: Applying the 80/20 rule (or caching the active working set of the last 24 hours of posts + top 1,000 feed pages): `1M` posts $\times$ `1 KB` = `1 GB` for posts, plus `1,000` pages $\times$ `20 KB` = `20 MB`. A single `16 GB` Redis node with a replica easily holds the entire hot dataset in RAM.

### Architecture

```text
                       [Client Apps / Browsers]
                                  |
                                  v  HTTPS (TLS)
                       [CDN / Edge Rate Limiter]
                                  |
                                  v
                     [L7 Load Balancer (Active-Passive)]
                         /                   \
                        v                     v
               [Stateless API 1]      [Stateless API 2..N]
                  |        \              /        |
            (read)|         \            /         |(write)
                  v          v          v          v
           [Redis Cache]   [DB Read Replicas]  [DB Primary]
            (hot feeds)    (async replication) (writes + ACID)
```

### Configuration choices

- **API tier**: Run at least `3` stateless containers across multiple **Availability Zones** (AZs—isolated datacenter buildings within a cloud region with separate power and networking). Target `50%` normal CPU utilization so losing an entire AZ still leaves capacity headroom.
- **Cache TTL and invalidation**: Cache generated global/topic feed pages in Redis with a short `30–60 s` TTL (Time To Live). Users tolerate a few seconds of delay before a brand-new link appears on the home feed, which eliminates complex cache invalidation on writes.
- **Database replication**: Use 1 primary with 2 asynchronous read replicas across AZs, with automated failover enabled and connection pooling (such as PgBouncer) capped below the database's `max_connections`.

### Failure modes

- **Redis node crashes**: Reads fall back to DB read replicas (`cache-aside`). To prevent a **thundering herd** (thousands of threads computing the exact same feed page simultaneously on a cache miss), use request coalescing ("singleflight") so only one backend request queries the DB per cache key while concurrent callers wait for that result.
- **Primary database fails**: Automated health checks promote a read replica within `15–30 seconds`. Writes pause briefly during promotion; reads continue uninterrupted against the surviving replica.
- **Traffic spike (`10x` viral event)**: Edge rate limiting drops abusive bursts (`HTTP 429`), CDN serves unauthenticated public feeds, and auto-scaling adds stateless API containers in ~60 seconds.

> [!TIP]
> Always separate **read paths** and **write paths** on your diagram. Interviewers can immediately verify whether your design handles asymmetric load, replication lag, and cache misses.

## Trade-offs

Every architectural choice trades one property for another. State these explicitly instead of presenting any component as a free upgrade:

| Decision | Option A | Option B | What you trade |
| :--- | :--- | :--- | :--- |
| Architecture style | Modular monolith | Microservices | Simplicity and low latency vs independent deployment and fault isolation |
| Storage model | SQL (PostgreSQL) | NoSQL (DynamoDB/Cassandra) | Strict ACID joins and flexible queries vs native horizontal write sharding |
| Communication | Synchronous HTTP/gRPC | Async Message Queue | Immediate response and simple debugging vs traffic smoothing and decoupling |
| Replication sync | Synchronous | Asynchronous | Zero data loss on failover vs low write latency and higher availability |
| Consistency | Strong (linearizable) | Eventual | Always seeing latest write vs lower tail latency and surviving partitions |

## Common mistakes

- **Drawing architecture before asking questions**: Jumping straight into boxes and queues for "Design Instagram" wastes 20 minutes solving the wrong problem (say, video streaming instead of feed generation). Spend the first 3–5 minutes agreeing on DAU, features, and consistency targets.
- **Over-engineering on Day 1**: Proposing Kubernetes, Kafka, Cassandra, and multi-region active-active for `50 QPS` signals you don't understand real operational cost. Start simple, calculate numbers, and introduce distributed components only when math proves a single box will choke.
- **Hand-waving back-of-the-envelope math**: Saying "we'll need a lot of storage" gives zero signal. Show concrete arithmetic (`1M * 1 KB * 365 = 365 GB/yr`) so the interviewer sees how your numbers justify your storage and sharding choices.
- **Forgetting the failure path**: Many candidates stop once the happy path works. Always ask yourself: "What breaks if this cache, queue, or primary DB dies right now, and how do users experience it?"
- **Treating trade-offs as right vs. wrong**: Saying "NoSQL is better than SQL" without workload justification is a red flag. Explain *why* a choice wins under your specific constraints and what downside you accept.

## Go deeper

At senior and staff levels, system design moves beyond "which boxes to connect" to organizational, operational, and subtle distributed constraints:

- **Tail latency amplification**: If rendering one dashboard fans out to `20` independent microservices and each service has a P99 latency of `200 ms` (meaning 1% of requests are slow), the probability that *all 20* finish fast is $(0.99)^{20} \approx 81.8\%$. That means **`18.2%` of users** hit a slow page! Reducing fan-out, batching calls, and issuing hedged requests matter more than shaving 2 ms off average service CPU.
- **Conway's Law and system boundaries**: Systems mirror the communication structure of the teams that build them. Splitting one codebase into 15 microservices for a 6-person startup creates distributed monolith overhead; splitting services along clear team ownership and **bounded contexts** (clear domain interfaces with separate datastores) lets independent teams ship without coordinating deployments.
- **Evolutionary architecture over big-bang rewrites**: Staff engineers design clean seams (interfaces, event schemas, idempotent APIs) so a component can grow through orders of magnitude without rewriting the product—moving from 1 table $\rightarrow$ read replicas $\rightarrow$ Redis cache $\rightarrow$ partitioned shards only when telemetry crosses defined thresholds.
- **Blast radius and graceful degradation**: Instead of letting a secondary feature (like personalized recommendations) take down checkout when it stalls, isolate dependencies behind timeouts, bulkheads, and fallbacks (returning cached popular items rather than failing the page).

## Interview questions

**Q:** What are the four steps of a structured system design interview?
**A:** First, clarify functional and non-functional requirements (scale, latency, consistency, availability). Second, run back-of-the-envelope estimates for QPS, storage, memory, and bandwidth. Third, design APIs, data models, and the high-level read/write architecture. Fourth, deep dive into bottlenecks, failure modes, and trade-offs.

**Q:** What is the difference between functional and non-functional requirements?
**A:** Functional requirements define *what* the system does (such as shortening a URL or sending a chat message). Non-functional requirements define *how well* it must run—targets like `10,000 QPS`, `<100 ms` P99 latency, `99.99%` availability, and durability guarantees.

**Q:** Why do we estimate QPS and storage before picking a database?
**A:** The numbers reveal where real bottlenecks live. If write throughput is `50 QPS` and 5-year storage is `500 GB`, a single PostgreSQL primary with replicas easily works; if writes hit `200,000 QPS` and storage grows `50 TB/year`, you must design partitioning or wide-column storage from the start.

**Q:** What is a Single Point of Failure (SPOF), and how do you eliminate it?
**A:** A SPOF is any single component whose crash halts the entire system—such as a lone load balancer, lone app server, or un-replicated database. You eliminate SPOFs using redundancy (multiple stateless nodes, active-passive or active-active load balancers, replicated storage) spread across failure domains like separate Availability Zones.

**Q:** How would you achieve `99.99%` availability compared to `99.9%`?
**A:** `99.9%` allows ~8.8 hours of downtime per year, which manual intervention can occasionally satisfy. `99.99%` allows only ~52 minutes per year, requiring automated health checks and failover, multi-AZ deployment across power/network boundaries, zero-downtime rolling deploys, and automated rollback on error spikes.

**Q:** Why might an architect deliberately reject microservices in favor of a monolith?
**A:** Microservices replace fast in-process function calls with slower network RPCs, introduce partial failures and distributed debugging complexity, and require mature CI/CD, observability, and service discovery. For small teams or unclear domain boundaries, a modular monolith ships faster and scales surprisingly far before extraction makes sense.

## Practice

- [Scalability Basics](/system-design/fundamentals/scalability-basics)
- [Latency vs Throughput](/system-design/fundamentals/latency-vs-throughput)
- [URL Shortener Design](/system-design/real-world-systems/url-shortener)
- Practice a full 45-minute session in [AI Mock Interview](/mock).

## Key takeaways

- System design starts with **clarifying scope and scale**—never draw architecture before agreeing on users, read/write ratio, and reliability targets.
- **Back-of-the-envelope estimation** (`86,400` seconds/day, `2x–3x` peak multipliers, byte counts) anchors component choices in arithmetic rather than guesswork.
- Availability grows in "nines" (`99.9%` = `~8.8 hrs/yr` down; `99.99%` = `~53 min/yr`), and eliminating **single points of failure** requires multi-AZ redundancy and automated failover.
- Every design decision is a **trade-off** among latency, throughput, consistency, availability, and operational complexity.
