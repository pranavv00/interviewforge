---
title: "Horizontal Scaling"
description: "Scale out by adding machines: stateless services, load balancing, autoscaling math, and why the database becomes the bottleneck."
difficulty: beginner
---

Horizontal scaling (scaling out) means handling more load by adding more machines, rather than buying a bigger machine (scaling up, or vertical scaling). It is how nearly every large web system grows, and interviewers expect you to know how to scale a stateless tier behind a load balancer, how to size it with arithmetic, and where it stops working on its own (state, usually the database).

## In plain English

A grocery store has one checkout lane and the line is out the door. You could hire a superhuman cashier who scans twice as fast; that is **vertical scaling**, and there is a limit to how fast any one person can go. Or you could open nine more lanes; that is **horizontal scaling**. Ten customers are served at once, and if one cashier goes on break, the other nine keep working.

For extra lanes to work, any cashier must be able to serve any customer. If customers had to return to "their" cashier because only that cashier remembers their coupon, the lanes would not help. For interchangeable app servers, keep durable user state outside the process. These servers are **stateless**. Stateful services can also scale out with partitioning and replication.

## How it works

### Up versus out

| | Vertical (scale up) | Horizontal (scale out) |
| --- | --- | --- |
| How | Bigger CPU, more RAM, faster disks | More machines of the same size |
| Limit | Largest machine available; cost rises steeply near the top | Mostly limited by shared state and coordination |
| Failure | One big machine is a single point of failure | Losing one of many machines removes a fraction of capacity |
| Complexity | Low: no code changes | Needs load balancing, stateless design, distributed data |
| Elasticity | Resizing usually means a restart | Add and remove machines while serving |

Vertical scaling is underrated: a single modern server is very powerful, and for a database it is often the simplest first move. Horizontal scaling becomes necessary when you outgrow the biggest machine, need fault tolerance, or want capacity to follow demand.

### The ingredients

```text
                   +-----------------+
   clients ------> |  load balancer  |  health checks remove bad nodes
                   +--------+--------+
            +---------------+---------------+
            v               v               v
       +---------+     +---------+     +---------+
       | app #1  |     | app #2  | ... | app #N  |   stateless
       +----+----+     +----+----+     +----+----+
            +---------------+---------------+
                            v
          +--------------------------------------+
          | shared state: DB, cache, sessions,    |
          | object storage, queues                |
          +--------------------------------------+
```

1. **A load balancer** spreads requests across instances and stops sending to unhealthy ones. See [Load Balancer](/system-design/core-components/load-balancer).
2. **Stateless application servers.** Sessions go to a shared store like Redis or into signed tokens; uploaded files go to object storage, not local disk; scheduled jobs run once, not once per instance.
3. **Shared state that can keep up.** Every app server talks to the same database, so scaling the app tier can increase pressure on the data tier. That is where the hard work is: [caching](/system-design/core-components/caching), [replication](/system-design/databases/replication) for reads, and [sharding](/system-design/databases/sharding) for writes.

### Autoscaling

**Autoscaling** adjusts the number of instances to match load. The common approach is target tracking: pick a metric and a target (say 60% average CPU) and resize proportionally:

```text
desired = ceil(current_instances x current_metric / target_metric)
```

The target is below 100% on purpose: headroom absorbs spikes while new instances boot, and covers the loss of an instance.

## Worked example

An API must handle a peak of 30,000 requests per second. Load tests show one instance handles 1,000 requests per second at 60% CPU, our chosen target, and response times are fine at that level.

**Step 1: instances at peak.**

```text
instances = 30,000 / 1,000 = 30
```

**Step 2: survive losing a zone.** Spread across 3 zones; if one fails, the remaining two must carry 30,000:

```text
per zone = 30,000 / 2 / 1,000 = 15 instances
total    = 15 x 3 = 45 instances at peak
```

(Alternatively, run 30 and let the survivors run hotter after a zone loss, accepting higher latency until autoscaling catches up. That is a business decision.)

**Step 3: check the database connections.** Each instance keeps a pool of 20 database connections:

```text
45 instances x 20 connections = 900 connections
```

PostgreSQL's default `max_connections` is typically 100, and each connection is a separate server process using memory. Even the original 30 pools could request 600 connections, exceeding that default. Fixes: smaller pools per instance, a connection pooler such as PgBouncer in front of the database, or read replicas for read traffic.

> [!WARNING]
> Each app server adds potential connections. Query load depends on traffic and cache hits. Always check the database after you scale the app tier.

**Step 4: check the database load.** Suppose each request makes 2 read queries and the cache absorbs 80% of reads:

```text
queries at peak       = 30,000 x 2 = 60,000 queries/s
reaching the database = 60,000 x (1 - 0.8) = 12,000 queries/s
```

If the primary handles about 10,000 queries per second comfortably, add read replicas, raise the cache hit rate, or both. Adding app servers alone would not help.

**Step 5: watch autoscaling respond.** For a separate example, start with 10 instances and a 60% CPU target. A CPU-only policy could scale away Step 2's spare capacity, so enforce a zone-aware minimum if that reserve is required.

| Observation | Calculation | New count |
| --- | --- | --- |
| 10 instances at 60% CPU | ceil(10 x 60 / 60) | 10 |
| 10 instances at 84% | ceil(10 x 84 / 60) = ceil(14.0) | 14 |
| 14 instances at 90% | ceil(14 x 90 / 60) = ceil(21.0) | 21 |
| 21 instances at 45% | ceil(21 x 45 / 60) = ceil(15.75) | 16 |
| 16 instances at 20% | ceil(16 x 20 / 60) = ceil(5.33) | 6 |

## Design: the scaling rule in code

