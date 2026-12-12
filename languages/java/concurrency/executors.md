---
title: Java Thread Pools and Executors
description: Size and configure ExecutorService thread pools safely, avoid OOM queue traps, and compose async tasks with CompletableFuture.
difficulty: advanced
---

Spawning a raw `new Thread(...)` for every incoming HTTP request or job reserves a platform-dependent stack per thread, hammers OS context switching, and can crash your JVM with `OutOfMemoryError` during a traffic spike. `ExecutorService` decouples task submission from thread lifecycles by reusing a controlled pool of worker threads—and senior Java interviews focus heavily on its queue mechanics and `Executors` factory traps.

## In plain English

Imagine a busy customer-support center. Hiring a brand-new employee for every incoming phone call, training them for 5 minutes, and firing them after a 10-second call would bankrupt the company before noon.

Instead, you maintain a **thread pool**: a fixed team of 8 trained agents sitting at phones (`worker threads`) reading tickets out of an inbox queue (`BlockingQueue`). If 50 calls are submitted in order before any task finishes, 8 agents answer immediately and the remaining 42 tickets wait calmly in a bounded inbox—or get turned away politely (`RejectedExecutionHandler`) when the inbox is full so the building doesn't collapse.

## How it works

The heart of Java's thread pools is `ThreadPoolExecutor`:

```text
  execute(task)
       │
       ├──[workerCount < corePoolSize]──> Spawn new core thread
       │
       ├──[workQueue.offer(task) succeeds]──> Wait in BlockingQueue
       │
       ├──[workerCount < maxPoolSize]──> Spawn non-core worker thread
       │
       └──[queue FULL & pool at maxPoolSize]──> RejectedExecutionHandler!
```

Look closely at step 2 -> step 3! A `ThreadPoolExecutor` **fills the work queue BEFORE growing beyond `corePoolSize` up to `maximumPoolSize`**. That means passing an *unbounded* queue (`LinkedBlockingQueue` without capacity) normally prevents growth beyond the core size.

### Standard `Executors` factories and their hidden dangers

| Factory method | Core / Max threads | Work queue | Hidden production trap |
| :--- | :--- | :--- | :--- |
| `newFixedThreadPool(n)` | `n` / `n` | Unbounded `LinkedBlockingQueue` | Tasks accumulate endlessly under slowdown -> **Heap OOM** |
| `newSingleThreadExecutor()` | `1` / `1` | Unbounded `LinkedBlockingQueue` | Same unbounded queue OOM risk |
| `newCachedThreadPool()` | `0` / `Integer.MAX_VALUE` | `SynchronousQueue` (0 buffer) | Burst traffic spawns thousands of threads -> **OOM / CPU thrash** |
| `newScheduledThreadPool(n)` | `n` / `MAX_VALUE` | Unbounded `DelayedWorkQueue` | Slow tasks delay later runs. Successive runs of one periodic task never overlap |
| `newVirtualThreadPerTaskExecutor()` | 1 virtual thread/task | None | Ideal for blocking I/O (Java 21+); don't pool virtual threads! |

> [!WARNING]
> Production teams (and interviewers) flag `Executors.newFixedThreadPool` and `Executors.newCachedThreadPool` in code reviews because both use either an **unbounded queue** or **unbounded thread count**. Construct `ThreadPoolExecutor` directly with a **bounded** queue and explicit rejection policy.

## Worked example

Trace how a custom `ThreadPoolExecutor(core=2, max=4, keepAlive=60s, ArrayBlockingQueue(capacity=2))` behaves as 7 long-running tasks (`T1..T7`) are submitted in order before any task finishes:

