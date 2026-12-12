---
title: "HashSet in Java"
description: "How HashSet enforces uniqueness via a backing HashMap, when to pick LinkedHashSet or TreeSet, and key-mutation traps."
importance: "⭐ Must Know"
emoji: "🔢"
difficulty: beginner
---

`HashSet` stores a collection of **unique** elements with `O(1)` average-time membership checks, insertions, and deletions. Interviewers use `HashSet` problems to test whether you know how Java guarantees uniqueness under the hood, why `LinkedHashSet` and `TreeSet` exist, and how broken `equals`/`hashCode` breaks duplicate detection.

## In plain English

Imagine running a VIP club guest list with a coat-check counter behind the curtain. Whenever a guest arrives (`set.add("Maya")`), the bouncer doesn't maintain a separate search engine—they hand `"Maya"` to the coat-check clerk ([`HashMap`](/languages/java/collections/map-hashmap)) as a **key**, and hang a cheap, identical paper ticket (`PRESENT`) on the hook as a placeholder value.

If `"Maya"` shows up a second time, the clerk checks hook `"Maya"`, sees it is already occupied, and tells the bouncer "already inside" (`add` returns `false`). You get instant `O(1)` deduplication without reinventing hashing.

## How it works

Look inside `java.util.HashSet`: it is literally a thin wrapper around a `HashMap<E, Object>`:

```text
HashSet<String> set
  └── map: HashMap<String, Object>
        ├── key: "Alice" ──> value: PRESENT (single shared Object dummy)
        └── key: "Bob"   ──> value: PRESENT
```

Every `HashSet` call delegates directly to `map`:

- `set.add(e)` calls `map.put(e, PRESENT) == null` (returns `true` if `e` was newly inserted, `false` if already present).
- `set.contains(e)` calls `map.containsKey(e)`.
- `set.remove(e)` calls `map.remove(e) == PRESENT`.
- `set.size()` returns `map.size()`.

### Comparing Java's three `Set` implementations

| Implementation | Backing structure | Order | `null` allowed? | Complexity (`add`/`contains`/`remove`) |
| :--- | :--- | :--- | :--- | :--- |
| `HashSet` | `HashMap` | None (hash bucket order) | Yes (one `null`) | `O(1)` average |
| `LinkedHashSet` | `LinkedHashMap` | Insertion order preserved | Yes (one `null`) | `O(1)` average |
| `TreeSet` | `TreeMap` (Red-Black Tree) | Sorted (`Comparable`/`Comparator`) | Only with a null-friendly comparator | `O(log n)` |

> [!TIP]
> Notice why `HashSet` has **no `.get(int index)` or `.get(E key)` method**: elements live in unordered hash buckets rather than sequential positions, and if `a.equals(b)` is `true`, you already hold an equal value—though Java 21+ `SequencedSet` on `LinkedHashSet` / `TreeSet` adds `getFirst()` and `getLast()`.

## Worked example

Trace what the JVM runtime executes for four calls on `Set<String> tags = new HashSet<>();`:

| Step | Call | Internal `HashMap` call | Bucket / Check | Return value & `set` state |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `tags.add("java")` | `map.put("java", PRESENT)` | Bucket empty -> inserts `("java", PRESENT)` (`prev == null`) | Returns `true`; size `1` |
| 2 | `tags.add("sql")` | `map.put("sql", PRESENT)` | Inserts `("sql", PRESENT)` (`prev == null`) | Returns `true`; size `2` |
| 3 | `tags.add("java")` | `map.put("java", PRESENT)` | Finds existing `"java"`, replaces `PRESENT` with `PRESENT`, returns old `PRESENT` (`!= null`) | Returns **`false`**; size still `2` |
| 4 | `tags.contains("sql")` | `map.containsKey("sql")` | Computes `"sql"` hash -> matches `"sql"` by reference identity or `.equals()` | Returns `true` |

Notice how `add()` returning a `boolean` saves you a lookup in coding interviews: instead of writing `if (seen.contains(x)) return true; seen.add(x);`, you can write `if (!seen.add(x)) return true;` in one hash computation!

## Code

### 1. One-pass duplicate detection and set algebra

Using `add()`'s boolean return value and `Set` bulk operations keeps code crisp and readable.

