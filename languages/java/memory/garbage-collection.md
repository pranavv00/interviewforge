---
title: "Garbage Collection in Java"
description: "Understand GC roots, generational collection, G1 vs ZGC pause trade-offs, and how to diagnose heap leaks in Java."
importance: "🔥 High Frequency"
emoji: "🗑️"
difficulty: advanced
---

Java's **Garbage Collector** (GC) automatically tracks heap objects and reclaims memory that live threads can no longer reach, eliminating manual `free()` bugs and dangling pointers. Senior Java interviews dive straight into GC reachability, generational collection, Stop-The-World (STW) pauses, G1 vs ZGC trade-offs, and why Java applications can still suffer catastrophic memory leaks.

## In plain English

Think of the JVM Heap like a massive library workspace. Every student working at a desk (`active threads`) keeps bookmarks pointing to the books they are actively reading (`GC Roots`). Any book reachable by following a chain of references from a bookmark stays on the shelves; any book left behind on a table with zero path back to any active bookmark is **garbage** and gets hauled away.

Notice that most scraps of paper (`new StringBuilder()`, temporary `Iterator`s) are thrown out within seconds, while reference dictionaries stay on the desk for hours. So instead of halting the entire library every five minutes to audit every shelf, the cleanup crew checks only the "scratch desk" (**Young Generation**) constantly and inspects the main archive (**Old Generation**) far less often.

## How it works

### 1. Reachability from GC Roots (Not Reference Counting!)

The JVM does **not** use naive reference counting (which fails on cyclic references like `nodeA.next = nodeB; nodeB.next = nodeA;`). Instead, tracing collectors walk the object graph starting from **GC Roots**:

- Live references in thread stacks and registers
- References in static fields of reachable classes
- Active JNI (native C/C++) references and monitor lock objects

Any object unreachable from all GC Roots—even two objects pointing to each other in an isolated island—is eligible for collection.

### 2. Generational Heap Layout

Based on the **Weak Generational Hypothesis** (most objects die almost immediately after allocation), collectors like Parallel GC and G1 split memory logically into generations:

```text
+------------ Young Generation ------------+   +-- Old Generation --+
|   Eden   | Survivor S0 | Survivor S1     |   |  Tenured Objects   |
+----------+-------------+-----------------+   +--------------------+
     │            ▲               │                       ▲
     └─ Minor GC ─┴─ ping-pong ───┴── promotes at age 15 ─┘
```

1. **Eden**: Nearly all `new` objects allocate here via fast lock-free **TLABs** (Thread-Local Allocation Buffers—pointer bump in nanoseconds).
2. **Minor GC** in a traditional copying collector pauses application threads, copies surviving young objects into the other survivor space or promotes them, then reclaims the evacuated spaces.
3. **Promotion (tenuring)**. Surviving objects can move to the old generation once they reach the collector's age threshold, or earlier if survivor space runs short. In HotSpot collectors that use it, `MaxTenuringThreshold` is an upper bound.
4. **Mixed and full collections** differ by collector. G1 mixed collections evacuate young regions and selected old regions after concurrent marking. A G1 full collection pauses application threads for whole-heap compaction.

### Comparing modern JVM collectors

| Collector | Strategy | Pause behavior | Best suited for |
| :--- | :--- | :--- | :--- |
| **Serial GC** | Single-threaded mark-sweep-compact | High | Tiny single-core containers / CLI tools |
| **Parallel GC** | Multi-threaded Young & Old STW | Workload-dependent | Batch jobs prioritizing raw CPU throughput |
| **G1 GC** (common HotSpot server default) | Region-based heap, incremental evacuation | Soft pause target | General microservices balancing throughput & latency |
| **ZGC** (Generational) | Colored pointers + load barriers, concurrent relocation | Targets sub-millisecond pauses | Latency-sensitive APIs & huge multi-GB heaps |

> [!TIP]
> G1 divides the heap into equal-sized regions. During mixed collections it selects old regions based on reclaimable space and predicted evacuation cost. `-XX:MaxGCPauseMillis` is a goal, not a deadline.

## Worked example

Trace how two objects evolve across allocation, Minor GC, and promotion inside a generational collector (`MaxTenuringThreshold = 2` for illustration):

- `temp` (`new byte[1024]`) is created inside a loop and goes out of scope immediately.
- `session` (`new UserSession()`) stays stored in an active `ConcurrentHashMap` cache referenced from a static field (a GC Root).

| Step | Heap event | `temp` location & status | `session` location & status | Collector cost |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Allocation | Allocated in Thread 1's TLAB inside **Eden** | Allocated in Thread 1's TLAB inside **Eden** | ~few CPU instructions (pointer bump) |
| 2 | Minor GC #1 | Unreachable from GC Roots -> **not copied**; memory reclaimed automatically! | Reachable via `static` map -> copied to **Survivor S0** (`age = 1`) | Root scanning and live-object copying |
| 3 | Minor GC #2 | Gone | Still live -> copied from `S0` to **Survivor S1** (`age = 2`) | Fast copying evacuation |
| 4 | Minor GC #3 (illustrative promotion) | - | Reaches threshold (`age == 2`) -> promoted to **Old Generation** | Avoids copying `session` on future Minor GCs |

