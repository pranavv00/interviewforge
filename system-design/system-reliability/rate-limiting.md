---
title: "Rate Limiting"
description: "Cap how fast clients can call you: token bucket, leaky bucket, fixed and sliding windows, distributed limits in Redis, and 429s."
difficulty: intermediate
---

Rate limiting caps how many requests a client may make in a period, and rejects or delays the rest. It protects services from abuse, runaway scripts and noisy tenants, and it keeps costs predictable. "Design a rate limiter" is one of the most common system design questions, because it combines algorithms, distributed state, latency budgets and failure handling in a small problem.

## In plain English

A grocery store has a free cheese sample stand. If one person eats the whole block, nobody else gets any. So the stand has a rule: one sample per person every few minutes. That rule is a rate limit.

There are different ways to enforce it. The stand could hand each person five tickets that refill one per minute (a **token bucket**, which allows a small burst). Or it could let samples leave the counter at a steady pace no matter how big the crowd is (a **leaky bucket**). Or it could count samples per person per clock-minute (a **fixed window**). Each rule feels slightly different to customers, and that is what the algorithms are about.

## How it works

### Who is being limited

You need a **key** that identifies the client:

| Key | Good for | Weakness |
| --- | --- | --- |
| User ID | Logged-in traffic | Useless before login |
| API key or tenant ID | Public APIs, B2B quotas | Shared keys hide which caller misbehaves |
| IP address | Anonymous traffic, login endpoints | Many users share an IP behind carrier NAT or corporate proxies; attackers rotate IPs |
| Composite (user + endpoint) | Expensive endpoints like search or password reset | More keys to store |

### The algorithms

**Token bucket.** A bucket holds up to `capacity` tokens and gains `rate` tokens per second. Each request spends a token; with less than one full token, it is rejected. It allows bursts up to `capacity`, while the long-run average cannot exceed `rate`. You only store two numbers per key: the token count and the last refill time.

**Leaky bucket.** Requests join a queue that drains at a constant rate; if the queue is full, new requests are dropped. While the queue is nonempty, departures are paced, which suits protecting a fixed-capacity backend, but bursts wait in the queue, adding latency. (Used as a meter rather than a queue, the leaky bucket is mathematically equivalent to a token bucket.)

**Fixed window counter.** Count requests per key per window, such as per calendar minute, and reject above the limit. Cheap, but bursty at window boundaries: with a limit of 100 per minute, a client can send 100 at 12:00:59 and 100 more at 12:01:00, which is 200 requests in about one second.

**Sliding window log.** Discard expired entries, count accepted requests in the trailing window and append a timestamp only when admitting a request. Exact, but memory grows with the limit: a limit of 1,000 per hour stores up to 1,000 timestamps per key.

**Sliding window counter.** Keep the counts for the current and previous fixed windows and weight the previous one by how much of it still overlaps the sliding window:

```text
estimate = current_count
         + previous_count x (1 - elapsed_in_current / window)
```

Nearly as smooth as the log, at the memory cost of a fixed window. It assumes requests in the previous window were evenly spread, so it is an approximation.

| Algorithm | Memory per key | Bursts | Accuracy |
| --- | --- | --- | --- |
| Token bucket | 2 numbers | Allowed up to capacity | Exact for its model |
| Leaky bucket (queue) | Queue of pending requests | Smoothed, adds latency | Exact |
| Fixed window | 1 counter | Up to 2x at boundaries | Coarse |
| Sliding window log | One entry per accepted request | None beyond limit | Exact |
| Sliding window counter | 2 counters | Can overshoot the rolling limit | Approximate |

> [!TIP]
> In a "design a rate limiter" interview, state the key, the algorithm, where state lives, and the fail-open or fail-closed choice within the first five minutes. Those four decisions frame everything else.

### What the client sees

Reject with **HTTP 429 Too Many Requests** and a `Retry-After` header (seconds to wait, or a date). Many APIs also return headers describing the limit, remaining requests and reset time, so well-behaved clients can slow down before being rejected; there is an IETF standardization effort for these headers, but the commonly used `X-RateLimit-*` names are conventions, not a standard.

## Worked example

### Token bucket trace

Capacity 5, refill 1 token per second, bucket starts full. Six requests arrive at once, then more trickle in.

| Time | Tokens before (after refill) | Decision | Tokens after |
| --- | --- | --- | --- |
| 0.0 s (x5) | 5, 4, 3, 2, 1 | allow each | 0 |
| 0.0 s (6th) | 0 | deny | 0 |
| 0.5 s | 0 + 0.5 x 1 = 0.5 | deny (needs 1) | 0.5 |
| 1.0 s | 0.5 + 0.5 = 1.0 | allow | 0 |
| 3.0 s | 0 + 2 x 1 = 2 | allow | 1 |
| 3.0 s | 1 | allow | 0 |
| 3.0 s | 0 | deny | 0 |

