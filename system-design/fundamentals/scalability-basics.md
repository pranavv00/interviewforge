---
title: "Scalability Basics"
description: "Understand how systems handle traffic and data growth using vertical scaling, horizontal scaling, elasticity, and bottleneck analysis."
difficulty: beginner
---

Scalability is a system's ability to handle growing amounts of traffic, data, or computational work gracefully by adding hardware resources. Interviewers test scalability because designs that work flawlessly at 100 requests per second often collapse completely at 10,000 requests per second due to hidden locks, connection limits, or stateful bottlenecks.

True scalability is not about buying the biggest cluster on day one—it is about ensuring latency stays predictable and cost grows roughly linearly as load increases by 10x or 100x.

## In plain English

Think of a highway connecting two cities:

1. **Normal morning traffic**: A single-lane road moves every car smoothly at 65 mph.
2. **Rush hour hits**: Suddenly, 1,000 more cars enter the ramp. Traffic grinds to a halt.
3. **Three ways to scale**:
   - **Vertical scaling**: Pave a wider super-lane and let super-fast cars drive faster. Simple to manage, though eventually you run out of space to widen one lane, and if one truck breaks down, the entire road is blocked.
   - **Horizontal scaling**: Build five parallel lanes with an interchange at the entrance directing cars evenly into open lanes. You can keep adding lanes, and one stalled car only affects one lane.
   - **Elasticity**: Reversible smart lanes that open automatically at 8 AM during rush hour and close at 10 PM so you stop paying to maintain empty asphalt overnight.

## How it works

To reason precisely about scalability, separate **load parameters**, **scaling dimensions**, and **elasticity**.

### 1. Load parameters

Before asking "Does it scale?", identify what is growing:

- **Request rate**: Queries Per Second (**QPS**) or Transactions Per Second (**TPS**).
- **Concurrency**: Simultaneously open connections (critical for chat servers or video streams).
- **Data volume**: Total stored bytes and daily growth rate.
- **Fan-out**: How many internal operations a single user action triggers (for example, one celebrity post fanning out to 10 million follower timelines).

### 2. Vertical vs. horizontal scaling

- **Vertical scaling (scale up)**: Adding CPU cores, RAM, faster NVMe SSDs, or higher-bandwidth network cards to a single machine. Requires zero code changes, though it hits hardware limits and leaves a **Single Point of Failure (SPOF)**.
- **Horizontal scaling (scale out)**: Running multiple smaller, commodity machines behind a **load balancer** (a reverse proxy that spreads incoming traffic across healthy servers). Removes the single-machine ceiling and isolates faults, at the cost of distributed coordination.

### 3. The statelessness invariant

Horizontal scaling works smoothly for compute servers only when they are **stateless**—meaning no request relies on user data saved in that specific server's local RAM or local disk. If User A logs in on Server 1 and their next click lands on Server 2, Server 2 must still recognize User A. Moving session tokens, temporary files, and rate-limit counters into shared external stores (like Redis, a database, or S3) lets any server handle any request.

### 4. Elasticity vs. scalability

- **Scalability** is an architectural property: *If* we add servers, can throughput double without latency blowing up?
- **Elasticity** is an operational property: Does the system *automatically* add servers when traffic spikes and remove them when traffic drops (auto-scaling)?

> [!NOTE]
> Scaling one tier always exposes the next bottleneck downstream. Doubling your web server count from 5 to 10 does zero good if all 10 servers block waiting on one unindexed database table.

## Worked example

Consider an e-commerce store growing from a steady weekday (`200 QPS`) to a flash-sale drop (`6,000 QPS`) over 30 minutes. Assume each application server has 8 CPU cores and safely handles `500 QPS` at `60%` target CPU utilization (8 cores at `60%` = `4.8` core-seconds per second, divided by `500` requests = `~9.6 ms` of CPU time per request, leaving headroom for spikes).

| Traffic level | Active app servers | Primary bottleneck | Failure symptom if ignored | Fix applied |
| :--- | :--- | :--- | :--- | :--- |
| `200 QPS` | `1` app node (`25%` CPU) | None (SPOF risk only) | Single server crash = 100% outage | Add 2nd app node behind LB for HA |
| `1,600 QPS` | `2` app nodes (`~96%` CPU) | App CPU saturation | Request queue grows; P99 jumps 15x | Auto-scale app pool to `4` nodes |
| `3,000 QPS` | `6` app nodes (`60%` CPU) | DB connection pool (`100` max) | App nodes fast, DB rejects connections | Add PgBouncer pool + Redis product cache |
| `6,000 QPS` | `12` app nodes (`60%` CPU) | DB read I/O on uncached catalog | DB primary CPU hits `98%`; timeouts | Serve 90% reads from Redis; add 2 read replicas |

