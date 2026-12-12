---
title: "Circuit Breaker Pattern"
description: "Stop calling a failing dependency, fail fast, and probe for recovery: the closed, open and half-open state machine explained."
difficulty: intermediate
---

A circuit breaker wraps calls to a remote dependency and, once failures cross a threshold, stops making those calls for a while and fails immediately instead. It exists to stop one slow or broken service from dragging down everything that calls it, and interviewers expect you to reach for it whenever a design has synchronous calls between services.

## In plain English

Your house has an electrical panel. If a faulty hair dryer shorts out, the breaker for that room trips and cuts power to it, so the wiring does not overheat and the rest of the house keeps its lights on. Later, you flip the switch back to see if the problem is fixed.

A software circuit breaker does the same for network calls. When the payment service keeps timing out, the breaker trips. For the next several seconds, calls to payments fail instantly with a clear error instead of each one waiting for a timeout. Then the breaker lets a test call through. If it works, normal traffic resumes.

Failing fast sounds bad, but it is kinder than failing slowly. A user who gets "payments are temporarily unavailable, your cart is saved" in 50 ms is better off than one staring at a spinner for 30 seconds, and the servers are better off too.

## How it works

### The three states

```text
            failure threshold crossed
   +--------+ -------------------------> +--------+
   | CLOSED |                            |  OPEN  |
   +--------+ <---+                +---> +--------+
                  |                |         |
          trials  |                | a trial | wait duration
          succeed |                | fails   | elapses
                  |  +-----------+ |         |
                  +--| HALF-OPEN |-+         |
                     +-----------+ <---------+
```

| State | Behavior | Leaves when |
| --- | --- | --- |
| Closed | Calls pass through. The breaker records outcomes. | Failures cross the threshold: go to Open |
| Open | Calls are rejected immediately without touching the dependency. A fallback may run. | The wait duration elapses: go to Half-open |
| Half-open | A limited number of trial calls pass through; other calls are still rejected. | Trials succeed: Closed. A trial fails: back to Open, timer restarts |

> [!NOTE]
> The breaker does not make the dependency healthier on its own; it buys time. The real wins are threads that stay free for other work and a dependency that is not hammered while it recovers.

### What counts as failure

A breaker is only as good as its failure definition:

- **Count:** timeouts, connection errors and server errors (HTTP 5xx). Calls slower than a threshold can also count as failures ("slow call rate"), because a dependency that answers in 9 seconds is effectively down.
- **Do not count:** client errors such as 400 or 404. Those mean the caller sent something wrong, not that the dependency is sick. Counting them lets one bad client trip the breaker for everyone.

### Threshold styles

- **Consecutive failures:** trip after N failures in a row. Simple, but noisy at high volume.
- **Failure rate over a window:** trip when, say, 50% of the last 100 calls (count-based window) or the last 10 seconds of calls (time-based window) failed, **and** at least a minimum number of calls were made. The minimum prevents tripping on 1 failure out of 1 call at 3 a.m.

## Worked example

The order service calls the payment service. Order runs 200 worker threads and receives 100 payment-bound requests per second. Normally a payment call takes 100 ms. The client timeout on that call is 2 seconds.

**Without a breaker, payments starts hanging.** Each order request now holds a thread for the full 2-second timeout. By Little's Law (requests in flight = arrival rate x time held):

```text
threads busy = 100 req/s x 2 s = 200 threads
```

That is all 200 threads. Requests that do not even need payments (browsing order history) now queue behind them. The order service is down too, even though its own code is fine. This is a **cascading failure**.

**With a breaker** (trip at 50% failures in the last 20 completed calls, minimum 20, 30-second wait. Assume a full window of successes at t=0):

| Time | Event | Breaker state | Order threads busy |
| --- | --- | --- | --- |
| t=0 s | Payments starts hanging | Closed | climbing |
| t~2.1 s | Ten timeouts in about 0.1 s replace ten successes, reaching 50% | Open | about 200 at peak, then draining |
| t~2.1-32.1 s | Payment calls rejected in under 1 ms; checkout shows "try again shortly"; history pages work | Open | under 100 x 0.001 = 0.1 on average for new rejections, plus in-flight calls draining until about 4.1 s |
| t~32.1 s | Wait elapsed; a few trial calls go through | Half-open | small |
| t~34.1 s | After 2 s, trials time out | Open again (timer restarts) | small |
| t~64.2 s | After another 30 s, trials succeed in 100 ms | Closed | back to normal |