The burst of 5 went through immediately, then the client was held to 1 per second on average.

### Sliding window counter

Limit 100 per minute. The previous minute had 80 requests; 15 seconds into the current minute there have been 30.

```text
estimate = 30 + 80 x (1 - 15/60) = 30 + 80 x 0.75 = 30 + 60 = 90
```

90 + 1 is below 100, so the request is allowed and the current count becomes 31.

### Sizing a distributed limiter

An API gateway handles 50,000 requests per second across 20 instances, with 2 million active API keys.

- **Redis operations:** one atomic check per request means 50,000 operations per second. A script can cost more than a simple increment. Shard keys across 3 primaries (about 16,700 operations per second each) and benchmark.
- **Memory with token buckets:** assume about 100 bytes per key including key name and data-structure overhead. 2,000,000 x 100 B = 200 MB. Trivial.
- **Memory with sliding logs** at a limit of 1,000 per hour, as a worst-case allocation if every key reached its limit: 2,000,000 x 1,000 entries = 2 billion entries. At an assumed 50 bytes per entry, that is 100 GB. At a sustained 50,000/s, only 50,000 x 3,600 = 180 million entries (9 GB at 50 bytes each) could arrive in an hour. This is why logs are rarely used for high limits.
- **Latency:** a same-zone Redis round trip is typically well under a millisecond to a millisecond or so, which fits inside a gateway's budget.

## Design: code and architecture

### Token bucket in Python

```python
class TokenBucket:
    def __init__(self, capacity, refill_per_sec, now):
        self.capacity = capacity
        self.rate = refill_per_sec
        self.tokens = capacity          # start full
        self.last = now

    def allow(self, now, cost=1):
        elapsed = now - self.last
        self.tokens = min(self.capacity, self.tokens + elapsed * self.rate)
        self.last = now
        if self.tokens >= cost:
            self.tokens -= cost
            return True
        return False

bucket = TokenBucket(capacity=5, refill_per_sec=1, now=0.0)
arrivals = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.5, 1.0, 3.0, 3.0, 3.0]
for t in arrivals:
    ok = bucket.allow(t)
    print(f"t={t:3.1f}s  {'allow' if ok else 'deny '}  tokens left={bucket.tokens:.1f}")
```

Output:

```text
t=0.0s  allow  tokens left=4.0
t=0.0s  allow  tokens left=3.0
t=0.0s  allow  tokens left=2.0
t=0.0s  allow  tokens left=1.0
t=0.0s  allow  tokens left=0.0
t=0.0s  deny   tokens left=0.0
t=0.5s  deny   tokens left=0.5
t=1.0s  allow  tokens left=0.0
t=3.0s  allow  tokens left=1.0
t=3.0s  allow  tokens left=0.0
t=3.0s  deny   tokens left=0.0
```

Use a monotonic clock and positive request costs. The bucket refills lazily: instead of a timer adding tokens, each call computes how many tokens accrued since the last call. That is what makes it cheap to store millions of buckets.

### Making it atomic in Redis

With 20 gateway instances, the counter must be shared, and read-modify-write must be atomic, or two instances can both read "99" and both allow request 100. A Lua script runs atomically on the Redis server. This one implements a fixed window:

```lua
-- KEYS[1] = "rl:{api_key}:{window_start}"
-- ARGV[1] = window length in ms, ARGV[2] = limit
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
if current > tonumber(ARGV[2]) then
  return 0
end
return 1
```

Doing `INCR` and then `EXPIRE` as two separate client commands has a bug: if the client dies between them, the old key never expires, leaking memory. The next window uses a different key, so the limit resets anyway. The script avoids it.

### Where to place the limiter

```text
 client --> CDN/WAF --> API gateway --> services --> database
            (IP-level   (per key,       (per-tenant,
             flood       per route,      per-operation
             limits)     via Redis)      concurrency caps)
```

Coarse limits at the edge stop floods cheaply; precise per-key limits live at the gateway; services add limits for expensive operations. See [API Gateway](/system-design/core-components/api-gateway).

## Trade-offs

