---
title: Java Stream API
description: Build lazy Java Stream pipelines with filter, map, collect, and groupingBy while avoiding state and parallel traps.
difficulty: intermediate
---

Introduced in Java 8, the **Stream API** processes sequences of elements through declarative, composable pipelines (`filter`, `map`, `collect`) without mutating the source collection. Interviewers use stream tasks to test whether you understand **lazy evaluation**, vertical element-by-element execution, grouping collectors, and why `parallelStream()` can silently hurt performance or deadlock shared pools.

## In plain English

Think of a classic `for` loop like driving a forklift back and forth across a warehouse: first scan every box to filter damaged ones into a new pallet, then drive across the whole second pallet to stick price tags on them, then drive across a third pallet to add up totals.

A **Java Stream** works like a factory conveyor belt. Nothing moves until you flip the "collect into boxes" switch at the end (the **terminal operation**). Once you flip that switch, one item rides through the stations (`filter -> map -> limit`) one by one—and if you only asked for the first 3 matching items (`limit(3)`), the conveyor belt shuts off immediately without inspecting the rest of the warehouse!

## How it works

A Stream is **not** a data structure—it stores no elements and never mutates its source collection. Every pipeline has three parts:

```text
  Source            Intermediate Ops (LAZY)             Terminal Op (EAGER)
list.stream() ──> .filter(...) ──> .map(...) ──> .collect(Collectors.toList())
                       │                │                     │
                 Builds pipeline   Fused per-item      Triggers execution,
                 (no traversal)    vertically!         consumes stream once
```

### Intermediate vs Terminal Operations

| Kind | Examples | Behavior |
| :--- | :--- | :--- |
| **Stateless intermediate** | `filter`, `map`, `flatMap`, `peek` | Lazy; processes one item at a time straight downstream |
| **Stateful intermediate** | `sorted`, `distinct`, `limit`, `skip` | Lazy; `sorted` usually buffers all input. Sequential `distinct` can emit each first occurrence immediately while tracking seen values |
| **Terminal** | `collect`, `toList`, `reduce`, `count`, `forEach`, `findFirst`, `anyMatch` | Triggers execution, consumes the stream, returns final result or `void` |

### Primitive streams avoid boxing overhead

`Stream<Integer>` works with references to boxed integers, which may already exist. For numeric aggregation (`sum`, `average`, `max`, `IntStream.range`), use **`IntStream`**, **`LongStream`**, or **`DoubleStream`** via `mapToInt`, `mapToLong`, or `mapToDouble` respectively to keep math unboxed and fast.

> [!TIP]
> Notice `Stream.toList()` (Java 16+) vs `Collectors.toList()`: `stream.toList()` is shorter and returns an **unmodifiable** list (OpenJDK allows null elements). `Collectors.toList()` makes no mutability guarantee. Use `Collectors.toCollection(ArrayList::new)` when callers must mutate the result.

## Worked example

Trace the exact **vertical (element-by-element) evaluation order** of a lazy stream with short-circuiting `findFirst()`:

```java
import java.util.*;

public class StreamTrace {
    public static void main(String[] args) {
        List<String> names = List.of("al", "bob", "charlie", "david");
        Optional<String> match = names.stream()
            .filter(s -> { System.out.println("filter:" + s); return s.length() > 3; })
            .map(s -> { System.out.println("map:" + s); return s.toUpperCase(Locale.ROOT); })
            .findFirst();
        System.out.println(match);
    }
}
```

| Step | Element pulled | Operation executed | Outcome | Remaining items (`"david"`) |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `"al"` | `filter("al")` -> `false` | Drops `"al"`; `map` **never runs** for `"al"` | Waiting |
| 2 | `"bob"` | `filter("bob")` -> `false` | Drops `"bob"`; `map` **never runs** for `"bob"` | Waiting |
| 3 | `"charlie"` | `filter("charlie")` -> `true` | Passes filter immediately to `map`! | Waiting |
| 4 | `"charlie"` | `map("charlie")` -> `"CHARLIE"` | Reaches `findFirst()`! | - |
| 5 | Short-circuit | `findFirst()` returns `Optional.of("CHARLIE")` | **Pipeline halts**—`"david"` is never even inspected! | Never visited |

Compare that to writing separate `for` loops: naive imperative chaining would filter all 4 items, map all surviving items, and then take index `0`—whereas a lazy Stream touches only 3 elements and runs `map` once!

## Code

### 1. Filtering, `flatMap`, and `groupingBy` aggregation

`flatMap` flattens nested collections into one stream, and `Collectors.groupingBy` builds nested group summaries in one pass.