```java
import java.util.*;

public class HashSetOperationsDemo {
    public static void main(String[] args) {
        int[] nums = {4, 1, 7, 1, 9};
        Set<Integer> seen = new HashSet<>();
        for (int n : nums) {
            if (!seen.add(n)) { // True only if n was already in seen
                System.out.println("First duplicate: " + n);
                break;
            }
        }

        Set<String> a = new HashSet<>(Set.of("java", "python", "sql"));
        Set<String> b = Set.of("sql", "go", "rust");

        Set<String> intersection = new HashSet<>(a);
        intersection.retainAll(b); // Keeps only elements also in b
        System.out.println("Shared skills: " + intersection);
    }
}
// Output:
// First duplicate: 1
// Shared skills: [sql]
```

Always copy into a `new HashSet<>(a)` before calling `retainAll`, `addAll`, or `removeAll`, because those methods mutate the target set in place (and `Set.of(...)` is unmodifiable!).

### 2. Choosing `LinkedHashSet` vs `TreeSet` when order matters

If you need deterministic iteration order or sorted range queries (`ceiling`, `floor`), choose `LinkedHashSet` for insertion order or declare a `NavigableSet<T>` backed by `TreeSet` for range methods.

```java
import java.util.*;

public class SetVariantsDemo {
    public static void main(String[] args) {
        List<String> input = List.of("pear", "apple", "pear", "banana");

        Set<String> insertionOrdered = new LinkedHashSet<>(input);
        TreeSet<String> sorted = new TreeSet<>(input);

        System.out.println("Insertion order: " + insertionOrdered);
        System.out.println("Sorted order: " + sorted);
        System.out.println("Next after 'b': " + sorted.higher("b"));
    }
}
// Output:
// Insertion order: [pear, apple, banana]
// Sorted order: [apple, banana, pear]
// Next after 'b': banana
```

`TreeSet`'s neighbor searches (`higher`, `lower`, `ceiling`, `floor`) run in `O(log n)` and solve interval and nearest-match interview problems cleanly.

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| Custom objects without `equals`/`hashCode` | `new Point(1, 2)` added twice produces size `2` because `Object` uses reference identity | Override both `equals` and `hashCode` (or use `record`) |
| `TreeSet` checks `compareTo == 0`, NOT `equals()`! | If `Comparator` compares only one field (e.g., score), two items with the same score are treated as duplicates | Make `Comparator` consistent with `equals` (break ties by ID) |
| `Set.of("a", "a")` throws immediately | Unlike `new HashSet<>(List.of("a", "a"))`, `Set.of` throws `IllegalArgumentException` on duplicate literals | Deduplicate via `new HashSet<>(...)` first |
| Mutating elements inside `HashSet` | Changing a hashed field after `add()` strands the object in the wrong bucket | Keep set elements immutable |

```java
import java.util.*;

public class TreeSetComparatorGotcha {
    record Task(String name, int priority) {}

    public static void main(String[] args) {
        // Trap: comparing ONLY priority treats distinct tasks with equal priority as duplicates!
        Set<Task> buggy = new TreeSet<>(Comparator.comparingInt(Task::priority));
        buggy.add(new Task("Email", 1));
        buggy.add(new Task("Deploy", 1)); // Dropped because compare == 0!
        System.out.println("Buggy size (expected 2): " + buggy.size());

        // Fix: add tie-breaker so compare == 0 aligns with equals
        Set<Task> fixed = new TreeSet<>(
            Comparator.comparingInt(Task::priority).thenComparing(Task::name)
        );
        fixed.add(new Task("Email", 1));
        fixed.add(new Task("Deploy", 1));
        System.out.println("Fixed size: " + fixed.size());
    }
}
// Output:
// Buggy size (expected 2): 1
// Fixed size: 2
```

> [!WARNING]
> In `TreeSet`, equality is defined by `compare(a, b) == 0`—not by `.equals()`! Forgetting a tie-breaker on a custom `Comparator` silently drops distinct items that share the same sort key.

## Common mistakes

