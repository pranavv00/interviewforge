---
title: "Threads & Runnable"
description: "Master Java thread states, Runnable vs Callable, volatile vs synchronized visibility, and how race conditions actually happen."
importance: "🔥 High Frequency"
emoji: "🧵"
difficulty: intermediate
---

Concurrency lets a Java program make progress on multiple tasks at the same time by running independent execution paths called **threads**. Interviewers test threads relentlessly—from basic `start()` vs `run()` traps and Java's six `Thread.State` values to subtle race conditions where `volatile` still fails because visibility is not atomicity.

## In plain English

Think of a restaurant kitchen. One chef chopping onions, simmering broth, and baking bread sequentially is a single-threaded program—customers wait forever while the bread sits in the oven.

Adding a second cook (a **thread**) lets one cook watch the oven while another chops vegetables—both sharing the same pantry and counters (the **JVM Heap**), while each holds their own personal recipe card and knife (their private **JVM Stack**). Two cooks grab ingredients safely only if they coordinate on shared bowls (`synchronized` or atomic locks); otherwise, both read `"2 eggs left"`, take one, and overwrite `"1 egg left"` when `0` remain.

## How it works

Every Java thread shares the process **Heap** and **Metaspace**, while maintaining its own private **JVM Stack** and **PC Register**. You define work using `Runnable` (fire-and-forget, `void run()`) or `Callable<V>` (returns a result and can throw checked exceptions), then execute it via a `Thread` or an [`ExecutorService`](/languages/java/concurrency/executors).

### Official `Thread.State` lifecycle

Java's `Thread.State` enum defines exactly **six** states (notice there is *no* separate `RUNNING` enum value—`RUNNABLE` covers both ready-to-run and actively running on CPU):

```text
  NEW --start()--> RUNNABLE --run() exits--> TERMINATED
  RUNNABLE --monitor contention--> BLOCKED --acquire--> RUNNABLE
  RUNNABLE --wait / join--> WAITING --wake--> RUNNABLE*
  RUNNABLE --sleep--> TIMED_WAITING --timeout--> RUNNABLE
  * After wait(), reacquiring the monitor may first cause BLOCKED.
```

### Sharing data safely: `volatile` vs `synchronized` vs `AtomicInteger`

| Mechanism | Mutual exclusion (1 thread at a time)? | Cross-thread visibility? | When to use |
| :--- | :--- | :--- | :--- |
| Plain field | No | No (threads may read stale CPU registers) | Single-threaded or immutable data |
| `volatile` | **No** (does NOT protect `x++`) | **Yes** (happens-before write -> read) | Single-writer status flags (`volatile boolean running`) |
| `AtomicInteger` | Atomic increment, no critical section | **Yes** | Shared counters, CAS state transitions |
| `synchronized` | **Yes** (intrinsic monitor lock) | **Yes** (unlock happens-before a subsequent lock on the same monitor) | Multi-field invariants (`if (bal >= amt) bal -= amt`) |

> [!TIP]
> Prefer implementing `Runnable` (or passing a lambda `() -> ...`) over extending `Thread`: it keeps your task decoupled from the thread runner, preserves your single `extends` class slot, and submits cleanly to thread pools.

## Worked example

Trace why `volatile int count = 0; count++;` loses updates when **Thread A** and **Thread B** both increment concurrently on two CPU cores:

