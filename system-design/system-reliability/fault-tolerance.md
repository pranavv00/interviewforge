---
title: "Fault Tolerance"
description: "Keep serving when parts fail: fault types, availability math, failover, graceful degradation, blast radius and split brain."
difficulty: intermediate
---

Fault tolerance is a system's ability to keep providing correct service when some of its components fail. At scale, failure is not an exception but a constant: disks die, processes crash, networks partition and deploys go wrong every week. Interviewers want to see you find single points of failure, quantify availability, and explain what the system does at the moment something breaks.

## In plain English

A plane with one engine is efficient, but if the engine fails, the flight is over. A plane with two or four engines is designed so that losing one is survivable: the pilot shuts down the bad engine and the plane keeps flying, maybe a bit slower. Passengers feel a bump, not a disaster.

Fault-tolerant software is built the same way. Every important part has a backup, the system notices failures quickly, and it switches to the backup automatically. When it cannot fully hide a failure, it degrades gracefully, like a plane that keeps flying but skips the in-flight movie.

## How it works

### Faults versus failures

A **fault** is a component deviating from its specification: a crashed process, a corrupted disk block. A **failure** is the system as a whole not providing the service users expect. Fault tolerance is the art of stopping faults from becoming failures.

| Fault type | What happens | Example |
| --- | --- | --- |
| Crash | Component stops and stays stopped | Process killed by out-of-memory |
| Omission | Messages are lost | Dropped packets, a full queue |
| Timing (performance) | Component responds, but too slowly | Garbage-collection pause of 10 s |
| Byzantine | Component behaves arbitrarily or maliciously | Corrupted data, compromised node |

Most business systems design for crash, omission and timing faults. Tolerating Byzantine faults needs specialized protocols and is reserved for blockchains, some aerospace systems and adversarial settings.

### High availability versus fault tolerance

These terms overlap and are used loosely. A useful distinction:

- **High availability (HA):** the service is usually up; failover may cause a brief disruption (seconds) and possibly a few failed requests.
- **Fault tolerance in the strict sense:** failures cause no visible disruption at all, often via active redundancy where replicas process the same work simultaneously. Much more expensive.

Most web systems target HA and use fault-tolerant techniques where they are cheap, such as running several stateless servers behind a load balancer.

### The toolbox

| Technique | What it does | Lesson |
| --- | --- | --- |
| Redundancy | Extra copies of components so one can fail | [Redundancy](/system-design/system-reliability/redundancy) |
| Replication | Keeps copies of data in sync | [Replication](/system-design/databases/replication) |
| Failure detection | Heartbeats and health checks notice dead components | |
| Failover | Moves traffic to a healthy copy | |
| Timeouts and retries | Turn hangs into errors; recover from transient faults | [Retries](/system-design/system-reliability/retries-backoff) |
| Circuit breakers and bulkheads | Stop one failure from consuming everything | [Circuit Breaker](/system-design/system-reliability/circuit-breaker) |
| Graceful degradation | Turn off non-essential features instead of failing entirely | |
| Load shedding | Reject excess work early to protect the core | [Rate Limiting](/system-design/system-reliability/rate-limiting) |

### Availability math

Availability is the fraction of time the service works. The "nines":

| Target | Downtime per year | Per 30-day month |
| --- | --- | --- |
| 99% | 0.01 x 8,760 h = 87.6 h | 0.01 x 720 h = 7.2 h |
| 99.9% | 8.76 h | 43.2 min |
| 99.99% | 52.6 min | 4.3 min |
| 99.999% | 5.26 min | 26 s |

Two rules let you reason about designs:

- **Independent serial components** (all must work): multiply availabilities. `A = A1 x A2 x A3`.
- **Parallel replicas** (any one is enough, failing independently): `A = 1 - (1 - a)^n`.

Availability is also `MTBF / (MTBF + MTTR)`, using MTBF for mean operating time between failures and MTTR for mean time to restore service. Halving the time to repair is often cheaper than halving the failure rate, which is why fast detection, automated failover and quick rollbacks matter so much.

## Worked example

A service has two load balancers (99.9% each), three app servers (99% each), and one database (99.9%). Compute the availability, assuming independent failures, perfect failover and enough capacity in any single survivor at each tier.

