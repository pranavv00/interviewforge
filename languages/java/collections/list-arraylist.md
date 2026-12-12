---
title: "ArrayList in Java"
description: "How ArrayList resizes its backing array, why random access is O(1), and how it beats LinkedList in real hardware caches."
importance: "⭐ Must Know"
emoji: "📑"
difficulty: beginner
---

`ArrayList` is Java's resizable dynamic array implementing the `List` interface—and a common default for indexed sequences. Interviewers expect you to know how its internal capacity grows, why appending is `O(1)` amortized, and why `ArrayList` almost always outperforms `LinkedList` in practice.

## In plain English

Think of an `ArrayList` like reserving a row of numbered theater seats (`0, 1, 2, ...`) for friends. Looking up seat `#42` takes one instant step because every seat sits side by side in a contiguous row.

If ten seats fill up and an eleventh friend arrives, you cannot squeeze an extra chair onto the end of that wall. Instead, you book a larger 15-seat row across the aisle, walk the ten friends over (`O(n)`), and continue seating new arrivals effortlessly (`O(1)`) until the 15-seat row fills too.

## How it works

Internally, `ArrayList<E>` maintains two core fields:

- `Object[] elementData`: A contiguous array holding references to elements on the heap.
- `int size`: How many logical slots are currently populated (`0 <= size <= elementData.length`).

```text
elementData (capacity = 6, size = 4)
+--------+--------+--------+--------+--------+--------+
|  @0xA  |  @0xB  |  @0xC  |  @0xD  |  null  |  null  |
+--------+--------+--------+--------+--------+--------+
    [0]      [1]      [2]      [3]      [4]      [5]
                                         ▲
                                        size (next append lands here in O(1))
```

### Lazy allocation and 1.5x growth

1. **Lazy default capacity**: In modern OpenJDK (`new ArrayList<>()`), `elementData` starts as a shared zero-length array (`DEFAULTCAPACITY_EMPTY_ELEMENTDATA`)—allocating **zero** array slots until you insert the first element, at which point capacity jumps to **`10`**.
2. **Growth formula**: When `size == elementData.length` and `add(e)` runs, OpenJDK normally uses `newCapacity = oldCapacity + (oldCapacity >> 1)` (**1.5x** growth, e.g., `10 -> 15 -> 22 -> 33`), allocates a new `Object[]`, and copies elements via `Arrays.copyOf` (`System.arraycopy`).
3. **Why 1.5x gives `O(1)` amortized append**: Because capacity grows geometrically, doubling/1.5x-ing happens exponentially less often as `n` grows. Across `n` appends, total copied elements sum to a geometric series bounded by `~3n`, making the amortized cost per append `O(1)`.

| Operation | Time complexity | Why |
| :--- | :--- | :--- |
| `get(index)` / `set(index, val)` | `O(1)` | Direct offset math on contiguous `Object[]` |
| `add(element)` (end) | `O(1)` amortized (`O(n)` worst on resize) | Increments `size` unless array must grow |
| `add(index, element)` / `remove(index)` | `O(n)` | Shifts `size - index` references on insert, `size - index - 1` on removal via `System.arraycopy` |
| `contains(val)` / `indexOf(val)` | `O(n)` | Linear scan calling `.equals()` |
| `clear()` | `O(n)` | Loops to null out slots `0..size-1` so GC can reclaim elements |

> [!TIP]
> If you know upfront a list will hold roughly `10,000` items, initialize `new ArrayList<>(10_000)` (or call `ensureCapacity(10_000)`). With the growth sequence above, capacity first reaches 10,000 or more at 14,053 after 18 growth copies. Pre-sizing avoids those copies.

## Worked example

Trace the internal array `capacity`, `size`, and copy work when adding 12 elements to a default `new ArrayList<>()`:

| Call | `size` before | `capacity` (`elementData.length`) | Action by `ArrayList` | Elements copied |
| :--- | :--- | :--- | :--- | :--- |
| `new ArrayList<>()` | `0` | `0` (shared empty array) | Lazy init; zero array memory allocated yet | `0` |
| `add("e1")` | `0` | `0 -> 10` | Allocates `new Object[10]`, writes slot `[0]` | `0` |
| `add("e2")` .. `add("e10")` | `1..9` | `10` | Direct write at `elementData[size++]` | `0` |
| `add("e11")` | `10` | `10 -> 15` (`10 + 5`) | `elementData` full -> allocates `Object[15]`, `System.arraycopy` 10 refs, writes `[10]` | `10` |
| `add("e12")` | `11` | `15` | Direct write at `[11]` | `0` |

Notice two things: shrinking (`remove`) **never** automatically shrinks `elementData.length` back down (call `trimToSize()` manually if needed after bulk deletions), and `remove` nulls out the trailing slot `elementData[--size] = null;` specifically to prevent **loitering** memory leaks!

