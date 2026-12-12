---
title: "HashMaps & Dictionaries"
description: "Store key-value pairs for O(1) average lookup using hash functions, collision resolution, and dynamic bucket resizing."
difficulty: beginner
---

A **HashMap** (called a `dict` in Python, `HashMap` in Java, or hash table generally) stores **key-value pairs** and retrieves the value for any key in `O(1)` average time. Instead of scanning a list element by element (`O(n)`), a hash map jumps straight to the bucket where that key belongs—making it the single most common tool for cutting `O(n^2)` interview solutions down to `O(n)`.

## In plain English

Think of checking your coat at a busy theater without standing in line to search every hanger. You hand over your coat, and a ticket machine runs your name through a quick formula that spits out hook number `42`.

Later, when you come back, you do not walk past hooks `0` through `41`. You feed your name into the exact same formula, get `42` again, and walk directly to hook `42`—even if the coatroom holds ten thousand coats.

## How it works

Under the hood, a hash map backs an ordinary **array of buckets** with a **hash function** that maps arbitrary keys (strings, integers, tuples) to valid array indices:

1. Compute an integer hash code: `h = hash(key)`.
2. Compress it into an array slot: `index = h % capacity` (often via bitwise mask `h & (capacity - 1)` when `capacity` is a power of two).
3. Store `(key, value)` inside `buckets[index]`.

```text
Example bucket indices (capacity 8, remaining slots empty)
[0] -> None
[1] -> ("bob", 19)
[2] -> ("alice", 42) -> ("zoe", 7)   <-- collision chain
[3] -> None
```

When two distinct keys land on the same bucket index—called a **collision**—hash maps handle them in one of two ways:

- **Separate chaining:** Each bucket holds a small linked list (or sometimes a tree in Java) storing all pairs that hashed to that index.
- **Open addressing:** All entries live directly inside the bucket array itself; on collision, the table probes forward (`index + 1`, quadratic step, etc.) until finding the key or an unused slot. A deleted slot can be marked so lookups continue past it.

To prevent buckets from filling up and turning `O(1)` lookups into slow `O(n)` scans, the table tracks its **load factor** (`size / capacity`). When the load factor crosses a threshold (commonly `0.75` in Java `HashMap`, or `2/3` in CPython `dict`), the runtime allocates a larger bucket array and **rehashes** every existing entry into its new slot.

| Operation | Average Time | Worst-Case Time | Space |
| :--- | :--- | :--- | :--- |
| `put(key, val)` / insert | `O(1)` amortized | `O(n)` (rehash or all keys collide) | `O(n)` total entries |
| `get(key)` / lookup | `O(1)` | `O(n)` (all keys in one bucket) | — |
| `delete(key)` | `O(1)` | `O(n)` | — |

> [!NOTE]
> Keep the fields that determine a key’s hash and equality stable while it is stored. Changing those fields can make the key unreachable.

### How to spot it

Reach for a hash map whenever a prompt asks you to:

- **"Find two elements matching a target or complement"**: Store `{value: index}` so `target - x` resolves in `O(1)` on average.
- **"Group items by signature, category, or canonical key"**: Map `{signature: list_of_items}` (e.g., grouping anagrams).
- **"Remember the first or last index where a value appeared"**: Track `{item: index}` during a single pass.
- **"Fast key-value cache or lookup table (like LRU Cache)"**: Combine a hash map for average `O(1)` key lookup with a [Doubly Linked List](/dsa/linked-list/doubly-linked-list) for `O(1)` eviction ordering.

## Worked example

Consider the classic **Two Sum**: given an unsorted integer array `nums` and an integer `target`, return the two distinct indices `[i, j]` such that `nums[i] + nums[j] == target`.

We walk left to right storing `{value: index}` in `seen`. At index `i`, we check if `needed = target - nums[i]` is already in `seen` *before* inserting `nums[i]`. Let's trace `nums = [2, 11, 7, 15]` with `target = 9`:

| Step (`i`) | `nums[i]` | `needed = 9 - nums[i]` | `needed in seen`? | Action / `seen` after step |
| :--- | :--- | :--- | :--- | :--- |
| `0` | `2` | `7` | No | Insert `2 -> 0`; `seen = {2: 0}` |
| `1` | `11` | `-2` | No | Insert `11 -> 1`; `seen = {2: 0, 11: 1}` |
| `2` | `7` | `2` | Yes (`seen[2] == 0`) | Return `[0, 2]` |

