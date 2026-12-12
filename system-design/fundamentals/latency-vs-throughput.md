---
title: "Latency vs Throughput"
description: "Measure system speed and capacity accurately using latency percentiles, throughput limits, queueing delay, and Little's Law."
difficulty: beginner
---

Latency and throughput are the two primary metrics of system performance, yet candidates routinely confuse them or optimize one while accidentally breaking the other. Interviewers ask about both to verify whether you know why averages lie, why overloaded servers stall, and how techniques like caching and batching behave differently.

Improving performance requires knowing whether users are waiting too long for one request (**latency**) or whether the system is dropping work under high volume (**throughput**).

## In plain English

Think of a water pipe connecting a tank to a sink:

- **Latency** is how long a **single drop of water** takes to travel from the tank to the sink. A narrow, super-short straw has very low latency—a drop crosses in a split second—even though it carries very little water per minute.
- **Throughput** is **how many gallons per second** pour out of the end of the pipe. A huge six-foot-wide aqueduct delivers massive volume every second (high throughput), even if one individual drop takes ten minutes to travel its length (high latency).

In software, a single database query that completes in 2 ms has low latency. A nightly batch job transferring 10 million analytics events per second has huge throughput, even if each event waits 5 seconds in a buffer before flushing.

## How it works

### Latency vs. response time

- **Latency** is the duration a request spends traveling and waiting to be handled (often split into **network latency** and **queueing time** plus **service time**).
- **Response time** is the total time the client waits from sending the request until receiving the full response—network RTT + queue wait + processing.

### Throughput

Throughput measures completed units of work per unit of time: **QPS** (Queries Per Second), **TPS** (Transactions Per Second), or **Mbps/Gbps** (megabits/gigabits per second).

### Why averages hide outages: percentiles

If 99 users wait `10 ms` and 1 user waits `2,010 ms`, the mean (average) latency is `30 ms`, which looks completely fine—even though your slowest users waited over two seconds! Engineers therefore measure **tail latency** using percentiles:

- **P50 (median)**: Half of all requests finish faster than this.
- **P95**: `95%` of requests finish faster; `5%` are slower.
- **P99**: `99%` of requests finish faster; `1%` are slower. At `100` requests per user session, most active users hit P99 regularly!

### Little's Law and the saturation curve

Throughput and latency stay mostly independent *until* the system nears saturation. **Little's Law** relates concurrency ($L$), arrival rate ($\lambda$, i.e. throughput), and average time in the system ($W$, i.e. latency):

$$L = \lambda \times W$$

If a server has $32$ worker threads and each request takes $50\text{ ms}$ ($0.05\text{ s}$) of active work, maximum sustainable throughput is $32 / 0.05 = 640\text{ QPS}$. Once incoming traffic exceeds `640 QPS`, requests cannot execute immediately—they stack up in queues ($L$ grows), causing waiting time ($W$) to spike vertically.

> [!TIP]
> Never say "we need to improve performance" in an interview. Specify whether you are fixing **P99 latency** (speed for the slowest 1%) or **peak throughput** (capacity per second), because the architectural fixes differ.

## Worked example

Trace `10` sequential requests arriving at an API endpoint where normal execution takes `12 ms` (`2 ms` network + `10 ms` DB/cache), except Request #7 suffers a cache miss plus an unindexed query (`420 ms`), and Request #10 hits a brief garbage-collection pause (`150 ms`).

| Request # | Network | Queue wait | Processing | Total latency | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1–6 | 2 ms | 0 ms | 10 ms | 12 ms | Cache hit, normal |
| 7 | 2 ms | 0 ms | 420 ms | 422 ms | Cache miss + slow DB scan |
| 8 | 2 ms | 18 ms | 10 ms | 30 ms | Delayed briefly behind worker contention |
| 9 | 2 ms | 0 ms | 10 ms | 12 ms | Cache hit, normal |
| 10 | 2 ms | 0 ms | 150 ms | 152 ms | Runtime GC pause |

Sorting the `10` observed latencies (`12, 12, 12, 12, 12, 12, 12, 30, 152, 422`):

- **Mean latency**: $(7 \times 12 + 30 + 152 + 422) / 10 = 688 / 10 = 68.8\text{ ms}$.
- **P50 (median)**: `12 ms` (typical user experience).
- **P90**: `152 ms` (9th of 10 values in sorted order, nearest-rank method).
- **Max / P99 proxy**: `422 ms` (35x slower than median!).

If you only alerted on Mean (`68.8 ms`) or P50 (`12 ms`), you would completely miss that 10–20% of requests were stuttering by `150–422 ms`.

## Design

### Capacity and numbers

Let's apply Little's Law to size a backend service handling `2,500` peak QPS where each request performs `25 ms` ($0.025\text{ s}$) of synchronous blocking work (waiting on Redis + SQL + serialization):

