---
title: "Redundancy"
description: "Duplicate critical components so one failure is survivable: active-active vs standby, N+1 sizing, failure domains and backups."
difficulty: beginner
---

Redundancy means running more copies of a component than you strictly need, so that when one fails, another takes over. It is the raw material of reliability: without a second copy, no amount of clever software keeps you running. Interviewers expect you to spot single points of failure in any diagram and to explain how much spare capacity you need and where to put it.

## In plain English

Your car has four wheels and a spare tire in the trunk. You never drive on the spare, but the day a tire bursts, it is the difference between a 20-minute delay and being stranded.

Now imagine you are a delivery company with 10 vans. You do not keep a spare van per van; you keep one or two spare vans for the whole fleet, because it is unlikely that many break on the same day. That is how most systems think about redundancy: just enough spare capacity to survive the failures you expect, placed so the spares do not fail together.

## How it works

### Kinds of redundancy

| Kind | How it works | Failover time | Cost |
| --- | --- | --- | --- |
| Active-active | All copies serve traffic all the time; a load balancer spreads requests | Near zero: stop sending to the dead one | Spare capacity is in use, so it is not wasted |
| Active-passive, hot standby | Standby runs and stays in sync but takes no traffic | Seconds | Paying for an idle machine |
| Warm standby | Standby runs but must catch up or scale up before serving | Minutes | Less |
| Cold standby | Standby is provisioned from images or backups when needed | Minutes to hours | Least |

Stateless web servers are naturally active-active. Databases are usually active-passive for writes (one primary, one or more replicas), because two nodes accepting writes to the same data raises conflict problems.

### How much spare: N+1, N+2, 2N

Let **N** be the number of units needed to carry peak load.

- **N+1:** one extra unit. Survives one failure at peak.
- **N+2:** survives one failure during planned maintenance of another, or two simultaneous failures.
- **2N:** a full duplicate. Common for power and networking in data centers, and for whole-site disaster recovery.

### Layers of redundancy

```text
  Users
    |
  DNS (multiple name servers, anycast)
    |
  Load balancers (pair, or a managed LB spread across zones)
    |
  App servers  [zone A x3]  [zone B x3]  [zone C x3]
    |
  Database     primary (A) --sync/async--> replicas (B, C)
    |
  Storage      replicated blocks/objects + offsite backups
```

At the hardware level, servers have dual power supplies, multiple network links, and redundant disk arrays (such as RAID 1) that survive a disk failure. In the cloud, the important unit is the **availability zone**: one or more data centers with independent power, cooling and networking, within a region. Spreading across zones protects against a building-level failure; spreading across regions protects against a regional outage, at the cost of latency and complexity.

### A failure domain is what fails together

Two servers in the same rack share a top-of-rack switch and a power circuit. Ten servers running the same software version share its bugs. Redundancy only helps if the copies are in different **failure domains**: different hosts, racks, zones, and, for the scariest risks, different software versions or configurations rolled out at different times.

## Worked example

A product API must serve a peak of 9,000 requests per second. Each server handles 1,000 requests per second at a safe utilization.

**Step 1: the minimum.**

```text
N = 9,000 / 1,000 = 9 servers
```

**Step 2: N+1 in one zone.** Run 10 servers. Survives one server failure, but if the zone goes down, so does everything.

**Step 3: survive the loss of a whole zone.** Spread across 3 zones. If one zone fails, the remaining 2 zones must carry the full 9,000 requests per second:

```text
per-zone capacity needed = 9,000 / 2 = 4,500 req/s
servers per zone         = 4,500 / 1,000 = 4.5, round up to 5
total servers            = 5 x 3 = 15
over-provisioning        = 15 / 9 = 1.67, so 67% extra
```

**Step 4: compare with 2 zones.** If one of two zones fails, the survivor carries everything: 9 servers per zone, 18 total, which is 100% extra. Three zones are cheaper than two for the same protection, because each surviving zone only has to absorb half of the lost zone's share.

**Step 5: trace a failure.**

| Time | Event | Capacity |
| --- | --- | --- |
| Normal | 15 servers, each at 9,000 / 15 = 600 req/s (60% utilization) | 15,000 req/s |
| Zone B fails | Load balancer health checks fail for 5 servers | 10,000 req/s |
| ~10 s later | Load balancer stops sending to zone B; 10 servers each take 900 req/s (90%) | Full service restored after possible errors during detection |
| Later | Autoscaling adds servers in zones A and C | Back to headroom |

Note the design did not depend on autoscaling working during the outage; the spare capacity was already running.

> [!NOTE]
> Spare capacity that is already running absorbs a failure in seconds. Capacity that must be launched during the incident depends on the launch path working, which is often exactly what is degraded.

### Configuration example

An nginx upstream in the `http` context with two active servers and a backup for when neither primary is available. The shared zone keeps failure counts consistent across workers.

```nginx
upstream app {
    zone app 64k;
    server 10.0.1.10:8080 max_fails=3 fail_timeout=10s;
    server 10.0.1.11:8080 max_fails=3 fail_timeout=10s;
    server 10.0.2.10:8080 backup;
}
```

