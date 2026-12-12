---
title: "Retries and Exponential Backoff"
description: "Retry transient failures safely: which errors to retry, exponential backoff with jitter, idempotency keys and retry budgets."
difficulty: intermediate
---

Networks drop packets, servers restart and dependencies briefly overload, so many failures disappear if you simply try again. But naive retries are one of the most common causes of large outages, because thousands of clients retrying at once can flatten a service that was only briefly struggling. Interviewers want to hear the full recipe: retry only what is safe, back off exponentially, add jitter, cap attempts and budget retries.

## In plain English

You call a friend and get a busy signal. You try again a moment later and get through. That is a retry, and it works because the problem was temporary.

Now imagine the phone network itself is overloaded, and everyone in the city redials every second. The redials are the overload. The polite rule is: wait 1 second, then 2, then 4, then 8, giving the network time to recover. That is **exponential backoff**.

There is one more twist. If everybody follows the same rule and they all got the busy signal at the same moment, they all redial at 1 second, then at 3 seconds (1 + 2), in synchronized waves. So each person adds a random wait: one redials after 0.6 seconds, another after 0.9. That randomness is **jitter**, and it spreads the load out.

## How it works

### Step 1: decide whether to retry at all

Retry only **transient** failures, ones likely to succeed on a later attempt:

| Retry (usually) | Do not retry |
| --- | --- |
| Connection refused or reset, DNS hiccup | 400 Bad Request: the request is wrong and will stay wrong |
| Timeouts, if the operation is idempotent | 401 Unauthorized, 403 Forbidden: credentials will not fix themselves |
| 503 Service Unavailable, 502 Bad Gateway, 504 Gateway Timeout | 404 Not Found, 422 Unprocessable |
| 429 Too Many Requests, after honoring `Retry-After` | 409 Conflict, unless you re-read state first |

A 500 is ambiguous: it may be a transient fault or a bug that will fail forever. Retry only if safe and likely transient, with a small attempt budget.

### Step 2: make sure a retry is safe

An operation is **idempotent** if doing it twice has the same effect as doing it once. `GET`, `PUT` (set to a value) and `DELETE` are idempotent by HTTP semantics; `POST` usually is not.

Timeouts are the dangerous case: a timeout means you do not know whether the server did the work. Retrying "charge 50 dollars" after a timeout might charge twice. The fix is an **idempotency key**: the client generates a unique ID for the logical operation and sends it with every attempt. The server stores the key with the result and, on a repeat, returns the stored result instead of doing the work again. Many payment APIs accept exactly this, typically as an `Idempotency-Key` header.

> [!WARNING]
> A timeout is not a failure; it is an unknown outcome. Never retry a non-idempotent write after a timeout unless the server enforces idempotency for the same key.

### Step 3: back off exponentially, with a cap

```text
window(n) = min(cap, base x 2^n)        n = 0, 1, 2, ...
```

With `base = 100 ms` and `cap = 10 s`, the windows are 100 ms, 200 ms, 400 ms, 800 ms, 1.6 s, 3.2 s, 6.4 s, then 10 s forever. The cap stops waits from growing absurdly long.

### Step 4: add jitter

The no-jitter baseline and three jitter variants, as analyzed in a widely cited AWS Architecture Blog post on backoff and jitter:

| Variant | Sleep before retry n | Character |
| --- | --- | --- |
| No jitter | `window(n)` | Synchronized waves; avoid |
| Full jitter | `random(0, window(n))` | Best spreading; sometimes retries almost immediately |
| Equal jitter | `window(n)/2 + random(0, window(n)/2)` | Guarantees at least half the window |
| Decorrelated jitter | `min(cap, random(base, previous_sleep x 3))` | Each sleep depends on the last; spreads well |

Full jitter is a good default: in that analysis full and equal jitter used similar numbers of calls, while decorrelated jitter used more.

### Step 5: bound everything

- **Max attempts:** typically 3 to 5 total, then fail.
- **Overall deadline:** stop retrying when the caller's deadline would be exceeded. A retry that finishes after the user gave up is pure waste.
- **Retry budget:** cap retries as a fraction of normal traffic (for example, at most 10% extra), so retries cannot multiply load during an outage.