- **Required concurrency at peak**: $L = \lambda \times W = 2,500 \times 0.025 = 62.5$ concurrently active requests on average.
- **Adding safety headroom**: Running at `100%` utilization triggers queueing spikes whenever bursty arrivals collide. Targeting `60%` max utilization requires capacity for $62.5 / 0.6 \approx 105$ concurrent workers.
- **Node sizing**: If each server process comfortably runs `16` concurrent worker slots (without context-switching thrash or exhausting CPU), you need $\lceil 105 / 16 \rceil = 7$ servers—plus `2` extra nodes (`9` total across 3 AZs) so losing one server or AZ keeps utilization safe.

Now watch what happens if a downstream database slows from `25 ms` to `250 ms` (`10x` slower) while incoming traffic stays `2,500 QPS`:

- Required concurrency jumps to $2,500 \times 0.250 = 625$ slots!
- With only `9 * 16 = 144` worker slots, max throughput collapses to `144 / 0.25 = 576 QPS`—meaning `2,500 - 576 = 1,924` incoming requests pile into the queue *every single second*. Within `3` seconds, nearly `5,800` requests sit waiting, memory fills, clients time out and retry, and throughput collapses toward zero.

### Architecture: the saturation curve and decoupling

```text
Latency (ms)
  |                                      / (Saturation cliff:
  |                                     /   queues grow unboundedly)
  |                                    /
  |                                  _/
  |   ______________________________/
  |  (Flat: healthy headroom)
  +-------------------------------------------> Throughput (QPS)
                                   ^
                              Max Safe Load
                            (~60-70% capacity)
```

To protect latency during bursty writes (like sending emails or writing audit logs), decouple the slow work with a bounded queue:

```text
[Client] --(POST /order)--> [API] --(202 Accepted, 15ms)--> [Client]
                              |
                        (enqueue job)
                              v
                       [Message Queue] ---> [Workers] ---> [Email/DB]
```

### Configuration choices

- **SLOs on percentiles**: Set latency alerts on **P95** and **P99** over 1–5 minute rolling windows (for example, `P99 < 150 ms`), never just averages.
- **Bounded request queues**: Cap server listen/worker queues (e.g., max `100` queued tasks or `500 ms` queue deadline) and return `503 Service Unavailable` immediately when full rather than letting requests age for 30 seconds after the client already gave up.
- **Batching intervals**: In logging or analytics pipelines, buffer events for up to `50 ms` or `500` items before writing to disk/network—cutting syscall and disk-sync overhead by `100x` while bounding added batch latency at `50 ms`.

### Failure modes

- **Dependency slowdown triggers thread starvation**: Downstream DB slows `10x`; all API worker threads block waiting on DB sockets, so even `/healthz` or cached endpoints time out. *Mitigation*: Strict per-dependency timeouts (`200 ms` instead of `30s` default) + circuit breakers + isolated thread/connection pools (**bulkheads**).
- **Infinite retry storm**: Slow responses cause clients to time out and retry immediately, doubling or tripling arrival rate $\lambda$ right when the server is saturated. *Mitigation*: Exponential backoff with jitter and retry budgets (cap retries at `<10%` of total traffic).

## Trade-offs

| Optimization | Impact on Latency | Impact on Throughput | Cost / Downside |
| :--- | :--- | :--- | :--- |
| In-memory caching | Cuts read latency (`10ms -> <1ms`) | Boosts read QPS by offloading DB | Stale data risk, RAM cost, cache invalidation logic |
| Request batching | **Increases** per-item latency (waits for batch) | **Massively boosts** throughput (amortizes I/O) | Complex partial-failure handling, memory buffering |
| Async message queue | Cuts **perceived** API latency (fast `202`) | Smooths bursts so workers run at steady max | Eventual consistency; end-to-end completion takes longer |
| Payload compression (`gzip`/`zstd`) | Saves network transfer time, adds CPU time | Saves NIC bandwidth | Hurts latency on tiny payloads or CPU-bound servers |
| Horizontal scaling | Unchanged single-request speed (or slight LB hop) | Scales capacity linearly (up to shared DB limits) | Higher infra cost, statelessness requirement |

> [!WARNING]
> **Batching trades latency for throughput.** Grouping 100 database inserts into one round trip boosts writes/sec dramatically, yet the very first item in the batch must wait until the batch fills or its timer expires.

## Common mistakes