## Code

### 1. Pre-sizing, `subList` views, and converting to arrays

Knowing `subList` is a live view—not an independent copy—prevents subtle bugs when slicing lists.

```java
import java.util.*;

public class ArrayListMechanicsDemo {
    public static void main(String[] args) {
        List<String> items = new ArrayList<>(16); // Pre-sized capacity
        items.addAll(List.of("a", "b", "c", "d", "e"));

        // subList returns a LIVE view backed by the original ArrayList!
        List<String> middle = items.subList(1, 4); // ["b", "c", "d"]
        middle.clear(); // Removes "b", "c", "d" from items in one shift!
        System.out.println("After subList.clear(): " + items);

        // Modern typed array conversion (Java 11+)
        String[] arr = items.toArray(String[]::new);
        System.out.println("As array: " + Arrays.toString(arr));
    }
}
// Output:
// After subList.clear(): [a, e]
// As array: [a, e]
```

Using `items.subList(1, 4).clear()` is the cleanest idiom in Java for removing a contiguous slice of elements in a single `System.arraycopy` pass rather than `O(k * n)` repeated single removals.

### 2. Why `ArrayList` beats `LinkedList` on modern CPUs

Even though textbooks say `LinkedList` offers "`O(1)` middle insertion," you still pay `O(n)` just to walk to the middle unless you already hold a `ListIterator`—and `ArrayList` stores references contiguously in CPU L1/L2 cache lines.

```java
import java.util.*;

public class SafeIterationAndCopyDemo {
    public static void main(String[] args) {
        List<Integer> scores = new ArrayList<>(List.of(10, 45, 20, 80, 30));

        // Remove all scores < 30 safely in O(n) time
        scores.removeIf(s -> s < 30);
        System.out.println("Passing scores: " + scores);

        // Independent copy before sorting so original order isn't lost if needed
        List<Integer> sorted = new ArrayList<>(scores);
        sorted.sort(Comparator.reverseOrder());
        System.out.println("Sorted desc: " + sorted);
    }
}
// Output:
// Passing scores: [45, 80, 30]
// Sorted desc: [80, 45, 30]
```

Notice `ArrayList.removeIf(...)` uses an internal bitmap pass followed by a single compaction sweep—achieving true `O(n)` instead of the `O(n^2)` cost of calling `list.remove(i)` repeatedly in a naive loop!

## Gotchas

| Gotcha | Why it surprises people | Safe fix |
| :--- | :--- | :--- |
| `subList` structural modification | Adding/removing directly on the parent list invalidates any active `subList` -> `ConcurrentModificationException` | Treat `subList` as short-lived, or wrap `new ArrayList<>(list.subList(...))` |
| Removing in forward index loop | Removing index `i` shifts `i+1` into slot `i`, so `i++` skips the very next item! | Use `list.removeIf(...)` or iterate backward (`i = size - 1` down to `0`) |
| `new ArrayList<>(10)` confusion | `list.size()` is still `0`, not `10`; `list.set(5, x)` throws `IndexOutOfBoundsException` | `10` is initial **capacity**, not initial elements |
| `remove(int)` vs `remove(Object)` | On `List<Integer>`, `list.remove(2)` deletes index `2`, not value `2` | Call `list.remove(Integer.valueOf(2))` |

```java
import java.util.*;

public class ForwardRemoveSkipGotcha {
    public static void main(String[] args) {
        List<Integer> buggy = new ArrayList<>(List.of(2, 2, 3));
        for (int i = 0; i < buggy.size(); i++) {
            if (buggy.get(i) == 2) buggy.remove(i); // Skips the second 2!
        }
        System.out.println("Buggy forward remove: " + buggy);

        List<Integer> clean = new ArrayList<>(List.of(2, 2, 3));
        clean.removeIf(x -> x == 2);
        System.out.println("Clean removeIf: " + clean);
    }
}
// Output:
// Buggy forward remove: [2, 3]
// Clean removeIf: [3]
```

> [!WARNING]
> Passing `Arrays.asList(arr)` into `Collections` algorithms or returning it from an API returns a fixed-size list backed directly by `arr`—any `.add()` or `.remove()` throws `UnsupportedOperationException` at runtime. Always wrap `new ArrayList<>(Arrays.asList(arr))` when callers expect mutability.

## Common mistakes

