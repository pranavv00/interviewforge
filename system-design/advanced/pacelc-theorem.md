---
title: "PACELC Theorem"
description: "CAP covers partitions; PACELC adds the everyday trade-off: even with a healthy network, stronger consistency costs latency."
icon: "Layers"
category: "Advanced"
order: 3
difficulty: advanced
---

PACELC extends CAP with the trade-off that matters every day: if there is a **P**artition, choose **A**vailability or **C**onsistency; **E**lse, when the network is healthy, choose lower **L**atency or stronger **C**onsistency. Partitions are rare, but coordinated requests pay a latency cost even on a healthy network, so PACELC often explains real database behavior better than CAP. Interviewers bring it up to see whether you can connect consistency settings to milliseconds.

## In plain English

Go back to the two bank branches that phone each other to stay in sync. CAP asked what happens when the phone line is cut. PACELC adds a question about ordinary days: when the line works, does a branch **call the other branch and wait for confirmation** before telling a customer their deposit went through?

If it waits, the two ledgers always agree, but every customer waits for the phone call. If it does not wait, customers are served instantly, but for a short time the other branch might show an older balance. Even with perfect phones, agreement costs time. That is the "else" part.

## How it works

### Reading the acronym

```text
 if Partition:  choose Availability  or  Consistency   (CAP)
 Else:          choose Latency       or  Consistency   (PACELC adds)
```

A system is described with two labels, one per branch: PA/EL, PC/EC, PA/EC or PC/EL.

The theorem was proposed by Daniel Abadi (first in a 2010 blog post, then a 2012 article in *Computer*). It is less a formal impossibility proof than a framework, but the "else" trade-off follows from physics: to guarantee that a write is visible on other replicas before acknowledging it, you must wait for at least one network round trip to them.

### Why consistency costs latency

Replicas live on different machines, often in different zones or regions. To make a write durable and visible on several replicas before acknowledging it, the leader must send it and wait for acknowledgments. To read a value guaranteed to be the latest, the reader may need to contact a quorum or confirm with the leader that it is still the leader. Each of those is a round trip:

| Path | Typical round-trip order of magnitude |
| --- | --- |
| Same machine | Microseconds |
| Same availability zone | Well under a millisecond |
| Across zones in a region | Around a millisecond or a few |
| Across continents | Tens to over a hundred milliseconds |

The speed of light in fiber is roughly 200,000 km/s, so a 6,000 km route has a physical minimum round trip of 2 x 6,000 / 200,000 s = 60 ms, before any routing or processing. No software optimization removes that.

### The four combinations