```text
LB pair        = 1 - (1 - 0.999)^2 = 1 - 0.000001 = 0.999999
3 app servers  = 1 - (1 - 0.99)^3  = 1 - 0.000001 = 0.999999
single DB      = 0.999

system = 0.999999 x 0.999999 x 0.999 = about 0.998998
downtime = (1 - 0.998998) x 8,760 h = about 8.8 hours per year
```

The single database contributes almost all the downtime: it is the **single point of failure** (SPOF). Add a standby database with automatic failover:

```text
DB pair = 1 - (1 - 0.999)^2 = 0.999999
system  = 0.999999^3 = about 0.999997
downtime = about 0.03 hours (2 minutes) per year
```

That figure is optimistic. Real failover takes time and failures are correlated. Walk through an actual database failover with realistic timings:

| Time | Event | Effect on users |
| --- | --- | --- |
| t=0 s | Primary database host loses power | Writes start failing |
| t=0-3 s | Monitor sends heartbeats every 1 s; declares death after 3 missed | Requests time out |
| t=3-8 s | Standby confirms it is the most up-to-date replica and is promoted | Errors continue |
| t=8-15 s | Service discovery or DNS updates; app connection pools reconnect | Errors taper off |
| t~15 s | Traffic flows to new primary | Normal |

Compare the observed 15 seconds of recovery to the **RTO** (recovery time objective), the maximum acceptable outage. With 200 ms of asynchronous replication lag, up to 200 ms of recent writes could be lost. Compare this exposure to the **RPO** (recovery point objective), the maximum acceptable data loss measured in time. At 500 writes per second:

```text
writes at risk = 500 writes/s x 0.2 s = 100 writes
```

> [!TIP]
> For every stateful component in your design, say its RTO and RPO out loud. Interviewers rarely hear it, and it shows you think about failure concretely.

Waiting for a durable copy on the failover target can meet a zero RPO for primary loss at the cost of write latency. That trade-off belongs in your answer.

## Design: computing it in code

```python
HOURS_PER_YEAR = 24 * 365   # 8,760

def serial(*parts):
    """All independent parts must be up."""
    total = 1.0
    for a in parts:
        total *= a
    return total

def parallel(a, n):
    """Any one of n independent replicas is enough."""
    return 1 - (1 - a) ** n

def downtime_hours(a):
    return (1 - a) * HOURS_PER_YEAR

lb = parallel(0.999, 2)          # two load balancers
app = parallel(0.99, 3)          # three app servers
db_single = 0.999
db_pair = parallel(0.999, 2)     # primary + standby (ideal failover)

for name, a in [("LB pair", lb), ("3 app servers", app),
                ("system, single DB", serial(lb, app, db_single)),
                ("system, DB pair", serial(lb, app, db_pair))]:
    print(f"{name:<18} {a:.6f}  downtime {downtime_hours(a):7.2f} h/yr")
```

Output:

```text
LB pair            0.999999  downtime    0.01 h/yr
3 app servers      0.999999  downtime    0.01 h/yr
system, single DB  0.998998  downtime    8.78 h/yr
system, DB pair    0.999997  downtime    0.03 h/yr
```

### Designing for graceful degradation

List features by criticality and decide in advance what each does when its dependency is unavailable:

| Feature | Dependency down | Degraded behavior |
| --- | --- | --- |
| Checkout | Payment provider | Hold the order, retry asynchronously, tell the user |
| Product page | Recommendations | Show static bestsellers |
| Search | Search cluster | Show categories and a "search is slow" notice |
| Reviews | Reviews service | Hide the section |

Implement with timeouts, fallbacks and feature flags that operators can flip during an incident.

## Trade-offs

| Decision | Cheaper option | More tolerant option |
| --- | --- | --- |
| Replication | Asynchronous: fast writes, possible loss on failover | Synchronous: can meet zero RPO, slower writes, needs a reachable replica |
| Failover | Manual: human review, slower recovery | Automatic: faster recovery, risk of split brain on false detection |
| Spread | One availability zone: low latency, cheap | Multi-zone or multi-region: survives site loss, costs money and latency |
| Detection timeout | Short: fast failover, false positives during GC pauses | Long: fewer false positives, longer outages |
| Coupling | Synchronous calls everywhere | Async queues absorb outages, at the cost of eventual consistency |