The breaker turned a total outage of the order service into a partial outage of checkout only. It also stopped sending 100 requests per second at a struggling payment service, which gives it room to recover.

## Design: the state machine in code

This is a minimal single-threaded breaker using consecutive failures. The demo assumes every exception signals dependency failure. The clock is injectable so the demo is deterministic.

```python
import time

class CircuitOpenError(Exception):
    pass

class CircuitBreaker:
    def __init__(self, failure_threshold=3, reset_timeout=5.0,
                 clock=time.monotonic):
        self.failure_threshold = failure_threshold
        self.reset_timeout = reset_timeout
        self.clock = clock
        self.state = "CLOSED"
        self.failures = 0
        self.opened_at = 0.0

    def call(self, fn):
        if self.state == "OPEN":
            if self.clock() - self.opened_at >= self.reset_timeout:
                self.state = "HALF_OPEN"        # let one trial through
            else:
                raise CircuitOpenError("failing fast")
        try:
            result = fn()
        except Exception:
            self._on_failure()
            raise
        self._on_success()
        return result

    def _on_failure(self):
        if self.state == "HALF_OPEN":           # trial failed: reopen
            self._trip()
            return
        self.failures += 1
        if self.failures >= self.failure_threshold:
            self._trip()

    def _on_success(self):
        self.state = "CLOSED"
        self.failures = 0

    def _trip(self):
        self.state = "OPEN"
        self.opened_at = self.clock()
        self.failures = 0

# ---- demo with a fake clock so the output is deterministic ----
now = 0.0
healthy = False
cb = CircuitBreaker(failure_threshold=3, reset_timeout=5.0,
                    clock=lambda: now)

def charge_card():
    if not healthy:
        raise TimeoutError("payment service timed out")
    return "charged"

def attempt(t):
    global now
    now = t
    try:
        outcome = cb.call(charge_card)
    except CircuitOpenError:
        outcome = "rejected fast"
    except TimeoutError:
        outcome = "timed out"
    print(f"t={t:>4}  {outcome:<13}  state={cb.state}")

for t in [0, 1, 2, 3, 4]:
    attempt(t)
attempt(8)        # 8 - 2 = 6 s >= 5 s: half-open trial, still broken
healthy = True
attempt(10)       # 10 - 8 = 2 s < 5 s: still open
attempt(13.5)     # 13.5 - 8 = 5.5 s: trial succeeds, circuit closes
attempt(14)
```

Output:

```text
t=   0  timed out      state=CLOSED
t=   1  timed out      state=CLOSED
t=   2  timed out      state=OPEN
t=   3  rejected fast  state=OPEN
t=   4  rejected fast  state=OPEN
t=   8  timed out      state=OPEN
t=  10  rejected fast  state=OPEN
t=13.5  charged        state=CLOSED
t=  14  charged        state=CLOSED
```

Notes on the non-obvious parts:

- `time.monotonic` is used rather than wall-clock time, because wall-clock time can jump backward or forward when the system clock is adjusted.
- The half-open trial that fails at t=8 restarts the timer from 8, not from 2.
- In a multithreaded server, the transition to half-open must be guarded (a lock or atomic compare-and-set) and must admit only a bounded number of concurrent trials. Otherwise every waiting thread rushes through at once, which defeats the purpose.

### Fallbacks

When the breaker is open, decide what the caller does instead:

| Dependency | Reasonable fallback |
| --- | --- |
| Recommendations | Show a cached "popular items" list |
| Profile pictures | Show a default avatar |
| Payments | Save the cart, show a clear retry message; never fake success |
| Fraud scoring | Depends on risk appetite: queue orders for later review, or reject |

## Trade-offs

| Setting | Too low | Too high |
| --- | --- | --- |
| Failure threshold | Trips on normal noise; needless outages | Reacts too late; threads already exhausted |
| Minimum calls | Trips on tiny samples | Never trips for low-traffic endpoints |
| Open wait duration | Hammers a recovering service | Stays degraded long after recovery |
| Half-open trial count | One unlucky call reopens the circuit | A flood of trials hits a fragile service |
| Breaker scope | Per-host breaker: sparse samples, slow to detect fleet-wide trouble | One global breaker: one bad host trips calls to all hosts |