- **Using mean latency in SLAs**: Averages mask catastrophic slowdowns for your highest-value or heaviest users (who trigger the most data lookups). Always specify P95 and P99.
- **Confusing higher throughput with lower latency**: Saying "adding Kafka makes the job finish faster" is backwards—Kafka improves *API response latency* by deferring work and boosts *system throughput* via batching, while *end-to-end time* to finish the background job may actually increase slightly.
- **Letting queues grow unbounded**: Engineers celebrate "zero dropped requests" by setting massive queue sizes. In reality, requests queued longer than the client timeout waste CPU after the user has already cancelled or retried.
- **Forgetting the speed of light**: Optimizing SQL from `3 ms` to `1 ms` barely moves the needle if a single server-to-browser round trip crosses the Pacific (`150 ms` RTT). Move data closer with a CDN or regional deployments before micro-optimizing CPU.
- **Ignoring concurrency limits (`L = λ * W`)**: Doubling latency while keeping QPS constant silently doubles required memory and connection pool capacity—which frequently crashes services out of memory (`OOM`) before CPU ever reaches 100%.

## Go deeper

Senior engineers deal with three subtle realities of latency and throughput in production:

- **Coordinated omission in load testing**: Many naive benchmarking tools send Request 2 only *after* Request 1 finishes. If the server pauses for `1 second` during GC, the client logs one `1,000 ms` request—ignoring the `999` users who *would* have arrived during that second and waited behind it! True open-loop load generators (firing at a fixed $\lambda$ rate regardless of response time) reveal real tail latency spikes.
- **Hedged requests (tail-at-scale mitigation)**: As Google's Jeff Dean and Luiz André Barroso documented, when one request fans out across 50 backend storage shards, the page waits on the **slowest** shard. A powerful technique is sending a **hedged request**: wait until the expected P95 time (`say 15 ms`); if no reply arrives, fire a duplicate read to another replica and use whichever answers first. This cuts P99 latency dramatically while adding only `~5%` extra read load!
- **Queueing discipline (FIFO vs LIFO under overload)**: Under extreme overload where requests already exceed timeouts, standard **FIFO** (First-In, First-Out) queues serve the *oldest* requests first—meaning almost every response handed back is already expired! Switching an overloaded queue briefly to **LIFO** (Last-In, First-Out) with strict deadline checks processes fresh requests that still have time to succeed while fast-failing stale ones. This "adaptive LIFO" is often paired with **CoDel** (Controlled Delay), which sheds requests once queue wait stays above a target such as `5–100 ms`.

## Interview questions

**Q:** Can a system have high throughput and high latency at the same time? Give an example.
**A:** Yes. A nightly ETL pipeline streaming terabytes of compressed analytics batches over the network achieves enormous throughput (millions of records per second), yet any single event might wait seconds or minutes for buffering and processing (high latency).

**Q:** Why do production teams track P99 latency instead of average latency?
**A:** Latency distributions are heavily right-skewed—most requests are fast while a small fraction hit GC pauses, disk seeks, or lock contention. Averages hide those outliers. If a single page load fires 20 internal API calls, even a 1% slow rate means almost 1 in 5 page loads feels slow to the user.

**Q:** What happens to latency as throughput approaches 100% of server capacity, and why?
**A:** Latency rises sharply and nonlinearly (forming a "hockey stick" curve). Even when average arrival rate is slightly below capacity, random bursts temporarily fill all workers, creating queues whose wait time scales roughly as $\frac{\rho}{1 - \rho}$ as utilization $\rho$ approaches `1`.

**Q:** How does Little's Law help size a web service?
**A:** Little's Law ($L = \lambda \times W$) says average concurrent requests equal arrival rate times average processing duration. If you expect `1,000 QPS` ($\lambda$) and each request holds a worker for `100 ms` ($W = 0.1\text{ s}$), you need at least $100$ active worker slots—plus `40–50%` headroom—so workers never saturate.

**Q:** How do you reduce tail latency without lowering average server latency?
**A:** Use hedged requests (retrying a read to a secondary replica if the first takes longer than P95), eliminate stop-the-world GC pauses, isolate heavy batch traffic from interactive requests via bulkheads, and enforce aggressive timeouts with fail-fast load shedding.

## Practice

- [Scalability Basics](/system-design/fundamentals/scalability-basics)
- [Caching](/system-design/core-components/caching)
- [Message Queue](/system-design/core-components/message-queue)
- [Retries and Exponential Backoff](/system-design/system-reliability/retries-backoff)
- Test your latency/throughput instincts in [Arena](/arena) or practice live in [AI Mock Interview](/mock).

## Key takeaways

- **Latency** is how long one request waits; **throughput** is how many requests complete per second.
- Track **P95 and P99 tail latency** because averages hide outliers that degrade real user sessions.
- **Little's Law** ($L = \lambda \times W$) ties concurrency, throughput, and latency together—when latency rises unexpectedly, concurrency and memory pile up immediately.
- Systems stay stable below `~60–70%` utilization; pushing toward saturation causes runaway queueing delays unless protected by **bounded queues, timeouts, and load shedding**.
