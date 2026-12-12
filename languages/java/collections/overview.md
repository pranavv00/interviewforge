---
title: "Java Collections Overview"
description: "Navigate Java's Collection and Map hierarchies, pick the right data structure by Big-O cost, and avoid fail-fast pitfalls."
importance: "⭐ Must Know"
emoji: "📚"
difficulty: beginner
---

The **Java Collections Framework** (JCF) provides standardized interfaces and high-performance implementations for lists, sets, queues, and key-value maps. Almost every Java coding round tests whether you can pick the right collection for the workload, explain its Big-O behavior, and avoid classic traps like `ConcurrentModificationException` or legacy `Vector`/`Stack`.

## In plain English

Think of the Collections Framework like an organized hardware workshop with different bins for different jobs:

- A **`List`** is a numbered shelf (`0, 1, 2, ...`): items stay in exact order and duplicates are fine.
- A **`Set`** is a guest check-in clipboard: duplicates are rejected automatically.
- A **`Queue`** or **`Deque`** is a ticket line (first-in, first-out) or double-ended tray.
- A **`Map`** is a locker bank labeled with keys (`userId -> User`): you jump straight to the matching locker instead of scanning every item.

## How it works

Java intentionally splits the framework into **two separate roots**: `Collection<E>` (groups of single elements) and `Map<K, V>` (key-value pairs). `Map` does *not* extend `Collection` because adding or iterating key-value entries works fundamentally differently from single-element containers.

```text
           Iterable<E>
               ▲
          Collection<E>                   Map<K, V> (separate root)
        ┌──────┼───────┐                      ▲
        │      │       │             ┌────────┼─────────┐
      List    Set    Queue        HashMap  LinkedHashMap  TreeMap
        │      │       │
   ArrayList HashSet ArrayDeque
  LinkedList TreeSet PriorityQueue
```

### Core implementations at a glance

| Interface | Implementation | Ordering | Nulls allowed? | Lookup / Access | Insert / Remove |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `List` | `ArrayList` | Insertion (index) | Yes | `O(1)` by index | `O(1)` amortized end; `O(n)` middle |
| `List` | `LinkedList` | Insertion (index) | Yes | `O(n)` by index | `O(1)` at ends; `O(n)` middle search |
| `Set` | `HashSet` | Unordered | 1 `null` | `O(1)` avg | `O(1)` avg |
| `Set` | `LinkedHashSet` | Insertion order | 1 `null` | `O(1)` avg | `O(1)` avg |
| `Set` | `TreeSet` | Sorted (`Comparable`) | Only with a null-friendly comparator | `O(log n)` | `O(log n)` |
| `Queue`/`Deque` | `ArrayDeque` | FIFO / LIFO | No (`NPE`) | `O(1)` ends | `O(1)` amortized both ends |
| `Queue` | `PriorityQueue` | Min-heap priority | No (`NPE`) | `O(1)` peek min | `O(log n)` offer / poll |
| `Map` | `HashMap` | Unordered | 1 `null` key, `null` vals | `O(1)` avg | `O(1)` avg |
| `Map` | `TreeMap` | Sorted keys | No `null` key with natural ordering | `O(log n)` | `O(log n)` |

> [!TIP]
> For both **stacks** and **queues** in Java interviews, reach for `Deque<Integer> dq = new ArrayDeque<>();`. It is faster and cleaner than legacy `Stack` (synchronized access) and avoids `LinkedList`'s per-node heap allocations.

## Worked example

Trace what happens under the hood when a developer removes items from a `List` inside an enhanced `for` loop versus using `Iterator` or `removeIf`:

```java
import java.util.*;

public class RemovalTrace {
    public static void main(String[] args) {
        List<String> items = new ArrayList<>(List.of("a", "drop", "b"));
        for (String item : items) {
            System.out.println("Visited " + item);
            if (item.equals("drop")) items.remove(item);
        }
        System.out.println(items);
    }
}
```

| Step | Execution | `items.modCount` | Iterator `expectedModCount` | Result |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Enter `for-each` | `0` | `0` (copied on `iterator()`) | Reads `"a"` cleanly |
| 2 | `next()` returns `"drop"` | `0` | `0` | Checks `expectedModCount == modCount` -> OK |
| 3 | `items.remove("drop")` | **`1`** (incremented!) | `0` (stale!) | Element removed directly on list |
| 4 | Loop calls `hasNext()` | `1` | `0` | In OpenJDK 21 the cursor and new size both equal 2. The loop ends, skipping `"b"`. |

`ArrayList` checks its modification counter in `next()`. Add a fourth item to the original list and the next call to `next()` detects the mismatch and throws `ConcurrentModificationException`. Fail-fast detection is best effort. Use `iterator.remove()` during iteration or `items.removeIf(...)` on its own.