| Decision | Option A | Option B |
| --- | --- | --- |
| Algorithm | Token bucket: allows bursts, tiny state | Sliding window: smoother, more state or approximation |
| State | Central Redis: accurate global limit, a network hop | Local per-instance: no hop, limit is approximate (N instances x local limit) |
| Redis down | Fail open: availability preserved, protection lost | Fail closed: protection kept, outage for everyone |
| Over-limit action | Reject with 429: simple, fast | Queue or delay: smoother for clients, holds resources |
| Granularity | Per user: fair | Per IP: works anonymously, collateral damage behind NAT |

## Common mistakes

- **Non-atomic counters.** Reading, comparing and writing in separate round trips lets concurrent requests overshoot the limit. Use atomic increments or a server-side script.
- **Forgetting the boundary burst** of fixed windows. If a backend truly cannot take 2x the limit in a second, use a token bucket with a suitably small burst capacity or an exact sliding log.
- **Rate limiting only by IP.** Thousands of mobile users can share one carrier IP, and attackers rotate through many IPs. Combine IP limits with authenticated keys.
- **Failing closed by accident.** If the limiter's Redis times out and the code treats that as "deny", a cache outage becomes a full outage. Decide the failure mode deliberately; most public APIs fail open with a local fallback limit.
- **No `Retry-After`.** Clients then guess, often by retrying immediately, which increases load. Tell them when to come back.
- **Using rate limits as capacity protection alone.** A per-user limit of 100 per second does not protect you when 10,000 users all arrive at once. You also need global concurrency limits and load shedding.

## Go deeper

**Local plus global.** At very high request rates, a Redis call per request is expensive. A common hybrid gives each instance a local token bucket for a share of the limit and periodically synchronizes counts with the central store. Overshoot depends on outstanding local allowances and bursts across all instances. Allocating disjoint shares of both rate and burst can enforce a strict aggregate bound but strand unused quota.

**GCRA.** The Generic Cell Rate Algorithm, from ATM networking, implements a leaky-bucket-as-meter using a single stored value per key: the theoretical arrival time of the next allowed request. It is equivalent to a token bucket in behavior and is popular in Redis-based limiters because the state is one timestamp.

**Rate limits versus concurrency limits.** Rate limits cap requests per second; concurrency limits cap requests in flight. A client making 10 requests per second that each take 30 seconds holds 300 slots (by Little's Law, 10 x 30). For expensive operations, concurrency limits protect resources better. Adaptive concurrency limiters raise and lower the limit based on observed latency, similar to TCP congestion control.

**Multi-region.** A global limit across regions requires cross-region coordination, which is slow. Usually each region enforces a share, or limits are approximate and reconciled asynchronously. Be explicit that a "100 per minute" limit may briefly allow a bit more.

**Fairness and priority.** In multi-tenant systems, rate limiting is one tool for fairness alongside weighted fair queuing and per-tenant quotas. Staff engineers distinguish abuse protection (hard limits), fairness (share capacity among tenants) and overload protection (shed low-priority traffic first, keep health checks and payments flowing).

## Interview questions

**Q: Compare token bucket and leaky bucket.**
Token bucket allows bursts up to capacity while bounding the average rate, and rejects excess immediately. Leaky bucket as a queue releases requests at a constant rate, smoothing output but adding queuing delay.

**Q: What is wrong with a fixed window counter?**
Bursts at window boundaries: up to twice the limit in a short span straddling two windows.

**Q: How do you rate limit across 20 servers?**
Store counters in a shared store like Redis and update them atomically with a Lua script or atomic increment, keyed by client and window. Shard by key for throughput; decide whether to fail open or closed.

**Q: Which status code and headers do you return?**
429 Too Many Requests with `Retry-After`, plus headers advertising the limit and remaining quota so clients can self-throttle.

**Q: What happens if Redis goes down?**
You choose: fail open (allow traffic, possibly with a conservative local limit) to keep availability, or fail closed for sensitive endpoints like login where abuse is costlier than downtime.

**Q: How would you limit login attempts?**
Per account and per IP with low limits and increasing lockout periods, sliding windows to avoid boundary bursts, and care not to let attackers lock out real users by spamming their username.

## Practice

- See where limits are enforced in [API Gateway](/system-design/core-components/api-gateway).
- Learn how clients should react in [Retries and Exponential Backoff](/system-design/system-reliability/retries-backoff).
- Rehearse "design a rate limiter" in a [mock interview](/mock).

## Key takeaways

- Choose the key (user, API key, IP) and the algorithm deliberately.
- Token bucket is the usual default: bursts up to capacity, bounded average rate, tiny state.
- Shared counters need atomic updates. Disjoint local quotas trade utilization for fewer network calls.
- Return 429 with `Retry-After`, and choose fail-open or fail-closed on purpose.
- Rate limits complement, but do not replace, concurrency limits and load shedding.