## Worked example

A cache cluster restarts and 10,000 clients see an error at the same instant, t=0. Each uses base 100 ms, cap 10 s.

**No jitter.** Every client retries at exactly 100 ms, then 300 ms (100 + 200), then 700 ms (+400), then 1,500 ms (+800).

| Wave | Time | Requests arriving in ~1 ms |
| --- | --- | --- |
| 1 | 100 ms | 10,000 |
| 2 | 300 ms | 10,000 (if all failed again) |
| 3 | 700 ms | 10,000 |

If the cluster can absorb only about 2,000 requests in any 1 ms burst, the first wave overloads it. If overload causes the entire batch to fail, equally large waves repeat until recovery or the attempt limit.

**Full jitter.** Retry 1 is spread uniformly across [0, 100 ms):

```text
average arrival rate = 10,000 requests / 100 ms = 100 requests per ms
```

Retry 2 (for those that failed) adds a random wait from a 200 ms window, so it averages at most about 10,000 / 200 = 50 requests per ms. Retry 3 uses a 400 ms window: about 25 per ms or fewer. These are expected rates per wave. Waves can overlap and actual millisecond peaks can exceed 100. With independent jitter, the first three waves together contribute at most 100 + 50 + 25 = 175 expected arrivals in any given millisecond.

Now add **retry amplification**. A request passes through three layers (gateway, API, data service), and each layer makes up to 3 attempts. If the database is down, the worst case at the bottom is:

```text
3 x 3 x 3 = 27 database calls per user request
```

That is why you retry at one layer (usually the one closest to the failure, or the edge, but not every layer) and propagate a deadline down the chain.

## Design: retry with full jitter

```python
import random
import time

class TransientError(Exception):
    """Errors worth retrying: timeouts, 503, connection reset."""

class PermanentError(Exception):
    """Errors not worth retrying: 400, 401, 403, 404."""

def retry_with_full_jitter(fn, max_attempts=5, base=0.1, cap=10.0,
                           sleep=time.sleep, rng=random.random):
    for attempt in range(max_attempts):
        try:
            return fn()
        except PermanentError:
            raise                                  # retrying cannot help
        except TransientError:
            if attempt == max_attempts - 1:
                raise                              # out of attempts
            window = min(cap, base * 2 ** attempt)
            delay = rng() * window                 # uniform in [0, window)
            sleep(delay)

# ---- demo: a dependency that fails 3 times, then recovers ----
calls = {"n": 0}
def flaky_lookup():
    calls["n"] += 1
    if calls["n"] <= 3:
        raise TransientError("503 Service Unavailable")
    return "ok"

slept = []
random.seed(7)
result = retry_with_full_jitter(flaky_lookup, sleep=slept.append)
print("result:", result, "after", calls["n"], "calls")
for i, d in enumerate(slept):
    window = min(10.0, 0.1 * 2 ** i)
    print(f"retry {i + 1}: window {window:.1f}s, slept {d:.3f}s")
```

Output:

```text
result: ok after 4 calls
retry 1: window 0.1s, slept 0.032s
retry 2: window 0.2s, slept 0.030s
retry 3: window 0.4s, slept 0.260s
```

The `sleep` and `rng` parameters are injected so the demo runs instantly and deterministically; in production you use the defaults. Notice that retry 2 slept less than retry 1. That is expected with full jitter: only the window grows, and the actual delay is random inside it. A production version would also check an overall deadline before sleeping, honor a server's `Retry-After` header when present, and log each attempt.

## Trade-offs

| Choice | Benefit | Cost |
| --- | --- | --- |
| More attempts | Survives longer blips | Longer worst-case latency, more load during outages |
| Larger base delay | Gentler on the dependency | Slower recovery for users after short blips |
| Full jitter | Best load spreading | Occasional near-zero waits |
| Retrying at every layer | Each hop is resilient alone | Multiplicative amplification |
| Client-side retries only | Simple | Users on bad networks generate repeated load |
| Idempotency keys | Safe retries for writes | Server must store keys and results, with a retention period |

## Common mistakes