Because we query `seen` before writing `nums[i]`, duplicate targets like `nums = [3, 3], target = 6` work naturally: index `0` stores `{3: 0}`, and index `1` matches `needed = 3` at `seen[3] = 0`, returning `[0, 1]`.

## Code

### Brute force (`O(n^2)` time, `O(1)` space)

Test every pair `(i, j)` with `j > i` until finding one summing to `target`.

```python
def two_sum_brute(nums: list[int], target: int) -> list[int]:
    n = len(nums)
    for i in range(n):
        for j in range(i + 1, n):
            if nums[i] + nums[j] == target:
                return [i, j]
    return []


if __name__ == "__main__":
    print(two_sum_brute([2, 11, 7, 15], 9))  # [0, 2]
    print(two_sum_brute([3, 3], 6))          # [0, 1]
```

### Optimal (`O(n)` average time, `O(n)` space)

Store each visited number's index in a hash map so finding its complement requires one `O(1)` average lookup instead of a nested scan.

```python
def two_sum(nums: list[int], target: int) -> list[int]:
    seen: dict[int, int] = {}
    for i, num in enumerate(nums):
        needed = target - num
        if needed in seen:
            return [seen[needed], i]
        seen[num] = i
    return []


if __name__ == "__main__":
    print(two_sum([2, 11, 7, 15], 9))  # [0, 2]
    print(two_sum([3, 2, 4], 6))       # [1, 2]
    print(two_sum([3, 3], 6))          # [0, 1]
```

```java
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

public class Main {
    public static int[] twoSum(int[] nums, int target) {
        Map<Long, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            long needed = (long) target - nums[i];
            if (seen.containsKey(needed)) {
                return new int[]{seen.get(needed), i};
            }
            seen.put((long) nums[i], i);
        }
        return new int[]{};
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(twoSum(new int[]{2, 11, 7, 15}, 9))); // [0, 2]
        System.out.println(Arrays.toString(twoSum(new int[]{3, 2, 4}, 6)));       // [1, 2]
        System.out.println(Arrays.toString(twoSum(new int[]{3, 3}, 6)));          // [0, 1]
    }
}
```

Storing `seen[num] = i` *after* the `if needed in seen` check prevents matching an element with itself, and safely handles duplicate values when an earlier copy was not the answer.

### Variations

- **Group Anagrams**: Use a canonical key (sorted string or 26-count tuple) mapping `{signature: list_of_words}` (`O(N * K)` with counts).
- **Isomorphic Strings**: Maintain two maps (`s -> t` and `t -> s`) to enforce a strict one-to-one bijection between characters.
- **Subarray Sum Equals K**: Map `{running_prefix_sum: frequency}` to count subarrays with exact sum `k` in `O(n)` time via [Prefix Sum](/dsa/arrays/prefix-sum).
- **LRU Cache**: Pair a hash map (`key -> Node`) with a [Doubly Linked List](/dsa/linked-list/doubly-linked-list) so both `get` and `put` run in `O(1)` time.
- **Copy List with Random Pointer**: Map `{old_node: cloned_node}` to wire arbitrary `next` and `random` links in two linear passes.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (nested loops) | `O(n^2)` | `O(1)` | Checks up to `n(n - 1) / 2` pairs using index variables only |
| Optimal (hash map) | `O(n)` average | `O(n)` | Performs one `O(1)` average lookup/insert per item; stores up to `n` entries |

Trading `O(n)` memory for a hash map eliminates the inner loop that repeatedly searches prior indices for `target - nums[i]`.

## Common mistakes

- **Using mutable objects (lists, mutable sets) as dictionary keys:** Python raises `TypeError: unhashable type`, and mutating a Java object's fields used in `hashCode()` silently breaks lookups after insertion. Always use immutable keys (`int`, `str`, `tuple`, or `record`).
- **Overriding `equals` without overriding `hashCode` in Java:** Two logically equal objects with different default identity hash codes can land in different buckets, causing `map.get(equalKey)` to return `null`. Whenever custom objects act as keys, override both consistently.
- **Pre-populating the map before checking for complements:** Loading `{num: i}` in a first pass overwrites duplicate keys and risks matching `nums[i]` with itself (`[3, 4], target = 6`) unless you guard `j != i`. One-pass lookup-then-insert avoids both issues cleanly.
- **Assuming `O(1)` applies to long string keys:** Hashing a string of length `L` and checking equality on collision takes `O(L)` time, not `O(1)`. Mention `L` explicitly when analyzing maps keyed by words or paths.
- **Iterating over a map while adding or deleting keys:** Python can raise `RuntimeError: dictionary changed size during iteration` and Java can throw `ConcurrentModificationException`. Collect keys to delete separately or use `iterator.remove()`.