| Arrival | Worker count | Queue contents (cap 2) | Executor decision |
| :--- | :--- | :--- | :--- |
| `T1` | `1` (core) | `[]` | Below `core=2` -> creates thread #1 for `T1` |
| `T2` | `2` (core) | `[]` | Below `core=2` -> creates thread #2 for `T2` |
| `T3` | `2` | `[T3]` | At `core=2` -> enqueues `T3` (does **not** spawn thread #3 yet!) |
| `T4` | `2` | `[T3, T4]` | Enqueues `T4`; queue is now **full** |
| `T5` | `3` (non-core) | `[T3, T4]` | Queue full & worker count (`2`) < `max=4` -> spawns thread #3 for `T5` |
| `T6` | `4` (non-core) | `[T3, T4]` | Queue full & worker count (`3`) < `max=4` -> spawns thread #4 for `T6` |
| `T7` | `4` | `[T3, T4]` | Queue full & worker count == `max=4` -> invokes `RejectedExecutionHandler` (`RejectedExecutionException` by default, or caller runs `T7` under `CallerRunsPolicy`) |

Notice why `T5` can jump ahead of queued `T3` and `T4`: non-core overflow threads take the newly arriving task directly before pulling from the queue!

## Code

### 1. Production-safe bounded `ThreadPoolExecutor` + graceful shutdown

Always size your queue explicitly, name threads for profiler/log visibility, and implement the two-stage `shutdown()` + `awaitTermination()` pattern.

```java
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

public class BoundedExecutorDemo {
    public static void main(String[] args) throws InterruptedException {
        AtomicInteger threadNum = new AtomicInteger(1);
        ThreadFactory namedFactory = r -> new Thread(r, "worker-" + threadNum.getAndIncrement());

        ExecutorService pool = new ThreadPoolExecutor(
            2, 4, 30L, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(4),
            namedFactory,
            new ThreadPoolExecutor.CallerRunsPolicy() // Backpressure: caller runs if saturated
        );

        for (int i = 1; i <= 6; i++) {
            int taskId = i;
            pool.execute(() ->
                System.out.println("Task " + taskId + " on " + Thread.currentThread().getName())
            );
        }

        pool.shutdown(); // Stop accepting new tasks; finish queued work
        if (!pool.awaitTermination(5, TimeUnit.SECONDS)) {
            pool.shutdownNow(); // Interrupt running tasks if timeout expires
        }
    }
}
// One possible output (order and worker assignments can vary):
// Task 1 on worker-1
// Task 2 on worker-2
// Task 3 on worker-1
// Task 4 on worker-2
// Task 5 on worker-1
// Task 6 on worker-2
```

While the pool is running, `CallerRunsPolicy` provides natural **backpressure**: when both the pool and bounded queue saturate, the submitting thread executes the task itself, throttling upstream arrival rate instead of crashing or dropping work. After shutdown, this policy silently discards new tasks.

### 2. Async composition and error handling with `CompletableFuture`

`Future.get()` blocks if the result is pending. `CompletableFuture<T>` lets callers compose dependent stages without waiting between submissions.

```java
import java.util.concurrent.*;

public class CompletableFutureDemo {
    public static void main(String[] args) {
        ExecutorService ioPool = new ThreadPoolExecutor(
            2, 2, 0L, TimeUnit.SECONDS, new ArrayBlockingQueue<>(8)
        );
        try {
            CompletableFuture<String> priceFuture = CompletableFuture
                .supplyAsync(() -> 100, ioPool)
                .thenApplyAsync(price -> price * 2, ioPool)
                .exceptionally(ex -> -1)
                .thenApply(total -> "Total=" + total);

            System.out.println(priceFuture.join());
        } finally {
            ioPool.shutdown();
        }
    }
}
// Output:
// Total=200
```

Passing `ioPool` explicitly to `supplyAsync` is critical for blocking I/O—otherwise `CompletableFuture.supplyAsync` normally defaults to `ForkJoinPool.commonPool()`, which shares CPU-sized worker threads across the entire JVM!

## Gotchas

| Gotcha | What breaks | Fix |
| :--- | :--- | :--- |
| `submit()` swallows unchecked exceptions | Exceptions thrown inside `pool.submit(...)` are captured inside the returned `Future` and never printed if nobody calls `.get()` | Call `.get()`, use `execute()` with an `UncaughtExceptionHandler`, or log inside task wrapper |
| Forgetting `pool.shutdown()` | Non-daemon core workers can stay alive indefinitely, preventing the JVM process from exiting | Use `try (ExecutorService pool = ...)` (Java 19+ `AutoCloseable`) or `shutdown()` in `finally` |
| `ThreadLocal` leaks in pooled threads | Threads survive across requests, retaining old `ThreadLocal` user/DB state and causing memory leaks or cross-user data leaks | Always call `threadLocal.remove()` in a `finally` block |
| Submitting dependent subtasks to the same bounded pool | Parent task holds a worker waiting on `childFuture.get()`, while `child` sits stuck in the queue -> **thread starvation deadlock** | Run parent/child tiers on separate pools or use non-blocking `CompletableFuture` composition |

```java
import java.util.concurrent.*;

public class SubmitExceptionGotcha {
    public static void main(String[] args) throws Exception {
        try (ExecutorService pool = Executors.newSingleThreadExecutor()) {
            Future<Integer> f = pool.submit(() -> {
                if (true) throw new IllegalStateException("Silent unless future.get() runs!");
                return 1;
            });

            try {
                f.get(); // Only NOW does ExecutionException surface!
            } catch (ExecutionException e) {
                System.out.println("Caught wrapped cause: " + e.getCause().getMessage());
            }
        }
    }
}
// Output:
// Caught wrapped cause: Silent unless future.get() runs!
```

> [!WARNING]
> Since Java 19, `ExecutorService` implements `AutoCloseable`, meaning `try (ExecutorService pool = ...)` automatically calls `shutdown()` and awaits termination on block exit—preventing leaked thread pools cleanly!

## Common mistakes

1. **Using `Executors.newFixedThreadPool` in high-throughput services without thinking about queue bounds**: Under downstream DB slowdowns, tasks pile into its unbounded `LinkedBlockingQueue` until the JVM dies with `OutOfMemoryError`.
2. **Sizing a CPU-bound pool to 200 threads on an 8-core box**: Excess runnable threads spend CPU cycles on kernel context switches and L1 cache thrashing; start near `Runtime.getRuntime().availableProcessors()` and measure under load.
3. **Sizing an I/O-bound pool to `availableProcessors()`**: Threads waiting on network or DB sockets sit idle; traditional formula for platform threads is roughly `N_cpu * (1 + WaitTime / ComputeTime)` (or switch to Java 21+ `newVirtualThreadPerTaskExecutor()`!).
4. **Calling `shutdownNow()` first instead of `shutdown()`**: `shutdownNow()` immediately sends `interrupt()` to active workers and returns unstarted tasks, skipping queued work that could finish cleanly during a rolling deploy.
5. **Reusing the same fixed pool for tasks that block waiting on child tasks submitted to that same pool**: Under load, all `N` threads block waiting on queued child tasks -> instant **pool-induced deadlock**.

## Go deeper

Look at how `ThreadPoolExecutor` manages pool elasticity and work-stealing differently from `ForkJoinPool`:

- **`ThreadPoolExecutor`** uses a single shared `BlockingQueue` whose synchronization depends on the queue implementation, which works great for coarse tasks (hundreds of microseconds to milliseconds) but can suffer queue contention under millions of micro-tasks per second.
- **`ForkJoinPool`** (powering `parallelStream()` and default `CompletableFuture`) uses **work-stealing**: every worker thread owns its own double-ended queue (`deque`), pushing/popping its own tasks at one end (LIFO for warm CPU caches) while idle threads steal older tasks from the *other* end (FIFO) of busy workers' deques.

Notice the subtle **Java 21+ Virtual Thread shift**: never pool virtual threads! Virtual threads can park cheaply during many blocking I/O operations, making a thread per task practical. Instead, when you need to limit concurrency against a downstream database (say, max 50 simultaneous DB queries), wrap the virtual-thread task in a `Semaphore(50)` rather than shrinking a thread pool.

## Interview questions

**Q:** Why is `Executors.newFixedThreadPool()` dangerous in production systems?
It creates an unbounded `LinkedBlockingQueue` (`Integer.MAX_VALUE` capacity). If incoming requests arrive faster than workers finish (for instance during a downstream outage), queued runnables pile up in the heap until `OutOfMemoryError` crashes the service.

**Q:** In `ThreadPoolExecutor`, when is a new thread created between `corePoolSize` and `maximumPoolSize`?
Once the worker count reaches `corePoolSize`, the executor tries to enqueue. If `offer` fails and the pool is below its maximum, it can start another worker. The test counts idle workers too.

**Q:** What is the difference between `execute(Runnable)` and `submit(Callable/Runnable)`?
`execute` returns `void` and lets uncaught runtime exceptions propagate to the thread's `UncaughtExceptionHandler`. `submit` returns a `Future<?>` that captures any thrown exception and rethrows it wrapped in `ExecutionException` only when `.get()` is called.

**Q:** How should you size a thread pool for CPU-bound vs I/O-bound work?
For **CPU-bound** tasks, match core count (`availableProcessors()`) to avoid wasted context switching. For **I/O-bound** platform-thread tasks, scale by `N_cores * (1 + WaitTime / ComputeTime)` based on load tests (or use Java 21+ virtual threads paired with a `Semaphore` for concurrency limits).

**Q:** Explain the difference between `shutdown()` and `shutdownNow()`.
`shutdown()` transitions the pool to stop accepting new submissions while allowing already running and queued tasks to finish. `shutdownNow()` attempts to stop active tasks via `Thread.interrupt()`, drains waiting tasks from the queue, and returns them as a `List<Runnable>`.

**Q:** What happens if a task in a `ThreadPoolExecutor` waits on another task submitted to the same fixed pool?
If all workers in a fixed-size pool become occupied by parent tasks waiting on `childFuture.get()`, no worker thread remains free to pull the child tasks out of the queue—causing a permanent **thread starvation deadlock**.

## Practice

- Review thread lifecycles and visibility rules in [Threads & Runnable](/languages/java/concurrency/threads-runnable).
- See how `ForkJoinPool` runs parallel streams in [Java Stream API](/languages/java/advanced/stream-api).
- Catch missing pool locks and concurrency bugs in [Debug Drills](/debug) or practice system concurrency in [AI Mock Interview](/mock).

## Key takeaways

- Prefer explicit `ThreadPoolExecutor` with a **bounded** `BlockingQueue` and a chosen `RejectedExecutionHandler` (`CallerRunsPolicy` or `AbortPolicy`) over unbounded `Executors` factories.
- `ThreadPoolExecutor` fills `corePoolSize`, then fills `workQueue`, and only then scales up to `maximumPoolSize`.
- Remember `submit()` hides exceptions inside `Future` until `.get()` runs, and `ThreadLocal` values must be `.remove()`d on pooled threads.
- Always shut down pools cleanly (`shutdown` -> `awaitTermination` -> `shutdownNow`), or use Java 19+ `try-with-resources`.