A copying collector reclaims evacuated space in bulk. It still pays for scanning roots and incoming references as well as copying survivors.

## Code

### 1. Observing memory leaks in Java despite active GC

Garbage Collection only collects *unreachable* objects—holding stale references in static caches, unclosed listeners, or missing `equals`/`hashCode` keys still triggers `OutOfMemoryError`.

```java
import java.lang.ref.WeakReference;
import java.util.*;

public class ReachabilityAndLeakDemo {
    static class Key {
        final String id;
        Key(String id) { this.id = id; }
        // Missing equals & hashCode -> every new Key("k") becomes a leaked duplicate entry!
    }

    public static void main(String[] args) {
        Map<Key, String> badCache = new HashMap<>();
        badCache.put(new Key("session-1"), "payload");
        System.out.println("Lookup with new Key: " + badCache.get(new Key("session-1")));

        // WeakReference allows GC to reclaim the referent once no strong references remain
        Object heavy = new byte[1024 * 1024];
        WeakReference<Object> weak = new WeakReference<>(heavy);
        heavy = null; // Clear strong reference; object is now weakly reachable only
        System.out.println("Weak ref alive before pressure: " + (weak.get() != null));
    }
}
// Output (weak ref check may be true or false depending on whether GC ran):
// Lookup with new Key: null
// Weak ref alive before pressure: true
```

The local `badCache` dies with the example. A long-lived cache that repeatedly inserts new identity-based keys for the same session can retain duplicate entries indefinitely. Stale `ThreadLocal` values on pooled threads are another source of unwanted retention.

### 2. Inspecting live GC collectors via `ManagementFactory`

You can query which Young and Old collectors your JVM actually uses at runtime without guessing flags.

```java
import java.lang.management.GarbageCollectorMXBean;
import java.lang.management.ManagementFactory;

public class ActiveGcInfoDemo {
    public static void main(String[] args) {
        for (GarbageCollectorMXBean bean : ManagementFactory.getGarbageCollectorMXBeans()) {
            System.out.println(bean.getName() + " -> collections=" + bean.getCollectionCount());
        }
    }
}
// Example output with G1 (names and counts vary):
// G1 Young Generation -> collections=0
// G1 Concurrent GC -> collections=0
// G1 Old Generation -> collections=0
```

`GarbageCollectorMXBean` reports counts and accumulated collection time. For pause causes and phases, inspect HotSpot GC logs with `-Xlog:gc*` (Java 9+).

## Gotchas

| Gotcha | What happens | Fix |
| :--- | :--- | :--- |
| Calling `System.gc()` in app code | Only a hint—and may cause a costly full collection or a concurrent cycle, depending on collector and flags | Remove `System.gc()`; use `-XX:+DisableExplicitGC` in production |
| Overriding `finalize()` for cleanup | Deprecated & scheduled for removal: can delay reclamation, runs unpredictably, and can resurrect dead objects! | Use `try-with-resources` (`AutoCloseable`) or `java.lang.ref.Cleaner` |
| Setting `-Xms` != `-Xmx` in low-latency services | Resizing heap dynamically mid-traffic causes extra GC pauses | Set `-Xms` equal to `-Xmx` in dedicated containers |
| Ignoring off-heap / Metaspace memory | `ByteBuffer.allocateDirect`, JNI, or dynamic classes live *outside* `-Xmx` and can trigger OS OOM-killer | Budget container RAM above `-Xmx` (`-Xmx` ~70-75% of container limit) |

```java
import java.lang.ref.Cleaner;

public class ModernCleanerDemo {
    private static final Cleaner CLEANER = Cleaner.create();

    static class NativeResource implements AutoCloseable {
        private final Cleaner.Cleanable cleanable;
        NativeResource(String id) {
            // Cleanup action MUST NOT capture 'this', or the object stays strongly reachable forever!
            this.cleanable = CLEANER.register(this, () ->
                System.out.println("Cleaned resource " + id)
            );
        }
        @Override public void close() { cleanable.clean(); }
    }

    public static void main(String[] args) {
        try (var res = new NativeResource("handle-7")) {
            System.out.println("Using resource");
        }
    }
}
// Output:
// Using resource
// Cleaned resource handle-7
```

> [!WARNING]
> When registering a `Cleaner` safety net, **never** capture `this` inside the cleanup lambda! Capturing `this` creates a strong reference from the `Cleaner` thread back to the object, guaranteeing it can never become phantom-reachable and leaking forever.

## Common mistakes

