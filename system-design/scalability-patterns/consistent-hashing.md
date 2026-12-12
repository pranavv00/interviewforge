---
title: "Consistent Hashing"
description: "Map keys to servers so adding or removing a server moves only about 1/N of keys: the ring, virtual nodes, replicas and alternatives."
difficulty: advanced
---

Consistent hashing assigns keys to servers so that when the set of servers changes, only a small fraction of keys move, roughly 1/N of them, instead of almost all of them. It underpins distributed caches, Dynamo-style databases and many load balancers. Interviewers bring it up whenever a design shards data or cache entries across nodes that can be added, removed or fail.

## In plain English

A school assigns students to 3 teachers by the rule "student number mod 3". It works until one teacher leaves. The rule becomes "mod 2", and suddenly about two thirds of students change teacher if numbers are evenly distributed. In a cache cluster, "new teacher" means "cache miss": moved entries are re-fetched on demand from the database, which can take the database down.

Consistent hashing uses a different picture. Put the teachers at fixed spots around a circular running track. Each student stands at their own spot on the track and walks clockwise until they reach a teacher. If a teacher leaves, only that teacher's students walk a little further to the next teacher. Everyone else keeps their teacher. If a new teacher joins, they only take students from the stretch of track just before them.

## How it works

### Why modulo fails

With `server = hash(key) mod N`, changing N to N+1 reassigns most keys. A key stays put only if `hash mod N == hash mod (N+1)`, which happens for about 1/(N+1) of uniformly hashed keys if the original server numbering stays fixed. Going from 4 servers to 5, only 1/5 = 20% of keys stay, so **80% move**.

### The ring

1. Choose a hash space, for example 0 to 2^32 - 1, and imagine it bent into a circle.
2. Hash each server's ID to a position on the ring.
3. Hash each key to a position. The key belongs to the first server at or clockwise after its position, wrapping around at the top.

```text
  Ring of positions 0..99, laid flat (99 wraps around to 0)

  0    5    10        22    38  40        50              75   80   99
  |----k1---A---------k2----k5--B---------k3--------------C----k4---|
       |    ^         |     |   ^         |               ^    |
       +----+         +-----+---+         +---------------+    |
    k1 -> A          k2, k5 -> B          k3 -> C              |
                                       k4 -> wraps around to A +
```

Adding a server only takes over the arc between its predecessor and itself. Removing a server hands its arc to its successor. With K uniformly hashed keys and N equal servers at random positions before the change, expect K/(N+1) primary keys to move on addition and K/N on removal. A particular ring can differ.

### Virtual nodes

With one position per server, arcs have very uneven lengths, so some servers get far more keys than others. And when a server is removed, its entire load lands on a single neighbor.

**Virtual nodes** (vnodes) fix both: each physical server is hashed to many positions (`cache-a#0`, `cache-a#1`, ...). Its load is the sum of many small arcs, which averages out, and when it leaves, its arcs scatter across many different successors. Vnodes also allow heterogeneous hardware: give a server with twice the memory twice the vnodes.

> [!NOTE]
> Consistent hashing balances the number of keys per node, not the traffic per key. A single viral key still lands on a single node.

### Replication on the ring

For replication factor R, store each key on the first R **distinct physical** servers clockwise from its position (skipping additional vnodes of servers already chosen). This is the preference list from Amazon's Dynamo paper. With vnodes and zone awareness, you also skip servers in an already-used availability zone so replicas do not fail together.

## Worked example

Use a tiny ring of 0 to 99 for readability. Servers: A at 10, B at 40, C at 75.

| Key | Position | Walk clockwise to | Owner |
| --- | --- | --- | --- |
| k1 | 5 | 10 | A |
| k2 | 22 | 40 | B |
| k5 | 38 | 40 | B |
| k3 | 50 | 75 | C |
| k4 | 80 | wraps past 99 to 10 | A |

**Add server D at 60.** D takes the arc (40, 60], previously C's. Only k3 (at 50) moves, from C to D. k1, k2, k4 and k5 are untouched.

**Remove server B.** B's arc (10, 40] passes to the next server clockwise, which is now D at 60. k2 and k5 move to D; nothing else changes. Without vnodes, D absorbs all of B's load at once, which is exactly the hotspot problem vnodes solve.

### Sizing an actual cache tier