| Label | During partition | Normal operation | Historical examples (configurations discussed in Abadi's paper) |
| --- | --- | --- | --- |
| PA/EL | Stay available | Prefer low latency, weaker consistency | Dynamo, Cassandra, Riak |
| PC/EC | Refuse rather than diverge | Pay latency for consistency | VoltDB/H-Store, BigTable/HBase, Megastore |
| PC/EL | Refuse rather than diverge | Prefer low latency normally | Yahoo's PNUTS |
| PA/EC | Stay available | Prefer consistency normally | Abadi's approximation for MongoDB at the time, explicitly short of strict CAP availability |

> [!NOTE]
> Partitions happen occasionally; the "else" trade-off shapes ordinary requests. That is why PACELC often predicts a database's day-to-day behavior better than CAP does.

Treat product labels with caution: most modern databases expose settings (consistency levels, read and write concerns, follower reads) that move them between these categories per request. The useful skill is not memorizing labels but reading a configuration and predicting both its partition behavior and its latency.

## Worked example

A Dynamo-style store keeps 3 replicas of every key. The client can choose how many replicas must respond before an operation succeeds: ONE, QUORUM (2 of 3) or ALL. In this model the coordinator contacts all three in parallel and answers as soon as the required number of replicas respond, so the latency of an operation is the response time of the k-th fastest replica.

Suppose two replicas are close (a few milliseconds) and one is in a far region or occasionally slow. Five requests:

| Request | Replica times (ms) | ONE (fastest) | QUORUM (2nd fastest) | ALL (slowest) |
| --- | --- | --- | --- | --- |
| 1 | 2, 5, 40 | 2 | 5 | 40 |
| 2 | 3, 4, 85 | 3 | 4 | 85 |
| 3 | 2, 9, 41 | 2 | 9 | 41 |
| 4 | 4, 6, 38 | 4 | 6 | 38 |
| 5 | 2, 70, 44 | 2 | 44 | 70 |

```python
# Response times (ms) of the 3 replicas for five different requests.
# One replica is in a far region or having a slow moment.
samples = [
    [2, 5, 40],
    [3, 4, 85],
    [2, 9, 41],
    [4, 6, 38],
    [2, 70, 44],
]

def latency(replica_times, acks_needed):
    """The coordinator answers when the k-th fastest replica responds."""
    return sorted(replica_times)[acks_needed - 1]

for level, k in [("ONE", 1), ("QUORUM", 2), ("ALL", 3)]:
    times = [latency(s, k) for s in samples]
    print(f"{level:<6} per request {times}  worst {max(times)} ms")
```

Output:

```text
ONE    per request [2, 3, 2, 4, 2]  worst 4 ms
QUORUM per request [5, 4, 9, 6, 44]  worst 44 ms
ALL    per request [40, 85, 41, 38, 70]  worst 85 ms
```

What each level buys:

- **ONE:** fastest, and the slow replica never matters. But a read may hit a replica that missed a recent write, so you can read stale data.
- **QUORUM:** with N = 3, writing to 2 and reading from 2 means every read set overlaps every write set (2 + 2 > 3), so a read contacts at least one replica that has the latest acknowledged write in the normal case. The cost: request 5 shows that one slow nearby replica pushes latency to the far replica's 44 ms.
- **ALL:** every request waits for the slowest replica, and any one unavailable replica fails the request. All replicas participate, but that alone does not establish linearizability.

Now a cross-region example. A single-leader database in Virginia replicates synchronously to a follower in Frankfurt, with about 90 ms of round-trip time between them (an assumption for this example):

```text
async replication:  commit latency = local disk flush, about 2 ms
sync replication:   commit latency = 2 + 90 ms round trip = about 92 ms
5 sequential writes in one user action:
    sync: 5 x 92 ms = 460 ms      async: 5 x 2 ms = 10 ms
```

Assume serial waits and negligible remote flush time. A durable remote acknowledgment protects committed writes if one region fails. Async commits take 1/46 as long here but risk losing unreplicated writes. This is a durability trade-off. For PACELC, consider reads in Frankfurt. A local async replica can be stale, while checking with the current leader in Virginia adds about 90 ms.

## Design: choosing in practice

1. **Classify data by the cost of staleness.** Balances, inventory reservations and uniqueness constraints want EC. Feeds, counters, recommendations and caches tolerate EL.
2. **Keep strong consistency local when you can.** Place a quorum within one region across zones, where round trips are about a millisecond, and replicate asynchronously to other regions for disaster recovery.
3. **Use session guarantees.** Many products only need read-your-own-writes, not global linearizability: keep a user's reads on the current leader until replicas catch up, or carry a version token and wait for a replica that has caught up to it.
4. **Make the choice per operation.** Most databases let you pick consistency per query. Use strong reads for checkout and eventual reads for browsing.

## Trade-offs

| Choice | Latency | Consistency | Availability side effect |
| --- | --- | --- | --- |
| Async replication, read any replica (EL) | Lowest | Stale reads, possible loss on failover | High |
| Quorum reads and writes in one region | Low (zone round trips) | Overlap alone does not ensure linearizability | Fails if a majority is unreachable |
| Sync cross-region replication | Adds a cross-region round trip per write | Durable remote copy, read freshness depends on protocol | Writes stall if the remote region is unreachable |
| Leader-only reads | Extra hop for distant clients | Fresh if leadership and applied state are verified | Leader becomes the bottleneck |
| Follower reads with bounded staleness | Low | Stale by at most a known bound | May block if lag exceeds the bound |

## Common mistakes

- **Thinking consistency is free when nothing fails.** It is not; every coordinated operation pays round trips. Quantify them.
- **Copying product labels from blog posts.** Systems change and are configurable. Describe the specific read and write settings you would use and what they imply.
- **Assuming quorum means linearizable.** Overlapping quorums help, but sloppy quorums, last-writer-wins on clock timestamps and concurrent writes can still produce anomalies. Linearizability needs more, such as consensus or a register protocol with ordered versions and quorum write-back.
- **Ignoring tail latency.** Waiting for more replicas means waiting for the slower ones. For parallel requests, measure p99 of the k-th fastest response per operation. For a three-of-five quorum, that is the third fastest.
- **Synchronous replication across regions for everything.** It adds a long round trip to every write and couples availability to the remote region. Reserve it for data that truly cannot be lost.

## Go deeper

**Clocks as a consistency tool.** Google's Spanner provides externally consistent (linearizable) transactions across the globe using TrueTime, an API that returns a time interval with bounded uncertainty, backed by GPS receivers and atomic clocks. At commit, Spanner waits out the uncertainty interval (commit wait), which the published paper describes as typically a few milliseconds. This is PACELC's "EC" priced in milliseconds of waiting, made affordable by tight clock bounds; systems without such clocks either pay more coordination or accept weaker guarantees.

**Read paths in consensus systems.** In Raft-based stores, a linearizable read requires the leader to confirm it is still the leader, by a quorum round trip or by a time-based lease that assumes bounded clock drift. Lease reads trade a small correctness assumption for lower latency, which is the PACELC trade-off inside a single system.

**Hedging and the k-th fastest.** Because quorum latency is the k-th order statistic of replica latencies, sending the request to all N replicas and waiting for the first k responses often beats sending to exactly k and waiting for all of them. Speculative retries in Dynamo-style stores apply the same idea.

**Consistency as an SLA.** Some systems express staleness as a bound ("reads at most 10 seconds stale") or measure it probabilistically. Probabilistically bounded staleness research showed that for many eventually consistent configurations, reads are very likely to be fresh within milliseconds, letting teams pick EL with a quantified risk rather than a vague fear.

**Global products split the difference.** Common pattern: each user's data has a home region where strongly consistent writes happen (EC within a region, low latency for that user), with asynchronous replication elsewhere (EL across regions). Moving a user's home region becomes a deliberate migration.

## Interview questions

**Q: What does PACELC add to CAP?**
The trade-off during normal operation: without a partition, stronger consistency requires coordination and therefore higher latency.

**Q: Classify a leaderless store with consistency level ONE.**
PA/EL-leaning if each side can reach a replica for the key. In this model the fastest replica answers without quorum coordination, so reads may be stale.

**Q: Why does QUORUM have worse tail latency than ONE?**
It waits for the second-fastest of three replicas instead of the fastest, so one slow replica among the close ones pushes the request to the far replica's latency.

**Q: What does synchronous cross-region replication cost?**
At least one cross-region round trip per commit (tens to over a hundred milliseconds), plus write unavailability if the remote region is unreachable. It buys zero loss of acknowledged writes on a regional failure.

**Q: How would you give users read-your-writes without paying for global strong consistency?**
Route a user's reads to the current leader until replicas catch up, or attach the write's version to the session and only read from replicas that have caught up to it.

**Q: How does Spanner offer strong consistency globally?**
Consensus replication plus TrueTime's bounded clock uncertainty, waiting out that uncertainty at commit so timestamps order transactions correctly.

## Practice

- Start with [CAP Theorem](/system-design/advanced/cap-theorem).
- Compare models in [Consistency Models](/system-design/databases/consistency-models).
- Ground the numbers in [Latency vs Throughput](/system-design/fundamentals/latency-vs-throughput).

## Key takeaways

- PACELC: if partitioned, A or C; else, L or C.
- Synchronous replication costs a round trip. Valid leader leases can let strong reads run locally.
- Quorum latency is the k-th fastest replica's latency, so tails matter.
- Product labels are configuration-dependent; reason from the settings.
- Common practice: strong consistency within a region, asynchronous replication across regions.
