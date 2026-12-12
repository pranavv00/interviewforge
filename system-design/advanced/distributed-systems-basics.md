---
title: "Distributed Systems Basics"
description: "Why many machines are hard: partial failure, unreliable networks, no global clock, logical clocks, failure models and consensus."
icon: "Network"
category: "Advanced"
order: 1
difficulty: intermediate
---

A distributed system is a set of computers that communicate over a network and cooperate to appear as one system to their users. We build them for scale, fault tolerance and geography, and we pay with a new class of problems: messages get lost, machines fail independently, and nobody agrees on what time it is. This lesson gives you the vocabulary and mental models behind every other advanced system design topic.

## In plain English

Imagine planning a party with friends who can only communicate by text message. Messages sometimes arrive late, out of order, or not at all. When someone stops replying, you cannot tell whether their phone died, they are busy, or your messages are not getting through. Everyone's watch shows a slightly different time, so "let's meet at 7" means slightly different moments to each person.

Despite all that, the group must agree on one venue and not end up at two different restaurants. Everything hard in distributed systems is a version of this: making reliable decisions out of unreliable messages, independent failures and imperfect clocks.

## How it works

### Why distribute at all

- **Scale:** one machine cannot hold the data or handle the traffic.
- **Fault tolerance:** one machine's failure should not end the service.
- **Latency:** put servers near users on different continents.

Each reason forces you to accept the problems below. If one machine is enough, it is usually the better design.

### Partial failure

On one computer, things mostly work or crash entirely. In a distributed system, some parts fail while others keep running, and the failure is often ambiguous. When a request times out, any of these may have happened:

```text
  client ---- request ---->  X  lost on the way: server never saw it
  client ---- request ----> server crashed before acting
  client ---- request ----> server acted, then crashed before replying
  client ---- request ----> server acted, reply lost on the way back
  client ---- request ----> server is just slow; reply arrives later
```

The client cannot distinguish these. This is why retries need idempotency, why timeouts are judgment calls, and why "exactly once" is so hard.

> [!TIP]
> Whenever a design step says "if the call fails, then...", ask which of these five cases you are handling. Most bugs come from treating "no reply" as "did not happen".

### The fallacies of distributed computing

A classic list of false assumptions newcomers make (attributed to L. Peter Deutsch and colleagues at Sun Microsystems): the network is reliable; latency is zero; bandwidth is infinite; the network is secure; topology does not change; there is one administrator; transport cost is zero; the network is homogeneous. Each one has caused real outages.

### Models: what can go wrong

Algorithms are designed against explicit assumptions.

| Failure model | Meaning |
| --- | --- |
| Crash-stop | A node halts and never returns |
| Crash-recovery | A node halts and may restart, losing in-memory state but keeping disk |
| Omission | Messages are lost |
| Byzantine | Nodes may behave arbitrarily, including lying |

| Timing model | Meaning |
| --- | --- |
| Synchronous | Known upper bounds on message delay and processing time |
| Asynchronous | No bounds at all |
| Partially synchronous | In one model, delay bounds hold after an unknown stabilization time |

Real data centers are best described as partially synchronous with crash-recovery failures, which is what protocols like Raft and Paxos assume.

### Time and ordering

Physical clocks drift, and synchronization (NTP, the Network Time Protocol) narrows but cannot eliminate the error; clocks can even jump backward when corrected. So "the event with the later timestamp happened later" is unsafe across machines.

**Logical clocks** order events without trusting wall-clock time:

- **Lamport clock:** each process keeps a counter. Increment it on every event; attach it to every message; on receive, set the counter to `max(local, received) + 1`. Guarantee: if event a **happened before** b (a could have influenced b), then `L(a) < L(b)`. The reverse is not true: a smaller number does not prove causality.
- **Vector clock:** each process keeps one counter per process. It can tell whether two events are causally ordered or **concurrent** (neither could have influenced the other), which Lamport clocks cannot do in general.

### Agreement: consensus

**Consensus** means getting several nodes to agree on a single value (who is leader, which write comes next) despite failures. Protocols such as Paxos and Raft achieve it with **majority quorums**: a decision needs agreement from more than half of the nodes, and any two majorities overlap in at least one node, which lets the protocol's voting and log rules prevent conflicting decisions. A cluster of 2f + 1 nodes tolerates f crashed nodes: 3 nodes tolerate 1, 5 tolerate 2.

The **FLP impossibility result** (Fischer, Lynch and Paterson, 1985) proves that in a fully asynchronous system, no deterministic algorithm can guarantee consensus terminates if even one process may crash. Practical protocols escape this by using timeouts (assuming partial synchrony): they are always safe, and they make progress whenever the network behaves well enough for long enough.

