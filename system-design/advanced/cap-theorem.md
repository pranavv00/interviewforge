---
title: "CAP Theorem"
description: "During a network partition a replicated system must choose: refuse some requests or risk stale data. What CAP really says and doesn't."
icon: "Triangle"
category: "Advanced"
order: 2
difficulty: intermediate
---

The CAP theorem says that when a network partition splits a replicated system, it cannot both answer every request and guarantee that every answer reflects the latest write; it must give up one of the two until the partition heals. It is the most quoted result in distributed systems and also one of the most misquoted, so interviewers use it to separate slogan-level understanding ("pick two of three") from real understanding.

## In plain English

Two bank branches share one account ledger and phone each other after every transaction to stay in sync. One day the phone line is cut. A customer walks into branch A to withdraw money. Branch A has two options:

1. **Refuse** until the line is back, because it cannot be sure branch B has not already paid out the balance. The answer is always correct, but the customer is turned away. That is choosing **consistency**.
2. **Pay out** based on its own copy of the ledger. The customer is served, but if someone did the same at branch B, the account may now be overdrawn. That is choosing **availability**.

There is no third option that is both always correct and always open while the phones are down. That is the whole theorem. When the phones work, both branches can be correct and open at once.

## How it works

### The three properties, precisely

The formal version (Brewer's conjecture, proved by Gilbert and Lynch in 2002) defines:

- **Consistency (C):** **linearizability**. The system behaves as if there were a single copy of the data and every operation happened instantly at some point between its start and its end. After a write completes, every later read returns that write or a newer one. This is not the "C" in ACID, which means preserving application invariants.
- **Availability (A):** every request received by a non-failing node eventually gets a non-error response. Not "most requests", not "the site is up": every node that is alive must answer.
- **Partition tolerance (P):** the system keeps its guarantees even when the network drops or delays arbitrarily many messages between nodes.

A replicated read/write register cannot guarantee both C and A for all executions with arbitrary partitions. A finite partition might heal before any request finishes, but waiting forever would violate A if it never heals.

### Why "pick two" is misleading

You do not get to "pick" P. Networks partition: switches fail, cables are cut, a garbage-collection pause makes a node unreachable for seconds, and a node cannot tell a slow peer from a dead one. A distributed system must have *some* behavior during a partition. So the real choice is:

> [!NOTE]
> The real CAP question: when a partition happens, does each operation **refuse or wait** (keeping C), or **answer from local data** (keeping A)?

"CA" only describes a system that is never partitioned, which in practice means a single node, or a system that simply stops behaving correctly when a partition occurs. And without a partition, nothing stops a system from providing both C and A.

### CP and AP behavior

```text
          5-node cluster, partition splits it 3 | 2

   majority side (3 nodes)            minority side (2 nodes)
  +--------------------------+     +--------------------------+
  | CP: keeps serving reads  |  X  | CP: rejects or blocks    |
  |     and writes (quorum)  |  X  |     (cannot reach 3 of 5)|
  |                          |  X  |                          |
  | AP: keeps serving        |  X  | AP: keeps serving from   |
  |                          |  X  |     its local copy       |
  +--------------------------+     +--------------------------+
```

- **CP-leaning systems** (for example, etcd's linearizable operations and ZooKeeper's quorum writes) keep linearizability by letting only the side with a majority proceed. Clients connected to the minority side get errors or timeouts.
- **AP-leaning systems** (for example, Dynamo-style operations configured to succeed on one reachable replica of the key) let each side with a reachable replica keep accepting requests and reconcile divergent data after the partition heals.

## Worked example

A 5-node key-value store holds `balance = 0`. A partition splits nodes {1, 2, 3} from {4, 5}. Client X, connected to the left side, writes 100 at time t=1. Client Y, on the right side, writes 250 at t=2.

| Step | CP (majority quorum) | AP (accept locally, last-writer-wins) |
| --- | --- | --- |
| X writes 100 on left (sees 3 of 5) | Accepted: 3 > 5/2 | Accepted |
| Y writes 250 on right (sees 2 of 5) | Rejected: 2 is not a majority | Accepted |
| Y reads on right | Error or timeout | Returns 250 (left would return 100) |
| Partition heals | Right side catches up: 100 everywhere | Conflict: 100 (t=1) vs 250 (t=2); keeps 250 |
| Outcome | Y saw errors; no data lost | Everyone served; X's value overwritten at merge |

Here is the same scenario as a runnable simulation:

```python
class Replica:
    def __init__(self, name):
        self.name = name
        self.value, self.ts = 0, 0          # value plus write timestamp

def write(mode, replica, reachable, total, value, ts):
    """Majority-quorum (CP) or accept-locally (AP) write during a partition."""
    if mode == "CP" and reachable <= total // 2:
        return f"{replica.name}: REJECTED (sees {reachable}/{total} nodes, no majority)"
    replica.value, replica.ts = value, ts
    return f"{replica.name}: accepted value={value}"

def merge_lww(a, b):
    """Last-writer-wins: keep the write with the higher timestamp."""
    winner = a if a.ts >= b.ts else b
    for r in (a, b):
        r.value, r.ts = winner.value, winner.ts

for mode in ("CP", "AP"):
    left, right = Replica("left"), Replica("right")
    # 5-node cluster split 3 | 2. Left side sees 3 nodes, right side sees 2.
    print(mode)
    print(" ", write(mode, left, 3, 5, value=100, ts=1))
    print(" ", write(mode, right, 2, 5, value=250, ts=2))
    merge_lww(left, right)                  # partition heals
    print(f"  after heal: both replicas hold {left.value}")
```

Output:

```text
CP
  left: accepted value=100
  right: REJECTED (sees 2/5 nodes, no majority)
  after heal: both replicas hold 100
AP
  left: accepted value=100
  right: accepted value=250
  after heal: both replicas hold 250
```

These two blind writes alone could also occur on a single register. A read on the right after X completes but before Y writes would expose the CAP conflict if it returned 0. Last-writer-wins can discard concurrent changes, especially when both writers edit an older version. AP systems that cannot afford that keep both versions (siblings detected with version vectors) and let the application merge them, or use data types designed to merge automatically (CRDTs, conflict-free replicated data types, such as counters and sets).

## Design: choosing per operation

Real products rarely choose CP or AP for the whole system. They choose per operation, based on the cost of each kind of wrong:

| Operation | Cost of a stale or conflicting answer | Cost of an error | Lean |
| --- | --- | --- | --- |
| Shopping cart add | Low: merge carts later | Lost sale | AP |
| Like counter | Low: counts converge | Annoyed user | AP (CRDT counter) |
| Username registration | Two users get the same name | Retry later | CP |
| Inventory for the last item | Oversell, apology, refund | Lost sale | Depends on business; often CP, or AP plus compensation |
| Distributed lock or leader election | Two leaders corrupt data | Brief unavailability | CP |
| Account balance debit | Overdraft | Declined transaction | CP, or AP with bounded limits (offline card limits) |

Many systems let you tune this per request. Dynamo-style stores let you choose how many replicas must acknowledge a read or write; when reads and writes both require a majority, operations fail rather than proceed on the minority side. (Quorum overlap alone does not make such a store linearizable; sloppy quorums, clock-based conflict resolution and concurrent writes still allow anomalies.)

## Trade-offs

| | CP during partition | AP during partition |
| --- | --- | --- |
| Correctness | Linearizable answers | Possibly stale reads, conflicting writes |
| Availability | Minority side returns errors or blocks | Every live node answers |
| After healing | Minority catches up; no conflicts | Must reconcile: last-writer-wins, siblings or CRDTs |
| Good for | Locks, leader election, uniqueness, money movement | Carts, feeds, presence, counters, caches |
| Typical mechanism | Consensus (Raft, Paxos), majority quorums | Multi-leader or leaderless replication, anti-entropy repair |

## Common mistakes

- **"Pick any two of three."** P is not optional for a distributed system; the choice is C or A while partitioned. Say it that way.
- **Confusing CAP consistency with ACID consistency.** CAP's C is linearizability across replicas; ACID's C is about application invariants within a transaction.
- **Labeling whole products.** "MongoDB is CP" or "Cassandra is AP" ignores configuration: read and write concerns, consistency levels and read-from-replica settings change the behavior per operation. Describe the configuration, not the brand.
- **Assuming CAP describes normal operation.** CAP only speaks about behavior during a partition. The everyday trade-off between latency and consistency is described by [PACELC](/system-design/advanced/pacelc-theorem).
- **Calling a system "AP" because it is highly available in practice.** CAP's availability is very strict: every non-failing node must respond. A CP system with a majority alive can still have excellent real-world uptime.

## Go deeper

**Many real systems are neither CAP-consistent nor CAP-available.** A single-leader database with asynchronous replicas serving reads is not linearizable (replica reads can be stale) and not CAP-available (writes fail if the leader is unreachable from your side). That is fine; CAP is a narrow impossibility result, not a taxonomy. Martin Kleppmann's critique of CAP makes this point in detail and argues for describing systems by their actual consistency model and latency sensitivity.

**Brewer's own revision.** In his 2012 retrospective, Brewer argued that partitions are rare, that the choice between C and A can be made at fine granularity (per operation, per data item), and that systems should plan partition recovery explicitly: detect the partition, operate in a limited mode, and run compensation when it heals. ATMs are a classic example: when offline, they still dispense cash up to a bounded limit and the bank reconciles later.

**Consistency is a spectrum.** Useful consistency and session guarantees include sequential consistency, causal consistency (respecting cause and effect), read-your-writes, monotonic reads and bounded staleness. Causal consistency is notable because it is among the strongest models that can remain available during partitions with sticky clients. A client switching to a disconnected replica may have to wait for its dependencies. See [Consistency Models](/system-design/databases/consistency-models).

**Partition detection is just a timeout.** Nodes cannot distinguish a crashed peer, a partitioned peer and a slow peer. Choosing timeouts trades false positives (needless failovers, availability loss) against slow detection. This is why "partition" in practice includes long pauses, not only cut cables.

**Read paths matter in CP systems too.** ZooKeeper's writes are linearizable, but a read served by a follower can be stale even after `sync`, which is not itself a quorum operation and cannot guarantee linearizable reads. etcd offers linearizable reads by default, which require confirming leadership with a quorum, and cheaper serializable reads that may be stale. "CP" systems often offer weaker reads for latency.

## Interview questions

**Q: State the CAP theorem precisely.**
In the presence of a network partition, a replicated system cannot be both linearizable and available, where available means every request to a non-failing node gets a non-error response.

**Q: Why can't you choose CA?**
Partitions are not under your control. A distributed system must define behavior when they occur, so it must sacrifice C or A at those times. CA assumes partitions are excluded, as in a single-node model.

**Q: Is Cassandra AP?**
At consistency level ONE, reads and writes can proceed on either side that can reach a replica for the key. This favors availability without guaranteeing every live coordinator can serve every key. With quorum reads and writes, operations fail when a quorum is unreachable, which is CP-like, though not fully linearizable. It is a per-operation choice.

**Q: Which would you choose for a shopping cart, and for a payment ledger?**
Cart: AP, merging carts later, because an error loses a sale and a duplicate item is cheap to fix. Ledger: CP for debits, or AP with bounded limits and reconciliation if offline operation is a hard requirement.

**Q: What does CAP say about a system with no partition?**
Nothing. Without a partition, a system can be both consistent and available. The remaining trade-off is latency versus consistency, which PACELC covers.

**Q: How do AP systems resolve conflicts after a partition?**
Last-writer-wins by timestamp (simple, loses data), keeping siblings via version vectors for application-level merge, or CRDTs that merge deterministically.

## Practice

- Continue with [PACELC Theorem](/system-design/advanced/pacelc-theorem).
- Understand the spectrum in [Consistency Models](/system-design/databases/consistency-models).
- See how replicas diverge in [Replication](/system-design/databases/replication).

## Key takeaways

- CAP: during a partition, choose linearizability or availability, per operation.
- "Pick two of three" is wrong; partitions are not optional.
- CAP's C is linearizability, not ACID consistency; its A is strict.
- Choose by the cost of a wrong answer versus the cost of an error.
- AP systems need a conflict-resolution plan: last-writer-wins, siblings or CRDTs.