- **Retrying non-idempotent writes without a key.** A timeout on "create order" followed by a retry creates two orders. Use idempotency keys or a natural unique constraint.
- **Retrying 4xx errors.** A 400 or 403 will fail the same way every time; retrying only adds load and latency. Classify errors before retrying.
- **Backoff without jitter.** Synchronized clients produce waves that repeatedly knock over a recovering service. Always randomize.
- **Retries at every layer.** Three layers of three attempts produce 27x amplification. Retry at one layer and propagate deadlines.
- **No overall deadline.** Five attempts with growing waits can exceed the user's patience; the eventual success arrives after the client disconnected. Check remaining time before each retry.
- **Ignoring `Retry-After`.** When a server returns 429 or 503 with `Retry-After`, it suggests how long to wait, without guaranteeing capacity. Wait at least that long or stop if the deadline is too close.

## Go deeper

**Retries and overload are a feedback loop.** When a service is overloaded, its latency rises, client timeouts fire, clients retry, and offered load rises further. This metastable failure can persist even after the original trigger disappears, because the retries alone keep the system overloaded. Breaking the loop requires shedding load at the server, retry budgets at clients, and circuit breakers. See [Circuit Breaker](/system-design/system-reliability/circuit-breaker).

**Token-bucket retry budgets.** A clean implementation: each successful request adds a fraction of a token (say 0.1) to a bucket; each retry spends one token. When the bucket is empty, retries stop. In steady state this permits roughly 10% retries, and during a full outage it automatically shuts retries off.

**Hedged requests.** For latency-sensitive reads, send a second copy of a request to another replica if the first has not returned by, say, the 95th-percentile latency, and use whichever answers first. This cuts tail latency for about 5% extra load. It is only safe for idempotent reads, and it needs its own budget.

**Deadline propagation.** gRPC can propagate a deadline by sending the remaining timeout, accounting for elapsed time and avoiding dependence on synchronized clocks. Downstream services skip work whose deadline has passed and never retry beyond it. This is the cleanest fix for amplification across layers.

**Idempotency key design.** Store the key, a hash of the request body (to reject the same key with a different payload), the status (in progress or completed) and the response. Concurrent duplicates must be serialized, typically by inserting the key with a unique constraint before doing the work; the loser waits or gets a 409. Commit the effect and result atomically, or propagate the key to external providers and reconcile uncertain outcomes. Keys need a retention window, commonly hours to days, after which a repeat is treated as new.

## Interview questions

**Q: Which errors should you retry?**
Transient ones: connection errors, 502, 503, 504, timeouts on idempotent operations, and 429 after honoring `Retry-After`. Not 400, 401, 403, 404 or 422.

**Q: Why exponential backoff instead of a fixed delay?**
It reduces load geometrically while the dependency is struggling, so short blips recover fast and long outages are not hammered. A cap bounds the wait.

**Q: Why add jitter?**
Clients that failed together retry together. Jitter randomizes delays so retries spread over time instead of arriving in synchronized waves that re-overload the service.

**Q: How do you safely retry a payment after a timeout?**
Send the same idempotency key with each attempt. The server records the key with the outcome and returns the stored outcome for repeats.

**Q: Three services each make up to 3 attempts. What can happen during an outage?**
Retries multiply: 3^3 = 27 calls at the bottom per user request. Three *retries* plus the initial attempt at each layer would mean 4^3 = 64. Retry at a single layer, propagate deadlines and use retry budgets.

**Q: What is a retry storm and how do you stop it?**
A flood of retries that keeps a dependency overloaded. Stop it with jitter, capped attempts, retry budgets, circuit breakers and server-side load shedding.

## Practice

- Combine with [Circuit Breaker](/system-design/system-reliability/circuit-breaker) to stop retry storms.
- Learn how servers push back in [Rate Limiting](/system-design/system-reliability/rate-limiting).
- Diagnose a retry storm on the [debug](/debug) page.

## Key takeaways

- Retry only transient failures, and only operations that are idempotent or protected by an idempotency key.
- Exponential backoff with a cap, plus jitter, is the baseline.
- Bound attempts, respect deadlines and `Retry-After`, and budget retries.
- Retrying at many layers multiplies load; pick one layer.
- Retries, breakers and load shedding work as a system.