A cache cluster has 20 nodes holding 500 million keys, and the database behind it can absorb 30,000 extra reads per second. The cache serves 200,000 reads per second. Estimate initial cold misses assuming uniform traffic, no prewarming and previously cached keys.

```text
keys per node = 500M / 20 = 25M

modulo, adding node 21:
  keys moved = 1 - 1/21 = about 95% of keys
  extra misses = 95% of 200,000 = about 190,000 reads/s
consistent hashing, adding node 21:
  keys moved = about 1/21 = 4.8% of keys
  extra misses = 200,000 / 21 = about 9,500 reads/s
```

The database survives 9,500 extra reads per second; it would not survive 190,000. That difference is the whole argument for consistent hashing.

## Design: a ring in code

```python
import bisect
import hashlib
from collections import Counter

def h(s: str) -> int:
    """Stable 32-bit hash (Python's built-in hash() is randomized per process)."""
    return int.from_bytes(hashlib.md5(s.encode()).digest()[:4], "big")

class HashRing:
    def __init__(self, nodes, vnodes=100):
        self.vnodes = vnodes
        self.ring = []                      # sorted list of (position, node)
        for node in nodes:
            self.add(node)

    def add(self, node):
        for i in range(self.vnodes):
            bisect.insort(self.ring, (h(f"{node}#{i}"), node))

    def remove(self, node):
        self.ring = [(p, n) for p, n in self.ring if n != node]

    def lookup(self, key):
        pos = h(key)
        i = bisect.bisect_left(self.ring, (pos,))
        if i == len(self.ring):
            i = 0                           # wrap around the ring
        return self.ring[i][1]

keys = [f"user:{i}" for i in range(100_000)]
nodes = ["cache-a", "cache-b", "cache-c", "cache-d"]

# Modulo hashing: 4 -> 5 servers
before = {k: nodes[h(k) % 4] for k in keys}
after = {k: (nodes + ["cache-e"])[h(k) % 5] for k in keys}
moved = sum(before[k] != after[k] for k in keys)
print(f"modulo:          {moved / len(keys):.1%} of keys moved")

# Consistent hashing: 4 -> 5 servers
ring = HashRing(nodes, vnodes=100)
before = {k: ring.lookup(k) for k in keys}
ring.add("cache-e")
after = {k: ring.lookup(k) for k in keys}
moved = sum(before[k] != after[k] for k in keys)
print(f"consistent hash: {moved / len(keys):.1%} of keys moved")

# Load balance with 1 vs 100 virtual nodes per server
for v in (1, 100):
    r = HashRing(nodes, vnodes=v)
    load = Counter(r.lookup(k) for k in keys)
    print(f"vnodes={v:<3} max/avg load = {max(load.values()) / (len(keys) / 4):.2f}")
```

Output:

```text
modulo:          79.7% of keys moved
consistent hash: 19.1% of keys moved
vnodes=1   max/avg load = 1.36
vnodes=100 max/avg load = 1.10
```

The measured numbers match the theory: about 80% moved with modulo, about 1/5 = 20% with the ring. With one position per server, the busiest server carried 36% more than average; with 100 vnodes, 10% more. MD5 is used here only as a well-distributed, stable hash, not for security; production systems often use faster non-cryptographic hashes such as MurmurHash or xxHash. Lookup is O(log V) for V total ring positions, via binary search. `bisect_left` includes a position exactly equal to the hash. Inserting one position into this list takes O(V) time in the worst case.

## Trade-offs

| Scheme | Keys moved on resize | Balance | Memory | Notes |
| --- | --- | --- | --- | --- |
| Modulo | About N/(N+1) | Good | None | Fine only if N never changes |
| Ring, no vnodes | About 1/N | Poor | O(N) | Neighbor absorbs a failed node's whole load |
| Ring with vnodes | About 1/N | Good, improves with more vnodes | O(V) total positions | The classic choice |
| Rendezvous (highest random weight) | About 1/N | Good | O(N) | O(N) work per lookup; simple, no ring |
| Jump consistent hash | About 1/N | Excellent | None | Buckets must be numbered 0..N-1; only add or remove at the end |
| Fixed hash slots (e.g. 16,384) | Only reassigned slots | Good | O(slots) | Operators move slots explicitly; used by Redis Cluster |

## Common mistakes

