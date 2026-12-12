---
title: "Asyncio & the GIL"
description: "Understand CPython's GIL, threading vs multiprocessing vs asyncio event loops, and how to avoid blocking coroutines."
importance: "🔥 High Frequency"
emoji: "advanced"
difficulty: advanced
---

Python concurrency revolves around three distinct tools—**`threading`**, **`multiprocessing`**, and **`asyncio`**—plus CPython's infamous **Global Interpreter Lock (GIL)**. Senior Python interviews test whether you know *why* threads under one GIL often fail to speed up pure-Python CPU math, why threads *do* still speed up blocking network/disk I/O, and how one blocking call inside an `async def` coroutine freezes an entire `asyncio` server.

## In plain English

Imagine a busy kitchen with three ways to cook 10 dishes:

- **`threading` + the GIL**: You hire 4 cooks, yet there is only **one shared chef's knife** (the GIL). Only one cook can chop vegetables at a time (CPU-bound Python bytecode). However, while Cook 1 waits 20 minutes for soup to simmer on the stove (**blocking I/O**), Cook 1 puts the knife down so Cook 2 can chop!
- **`asyncio`**: **One hyper-efficient chef** runs all 10 dishes concurrently on a timer board (`event loop`). They start water boiling (`await fetch_a()`), immediately switch to chopping onions while the water heats, and flip pancakes the millisecond an alarm rings—zero knife-passing overhead, *unless* they stand staring blankly at a kettle (`time.sleep(5)` instead of `await asyncio.sleep(5)`), which freezes every dish!
- **`multiprocessing`**: You build **4 separate kitchens**, each with its own stove and its own knife (no shared GIL)—ideal for heavy chopping across all CPU cores, at the cost of carrying ingredients between kitchens (IPC serialization).

## How it works

### 1. What the GIL actually protects

In a GIL-enabled CPython interpreter, the **Global Interpreter Lock** protects interpreter state, including reference counts, during Python execution. The comparison below assumes one such interpreter per process.

- **Only one thread sharing a GIL executes Python bytecode at a time.** The thread switch interval is a scheduling hint, not a fixed time slice.
- **Crucial nuance**: Blocking OS I/O calls (`socket.recv`, `file.read`, `time.sleep`) and some operations in C extensions (`numpy`, `hashlib`, `zlib`) **release the GIL** while running in C/kernel space!

### 2. Choosing the right concurrency model

| Model | OS processes / threads | Scales CPU-bound Python? | Scales I/O-bound? | Primary failure mode |
| :--- | :--- | :--- | :--- | :--- |
| **`threading`** | 1 process, N OS threads | **No** (GIL serializes bytecode; slight slowdown) | Yes (hundreds of threads; releases GIL on I/O) | Race conditions on shared mutable state (`x += 1` is NOT atomic!) |
| **`asyncio`** | 1 process, **1 thread**, M coroutines | **No** (single event loop thread) | Yes, with non-blocking libraries | Blocking call (`time.sleep`, `requests.get`) freezes entire loop |
| **`multiprocessing`** | K processes, K GILs | **Yes** (can use multiple cores) | Overkill (heavy RAM & IPC cost) | High spawn/memory overhead; `pickle` serialization errors |

```text
  CPU-bound pure Python?  ─> multiprocessing (separate processes)
  I/O-bound (sync libs)?  ─> threading (GIL released on wait)
  I/O-bound (high scale)? ─> asyncio (1 thread, cooperative await)
```

> [!NOTE]
> The GIL does not guarantee that a compound operation such as `counter += 1` is atomic. A simple integer increment may appear safe on a particular interpreter. Protect shared read-modify-write operations with a common `threading.Lock`.

## Worked example

Trace how CPython's **`asyncio` event loop** multiplexes two concurrent coroutines `fetch("A", 2)` and `fetch("B", 1)` on a **single thread**:

```python
import asyncio

async def fetch(label: str, delay: float) -> str:
    print(f"start {label}")
    await asyncio.sleep(delay)
    print(f"done {label}")
    return label

async def main():
    print(await asyncio.gather(fetch("A", 2), fetch("B", 1)))

asyncio.run(main())
```

Here is a typical schedule, with approximate times in seconds.