Notice how the bottleneck jumps layers: first compute CPU, then connection count, then database read disk I/O. Only after addressing caching and read replicas does the database primary finally get relief.

## Design

### Capacity and numbers

Suppose you design an API expecting `4,000` average QPS and `12,000` peak QPS:

- **Compute sizing**: If benchmark tests show one 8-vCPU node saturates at `800 QPS` (`100%` CPU), then at a `60%` target utilization it should carry `800 * 0.6 = 480 QPS` (round to `500 QPS` after tuning):
  - Normal load: $4,000 / 500 = 8$ nodes.
  - Peak load: $12,000 / 500 = 24$ nodes.
  - **N+2 availability buffer**: Spread across 3 Availability Zones (AZs), add at least `2` extra nodes (`26` nodes at peak, or `9–10` per AZ) so losing an entire AZ leaves $\sim 17$ nodes running—or run `12` per AZ (`36` total) if strict zero-degradation during AZ loss is required.
- **Database connection math**: Suppose each app server opens a pool of `25` DB connections. At `26` app servers, that equals $26 \times 25 = 650$ connections—already exceeding a default PostgreSQL limit of `100`! Adding a connection multiplexer (like PgBouncer) collapses `650` client sockets into `~60` active server connections, matching CPU cores rather than app instance count.
- **Auto-scaling budget**: Scaling from `8` baseline nodes to `24` peak nodes only for 4 peak hours saves $(16 \text{ nodes} \times 20 \text{ hours}) = 320$ node-hours per day—a `55%` compute cost reduction compared to running peak capacity 24/7.

### Architecture

```text
                        [Incoming Traffic]
                                |
                                v
                      [L7 Load Balancer]
                       /       |        \
                      v        v         v
              [App Pool (Auto-Scaling: 8 to 26 nodes)]
                |              |                  |
         (sessions/hot)  (connection pool)  (read queries)
                v              v                  v
          [Redis Cluster]  [PgBouncer]     [DB Read Replicas]
                               |
                               v
                          [DB Primary]
```

### Configuration choices

- **Auto-scaling trigger**: Scale out when average CPU exceeds `60%` (or request queue depth exceeds a low threshold) for `2` consecutive minutes. Waiting until `90%` CPU leaves zero time for new instances to boot, load runtime caches, and pass health checks (`60–120 seconds`).
- **Scale-in hysteresis**: Wait `10–15 minutes` of low load before terminating instances to prevent **flapping** (constantly booting and killing servers on oscillating traffic).
- **Graceful connection draining**: When removing an instance, remove it from the load balancer pool first and give in-flight requests `30 seconds` to finish before sending `SIGKILL`.
- **Stateless session store**: Store session objects in Redis with a `24-hour` TTL or use short-lived signed JWTs (`15-minute` expiry + refresh tokens).

### Failure modes

- **Flash-spike cold start**: Traffic jumps `10x` in 10 seconds while auto-scaling needs 90 seconds to boot VMs. *Mitigation*: Maintain warm headroom, shed non-critical load via rate limiting (`HTTP 429`), or use pre-warmed serverless/container standby pools before scheduled launches.
- **Connection storm on scale-out**: App nodes surge from `10` to `80` and immediately open `80 * 50 = 4,000` TLS/DB connections, crashing the database. *Mitigation*: Route through PgBouncer/RDS Proxy and jitter startup retries.
- **Single-AZ outage**: One cloud datacenter drops offline. *Mitigation*: Balance nodes evenly across `>= 3` AZs so the remaining zones absorb traffic without tripping cascading OOM crashes.

> [!WARNING]
> Auto-scaling is not a substitute for rate limiting. If a botnet or buggy client retries in an infinite loop, unrestricted auto-scaling will spin up hundreds of servers and multiply your cloud bill while still exhausting your single database primary.

## Trade-offs

| Approach | Provisioning speed | Cost efficiency | Architectural complexity | Best fit |
| :--- | :--- | :--- | :--- | :--- |
| Vertical scale-up | Minutes (brief reboot) | Poor at very large sizes | Very low | Early-stage apps, primary SQL DBs |
| Static horizontal pool | Fixed capacity | Wastes idle night capacity | Moderate (LB + statelessness) | Predictable 24/7 baseline traffic |
| Elastic auto-scaling | `30–120s` (VM/container boot) | High (pay for peak hours) | Moderate-high (draining, alarms) | Diurnal consumer apps, sales events |
| Serverless / FaaS | Milliseconds–seconds (cold start) | Best for bursty/sparse traffic | Low ops, strict runtime limits | Event handlers, spiky webhooks |

## Common mistakes