```java
import java.util.*;
import java.util.stream.*;

public class StreamCollectorsDemo {
    record Order(String customer, List<String> items, double total) {}

    public static void main(String[] args) {
        List<Order> orders = List.of(
            new Order("Maya", List.of("book", "pen"), 25.0),
            new Order("Liam", List.of("laptop"), 1200.0),
            new Order("Maya", List.of("pen", "lamp"), 45.0)
        );

        // 1. Total spend per customer using groupingBy + summingDouble
        Map<String, Double> spendByCustomer = orders.stream()
            .collect(Collectors.groupingBy(
                Order::customer, LinkedHashMap::new,
                Collectors.summingDouble(Order::total)
            ));
        System.out.println("Spend: " + spendByCustomer);

        // 2. Unique sorted items across all orders via flatMap
        List<String> uniqueItems = orders.stream()
            .flatMap(o -> o.items().stream())
            .distinct()
            .sorted()
            .toList();
        System.out.println("Items: " + uniqueItems);
    }
}
// Output:
// Spend: {Maya=70.0, Liam=1200.0}
// Items: [book, lamp, laptop, pen]
```

Notice how `flatMap(o -> o.items().stream())` merges the three per-order item lists into a single continuous stream before `distinct()` and `sorted()`.

### 2. Primitive `IntStream` + `Collectors.toMap` merge handling

When converting a list into a `Map`, always supply a merge function `(oldVal, newVal) -> ...` if duplicate keys could ever appear!

```java
import java.util.*;
import java.util.stream.*;

public class PrimitiveAndToMapDemo {
    public static void main(String[] args) {
        List<String> words = List.of("java", "go", "java", "sql");

        // Safe toMap with merge function (otherwise duplicate "java" throws IllegalStateException!)
        Map<String, Integer> counts = words.stream()
            .collect(Collectors.toMap(
                w -> w,
                w -> 1,
                Integer::sum, LinkedHashMap::new
            ));
        System.out.println("Counts: " + counts);

        // Unboxed IntStream sum & stats
        int totalChars = words.stream().mapToInt(String::length).sum();
        System.out.println("Total chars: " + totalChars);
    }
}
// Output:
// Counts: {java=2, go=1, sql=1}
// Total chars: 13
```

Calling two-arg `Collectors.toMap(k, v)` throws `IllegalStateException: Duplicate key` on the second `"java"` unless you include the third merge-function argument (`Integer::sum`).

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| Reusing a stream variable | Calling a second terminal op on the same `Stream` throws `IllegalStateException: stream has already been operated upon` | Re-create `.stream()` from source or store the collected `List` |
| Side effects in `peek()` without a terminal op | `list.stream().peek(System.out::println);` prints **nothing** because intermediate ops are lazy | Use `forEach` for required actions. Even `count()` can skip `peek` |
| Mutating external state in `parallelStream()` | `list.parallelStream().forEach(x -> sharedList.add(x))` causes race conditions and lost items | Use `.collect(Collectors.toList())` or `.toList()`—Collectors merge thread-locally and safely |
| `Collectors.toMap` with `null` values | `HashMap` supports `null` values, yet `Collectors.toMap` throws `NullPointerException` when value mapper returns `null`! | Filter nulls out or collect with `HashMap::new` manually |

```java
import java.util.List;
import java.util.stream.Stream;

public class StreamReuseGotcha {
    public static void main(String[] args) {
        Stream<Integer> s = List.of(1, 2, 3).stream().filter(n -> n > 1);
        System.out.println("Count: " + s.count());

        try {
            System.out.println("List: " + s.toList()); // Reusing consumed stream!
        } catch (IllegalStateException e) {
            System.out.println("Error: " + e.getMessage());
        }
    }
}
// Output:
// Count: 2
// Error: stream has already been operated upon or closed
```

> [!WARNING]
> **Never run blocking I/O (HTTP calls, JDBC queries) inside `parallelStream()`!** Parallel streams commonly use `ForkJoinPool.commonPool()`. Blocking its workers can delay unrelated streams and async `CompletableFuture` stages using that pool.

## Common mistakes

1. **Forgetting a terminal operation on `peek()` or `map()`**: Without a terminal op (`collect`, `count`, `forEach`), the pipeline builds a descriptor object and executes zero elements.
2. **Omitting the merge function in `Collectors.toMap`**: Works in simple tests with unique keys, then crashes in production with `IllegalStateException: Duplicate key` as soon as duplicate data arrives.
3. **Using `parallelStream()` blindly on tiny lists or `LinkedList`**: Splitting/merging threads costs far more than iterating 100 items sequentially—and `LinkedList` splits poorly (`O(n)` spliterator) compared to `ArrayList` or arrays (`O(1)` midpoint splitting).
4. **Mutating external `List` or `Map` variables inside `forEach` or `map`**: Breaks functional purity and corrupts state under parallel streams; return collected results via `Collectors` instead.
5. **Creating `Stream<Integer>` for heavy numerical summation**: Can introduce unnecessary boxing; switch to `IntStream` / `mapToInt` / `reduce`.

