---
title: "Distributed Locking"
description: "Mutual exclusion across machines: leases, Redis locks, the Redlock debate, ZooKeeper and etcd, and why fencing tokens matter."
icon: "Lock"
category: "Advanced"
order: 4
difficulty: advanced
---

A distributed lock aims to ensure that only one process, among many on different machines, performs some action at a time: running a nightly job, processing a given order, or writing a shared file. Unlike a mutex inside one process, it must cope with crashed holders, network delays, paused processes and clocks that disagree. Interviewers ask about it to find out whether you know that a lock alone cannot guarantee safety, and what does.

## In plain English

A shared office has one meeting room and a sign-up sheet. You write your name and "until 3 p.m." and use the room. If you fall asleep in there past 3 p.m., the next person reasonably assumes you left and walks in. Now two people are in the room, and the sleeping one wakes up thinking they still have it.

The time limit is necessary: without it, someone who went home sick would block the room forever. But a time limit means a slow holder can outlive their booking without knowing it. The fix is for the room itself to check: each booking gets a number that only goes up, and the door only opens for the highest number it has seen. The sleeper's older number no longer works. That number is a **fencing token**.

## How it works

### Two very different reasons to lock

| Purpose | What happens if two processes both think they hold the lock | What you need |
| --- | --- | --- |
| **Efficiency** | Some duplicated work: an email sent twice, a report computed twice | A cheap, usually-correct lock is fine |
| **Correctness** | Corrupted data, double charges, lost updates | A lock *plus* protection at the resource (fencing, conditional writes) |

This distinction, popularized by Martin Kleppmann, decides everything else. Ask which one you have before choosing a tool.

### Leases

A distributed lock is almost always a **lease**: a lock with a time to live (TTL). If the holder crashes, the lease expires and someone else can proceed. The holder renews the lease periodically while it works. The danger is the case from the analogy: the holder is alive but paused (a long garbage-collection pause, a VM migration, swapping, a network stall) past its lease, and then resumes, believing it still holds the lock.

No lease-based lock can prevent that on its own, because the paused process cannot check anything while paused, and a check performed just before the pause proves nothing about the moment after it.

### Fencing tokens

The lock service returns a number that increases with every grant. The client sends that number with every write to the protected resource, and the resource rejects any write carrying a smaller number than one it has already accepted.

```text
 client-1: acquire, token 33 .. [GC pause 15 s] .. write(33) -> REJECTED
 lock svc:           lease expires at +10 s, grants token 34
 client-2:                     acquire, token 34, write(34) -> ok
 storage:                      max token seen = 34, so 33 < 34 fails
```

Fencing moves the final safety check to the one place that sees every write in order: the resource. It requires the resource to cooperate, for example a database conditional update that atomically records the token with the data (`UPDATE files SET data = ?, fence_token = ? WHERE id = ? AND fence_token <= ?`, binding the same token twice). Allow equality for multiple writes under one lease. Persist the maximum across failures. Expiry alone does not block an old write before the resource sees the newer token.

> [!WARNING]
> A lease-based lock gives you liveness (a crashed holder eventually releases), not safety. If two holders at once would corrupt data, the protected resource must reject stale holders.

### Implementations

**Single Redis instance.**

```text
SET lock:invoice-run <random-value> NX PX 30000
```

`NX` sets the key only if it does not exist; `PX 30000` expires it after 30 seconds; the random value identifies the holder. Release must delete the key only if it still holds your value, atomically, or you may delete a lock that expired and was granted to someone else:

```lua
-- KEYS[1] = lock key, ARGV[1] = the holder's random value
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end
```

Simple and fast. Weaknesses: if the Redis primary fails before replicating the key, a replica promoted in its place may not have it, and two clients can hold the lock. It also provides no fencing token by itself.

**Redlock.** Proposed by Redis's creator to avoid the single point of failure. The client tries to acquire the same key with the same random value on N independent Redis primaries (typically 5), using a short per-node timeout. It holds the lock if it acquired a majority (at least 3 of 5) and positive validity remains after acquisition time and drift allowance. Its remaining validity is roughly the TTL minus the time spent acquiring minus an allowance for clock drift. On failure, it releases on all nodes.

**ZooKeeper.** A client creates an **ephemeral sequential** node under a lock path, such as `/locks/job/lock-0000000042`. The lowest sequence number holds the lock. Each waiter watches only the node just before its own (the immediate predecessor), so a release wakes one waiter instead of all of them. Ephemeral nodes vanish when the client's session expires, which releases the lock if the client dies. The lock node's creation transaction ID (`czxid`) can fence grants when each node is created in a separate transaction. A node's data version can reset on recreation.