## Go deeper

Production hash tables balance memory layout, adversarial security, and worst-case guarantees far beyond basic textbook chaining:

- **Hash collisions under heavy load.** String hash randomization in Python reduces predictable collisions. OpenJDK’s `HashMap` can convert long chains to red-black trees. Tree lookup is logarithmic when hashes distinguish keys or a consistent comparison breaks ties. Equal hashes without a usable ordering can still require a linear scan.
- **Open addressing, Robin Hood hashing, and SwissTables:** Linked-list chaining allocates a node per entry and chases pointers across heap memory (cache misses). Modern high-performance hash tables (CPython's compact `dict`, Rust's `hashbrown`, Abseil's SwissTables) use **open addressing** over a flat array for cache locality:
  - **CPython `dict`** separates a sparse index array from a dense key-value entry array, preserving insertion order without a linked list.
  - **Robin Hood hashing** steals slots from entries with shorter probe distances ("rich") to keep max probe length tight ("poor"), keeping lookups fast even at high load factors (`~0.85`).
  - **SwissTables** pack 1-byte metadata fingerprints (`H2` hash tags) into 16-byte control blocks so one SIMD instruction probes 16 candidate slots in parallel.
- **HashMap vs. Balanced BST (`TreeMap`):** Hash maps win on unordered point lookups (`O(1)` average vs `O(log n)`), whereas balanced trees support sorted range queries (`floorKey`, `subMap`), guarantee strict `O(log n)` worst-case bounds without rehash spikes, and need no hash function.

## Interview questions

**Q:** What happens when two different keys produce the same hash bucket index, and how is it resolved?
**A:** That is a **hash collision**. Separate chaining stores colliding entries in a per-bucket linked list (or balanced tree when long, as in Java), whereas open addressing probes subsequent slots in the flat table using a deterministic probe sequence until finding the key or an empty slot.

**Q:** Why is `HashMap` lookup `O(1)` *average* rather than guaranteed `O(1)` worst-case?
**A:** If a poor hash function or adversarial inputs map all `n` keys to the exact same bucket, scanning that bucket degrades to `O(n)` (potentially `O(log n)` in a Java tree bucket with orderable keys). Average `O(1)` assumes uniform hashing and bounded load factor via resizing.

**Q:** Why does Java require `equals()` and `hashCode()` to follow a strict contract for map keys?
**A:** `HashMap` uses `hashCode()` first to pick a bucket and `equals()` only to compare keys inside that bucket. If `a.equals(b)` is true while `a.hashCode() != b.hashCode()`, `b` can miss `a` even when both hashes select the same bucket.

**Q:** Why shouldn't you use a `list` as a key in a Python `dict`?
**A:** Lists are mutable, so changing a list after insertion would change its hash and make the entry unreachable. Python prevents this by leaving `list` unhashable; use a `tuple` of hashable elements instead.

**Q:** When would you pick an ordered map (`TreeMap` / sorted structure) over a hash map?
**A:** Whenever you need ordered traversal, strict predecessor/successor queries (`lowerKey`/`higherKey`), range queries (`keys between A and B`), or predictable worst-case latency without sudden `O(n)` table rehashing pauses.

**Q:** How does Python's `dict` preserve insertion order without wasting memory like a separate linked hash map?
**A:** CPython stores entries densely in insertion order inside a compact array and keeps a separate sparse array of integer indices (`-1` for empty) mapped by hash—giving compact memory, cache-friendly iteration, and amortized constant-time insertion on average.

## Practice

- [Frequency Counting](/dsa/hashing/frequency-count) — use maps to tally occurrences and compare collections.
- [Sets & Uniqueness](/dsa/hashing/set-usage) — track membership and deduplicate in `O(1)` average time.
- [Prefix Sum](/dsa/arrays/prefix-sum) — pair hash maps with cumulative sums for exact subarray queries.
- [Pattern Trainer](/patterns) — spot hashing complement patterns in 30 seconds.

## Key takeaways

- Hash maps convert `O(n)` linear searches into `O(1)` average lookups by mapping keys via `hash(key) % capacity`.
- Resizing once load factor crosses a threshold (~`0.75`) keeps buckets short and amortized insertion `O(1)`.
- Always keep keys immutable (and align `hashCode`/`equals` in Java), and beware `O(L)` cost for hashing strings of length `L`.
- For Two Sum and similar complement problems, look up `target - x` *before* inserting `x` so an item never matches itself.