| Step | Thread A action | Thread B action | Shared Heap `count` | Why `volatile` didn't save it |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Reads `count` -> `0` (into A's stack) | - | `0` | Read sees latest value `0` |
| 2 | - | Reads `count` -> `0` (into B's stack) | `0` | `volatile` allows concurrent reads! |
| 3 | Computes `0 + 1 = 1` locally | Computes `0 + 1 = 1` locally | `0` | Both hold local `1` |
| 4 | Writes `1` back to Heap `count` | - | `1` | Write visible immediately |
| 5 | - | Writes `1` back to Heap `count` | **`1` (not `2`!)** | Thread B overwrites A's update blindly |

`count++` reads, adds, then writes. A volatile write happens-before subsequent reads of the same field, but another thread can interleave between the read and write. Use `AtomicInteger.incrementAndGet()` or guard the whole increment with the same monitor.

## Code

### 1. `Runnable` + `join()` + why `volatile` fails on compound updates

Wait for worker threads cleanly with `join()` and protect shared counters with `AtomicInteger` or `synchronized`.

```java
import java.util.concurrent.atomic.AtomicInteger;

public class ThreadSafetyDemo {
    private static volatile boolean ready = false; // Single-writer flag: volatile is valid here
    private static final AtomicInteger safeCounter = new AtomicInteger(0);

    public static void main(String[] args) throws InterruptedException {
        Runnable workerTask = () -> {
            while (!ready) {
                Thread.onSpinWait();
            }
            for (int i = 0; i < 1_000; i++) {
                safeCounter.incrementAndGet();
            }
        };

        Thread t1 = new Thread(workerTask, "worker-1");
        Thread t2 = new Thread(workerTask, "worker-2");
        t1.start(); // Spawns new OS/JVM thread; calling t1.run() would run on main!
        t2.start();

        ready = true; // Volatile write establishes happens-before visibility to t1 & t2
        t1.join();    // Main waits until t1 finishes (WAITING if it blocks)
        t2.join();

        System.out.println("Final count: " + safeCounter.get());
    }
}
// Output:
// Final count: 2000
```

Without `volatile` on `ready`, the JIT compiler is allowed to hoist `while (!ready)` into an infinite loop `if (!ready) while (true) {}` because it sees no writes to `ready` inside `workerTask`!

### 2. Intrinsic `synchronized` lock and deadlock prevention via lock ordering

When updating two accounts together (transferring funds), always acquire locks in a consistent global order to prevent deadlocks.

```java
public class SynchronizedTransferDemo {
    static class Account {
        final int id;
        int balance;
        Account(int id, int balance) { this.id = id; this.balance = balance; }
    }

    static void transfer(Account from, Account to, int amount) {
        // Assume distinct accounts have unique immutable IDs. Lock order prevents A->B vs B->A deadlock
        Account first = from.id < to.id ? from : to;
        Account second = from.id < to.id ? to : from;

        synchronized (first) {
            synchronized (second) {
                if (from.balance >= amount) {
                    from.balance -= amount;
                    to.balance += amount;
                }
            }
        }
    }

    public static void main(String[] args) throws InterruptedException {
        Account a = new Account(1, 100);
        Account b = new Account(2, 100);
        Thread t1 = new Thread(() -> transfer(a, b, 30));
        Thread t2 = new Thread(() -> transfer(b, a, 10));
        t1.start(); t2.start();
        t1.join(); t2.join();
        System.out.println("a=" + a.balance + ", b=" + b.balance);
    }
}
// Output:
// a=80, b=120
```

Acquiring locks in ascending unique `id` order breaks circular-wait deadlocks mathematically: no cycle can form when every thread locks lower IDs before higher IDs.

## Gotchas

| Gotcha | What breaks | Fix |
| :--- | :--- | :--- |
| Calling `thread.run()` directly | Runs synchronously for platform threads and does nothing for virtual threads | Always call `thread.start()` (once only; calling `start()` twice throws `IllegalThreadStateException`) |
| `if (!ready)` inside `while` loop without `wait()` | Busy-waiting burns 100% of a CPU core | Use `CountDownLatch`, `BlockingQueue`, or `wait()`/`notifyAll()` |
| Using `if` instead of `while` around `obj.wait()` | Spurious wakeups or stolen conditions let threads proceed when the condition is still false | Always guard `wait()` with `while (!condition)` |
| Swallowing `InterruptedException` | `catch (InterruptedException e) {}` clears the interrupt bit silently | Call `Thread.currentThread().interrupt()` or propagate |

```java
public class StartVsRunGotcha {
    public static void main(String[] args) {
        Thread t = new Thread(() ->
            System.out.println("Running on: " + Thread.currentThread().getName()), "bg-worker"
        );
        t.run();   // Trap: prints "main", not "bg-worker"!
        t.start(); // Launches actual background thread "bg-worker"
    }
}
// Output (the direct run() finishes before start()):
// Running on: main
// Running on: bg-worker
```

> [!WARNING]
> Calling `t.start()` a second time after a thread finishes throws `IllegalThreadStateException`. Threads are single-use state machines; reuse worker threads through an [`ExecutorService`](/languages/java/concurrency/executors) instead.

## Common mistakes

1. **Believing `volatile` makes `count++` thread-safe**: `volatile` ensures visibility and ordering, not atomicity. Compound read-modify-write operations still lose updates under concurrency.
2. **Calling `thread.run()` instead of `thread.start()`**: For platform threads, `run()` is an ordinary method call on the current stack; only `start()` asks the JVM/OS to create a new stack and thread of execution.
3. **Locking on different objects**. `synchronized (new Object())` creates a distinct monitor each time. A boxed value may share a cached monitor with unrelated code. Use a stable lock shared by every access to the same state.
4. **Using `Thread.sleep()` to "wait for another thread" in tests or production**: Flaky under CPU load; synchronize explicitly with `join()`, `CountDownLatch`, or `CompletableFuture`.
5. **Forgetting `Thread.State.BLOCKED` vs `WAITING`**: `BLOCKED` specifically means waiting to enter a `synchronized` monitor lock; `WAITING` means parked via `wait()`, `join()`, or `LockSupport.park()`.

## Go deeper

Under the hood, Java threads follow the **Java Memory Model (JMM)** defined via **happens-before** rules rather than assuming sequential memory across CPU cores. Without a happens-before edge (releasing/acquiring a `synchronized` monitor, writing/reading a `volatile` field, `Thread.start()` before the started thread's first action, or a thread's last action before `join()` returns), CPUs and JIT compilers may reorder independent operations or reuse stale values within JMM constraints.

In Java 21+, virtual threads (`Thread.ofVirtual().start(task)`) run on carrier platform threads. Many blocking I/O operations let a virtual thread unmount so another task can use its carrier. Blocking inside `synchronized` can pin the carrier in Java 21. JDK 24 removed that source of pinning, though native calls can still pin.

## Interview questions

**Q:** What is the difference between extending `Thread` and implementing `Runnable`?
Implementing `Runnable` separates the task from the thread execution mechanism, lets your class still extend another base class, and integrates cleanly with thread pools (`ExecutorService`) where threads are reused across many tasks.

**Q:** What happens if you call `t.run()` instead of `t.start()`?
For a platform thread, calling `run()` executes the method synchronously on the caller's current thread stack like any normal method. Calling `run()` directly on a virtual thread does nothing. Only `start()` transitions the thread from `NEW` to `RUNNABLE` and creates a separate execution stack.

**Q:** What are the six states in `Thread.State`?
`NEW` (constructed, not started), `RUNNABLE` (eligible or running on CPU), `BLOCKED` (waiting to enter a `synchronized` lock), `WAITING` (indefinitely waiting via `wait()`/`join()`), `TIMED_WAITING` (sleeping or timed wait), and `TERMINATED` (execution finished).

**Q:** What is the exact difference between `volatile` and `synchronized`?
`volatile` guarantees cross-thread **visibility** and establishes ordering from a write to subsequent reads of the same variable without locking—so compound updates like `x++` are still unsafe. `synchronized` provides both **visibility** and **mutual exclusion**, allowing only one thread at a time inside sections guarded by the same monitor.

**Q:** Why does `Object.wait()` always need a `while` loop instead of an `if` statement, and why must it be inside `synchronized`?
Calling `wait()` without owning that object's monitor throws `IllegalMonitorStateException` (preventing lost wakeups between checking the condition and sleeping). Using `while` guards against **spurious wakeups** and another thread consuming the condition before the woken thread re-acquires the lock.

**Q:** How do Java 21+ virtual threads differ from platform threads?
Platform threads map 1:1 to OS kernel threads, making thousands of blocking threads expensive. Virtual threads are lightweight user-mode threads managed by the JVM and mounted onto a small pool of carrier threads, often yielding their carrier during blocking I/O.

## Practice

- Scale thread management with pools in [Java Thread Pools and Executors](/languages/java/concurrency/executors).
- Understand per-thread stacks vs shared heaps in [JVM Architecture](/languages/java/basics/jvm).
- Catch lock-scope and visibility bugs in [Debug Drills](/debug) or practice live in [AI Mock Interview](/mock).

## Key takeaways

- Always start threads with `start()` (never `run()`) and prefer `Runnable` / `Callable` tasks over subclassing `Thread`.
- Java has six `Thread.State` values: `NEW`, `RUNNABLE`, `BLOCKED`, `WAITING`, `TIMED_WAITING`, and `TERMINATED`.
- `volatile` solves visibility and ordering for single-write flags, whereas `AtomicInteger` or `synchronized` is required for atomic read-modify-write operations.
- Prevent deadlocks via consistent lock ordering, and consider Java 21+ virtual threads for massive blocking I/O concurrency.