1. **Assuming `HashSet` remembers insertion order**: `HashSet` orders items by hash bucket; if you deduplicate a list and need original order preserved, use `LinkedHashSet`.
2. **Checking `if (!set.contains(x)) set.add(x);`**: Performs two hash lookups instead of one; `set.add(x)` already checks and inserts in a single call, returning `false` if `x` was already there.
3. **Forgetting `equals`/`hashCode` on custom element classes**: Without them, `HashSet` treats every `new` instance as unique even when all fields match.
4. **Sharing a mutable `HashSet` across threads without synchronization** can lose updates. Use `ConcurrentHashMap.newKeySet()` for shared membership or synchronize access.
5. **Passing `null` to `Set.of` or a naturally ordered `TreeSet`** throws `NullPointerException`. `HashSet`, `LinkedHashSet` and a `TreeSet` with a null-friendly comparator can hold one `null`.

## Go deeper

OpenJDK `HashSet` inherits `HashMap` treeification. Adding a ninth node to a list bucket attempts conversion to a red-black tree at capacity 64 or more. Below that capacity the table grows instead. Each entry also stores a reference to the shared `PRESENT` object. For large collections of numeric IDs, a primitive set can save memory by avoiding boxed keys and per-entry nodes.

On set operations, watch `setA.removeAll(collectionB)` in OpenJDK: if `setA.size() > collectionB.size()`, `AbstractSet.removeAll` iterates `collectionB` (`O(|B|)`); if `setA.size() <= collectionB.size()`, it iterates `setA` checking `collectionB.contains` (`O(|A| * cost(B.contains))`)! Passing a huge `List` as `collectionB` when `setA` is slightly smaller accidentally scans the `List` per element (`O(|A| * |B|)`)—always ensure `collectionB` is a `Set` when calling `removeAll`!

## Interview questions

**Q:** How does `HashSet` guarantee uniqueness internally?
`HashSet` is backed by a `HashMap<E, Object>`. When you call `set.add(element)`, it calls `map.put(element, PRESENT)` using `element` as the map key and a single shared dummy `Object` as the value. Since `HashMap` keys must be unique (verified via `hashCode()` and `equals()`), duplicates are rejected.

**Q:** Why does `HashSet.add(e)` return a `boolean`?
`HashMap.put(e, PRESENT)` returns `null` if `e` was not previously in the map and returns the old value (`PRESENT`) if it was. `add()` returns `oldVal == null`—giving callers `true` when added and `false` when duplicate in one lookup.

**Q:** What is the difference between `HashSet`, `LinkedHashSet`, and `TreeSet`?
`HashSet` is backed by a `HashMap` (unordered, `O(1)` avg). `LinkedHashSet` is backed by a `LinkedHashMap` (maintains insertion order, `O(1)` avg). `TreeSet` is backed by a `TreeMap` (Red-Black tree keeping elements sorted, `O(log n)`, rejects `null` with natural ordering).

**Q:** What happens if two different objects have the same `hashCode()` in a `HashSet`?
They land in the same bucket (a hash collision). `HashSet` then compares them with `.equals()`: if `equals()` returns `false`, both are stored in that bucket's chain/tree; if `equals()` returns `true`, the duplicate is rejected.

**Q:** Why might `TreeSet` reject an item even though `a.equals(b)` is `false`?
`TreeSet` determines membership equality using `compareTo` / `Comparator.compare` (`== 0`), not `.equals()`. If your comparator returns `0` for two distinct objects with the same sort score, `TreeSet` treats them as duplicates.

**Q:** How do you create a thread-safe `HashSet` in modern Java without coarse synchronization?
Use `ConcurrentHashMap.newKeySet()`, which returns a thread-safe `Set<E>` backed directly by a `ConcurrentHashMap` with non-blocking reads and fine-grained bucket locking.

## Practice

- Understand the backing map internals in [HashMap in Java](/languages/java/collections/map-hashmap).
- Apply `Set` patterns to coding interviews in [Sets & Uniqueness](/dsa/hashing/set-usage).
- Spot `equals` and comparator pitfalls in [Debug Drills](/debug) or drill speed in [Arena](/arena).

## Key takeaways

- `HashSet` delegates everything to a backing `HashMap<E, Object>`, storing elements as keys mapped to a shared dummy `PRESENT` constant.
- Use `if (!set.add(x))` to detect duplicates in a single `O(1)` average hash lookup.
- Switch to `LinkedHashSet` for insertion order or `TreeSet` for sorted order and `O(log n)` range queries (`higher`, `ceiling`).
- Keep set elements immutable, override `equals` + `hashCode` together, and ensure `TreeSet` comparators break ties consistently with `equals`.