**etcd.** A client creates a **lease** with a TTL, keeps it alive with heartbeats, and writes a lock key attached to that lease. Waiters are ordered by the key's creation revision. etcd's revisions increase monotonically across the cluster, so the lock key's revision can serve as a fencing token.

**Your existing database.** A row lock (`SELECT ... FOR UPDATE`) inside a transaction, a PostgreSQL advisory lock, or a lease table updated with a conditional `UPDATE ... WHERE expires_at < now()`. If the protected data is in the same database, a transaction often makes a separate lock unnecessary.

## Worked example

### The failure that fencing prevents

A job writes a monthly invoice file to storage. Lock TTL is 10 seconds; the job renews every 3 seconds.

| Time | client-1 | client-2 | Lock service | Storage |
| --- | --- | --- | --- | --- |
| 0 s | Acquires lock, token 1 | | Lease to client-1 until 10 s | |
| 2 s | Begins long GC pause; cannot renew | | | |
| 10 s | (paused) | | Lease expires | |
| 11 s | (paused) | Acquires lock, token 2 | Lease to client-2 | |
| 12 s | (paused) | Writes invoice with token 2 | | Accepts; max token = 2 |
| 17 s | Wakes, believes it holds the lock, writes with token 1 | | | **Rejects**: 1 < 2 |

Without fencing, step 17 s silently overwrites client-2's correct invoice with client-1's stale one. Here is the logic as runnable code:

```python
class LockService:
    """Simulates successful grants only. Expiry is assumed between calls."""
    def __init__(self):
        self.token = 0
        self.holder = None

    def acquire(self, client):
        self.token += 1                  # never reused, never decreases
        self.holder = client
        return self.token

class Storage:
    """Rejects any write carrying a token older than one it has seen."""
    def __init__(self):
        self.max_token_seen = 0
        self.data = None

    def write(self, value, token):
        if token < self.max_token_seen:
            return f"REJECT {value!r} (token {token} < {self.max_token_seen})"
        self.max_token_seen = token
        self.data = value
        return f"ok     {value!r} (token {token})"

locks, store = LockService(), Storage()
t1 = locks.acquire("client-1")
print("client-1 token", t1, "- then pauses (GC) and its lease expires")
t2 = locks.acquire("client-2")
print("client-2 token", t2)
print(store.write("from client-2", t2))
print(store.write("from client-1", t1))  # client-1 wakes up, still thinks it holds the lock
print("final data:", store.data)
```

Output:

```text
client-1 token 1 - then pauses (GC) and its lease expires
client-2 token 2
ok     'from client-2' (token 2)
REJECT 'from client-1' (token 1 < 2)
final data: from client-2
```

### Redlock validity arithmetic

TTL = 10,000 ms. Acquiring on 3 of 5 nodes took 120 ms. Common Redlock implementations allow for clock drift as 1% of the TTL plus 2 ms:

```text
drift allowance = 10,000 x 0.01 + 2 = 102 ms
validity        = 10,000 - 120 - 102 = 9,778 ms
```

The client should finish its work, or renew, well within 9.8 seconds. Note what this calculation cannot account for: a pause or delay that happens *after* the client computed its validity.

## Design: choosing a lock

| Need | Reasonable choice |
| --- | --- |
| Avoid duplicate cron runs; a rare duplicate is harmless | Single Redis `SET NX PX` with safe release, or a database lease row |
| Leader election for a service | etcd or ZooKeeper (or the coordination built into your platform) |
| Protect writes whose corruption is unacceptable | Consensus-backed lock with fencing tokens checked by the resource, or a conditional write that needs no lock |
| Serialize updates to one row | A database transaction or optimistic concurrency (version column), not an external lock |

Often the best lock is no lock. **Optimistic concurrency** (read a version, then `UPDATE ... SET version = version + 1 WHERE id = ? AND version = ?`, retrying if zero rows changed) gives correctness without leases. **Partitioning work** so each key has exactly one consumer (as Kafka assigns partitions within a consumer group) reduces contention. During rebalancing, fence old workers or deduplicate their effects. **Idempotent operations** make duplicates harmless.

## Trade-offs

| Option | Speed | Safety under pauses and failover | Operational cost |
| --- | --- | --- | --- |
| Single Redis | Very fast | Unsafe on failover; no fencing | Low if Redis already exists |
| Redlock | Fast | Depends on timing assumptions; no built-in fencing; debated | 5 independent Redis nodes |
| ZooKeeper or etcd | Slower (consensus writes) | Linearizable; tokens available for fencing | A consensus cluster to run |
| Database lock or lease | Moderate | As strong as the database; easy to combine with the protected write | Load on the primary |
| Lock-free (CAS, versions, partitioning) | Fast | Strong, if the resource supports it | Design effort |

## Common mistakes