## Code

### 1. Choosing the right collection in a real interview pattern

Counting frequencies and grouping unique items cleanly using `Map`, `Set`, and `PriorityQueue`:

```java
import java.util.*;

public class CollectionSelectionDemo {
    public static void main(String[] args) {
        List<String> words = List.of("go", "java", "go", "py", "java", "go");

        // 1. Frequency map: HashMap O(n)
        Map<String, Integer> counts = new HashMap<>();
        for (String w : words) {
            counts.merge(w, 1, Integer::sum);
        }

        // 2. Top-K with min-heap: PriorityQueue O(n log k)
        PriorityQueue<Map.Entry<String, Integer>> minHeap =
            new PriorityQueue<>(Comparator.comparingInt(Map.Entry::getValue));
        for (var entry : counts.entrySet()) {
            minHeap.offer(entry);
            if (minHeap.size() > 2) minHeap.poll();
        }

        List<String> top2 = new ArrayList<>();
        while (!minHeap.isEmpty()) top2.add(minHeap.poll().getKey());
        Collections.reverse(top2);
        System.out.println("Top 2: " + top2);
    }
}
// Output:
// Top 2: [go, java]
```

Notice `counts.merge(w, 1, Integer::sum)`—one clean line that inserts `1` on a missing key or adds `1` to the existing value.

### 2. Fixed-size `Arrays.asList` vs unmodifiable `List.of` vs mutable `ArrayList`

Understanding mutability contracts avoids surprise `UnsupportedOperationException` crashes at runtime.

```java
import java.util.*;

public class ListCreationDemo {
    public static void main(String[] args) {
        // 1. Arrays.asList: fixed size (no add/remove), allows set(), allows null
        List<String> fixed = Arrays.asList("a", "b");
        fixed.set(0, "z");

        // 2. List.of (Java 9+): truly unmodifiable, rejects null
        List<String> immutable = List.of("a", "b");

        // 3. Mutable copy for full editing
        List<String> mutable = new ArrayList<>(immutable);
        mutable.add("c");
        mutable.removeIf(s -> s.equals("a"));

        System.out.println("fixed: " + fixed);
        System.out.println("mutable: " + mutable);
    }
}
// Output:
// fixed: [z, b]
// mutable: [b, c]
```

Calling `fixed.add("c")` or `immutable.set(0, "z")` throws `UnsupportedOperationException`, and `List.of(null)` throws `NullPointerException` eagerly at creation time.

## Gotchas

| Gotcha | What happens | Fix |
| :--- | :--- | :--- |
| `new Stack<>()` for LIFO stacks | Extends `Vector`, synchronizing element access and exposing index access | Use `Deque<T> stack = new ArrayDeque<>()` with `push`/`pop`/`peek` |
| `Collections.synchronizedList` iteration | Individual calls are locked, yet iterating with `for-each` still races without manual `synchronized(list)` | Use `CopyOnWriteArrayList` (read-heavy) or explicit lock |
| `List<Integer>.remove(1)` ambiguity | Removes **index 1**, not the integer value `1`, because `remove(int)` beats `remove(Object)` | Call `list.remove(Integer.valueOf(1))` to remove by value |
| Passing `null` into `ArrayDeque` or `List.of` | `ArrayDeque` uses `null` internally as an empty sentinel and rejects `null` elements | Guard against `null` before inserting |

```java
import java.util.*;

public class RemoveOverloadGotcha {
    public static void main(String[] args) {
        List<Integer> nums = new ArrayList<>(List.of(10, 20, 30));
        nums.remove(1); // Calls remove(int index) -> removes 20!
        System.out.println("After remove(1): " + nums);

        nums.remove(Integer.valueOf(10)); // Calls remove(Object o) -> removes 10
        System.out.println("After remove(Integer.valueOf(10)): " + nums);
    }
}
// Output:
// After remove(1): [10, 30]
// After remove(Integer.valueOf(10)): [30]
```

> [!WARNING]
> Because `List<E>` defines both `E remove(int index)` and `boolean remove(Object o)`, calling `nums.remove(1)` on a `List<Integer>` always invokes the primitive `int` index overload!

## Common mistakes

1. **Using `Vector` or `Stack`**: Both are legacy Java 1.0 synchronized classes that acquire a monitor lock on every element access. Always prefer `ArrayList` or `ArrayDeque` in single-threaded code, and `java.util.concurrent` collections when threads share state.
2. **Ignoring generics (`List raw = new ArrayList()`)**: Raw types bypass compile-time checks and fail later with `ClassCastException` during iteration.
3. **Removing elements directly inside a `for-each` loop**: Can skip elements or trigger `ConcurrentModificationException`. Use `collection.removeIf(...)` or `Iterator.remove()`.
4. **Assuming `HashSet` or `HashMap` preserves insertion order**: Iteration order depends on bucket hashes and table capacity. Switch to `LinkedHashSet` or `LinkedHashMap` whenever insertion order matters.
5. **Sorting or keying mutable objects without `equals`/`hashCode` or `Comparator`**: Inserting custom objects into a `HashSet` or `TreeMap` breaks silently if equality or comparison contracts are missing or inconsistent.