- **Using a process-randomized hash.** Python's built-in `hash()` for strings changes between processes, and some language runtimes randomize hashing for security. Every client must compute identical positions; use a stable hash function.
- **Forgetting virtual nodes.** With a handful of servers at one position each, load is badly skewed and failures dump a whole server's keys onto one neighbor.
- **Thinking consistent hashing fixes hot keys.** It balances many keys. One key receiving 50,000 requests per second still lands on one server. Hot keys need replication of that key, local caching or key splitting.
- **Inconsistent membership views.** If clients disagree about which servers are in the ring, the same key is read and written on different servers. Membership needs a reliable source (a coordination service or a gossip protocol that converges) and clients must handle transitions.
- **Ignoring data movement for stateful stores.** For a cache, moved keys are just misses. For a database, moved keys must be streamed to the new owner while serving traffic, with reads and writes routed correctly during the handoff.

## Go deeper

**How many vnodes?** Load imbalance shrinks roughly with the inverse square root of the number of positions per node, so going from 1 to 100 vnodes helps enormously while going from 100 to 1,000 helps much less, at 10x the memory and slower membership changes. Some systems moved away from random vnode placement toward deliberate token allocation to get balance with fewer vnodes, because many vnodes per node also increase the number of distinct replica sets, which affects repair cost and the probability that some data loses all replicas when several nodes fail at once.

**Bounded loads.** Consistent hashing with bounded loads (from research at Google) caps each server at, say, 1.25x the average load: if a key's owner is full, the key spills to the next server clockwise. It keeps most of the stability of consistent hashing while preventing overload, and it has been adopted in load balancers such as HAProxy for sticky-ish routing to caches.

**Rendezvous hashing.** For each key, compute `score = hash(key, server)` for every server and pick the highest. Removing a server only affects keys for which it had the top score. It needs no ring and naturally supports choosing the top R servers for replication, but costs O(N) hashes per lookup, which is fine for tens of servers.

**Jump consistent hash.** A tiny algorithm (published by Google engineers) that maps a 64-bit key to one of N numbered buckets in expected O(log N) time with O(1) extra memory, with near-perfect balance. Its restriction is that buckets are numbered: you can only add or remove the highest-numbered bucket, so it suits shard counts that grow, not arbitrary node failures, unless you layer a mapping from bucket to node on top.

**Maglev hashing** builds a fixed-size lookup table per backend set, giving O(1) lookups and good balance, designed for software network load balancers where per-packet speed matters.

**Slots versus rings.** Redis Cluster hashes keys with CRC16 into 16,384 fixed slots and assigns slots to nodes. This is not a hash ring, but it achieves the same goal: resizing moves only the slots you reassign. Fixed slots make rebalancing explicit and observable, which many operators prefer. See [Sharding](/system-design/databases/sharding).

## Interview questions

**Q: Why not just use `hash(key) mod N`?**
Growing from N to N+1 remaps about N/(N+1) of keys, causing a mass cache miss or massive data migration. Consistent hashing moves about 1/N.

**Q: How does a key find its server on the ring?**
Hash the key to a position and take the first server position clockwise, wrapping around; implemented with binary search over sorted positions.

**Q: Why use virtual nodes?**
They even out arc sizes so load is balanced, spread a failed node's keys across many servers instead of one neighbor, and let stronger machines take proportionally more keys.

**Q: How do you replicate data with consistent hashing?**
Store each key on the next R distinct physical nodes clockwise, ideally in distinct availability zones.

**Q: Does consistent hashing solve hot keys?**
No. It balances key counts, not per-key traffic. Handle hot keys with replication, request coalescing, local caches or splitting the key.

**Q: When would you choose rendezvous or jump hashing instead?**
Rendezvous for small clusters needing simple top-R selection without a ring. Jump hash for numbered shards that only grow, where constant-space, statistically balanced mapping matters.

## Practice

- See where the ring fits in [Data Partitioning](/system-design/scalability-patterns/partitioning).
- Compare with database-level [Sharding](/system-design/databases/sharding).
- Review hash function basics in [Hash Maps](/dsa/hashing/hashmap) and practice on the [patterns](/patterns) page.

## Key takeaways

- Modulo hashing remaps almost everything when N changes; consistent hashing remaps about 1/N.
- Keys go to the first server clockwise on the ring.
- Virtual nodes are essential for balance and for spreading failover load.
- Replicate to the next R distinct physical nodes, across zones.
- Consistent hashing does not fix hot keys; that needs separate tactics.