- **Releasing with a plain `DEL`.** If your lease expired and someone else acquired the lock, you delete *their* lock. Compare the holder value and delete atomically.
- **Treating TTL expiry as proof the holder is gone.** It only proves the holder did not renew. It may still be running. Use fencing for correctness.
- **Setting the TTL by guesswork.** Too short and healthy holders lose the lock mid-task; too long and crashes block progress for minutes. Renew in a background heartbeat, and make work stop when renewal fails.
- **Using a lock where a transaction or conditional write would do.** External locks add a dependency and failure modes. If the data lives in one database, let the database enforce exclusivity.
- **Thundering herd on release.** Every waiter polling or watching the holder's key wakes at once. Queue waiters (as ZooKeeper's predecessor watches do) or add jittered backoff.

## Go deeper

**The Redlock debate, stated fairly.** In 2016, Martin Kleppmann argued that Redlock is unsuitable for correctness: its safety depends on timing assumptions (bounded network delay, bounded process pauses, bounded clock error), any of which real systems can violate, for example through a long GC pause or a clock jump on one Redis node causing a key to expire early; and it does not produce fencing tokens. His conclusion: for efficiency, a single Redis instance is simpler and sufficient; for correctness, use a consensus system with fencing. Salvatore Sanfilippo (antirez), Redis's creator, responded that Redlock requires only bounded clock *drift* rates rather than synchronized clocks, that operators can avoid clock jumps (by slewing clocks rather than stepping them), that the client checks elapsed time after acquiring to handle delays during acquisition, and that unique random values can support resource-side compare-and-set protocols. Random values establish identity but do not order grants. The practical distinction is that a lease-based lock cannot by itself protect against a holder pausing after it acquired the lock; correctness ultimately needs help from the resource; and the assumptions must be stated. In interviews, presenting both positions, then choosing based on efficiency versus correctness, is the strong answer.

**Leader election is a lock.** Electing a leader is acquiring a lock named "leader". The same pause problem applies: a deposed leader may keep acting. Consensus protocols handle this with terms or epochs (Raft's term number is a fencing token), and storage or followers reject messages from old terms.

**Clock behavior matters.** Lease expiry on the server uses its local clock; the client's view of its remaining lease uses its own. Use monotonic clocks for measuring durations, assume some drift, and give the client a safety margin (stop work before the server-side expiry).

**ZooKeeper session semantics.** A client partitioned from the ensemble cannot know immediately whether its session has expired. Libraries surface a "suspended" or "disconnected" state; correct clients treat that as "assume I may have lost the lock" and stop protected work until they confirm ownership after reconnecting or acquire a new lease.

**Fencing needs a resource that can check.** Object stores and many APIs cannot compare tokens. Options: store data under a key that includes the token and have readers choose the highest; route writes through a service that checks; or use the resource's own conditional-write feature (compare-and-set, ETags with `If-Match`).

## Interview questions

**Q: Why not just use a lock with a timeout?**
A holder can pause past its timeout and resume, believing it still holds the lock, while another client has acquired it. Timeouts provide liveness, not safety. Add fencing tokens checked by the resource.

**Q: What is a fencing token?**
A monotonically increasing number issued with each lock grant and sent with every write; the resource rejects writes with tokens lower than the highest it has seen.

**Q: How do you safely release a Redis lock?**
Store a unique random value on acquire and release with an atomic compare-and-delete (a Lua script), so you never delete someone else's lock.

**Q: Summarize the Redlock debate.**
Kleppmann: Redlock relies on timing assumptions that real systems violate and lacks fencing, so it is unsafe for correctness and unnecessary for efficiency. Antirez: the assumptions are about bounded drift and are reasonable in practice, and unique values can support conditional writes. They do not order grants. Protect writes at the resource against paused clients.

**Q: How does a ZooKeeper lock avoid the herd effect?**
Each waiter creates an ephemeral sequential node and watches only its immediate predecessor, so a release notifies exactly one waiter.

**Q: When would you avoid a distributed lock entirely?**
When the resource supports conditional writes or transactions, when work can be partitioned so each key has one owner, or when the operation is idempotent so duplicates are harmless.

## Practice

- Review why timing breaks assumptions in [Distributed Systems Basics](/system-design/advanced/distributed-systems-basics).
- See how majority-based systems behave in [CAP Theorem](/system-design/advanced/cap-theorem).
- Find the race condition in lock-handling code on the [debug](/debug) page.

## Key takeaways

- Decide first: is the lock for efficiency or for correctness?
- Distributed locks are leases; a paused holder can outlive its lease.
- Fencing tokens, checked by the resource, are what make correctness possible.
- Release Redis locks with compare-and-delete; never with a blind `DEL`.
- Prefer transactions, conditional writes, partitioning or idempotency when they fit.