| Time (s) | Event loop active task | What happens under the hood | Runnable queue |
| :--- | :--- | :--- | :--- |
| `0.00` | `Task(A)` | Prints `"start A"`; hits `await asyncio.sleep(2)`. Registers wakeup timer for `t=2.0`, **yields control** to event loop! | `[Task(B)]` |
| `0.00` | `Task(B)` | Prints `"start B"`; hits `await asyncio.sleep(1)`. Registers timer for `t=1.0`, yields to event loop. | `[]` (OS `epoll`/`kqueue` sleeps efficiently) |
| `1.00` | `Task(B)` | Timer fires! Loop resumes `Task(B)` right after `await` -> prints `"done B"`, returns `"B"`. | `[]` |
| `2.00` | `Task(A)` | Timer fires! Loop resumes `Task(A)` -> prints `"done A"`, returns `"A"`. | `gather` returns `["A", "B"]` in `2.0s` (not `3.0s`!) |

`asyncio` schedules tasks cooperatively. An `await` lets other tasks run when the awaited operation suspends. Awaiting an already completed future can continue immediately.

## Code

### 1. Concurrent `asyncio` fan-out vs accidental sequential `await`

Awaiting independent calls one after another runs them sequentially. Schedule both before waiting for their results.

```python
import asyncio
import time

async def fetch_profile(uid: int) -> dict:
    await asyncio.sleep(0.05) # Simulates non-blocking network I/O
    return {"id": uid}

async def main():
    t0 = time.perf_counter()

    # Concurrent fan-out: schedules all coroutines onto the event loop together
    async with asyncio.TaskGroup() as tg: # Python 3.11+ structured concurrency
        tasks = [tg.create_task(fetch_profile(i)) for i in range(5)]

    results = [t.result() for t in tasks]
    elapsed = time.perf_counter() - t0
    print("Profiles:", results)
    print(f"Concurrent run took ~{elapsed:.2f}s (vs 0.25s sequential)")

asyncio.run(main())
# Output:
# Profiles: [{'id': 0}, {'id': 1}, {'id': 2}, {'id': 3}, {'id': 4}]
# Concurrent run took ~0.05s (vs 0.25s sequential)
```

With `asyncio.TaskGroup` (Python 3.11+), an exception other than `CancelledError` in one task triggers cancellation of its siblings. By default, `gather` propagates the first exception while the other tasks continue.

### 2. Bridging blocking code from `asyncio` with `asyncio.to_thread`

When you must call a blocking library (legacy DB driver, CPU compression, synchronous file I/O) inside an async server, offload it to a worker thread via `asyncio.to_thread()` so the event loop stays responsive.

```python
import asyncio
import time

def legacy_blocking_hash(data: str) -> int:
    time.sleep(0.05) # Blocking call (would freeze event loop if called directly!)
    return len(data)

async def main():
    res1, res2 = await asyncio.gather(
        asyncio.to_thread(legacy_blocking_hash, "alpha"),
        asyncio.to_thread(legacy_blocking_hash, "beta"),
    )
    print("Offloaded results:", res1, res2)

asyncio.run(main())
# Output:
# Offloaded results: 5 4
```

Remember also `asyncio.gather(..., return_exceptions=True)` (not `return_errors=True`!) when you want individual failures returned as exception objects in the result list.

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| Blocking call inside `async def` | `time.sleep(2)` or `requests.get(url)` blocks the **single** event-loop thread, freezing all other requests! | Use async libs (`httpx`, `asyncio.sleep`) or wrap in `await asyncio.to_thread(...)` |
| Calling `coro()` without `await` | `fetch_profile(1)` returns an unexecuted `coroutine` object and, if discarded without scheduling, may emit `RuntimeWarning: coroutine was never awaited` | Always `await` or pass to `create_task()` / `TaskGroup` |
| Fire-and-forget `create_task()` without keeping ref | Event loop holds only weak refs to tasks—an unreferenced task can be **garbage collected mid-execution**! | Store tasks in a `set` (`tasks.add(t); t.add_done_callback(tasks.discard)`) or use `TaskGroup` |
| Unprotected `self.count += 1` across `threading` | Even with the GIL, compound updates can lose increments | Protect shared mutations with `with lock:` |

```python
import threading

count = 0
lock = threading.Lock()

def safe_worker():
    global count
    for _ in range(10_000):
        with lock: # The GIL alone does not guarantee an atomic increment.
            count += 1

threads = [threading.Thread(target=safe_worker) for _ in range(4)]
for t in threads: t.start()
for t in threads: t.join()
print("Safe threaded count:", count)
# Output:
# Safe threaded count: 40000
```

> [!WARNING]
> Calling `threading.Lock()` *inside* a worker function creates a brand-new local lock per thread—providing zero synchronization! Always share a single `Lock` instance created once on the shared object or module.

## Common mistakes