## Worked example: ordering events with logical clocks

Three processes, A, B and C. A writes, then messages B; meanwhile C writes independently; B then messages C.

| Step | Event | Lamport clock | Vector clock [A, B, C] |
| --- | --- | --- | --- |
| 1 | A: write x=1 | A=1 | [1, 0, 0] |
| 2 | A: send to B | A=2 | [2, 0, 0] |
| 3 | C: write y=7 | C=1 | [0, 0, 1] |
| 4 | B: receive from A | max(0, 2) + 1 = 3 | max([0,0,0], [2,0,0]) then B+1 = [2, 1, 0] |
| 5 | B: send to C | B=4 | [2, 2, 0] |
| 6 | C: receive from B | max(1, 4) + 1 = 5 | max([0,0,1], [2,2,0]) then C+1 = [2, 2, 2] |

Questions you can now answer:

- **Did A's write (step 1) happen before C's write (step 3)?** Vectors [1,0,0] and [0,0,1]: neither is less than or equal to the other in every position, so they are **concurrent**. Their equal Lamport times also prove concurrency for these distinct events. Unequal times alone would be inconclusive.
- **Did A's send (step 2) happen before C's receive (step 6)?** [2,0,0] is less than or equal to [2,2,2] in every position and they differ: yes, through B.

```python
class Process:
    def __init__(self, name, index, n):
        self.name = name
        self.lamport = 0
        self.vector = [0] * n
        self.i = index

    def local_event(self, label):
        self.lamport += 1
        self.vector[self.i] += 1
        self.log(label)

    def send(self, label):
        self.local_event(label)
        return (self.lamport, list(self.vector))   # timestamps travel with the message

    def receive(self, msg, label):
        their_lamport, their_vector = msg
        self.lamport = max(self.lamport, their_lamport) + 1
        self.vector = [max(a, b) for a, b in zip(self.vector, their_vector)]
        self.vector[self.i] += 1
        self.log(label)

    def log(self, label):
        print(f"{self.name}: {label:<14} L={self.lamport}  V={self.vector}")

def compare(v1, v2):
    if v1 == v2:
        return "equal"
    if all(a <= b for a, b in zip(v1, v2)) and v1 != v2:
        return "happened before"
    if all(b <= a for a, b in zip(v1, v2)) and v1 != v2:
        return "happened after"
    return "concurrent"

a, b, c = Process("A", 0, 3), Process("B", 1, 3), Process("C", 2, 3)
a.local_event("write x=1")
m1 = a.send("send to B")
c.local_event("write y=7")
b.receive(m1, "recv from A")
m2 = b.send("send to C")
c.receive(m2, "recv from B")

print("A's write vs C's write:", compare([1, 0, 0], [0, 0, 1]))
print("A's send  vs C's recv: ", compare([2, 0, 0], [2, 2, 2]))
```

Output:

```text
A: write x=1      L=1  V=[1, 0, 0]
A: send to B      L=2  V=[2, 0, 0]
C: write y=7      L=1  V=[0, 0, 1]
B: recv from A    L=3  V=[2, 1, 0]
B: send to C      L=4  V=[2, 2, 0]
C: recv from B    L=5  V=[2, 2, 2]
A's write vs C's write: concurrent
A's send  vs C's recv:  happened before
```

Why care? A replicated database that receives two concurrent writes to the same key has a genuine conflict that needs resolving. Two causally ordered writes do not: the later one simply wins. Version vectors, a close relative of vector clocks, are how Dynamo-style stores tell the difference.

## Design: building blocks you will reuse

| Problem | Building block | Where it appears |
| --- | --- | --- |
| Ambiguous failures | Timeouts, retries with backoff, idempotency keys | [Retries](/system-design/system-reliability/retries-backoff) |
| Keeping copies | Replication (single-leader, multi-leader, leaderless) | [Replication](/system-design/databases/replication) |
| Splitting data | Partitioning and consistent hashing | [Partitioning](/system-design/scalability-patterns/partitioning) |
| Agreeing on one value or leader | Consensus via etcd (Raft) or ZooKeeper (Zab) | [Distributed Locking](/system-design/advanced/distributed-locking) |
| Partitions | Choosing consistency or availability | [CAP Theorem](/system-design/advanced/cap-theorem) |
| Decoupling | Queues and logs, asynchronous messaging | [Message Queue](/system-design/core-components/message-queue) |

Communication styles also matter. **Remote procedure calls** (RPC, such as gRPC) make a network call look like a function call, which is convenient but hides the failure modes above. **Asynchronous messaging** through a broker decouples sender and receiver in time, at the cost of eventual consistency.