## Go deeper

In multi-threaded systems, ordinary collections such as `ArrayList` and `HashMap` need synchronization for shared mutation, and `Collections.synchronizedMap(...)` serializes every call behind a single coarse mutex lock—causing severe contention under parallel reads. Instead, `java.util.concurrent` offers specialized non-blocking or fine-grained designs:

- **`ConcurrentHashMap`**. Modern OpenJDK can use compare-and-swap (CAS) to insert into empty buckets and synchronize updates to individual occupied buckets. Retrievals generally avoid blocking. Iterators are weakly consistent and do not throw `ConcurrentModificationException` for concurrent updates.
- **`CopyOnWriteArrayList`**: Copies the entire backing array on every write so readers walk an immutable snapshot with zero locking—ideal for tiny observer/listener lists, disastrous for frequent writes.
- **Fail-fast vs fail-safe**: Many ordinary collection iterators check `modCount` (`fail-fast`, best-effort detection—never rely on it for concurrency correctness!). Concurrent collections may provide weakly consistent iterators or snapshot iterators, depending on the implementation.

## Interview questions

**Q:** Why doesn't `Map` extend the `Collection` interface in Java?
`Collection<E>` models a group of single elements supporting operations like `add(E)` and `iterator()` over `E`. A `Map<K, V>` associates keys with values (`put(k, v)`, `get(k)`), which does not fit single-element signatures cleanly. Instead, `Map` exposes collection views via `keySet()`, `values()`, and `entrySet()`.

**Q:** What is the difference between `Comparable` and `Comparator`?
`Comparable<T>` defines a class's **natural ordering** inside the class itself (`compareTo(T other)`). `Comparator<T>` is an external strategy (`compare(T a, T b)`) allowing multiple custom sort orders (e.g., sort users by age, name, or join date) without modifying the target class.

**Q:** Why should you choose `ArrayDeque` instead of `Stack` or `LinkedList`?
`Stack` extends synchronized `Vector`, adding unnecessary lock overhead per operation. `LinkedList` allocates a separate `Node` wrapper object per element, hurting GC and CPU cache locality. `ArrayDeque` stores elements in a resizable circular array with `O(1)` amortized pushes/pops at both ends and much better cache performance.

**Q:** What is the difference between `Arrays.asList(...)` and `List.of(...)`?
`Arrays.asList` returns a fixed-size mutable wrapper backed by the original array: `set()` works (and mutates the array), `null` is allowed, `add`/`remove` throw `UnsupportedOperationException`. `List.of` (Java 9+) returns an unmodifiable list that rejects `set()`, `add()`, `remove()`, and `null` elements.

**Q:** What causes `ConcurrentModificationException`, and can it happen in single-threaded code?
Yes, even in single-threaded code. Iterating a `java.util` collection via `for-each` or `Iterator` while modifying its structure directly (`list.remove(x)`) can cause `modCount != expectedModCount`, triggering the fail-fast exception.

**Q:** How does `ConcurrentHashMap` achieve high concurrency without locking the entire map?
In modern OpenJDK, volatile reads and atomic operations support retrievals that generally avoid locking. Empty buckets can be populated with CAS, and updates to different buckets can proceed concurrently. Resizing can involve multiple workers.

## Practice

- Deep-dive into the three workhorses: [ArrayList in Java](/languages/java/collections/list-arraylist), [HashMap in Java](/languages/java/collections/map-hashmap), and [HashSet in Java](/languages/java/collections/set-hashset).
- Connect collections to functional pipelines in [Java Stream API](/languages/java/advanced/stream-api).
- Catch `ConcurrentModificationException` and map bugs in [Debug Drills](/debug).

## Key takeaways

- The JCF has two roots: `Collection` (`List`, `Set`, `Queue`) and `Map` (`HashMap`, `TreeMap`, `LinkedHashMap`).
- Default to `ArrayList` for lists, `ArrayDeque` for stacks/queues, `HashSet` for uniqueness, and `HashMap` for key-value lookups.
- Never mutate a collection directly inside a `for-each` loop (`ConcurrentModificationException`); use `removeIf` or `Iterator.remove()`.
- Watch `List<Integer>.remove(int)` vs `remove(Object)`, and choose `ConcurrentHashMap` over synchronized wrappers for multi-threaded sharing.