1. **Assuming `new ArrayList<>(100)` creates 100 list elements**: Capacity only pre-allocates the backing array; `size()` remains `0`, so calling `get(0)` or `set(0, val)` throws `IndexOutOfBoundsException`.
2. **Picking `LinkedList` over `ArrayList` for "faster insertions"**: Unless you are strictly adding/removing at the ends (where `ArrayDeque` is still faster!) or holding an active `ListIterator`, `LinkedList` incurs `O(n)` pointer traversal, per-node memory overhead, and severe cache misses.
3. **Writing a naive forward index loop to remove matching items**: Shifting elements left causes consecutive matches to be skipped and can cost `O(n^2)` overall. `ArrayList.removeIf` takes `O(n)` for a constant-time predicate.
4. **Calling `list.remove(x)` repeatedly from the front (`remove(0)`)**: Using `ArrayList` as a FIFO queue makes every dequeue `O(n)` (up to `O(n^2)` in queue work during BFS). Use `ArrayDeque` instead.
5. **Forgetting `ArrayList` holds references, not primitive `int`s**: With typical compressed references and distinct boxed values, an `ArrayList<Integer>` can store 4-byte references to 16-byte heap `Integer` objects (~20 bytes/item vs 4 bytes/item in `int[]`). Use primitive `int[]` in tight memory or numeric loops.

## Go deeper

Look closely at the **hardware memory hierarchy** to understand why Java engineers rarely use `LinkedList`. On a JVM with 4-byte references, a 64-byte cache line can hold 64 / 4 = 16 references. A `LinkedList` also allocates a node per element (for example, a 12-byte header plus three 4-byte references = 24 bytes), and following scattered nodes can cause more cache misses.

Note also `ArrayList`'s **`modCount` and `subList` internals**: `SubList` does not copy elements; it stores `(parent, offset, size)` and shares `parent`'s `elementData`. Meanwhile, **`ArrayList.removeIf`** deserves credit for a smart algorithm: instead of shifting the tail array left on every deleted element (`O(n^2)`), it evaluates the predicate once in pass 1, records matching indices in a compact bitmap, and in pass 2 shifts kept items directly into their final slots in `O(n)` total time with minimal array writes.

## Interview questions

**Q:** What is the internal data structure behind `ArrayList`, and how does its capacity grow?
`ArrayList` is backed by a dynamically resized `Object[]` array. Constructed with no arguments, it starts lazily at capacity `0` and allocates capacity `10` on the first `add`. Whenever full, it allocates a new array of size `oldCapacity + (oldCapacity >> 1)` (1.5x) and copies existing references via `Arrays.copyOf`.

**Q:** Why is appending to an `ArrayList` `O(1)` amortized even though resizing takes `O(n)`?
Because capacity grows geometrically by 1.5x, resizes happen only at exponentially spaced sizes (`10, 15, 22, 33, ...`). Summing the copies over `n` insertions forms a geometric series bounded by `O(n)` total work, giving `O(n) / n = O(1)` average work per append.

**Q:** Does removing elements from an `ArrayList` shrink its backing array automatically?
No. `remove` shifts trailing elements left, decrements `size`, and sets the vacated last slot to `null` (so GC can collect the removed object), leaving capacity unchanged. Call `trimToSize()` explicitly if you need to reclaim backing array memory after a large shrinkage.

**Q:** When—if ever—is `LinkedList` actually better than `ArrayList`?
Almost never in modern Java! For FIFO queues or stacks, `ArrayDeque` beats `LinkedList` in both speed and memory. `LinkedList` only wins in the narrow case where you already hold a `ListIterator` pointing into the middle of a list and insert/delete repeatedly without random indexing—or need a `Deque` that allows `null` elements.

**Q:** What is the difference between `size()` and capacity in `ArrayList`?
`size()` is the number of elements currently stored in the list (`0` initially, even with `new ArrayList<>(100)`). Capacity is `elementData.length`—the allocated array slots available before the next resize.

**Q:** How does `ArrayList.removeIf` avoid `O(n^2)` performance when removing many elements?
Instead of shifting elements on every deletion, `removeIf` executes a two-pass algorithm: it collects indices to delete in a bitmap, then compacts the surviving elements forward in a single `O(n)` pass and nulls out the unused tail.

## Practice

- Compare `ArrayList` with all sibling containers in [Java Collections Overview](/languages/java/collections/overview).
- Learn the underlying concept in [Array Basics](/dsa/arrays/basics).
- Spot `remove(int)` and loop-removal bugs in [Debug Drills](/debug) or test yourself in [Arena](/arena).

## Key takeaways

- `ArrayList` wraps a contiguous `Object[]`, giving `O(1)` random access and `O(1)` amortized append via 1.5x geometric resizing.
- Pre-size with `new ArrayList<>(expectedSize)` when the target count is roughly known to avoid repeated resize copies.
- Prefer `ArrayList` (or `ArrayDeque` for queues/stacks) over `LinkedList` due to CPU cache locality and lower per-element memory overhead.
- Use `removeIf(...)` instead of forward index removal, and remember `subList(...)` returns a live view backed by the parent list.