## Common mistakes

- **Assuming independence.** Two replicas in the same rack, on the same power feed, running the same buggy version, fail together. Spread across failure domains (hosts, racks, zones) and stagger deploys.
- **Untested failover.** A standby that has never been promoted often fails when needed: stale config, missing permissions, full disk. Run failover drills regularly.
- **Forgetting the client side.** Failover completes in 5 s, but app connection pools hold dead connections for minutes or DNS results are cached for an hour. Set short DNS TTLs on failover records and make pools validate connections.
- **Calling the database "fault tolerant" because it has a replica.** Without automatic, tested promotion and fencing of the old primary, a replica alone provides neither safe automatic failover nor an independent backup.
- **Retrying into a failing system.** Retries without backoff, jitter and budgets turn a partial failure into a total one.
- **No degraded mode.** Treating every dependency as mandatory means any outage is a full outage. Decide what is essential.

## Go deeper

**Split brain and fencing.** Automatic failover risks promoting a standby while the old primary is still alive but unreachable from the monitor. Now two nodes accept writes and data diverges. Defenses: require a **quorum** (majority) of voters to agree before promotion, so at most one side of a partition can act; and **fence** the old primary, by revoking its storage access, cutting its power (STONITH: "shoot the other node in the head"), or rejecting its writes using monotonically increasing epoch numbers. See [Distributed Locking](/system-design/advanced/distributed-locking) for fencing tokens.

**Gray failures.** The hardest faults are partial: a node that passes health checks but serves 30% errors, a disk that is merely slow. Health checks should exercise real dependencies, and load balancers should use outlier detection on actual request errors and latency.

**Blast radius and cell architecture.** Instead of one giant deployment, split users into independent **cells**, each a full copy of the stack serving a slice of customers. A bad deploy or poison request takes down one cell, not everyone. Shuffle sharding assigns each customer to a random small subset of workers, so one noisy customer's failure overlaps with few others.

**Static stability.** A system is statically stable if it keeps working when its control plane (the part that changes configuration, like autoscaling or failover orchestration) is down. Pre-provisioning enough capacity in each zone to absorb a zone loss, rather than relying on launching new instances during the outage, is a classic example: during a large outage, the launch API may be the thing that is broken.

**Error budgets.** If the target is 99.9% monthly, the team has 43 minutes of downtime to "spend". Teams use the remaining budget to decide between shipping features and investing in reliability, which turns availability from an argument into a number.

## Interview questions

**Q: What is a single point of failure, and how do you find one?**
A component whose failure takes down the system. Trace a request end to end and ask "what if this disappears?" at each hop, including DNS, load balancers, databases, config stores and third parties.

**Q: Compute the availability of three serial services at 99.9%.**
Assuming independence, 0.999^3, about 99.7%, or roughly 26 hours of downtime a year.

**Q: What are RTO and RPO?**
RTO sets the recovery time target. RPO limits acceptable loss of recent data, measured in time. Replication lag determines the exposure on asynchronous failover, which can exceed the target.

**Q: What is split brain and how do you prevent it?**
Two nodes both believe they are primary and accept conflicting writes. Prevent it with quorum-based leader election and fencing of the old primary.

**Q: What is graceful degradation?**
Continuing to serve core functions with reduced features when dependencies fail, such as hiding recommendations rather than failing the product page.

**Q: Why is parallel availability math often too optimistic?**
It assumes independent failures and instant failover. Real failures correlate (same software, same zone, same config) and failover has detection and recovery time.

## Practice

- Build the foundation in [Redundancy](/system-design/system-reliability/redundancy).
- Study the data side in [Replication](/system-design/databases/replication).
- Walk through outage scenarios on the [debug](/debug) page.

## Key takeaways

- Faults are inevitable; design so they do not become user-visible failures.
- Serial dependencies multiply availability down; redundant replicas push it up, if failures are independent.
- Know RTO and RPO for every stateful component.
- Automatic failover needs quorum and fencing to avoid split brain.
- Degrade gracefully, limit blast radius and test failover regularly.