## Go deeper

Under the hood, Java Streams in OpenJDK link pipeline stages and wrap downstream `Sink` objects for traversal powered by a **`Spliterator`** ("splittable iterator"). Every `Spliterator` reports structural characteristics (`SIZED`, `SUBSIZED`, `ORDERED`, `SORTED`, `DISTINCT`) that let the pipeline eliminate redundant work automatically! For instance, if you call `list.stream().count()` directly on an `ArrayList` (`SIZED` without filtering), Java 9+ skips iterating elements altogether and returns `list.size()` in `O(1)`! Similarly, streaming a naturally ordered `TreeSet` (`SORTED`) with `.sorted()` without a custom comparator knows the elements are already sorted and skips the `O(n log n)` sort buffer.

When should you actually choose `parallelStream()`? Consider these factors before benchmarking: (1) large `N` (many thousands+ elements), (2) heavy CPU `Q` per element (pure CPU math, *never* blocking I/O or lock contention), (3) an easily splittable source (`ArrayList`, `IntStream.range`, arrays—not `LinkedList` or `BufferedReader.lines()`), and (4) associative, stateless operations. Compare against a sequential loop or stream on representative data.

## Interview questions

**Q:** What does "lazy evaluation" mean in Java Streams?
Intermediate operations (`filter`, `map`, `flatMap`) do not execute when called—they only record pipeline stages. Computation begins only when a terminal operation (`collect`, `count`, `findFirst`) runs, and elements flow vertically one by one so short-circuit operations like `limit(3)` or `anyMatch` can stop early without touching the whole dataset.

**Q:** Why can a Stream only be consumed once?
A stream represents a single traversal over a source (which might be a one-shot I/O reader or infinite generator like `Stream.generate`, not an in-memory collection). Once a terminal operation runs, reuse is invalid and can throw `IllegalStateException`. Explicitly close resource-backed streams such as `Files.lines` with try-with-resources.

**Q:** What is the difference between `map` and `flatMap`?
`map` transforms each element 1-to-1 (`Stream<T>` -> `Stream<R>`). `flatMap` maps each element to a `Stream<R>` (0, 1, or many elements) and flattens all inner streams into a single continuous `Stream<R>`—essential for flattening `List<List<T>>` or `Optional`.

**Q:** When does `parallelStream()` hurt performance or cause failures?
It hurts performance on small collections (ForkJoin split/merge overhead), poorly splittable sources (`LinkedList`, `Stream.iterate`), or stateful ops (`sorted`, `limit` with ordering). Worse, blocking I/O inside `parallelStream()` starves the shared global `ForkJoinPool.commonPool()`, and mutating non-thread-safe external collections causes race conditions.

**Q:** What happens when `Collectors.toMap` encounters duplicate keys?
The two-argument `Collectors.toMap(keyFn, valFn)` throws `IllegalStateException`. You must supply a third merge function (`(a, b) -> a` or `Integer::sum`) to resolve collisions cleanly.

**Q:** Why should you prefer `mapToInt` / `IntStream` over `Stream<Integer>` for numeric aggregations?
Boxing primitives for `Stream<Integer>` can allocate objects, creating GC pressure and pointer-chasing overhead. `IntStream` operates directly on primitive 32-bit `int` values and provides built-in `sum()`, `average()`, and `summaryStatistics()`.

## Practice

- Review functional interfaces powering stream lambdas in [Java Interfaces](/languages/java/oops/interfaces).
- Compare backing collection structures in [Java Collections Overview](/languages/java/collections/overview).
- Catch stream reuse and `toMap` bugs in [Debug Drills](/debug) or practice live in [Code Review](/code-review).

## Key takeaways

- Streams are **lazy**, single-use pipelines: intermediate ops do nothing until a terminal op triggers vertical element-by-element execution.
- Use `flatMap` to flatten nested streams, `Collectors.groupingBy` / `toMap(..., mergeFn)` for aggregations, and `IntStream` to avoid boxing overhead.
- Never reuse a consumed stream, mutate external collections inside stream lambdas, or run blocking I/O inside `parallelStream()`.
- `Spliterator` metadata (`SIZED`, `SORTED`) allows modern JVMs to optimize away sorts and counts when properties already hold.