## Trade-offs

| More distribution gives you | And costs you |
| --- | --- |
| Capacity beyond one machine | Coordination overhead and network latency on every cross-node operation |
| Survival of individual failures | Partial, ambiguous failures that are hard to reason about and test |
| Proximity to global users | Replication lag and conflict resolution across regions |
| Independent team ownership | Versioned interfaces, distributed tracing, more operations work |

## Common mistakes

- **Treating a timeout as a failure.** A timeout means "unknown". The operation may have succeeded. Design retries around that.
- **Ordering events by wall-clock timestamps across machines.** Clock skew and jumps can make a later write look earlier and get discarded by last-writer-wins. Use logical clocks, versions or a single sequencer when order matters.
- **Even-sized voting clusters.** A 4-node consensus cluster tolerates 1 failure, the same as 3 nodes, while costing more. Use odd sizes.
- **Hiding the network behind RPC.** Code that calls a remote service in a loop like a local function pays a round trip per call and inherits every failure mode. Make remote calls visible, batched and bounded by timeouts.
- **Ignoring gray failure.** A node that is slow, or fails only some requests, is often worse than one that is dead, because health checks keep it in rotation. Monitor latency and error rates per instance.

## Go deeper

**Safety and liveness.** Every distributed algorithm has two kinds of properties. Safety: nothing bad ever happens (two leaders never commit conflicting values). Liveness: something good eventually happens (a leader is eventually elected). Good protocols never compromise safety and accept that liveness depends on the network behaving well. When reviewing a design, ask separately "can this ever corrupt data?" and "can this ever get stuck?"

**The two generals problem.** Two parties communicating over an unreliable channel cannot reach certainty that both have agreed, because the last acknowledgment can always be lost. This is why distributed commit protocols cannot be perfect and why systems settle for probabilistic or eventually-resolved agreement in some layers.

**Hybrid logical clocks.** HLCs combine physical time with a logical counter: timestamps stay close to wall-clock time (useful for humans and for snapshot reads at a time) while still respecting causality. Several distributed databases use them for transaction ordering when atomic-clock-grade time is not available.

**Exactly-once is an end-to-end property.** Networks may lose or duplicate messages. "Exactly once" effects come from at-least-once delivery plus deduplication or idempotent processing at the destination, which is the end-to-end argument in systems design: guarantees must ultimately be implemented at the endpoints.

**Testing distributed systems.** Unit tests rarely find these bugs. Teams use fault injection, deterministic simulation (running the whole system under a controlled scheduler that can replay any interleaving), and model checking or formal specifications (TLA+ is widely used for protocols) to explore rare interleavings before production does.

## Interview questions

**Q: What makes distributed systems harder than single-machine systems?**
Partial and ambiguous failures, unbounded network delays, no shared clock, and no shared memory, so every coordination step is a message that can be lost or delayed.

**Q: A request times out. Did the operation happen?**
Unknown. It may have failed before, during or after execution, or still be running. Make the operation idempotent so it can be retried, or query its status.

**Q: What does a Lamport clock guarantee?**
If a happened before b, then L(a) < L(b). The converse does not hold, so unequal Lamport times cannot distinguish causality from concurrency. Vector clocks can.

**Q: Why do consensus clusters have 3 or 5 nodes?**
A cluster of 2f + 1 voters needs f + 1 votes, so it tolerates f crashes. Odd sizes avoid paying for a node that adds no fault tolerance.

**Q: What is FLP, and why do real systems still reach consensus?**
FLP proves deterministic consensus cannot be guaranteed to terminate in a fully asynchronous system with one crash. Real protocols assume partial synchrony and use timeouts, staying safe always and live when the network is reasonably behaved.

**Q: Why not use timestamps to resolve conflicting writes?**
Clocks drift and jump, so a causally later write can carry an earlier timestamp and be discarded. Use version vectors or a single ordering authority where correctness matters.

## Practice

- Apply these ideas to partitions in [CAP Theorem](/system-design/advanced/cap-theorem).
- See coordination in action in [Distributed Locking](/system-design/advanced/distributed-locking).
- Review the network itself in [TCP vs UDP](/system-design/networking/tcp-vs-udp).

## Key takeaways

- Distributed systems trade single-machine simplicity for scale, fault tolerance and locality.
- Failures are partial and ambiguous; a timeout means "unknown".
- Wall clocks cannot order events across machines; logical clocks can.
- Majority quorums let a 2f + 1 cluster survive f failures and prevent split decisions.
- Exactly-once effects come from idempotency at the endpoints, not from the network.