1. **Believing "the GIL prevents race conditions in Python threads"**: The GIL only protects CPython interpreter invariants (`ob_refcnt` and individual bytecode steps), *not* multi-step Python logic like `if k not in d: d[k] = 0` or `x += 1`.
2. **Believing "Python threads never give concurrency speedups"**: Threads *do* run concurrently during blocking OS/network I/O because CPython releases the GIL around I/O syscalls; only CPU-bound Python bytecode stays serialized per GIL.
3. **Writing `await f(1); await f(2)` sequentially inside `async def`**: `await` pauses the current coroutine until `f(1)` finishes before starting `f(2)`—zero concurrency gain until you schedule both via `TaskGroup` or `gather`.
4. **Running synchronous `requests.get()` or heavy CPU loops on an `asyncio` FastAPI/aiohttp loop**: Blocks the event-loop thread from accepting or answering *any* other client connections until the call returns.
5. **Forgetting `if __name__ == "__main__":` with `multiprocessing` on macOS/Windows**: Using the `spawn` start method re-imports the main module in every child process—without the `__main__` guard, top-level process creation can run again in the child and raise `RuntimeError`.

## Go deeper

Two advanced CPython details separate senior engineers in concurrency discussions:
1. **Event loop mechanics**. Selector loops use readiness notifications such as `epoll` on Linux or `kqueue` on macOS. Windows proactor loops use completion notifications via IOCP. When a task awaits a pending future, it suspends. Completion schedules the task to resume on the loop.
2. **Free-threaded CPython**. Optional builds can run Python threads in parallel with the GIL disabled. They use techniques such as biased reference counting and per-object locks. The GIL can still be enabled at runtime, including when importing an extension that lacks free-threading support. Compound updates still need synchronization.

## Interview questions

**Q:** What is the Global Interpreter Lock (GIL), and why does CPython have it?
The GIL is a mutex in standard CPython ensuring only one thread executes Python bytecode at a time among threads sharing that GIL. It exists primarily to keep CPython's non-atomic reference counting (`ob_refcnt`) and C-extension memory state safe without fine-grained locking overhead on single-threaded code.

**Q:** Why does `threading` speed up web scraping in Python, yet slow down summing numbers?
Web scraping is **I/O-bound**: CPython releases the GIL whenever a thread blocks on OS socket or disk syscalls, letting other threads run while waiting. Summing numbers in Python is **CPU-bound**: threads compete to acquire the single GIL, adding context-switch overhead without parallel CPU execution.

**Q:** When should you choose `threading`, `multiprocessing`, or `asyncio`?
Use **`asyncio`** for massive I/O concurrency (thousands of concurrent HTTP/WebSocket connections with async libraries). Use **`threading`** (`ThreadPoolExecutor`) for moderate I/O concurrency when libraries are synchronous/blocking. Use **`multiprocessing`** (`ProcessPoolExecutor`) for CPU-bound Python work that needs multiple CPU cores.

**Q:** What happens if you call `time.sleep(5)` instead of `await asyncio.sleep(5)` inside an `async def` coroutine?
`time.sleep(5)` blocks the entire OS thread running the `asyncio` event loop—freezing every other concurrent coroutine and incoming connection for 5 seconds—whereas `await asyncio.sleep(5)` yields control back to the event loop immediately so other tasks proceed.

**Q:** Does the GIL guarantee my multi-threaded Python code is safe from race conditions?
No. Python gives no general atomicity guarantee for `count += 1` or check-then-act logic. Guard the whole operation with a shared lock.

**Q:** Why is `asyncio.TaskGroup` (Python 3.11+) often safer than `asyncio.gather`?
When a child raises an ordinary exception, `TaskGroup` requests cancellation of its siblings and waits for cleanup before raising an `ExceptionGroup`. A child's cancellation alone does not trigger this behavior.

## Practice

- Review generator mechanics powering coroutines in [Python Functional Features](/languages/python/functional/lambdas-decorators).
- Compare Python concurrency with JVM pools in [Java Thread Pools and Executors](/languages/java/concurrency/executors).
- Catch blocking async bugs and per-call `Lock()` bugs in [Debug Drills](/debug) or practice live in [AI Mock Interview](/mock).

## Key takeaways

- Standard CPython's GIL allows only one thread to execute Python bytecode at once, yet releases during blocking OS I/O syscalls and many C extensions (`numpy`).
- Pick **`asyncio`** for high-scale I/O (never block the loop thread!), **`threading`** for blocking sync I/O (`Lock` shared state!), and **`multiprocessing`** for CPU-bound parallelism.
- `await` pauses only when waiting; use `asyncio.TaskGroup()` or `asyncio.gather()` to run independent coroutines concurrently, and `asyncio.to_thread()` for legacy blocking calls.
- Always keep references to created tasks (or use `TaskGroup`) and guard `multiprocessing` entry points with `if __name__ == "__main__":`.