- **Setting auto-scale thresholds too high (`85–95%`)**: By the time CPU hits 90%, queueing delay has already pushed P99 latency past client timeouts. Scale early (`55–65%`) to absorb growth during instance boot time.
- **Ignoring stateful bottlenecks when scaling stateless web servers**: Adding 50 web servers only shifts all pressure onto the single database, shared Redis key, or third-party payment API. Always trace downstream dependencies per scaled unit.
- **Assuming auto-scaling handles sudden 10x bursts**: Standard VM auto-scaling takes minutes, not milliseconds. Sudden spikes require over-provisioned headroom, CDN offloading, queues, and load shedding.
- **Terminating instances without draining**: Killing a container immediately drops active user requests with `502 Bad Gateway` errors. Always deregister from the load balancer and drain in-flight HTTP calls first.
- **Storing state on local disk or memory**: Saving uploaded images or user carts in local memory causes bugs that only appear once you run more than one instance. Keep compute nodes disposable.

## Go deeper

Senior engineers look beyond "add more boxes" to the mathematical limits of scaling:

- **Universal Scalability Law (USL)**: Adding nodes rarely produces perfect linear speedup. In Amdahl's Law, the serial portion of work (such as acquiring a global mutex) caps maximum speedup. Neil Gunther's **Universal Scalability Law** adds a second term—**coherence penalty** (cross-node synchronization and cache invalidation chatter):
  $$C(N) = \frac{N}{1 + \alpha(N - 1) + \beta N(N - 1)}$$
  Here $\alpha$ is contention (serial waiting) and $\beta$ is cross-talk overhead. Because of the $\beta N(N-1)$ term in the denominator, adding nodes past a tipping point actually causes total throughput to **drop**! You see this in lock-heavy databases and overly chatty distributed caches.
- **Queueing utilization curve**: By queueing theory ($M/M/1$ approximation), waiting time scales roughly as $\frac{\rho}{1 - \rho}$, where $\rho$ is server utilization. At `50%` load, wait factor is `1x`. At `80%`, it is `4x`. At `95%`, it is `19x`. That non-linear cliff is why running production clusters at `90%+` utilization causes wild P99 latency instability.
- **Load shedding and backpressure**: Truly scalable systems reject excess work gracefully (returning `503` or dropping low-priority background tasks) instead of letting queues grow indefinitely until every request times out—a phenomenon called **metastable failure** where recovery becomes impossible even after traffic drops because servers remain buried under retries and stale queued work.

## Interview questions

**Q:** What is the difference between scalability and elasticity?
**A:** Scalability is whether a system can handle more work when you add resources without breaking or degrading disproportionately. Elasticity is whether the system can automatically acquire and release those resources in real time as load rises and falls.

**Q:** Why must application servers be stateless to scale horizontally?
**A:** Load balancers can route consecutive requests from the same user to different servers. If session data or temporary state lives in one server's local RAM, other servers won't have it—and auto-scaling down would destroy active user sessions. Externalizing state to Redis or a database lets any server handle any request.

**Q:** You auto-scale your API tier from 5 containers to 50 during a spike, and suddenly the whole site goes down with database errors. What happened?
**A:** Two likely causes: first, all 50 containers opened their own database connection pools, exhausting `max_connections` on the database; second, those 50 servers multiplied read/write QPS onto an uncached or unsharded database. Fixes include PgBouncer connection pooling, caching hot reads, and rate limiting.

**Q:** Why do we aim for 50–65% CPU utilization in production instead of 95% to save money?
**A:** Queueing latency rises non-linearly as utilization approaches 100%, causing P99 latency to explode on minor traffic jitter. Keeping headroom also absorbs sudden bursts while auto-scaling boots new instances and survives the failure of an entire Availability Zone.

**Q:** What is a metastable failure, and how do you avoid it when scaling fails?
**A:** It happens when a temporary overload pushes a system into a self-sustaining bad state—for example, slow responses trigger client retries, which multiply load and exhaust threads even after external traffic returns to normal. You avoid it with strict timeouts, exponential backoff with jitter, circuit breakers, and fast load shedding.

## Practice

- [Vertical vs Horizontal Scaling](/system-design/fundamentals/vertical-vs-horizontal-scaling)
- [Horizontal Scaling](/system-design/scalability-patterns/horizontal-scaling)
- [Load Balancer](/system-design/core-components/load-balancer)
- [Latency vs Throughput](/system-design/fundamentals/latency-vs-throughput)
- Run a scaling design scenario in [AI Mock Interview](/mock) or test edge cases in [Pattern Trainer](/patterns).

## Key takeaways

- Scalability measures growth headroom across **QPS, concurrency, data size, and fan-out**; **elasticity** automates scaling capacity up and down with demand.
- Horizontal scaling requires **stateless compute**—externalize sessions and shared state into caches, databases, or object storage.
- Scaling one bottleneck exposes the next downstream bottleneck (often **DB connections, locks, or I/O**).
- Keep target utilization around `50–65%` and pair auto-scaling with **connection pooling, graceful draining, and load shedding** to prevent overload collapses.