## Common mistakes

- **No timeout on the underlying call.** A breaker counts failures, and a call that hangs forever never fails. Every remote call needs a timeout shorter than the caller's own deadline.
- **Counting 4xx responses as failures.** A client bug that sends malformed requests then disables the dependency for everyone. Count only errors that indicate the dependency is unhealthy.
- **Unlimited half-open traffic.** Letting all requests through on the first trial recreates the stampede. Admit a small, fixed number.
- **Retrying inside an open breaker.** Retries should treat "circuit open" as non-retryable for the current request; otherwise they spin uselessly. See [Retries and Exponential Backoff](/system-design/system-reliability/retries-backoff).
- **Silent fallbacks.** A fallback that quietly returns stale or default data can hide an outage for hours. Emit metrics and alert on breaker state changes.
- **One breaker for many dependencies.** If one breaker guards calls to both inventory and payments, an inventory outage blocks payments. Use one breaker per dependency (and often per operation).

## Go deeper

**Breakers and bulkheads together.** A circuit breaker reacts after failures are observed. A **bulkhead** limits the damage in the meantime by capping the resources one dependency can consume, for example a maximum of 20 concurrent calls to payments, so even before the breaker trips, payments can hold at most 20 of the 200 threads. Use both.

**Where the breaker lives.** It can be a library in each service (Resilience4j in Java; Hystrix popularized the pattern but is in maintenance mode) or part of a service mesh sidecar proxy, which applies **outlier detection**: ejecting individual unhealthy hosts from the load-balancing pool for a period. Host-level ejection and service-level breaking solve different problems: one bad replica versus a whole dependency down.

**Load shedding versus breaking.** A breaker protects the caller from a sick dependency. The dependency should also protect itself with admission control: rejecting excess work early (HTTP 503 with `Retry-After`) when queues or latency rise. A system that only relies on callers to be polite will eventually meet an impolite one.

**Retry budgets.** Retries multiply load exactly when the dependency is weakest. Teams cap retries as a fraction of total traffic (for example, retries may add at most 10% extra load) in addition to breakers. The combination of timeouts, budgets, breakers and jitter is what stops a retry storm.

**Testing.** Breaker configuration that has never seen a real failure is a guess. Fault injection (adding latency or errors in staging or with careful production experiments) verifies thresholds, fallbacks and alerts behave as designed.

## Interview questions

**Q: What problem does a circuit breaker solve?**
Cascading failure: callers exhausting threads, connections and time waiting on a failing dependency. It fails fast, enables fallbacks and reduces load on the struggling service.

**Q: Describe the three states.**
Closed passes calls and counts failures. Open rejects immediately for a wait duration. Half-open lets a few trial calls through; success closes the circuit, failure reopens it.

**Q: Why use a failure rate with a minimum number of calls rather than a count?**
Rates normalize for traffic volume; the minimum prevents a single failure on a quiet endpoint from tripping the breaker.

**Q: How does a circuit breaker interact with retries?**
Wrap each individual attempt with the breaker so it sees every outcome, and an open circuit should stop further retries immediately. Without a breaker, retries amplify overload.

**Q: What would you return when the payment breaker is open?**
Never a fake success. Preserve the user's state, return a clear temporary error, and optionally queue the operation for later if the business allows asynchronous payment.

**Q: Per-host or per-service breaker?**
Both solve different problems. Per-host ejection handles one bad replica; a per-service breaker handles the whole dependency failing. Service meshes typically provide the former, application libraries the latter.

## Practice

- Pair this with [Retries and Exponential Backoff](/system-design/system-reliability/retries-backoff).
- See the broader picture in [Fault Tolerance](/system-design/system-reliability/fault-tolerance).
- Debug a cascading failure scenario on the [debug](/debug) page.

## Key takeaways

- A breaker turns slow failures into fast ones and stops cascading outages.
- Closed counts, Open rejects, Half-open probes with a few trial calls.
- Count only failures that indicate the dependency is sick, and always set timeouts.
- Pair breakers with bulkheads, retry budgets and honest fallbacks.
- Alert on state changes so fallbacks do not hide outages.