1. **Thinking "Java has automatic GC, so memory leaks are impossible"**: Static maps, unbounded caches, unclosed streams/sockets, inner non-static classes holding outer references, and `ThreadLocal` values on worker pools are classic Java memory leaks.
2. **Tuning dozens of obscure GC flags prematurely**: Start with G1 defaults + `-Xmx` + `-Xlog:gc*`, inspect actual pause causes (`humongous allocations`, `to-space exhausted`), and benchmark Generational ZGC if sub-millisecond pauses are required.
3. **Allocating giant arrays slightly over half a G1 region (`> 50%` region size)**: G1 treats these as **humongous objects** and allocates them straight into Old Gen regions, which can increase fragmentation and trigger full collections.
4. **Creating memory pressure from unnecessary boxing**: Boxing millions of `Long` or `Integer` objects in streams or `HashMap<Integer, Integer>` spikes Minor GC frequency even though none of them leak permanently.
5. **Forgetting container memory limits (`-XX:MaxRAMPercentage`)**: Setting `-Xmx` right up to the Docker container RAM limit leaves no room for Metaspace, thread stacks (`~1 MB/thread`), or direct buffers—which may lead Linux to kill the JVM without an `OutOfMemoryError` log.

## Go deeper

Two production internals separate senior engineers during GC deep dives:

1. **How does Minor GC inspect Young Gen in milliseconds without scanning a 32 GB Old Gen for incoming pointers?**
   Collectors such as G1 use write barriers to track reference updates. Card tables and remembered sets identify parts of the heap that might point into regions being collected, avoiding a full old-generation scan.
2. **How does ZGC target `< 1 ms` pauses even on 100 GB+ heaps?**
   In G1, moving live objects still requires a Stop-The-World pause so application threads don't read stale addresses mid-copy. ZGC eliminates the relocation STW pause using **colored pointers** (metadata bits embedded inside 64-bit object references) and **load barriers** (small checks emitted on heap reference reads). If an application thread reads a reference to an object currently being relocated concurrently, the load barrier detects the color bit, helps move/resolve the forwarding address on the spot, and self-heals the pointer—reducing pause time without a hard latency guarantee.

## Interview questions

**Q:** How does Java determine whether an object is garbage? Can reference cycles cause leaks?
The JVM uses **tracing GC starting from GC Roots** (stack local variables, static class fields, active JNI refs, monitors), not reference counting. If `A` and `B` reference each other in a cycle with no path from any GC Root, both are unreachable and collected cleanly.

**Q:** Why does the JVM split the heap into Young Generation (Eden + Survivors) and Old Generation?
The **Weak Generational Hypothesis** observes that most objects die shortly after allocation. Dividing the heap lets fast Minor GCs collect Eden frequently by copying only the tiny fraction of live survivors, avoiding repeated full-heap scans over long-lived data.

**Q:** What happens during a Minor GC vs a Major/Full GC?
A young collection reclaims young-generation space and may promote survivors. A mixed G1 collection also reclaims selected old regions. A full G1 collection covers the entire heap. The term “major GC” varies by collector, so check the actual log event.

**Q:** How do you compare G1 GC and ZGC?
**G1 GC** balances throughput and pause-time goals by splitting the heap into regions and evacuating garbage-dense regions incrementally during short STW pauses. **ZGC** (especially Generational ZGC) uses colored pointers and load barriers to relocate objects concurrently, targeting sub-millisecond STW pauses even on multi-gigabyte heaps at a slight CPU/memory overhead.

**Q:** How can a Java program still leak memory and throw `OutOfMemoryError`?
By keeping unintended **strong references** alive from GC Roots—such as unbounded static `Map`s/lists, `ThreadLocal` variables on pooled threads without `.remove()`, unclosed streams/listeners, or custom `HashMap` keys missing `equals`/`hashCode`.

**Q:** Why shouldn't you use `System.gc()` or `finalize()`?
`System.gc()` requests collection, which the JVM may ignore or handle concurrently. It can also cause a long pause. `finalize()` is deprecated for removal because it runs unpredictably and may never run, slows down allocation/collection, and can resurrect dead objects. Use `try-with-resources` or `Cleaner`.

## Practice

- Connect heap allocation to thread stacks and Metaspace in [JVM Architecture](/languages/java/basics/jvm).
- Review how thread pools interact with `ThreadLocal` leaks in [Java Thread Pools and Executors](/languages/java/concurrency/executors).
- Catch unclosed resource leaks in [Debug Drills](/debug) or practice senior deep dives in [AI Mock Interview](/mock).

## Key takeaways

- Tracing GC collects unreachable objects starting from **GC Roots** (stacks, statics, JNI), handling circular references automatically.
- Generational collectors optimize for short-lived objects via fast TLAB Eden allocation and copying Minor GCs.
- G1 balances throughput with a soft pause target. Generational ZGC targets sub-millisecond pauses via concurrent relocation and load barriers.
- Memory leaks still happen via stale strong references (`static` collections, `ThreadLocal`, broken `hashCode`/`equals`), and cleanup should use `try-with-resources` instead of `finalize()`.