`max_fails=3 fail_timeout=10s` means: if 3 attempts count as unsuccessful under the upstream retry rules within 10 seconds, stop sending it traffic for 10 seconds, then try again. These are passive checks based on real traffic. Many load balancers also support active health checks that probe an endpoint such as `/healthz` on a schedule.

## Trade-offs

| Choice | Benefit | Cost |
| --- | --- | --- |
| Active-active | Fast rerouting after detection | Every copy must be identical and stateless, or share state |
| Active-passive | Simple for stateful systems; no write conflicts | Idle cost; failover delay; standby can rot if never tested |
| More zones | Smaller over-provisioning, survives zone loss | Cross-zone traffic costs and latency |
| Multi-region | Survives regional outages | Data replication lag, conflict handling, much higher complexity |
| N+2 instead of N+1 | Survives failure during maintenance | More idle capacity |

## Common mistakes

- **Redundant parts, single path.** Three app servers behind one load balancer with one DNS record still have a single point of failure. Check every hop, including the load balancer, DNS, config service and the third-party APIs you call.
- **Confusing replicas with backups.** A replica faithfully copies an accidental `DELETE FROM users` within milliseconds. You also need point-in-time backups, stored separately and restored in regular drills.
- **Copies in the same failure domain.** Two "redundant" instances on one physical host or in one zone fail together. Use anti-affinity rules and zone spreading.
- **No headroom for failover.** Running each of 2 servers at 80% means the survivor would need 160% when one dies. Size so that the survivors can carry peak load.
- **Never exercising the standby.** Passive copies drift: outdated certificates, missing config, stale data. Fail over on purpose, regularly.

## Go deeper

**Redundancy is not availability.** Redundancy gives you a spare; availability also requires detecting the failure, deciding to fail over, moving traffic and protecting data integrity during the switch. Detection that is too eager causes needless failovers; detection that is too slow extends outages. See [Fault Tolerance](/system-design/system-reliability/fault-tolerance).

**Correlated failure dominates real outages.** Independent hardware failures are well handled by N+1. The large incidents come from shared causes: a bad config pushed everywhere at once, a certificate that expires on all nodes simultaneously, a dependency every zone relies on. Mitigations are staged rollouts (one host, one zone, then the rest), diverse paths, and avoiding global shared dependencies in the request path.

**Erasure coding versus replication.** Storing three full copies of data costs 3x the space. A maximum-distance separable code such as Reed-Solomon splits data into k data fragments plus m parity fragments, and any k of the k+m fragments can reconstruct it. With 6 data plus 3 parity, the overhead is 9/6 = 1.5x and the data survives the loss of any 3 fragments. The price is more CPU and network to reconstruct, so systems often replicate hot data and erasure-code cold data.

**Odd voting cluster sizes are efficient.** A consensus-based cluster (like etcd or ZooKeeper) needs a majority to make progress. With 3 nodes the majority is 2, so it tolerates 1 failure. With 4 nodes the majority is 3, so it still tolerates only 1. With 5 it tolerates 2. Placing a 3-node cluster across 3 zones survives any single zone failure; placing it across 2 zones does not, because one zone must hold 2 of the 3 nodes.

**Cost framing.** Staff engineers justify redundancy in money: expected loss from downtime (probability x duration x cost per hour) against the cost of spare capacity. Not every component deserves 2N; an internal batch report can tolerate a cold standby.

## Interview questions

**Q: What is the difference between active-active and active-passive?**
Active-active serves traffic from all copies at once; active-passive keeps a standby that takes over on failure. Active-active fails over faster and uses capacity better; active-passive is simpler for stateful systems like a database primary.

**Q: You have a load balancer, three web servers and one database. What is wrong?**
The database is a single point of failure, and the single load balancer is another. Add a standby database with automatic failover and a redundant load balancer, spread across zones.

**Q: How many servers do you need to survive a zone failure across three zones?**
Enough that two zones carry peak load: peak / 2 per zone, so 1.5x peak capacity before rounding up the server count in each zone.

**Q: Why is a database replica not a backup?**
Replication copies mistakes and corruption immediately. Backups are point-in-time copies kept separately so you can restore to before the mistake.

**Q: Why do consensus clusters use 3 or 5 nodes rather than 4?**
A majority of 4 is 3, which tolerates only 1 failure, the same as 3 nodes. The fourth node adds cost without adding fault tolerance.

## Practice

- Continue with [Fault Tolerance](/system-design/system-reliability/fault-tolerance) for failover and availability math.
- See how traffic is spread in [Load Balancer](/system-design/core-components/load-balancer).
- Find the single points of failure in practice designs on the [arena](/arena) page.

## Key takeaways

- Redundancy means spare copies; place them in different failure domains.
- Size for failure: the survivors must carry peak load.
- Three zones need about 1.5x capacity to survive a zone loss; two zones need 2x.
- Replicas are not backups.
- Spare capacity only helps if failure detection and failover are automatic and tested.