```python
import math

def desired_replicas(current, current_cpu, target_cpu, min_r=3, max_r=100):
    # Same proportional rule the Kubernetes Horizontal Pod Autoscaler uses
    desired = math.ceil(current * current_cpu / target_cpu)
    return max(min_r, min(max_r, desired))

replicas = 10
for cpu in [60, 84, 90, 45, 20]:
    new = desired_replicas(replicas, cpu, target_cpu=60)
    print(f"{replicas:>2} replicas at {cpu}% CPU -> {new}")
    replicas = new
```

Output:

```text
10 replicas at 60% CPU -> 10
10 replicas at 84% CPU -> 14
14 replicas at 90% CPU -> 21
21 replicas at 45% CPU -> 16
16 replicas at 20% CPU -> 6
```

Real autoscalers add guards this sketch omits: a tolerance band so small fluctuations cause no change and a stabilization window so the count does not drop the moment traffic dips (scale up fast, scale down slowly). The sketch already enforces minimum and maximum bounds. Without stabilization, the group can oscillate ("flapping").

## Trade-offs

| Decision | Option A | Option B |
| --- | --- | --- |
| Instance size | Many small: fine-grained scaling, small blast radius | Fewer large: less per-instance overhead, better for memory-heavy work |
| Scaling trigger | CPU: simple, universal | Request rate or queue depth: tracks real demand, needs per-service tuning |
| Session state | Shared store (Redis): any instance works | Sticky sessions: simple, but uneven load and lost sessions on failure |
| Headroom | Low target utilization: absorbs spikes, costs more | High utilization: cheap, risky during spikes and failures |
| Scale-out speed | Pre-warmed capacity: ready instantly | Pure autoscaling: cheaper, but new instances take time to boot |

## Common mistakes

- **Local state on app servers.** Sessions in memory, uploads on local disk or in-process caches that must be consistent break as soon as there are two servers. Externalize state before you scale out.
- **Forgetting the database.** Doubling app servers doubles potential pool capacity at fixed pool size. Query rates grow with work served. Scale the data tier deliberately: caching, read replicas, connection pooling, sharding.
- **Scaling on the wrong metric.** I/O-bound services may sit at 20% CPU while requests queue. Scale on request rate, latency or queue depth when CPU does not reflect load.
- **Ignoring warm-up.** New instances take time to boot, load code and fill caches. If spikes arrive faster than that, autoscaling is too slow; keep headroom or schedule capacity for known peaks.
- **Running cron jobs on every instance.** A nightly billing job runs 30 times on 30 instances. Use a scheduler with a single runner or a distributed lock.

## Go deeper

**Scaling is rarely linear.** Amdahl's law says the serial fraction of work caps speedup: if 5% of each request's work is serialized (for example, behind one lock or one database row), the maximum speedup is 1 / 0.05 = 20x no matter how many servers you add. The Universal Scalability Law adds a coherency term for the cost of coordination, which can make throughput *decrease* past a point. Staff engineers look for the shared, serialized resource: a hot row, a global counter, a single leader.

**Cell-based scaling.** Beyond a certain size, one giant pool of instances sharing one database becomes fragile. Many large systems scale by adding whole **cells**: independent copies of the stack, each serving a subset of users, with a thin routing layer. Capacity grows by adding cells, and an incident in one cell affects only its users.

**Load balancing algorithms matter at scale.** Round-robin assumes equal request cost. With varying costs, "least outstanding requests" or "power of two choices" (pick two random backends, send to the less loaded) spreads load better with little coordination.

**Statelessness has a cost.** A server may fetch session and context from a shared store, adding a network hop. Caches local to each instance reduce that but introduce staleness. The design question is which state must be strongly shared and which can be cached locally with a short time to live.

**Scale-down is harder than scale-up.** Removing an instance must not drop in-flight requests: deregister from the load balancer, drain connections (WebSockets especially), finish background work, then terminate.

## Interview questions

**Q: What is the difference between horizontal and vertical scaling?**
Vertical adds resources to one machine; horizontal adds more machines. Vertical is simpler but capped and a single point of failure; horizontal can improve elasticity and fault tolerance but needs routing and a plan for state.

**Q: Why prefer stateless application servers when scaling horizontally?**
So any request can go to any instance. State in one server's memory ties users to that server and is lost if it dies.

**Q: You doubled app servers and latency got worse. Why?**
Likely a shared bottleneck: database connections or CPU, lock contention, a cache that cannot keep up, or a downstream rate limit. Adding app servers increased pressure on it.

**Q: How many instances for 30,000 requests per second if one handles 1,000 at target utilization, across 3 zones that must survive a zone loss?**
30 at minimum; to survive a zone loss, 15 per zone, 45 total.

**Q: What metric would you autoscale on?**
Whatever tracks saturation for that service: CPU for compute-bound work, request rate or concurrency for I/O-bound APIs, queue depth or age for workers. Add scale-down stabilization to avoid flapping.

**Q: When would you choose vertical scaling?**
For a database before you need sharding, for software that cannot run distributed, or when one bigger machine is cheaper and simpler than the coordination cost of many.

## Practice

- Review the basics in [Vertical vs Horizontal Scaling](/system-design/fundamentals/vertical-vs-horizontal-scaling).
- Scale the data tier with [Data Partitioning](/system-design/scalability-patterns/partitioning).
- Size a system end to end in a [mock interview](/mock).

## Key takeaways

- Stateless app servers behind a load balancer are simple to scale out.
- Size with arithmetic: peak load, per-instance capacity, and failure headroom.
- Additional app servers can increase load on shared state; scale the database deliberately.
- Autoscale on a metric that reflects saturation, scale up fast and down slowly.
- Serialized work and coordination cap how far scaling out can go.
