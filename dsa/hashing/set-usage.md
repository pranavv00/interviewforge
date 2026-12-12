---
title: "Sets & Uniqueness"
description: "Use hash sets for O(1) membership checks, fast deduplication, and clean set algebra like intersection and sequence detection."
difficulty: beginner
---

A **Set** (like Python's `set` or Java's `HashSet`) stores a collection of **unique** elements with no duplicates and gives `O(1)` average time for insertions, deletions, and membership tests (`in` / `contains`). Backed internally by a hash table that stores keys without values, sets turn slow `O(n)` list scans (`if x in visited_list`) into instant lookups.

## In plain English

Think of a VIP guest list checked on a tablet at a concert door. Even if 50,000 fans show up, typing someone's name instantly answers *"Yes, on the list"* or *"No"* without reading down all 50,000 names line by line—and adding the same guest twice does nothing because a person is either on the list or not.

## How it works

Most interview sets are **hash sets**: some store keys directly, while Java’s `HashSet` uses a map with a shared dummy value. A simple indexing formula is `hash(x) % capacity` so adding, removing, and checking membership average `O(1)`.

```text
Array A: [4, 9, 5]     --->   HashSet A: {4, 5, 9}
                                           |
Scan B:  [9, 4, 9, 8, 4]                   |  O(1) lookup per element
         |  |                              v
         +--+------> both in Set A -> Output [9, 4] (remove matches)
```

Sets directly power three fundamental operations:

- **Deduplication:** Converting an array of `n` elements into a set strips duplicates in `O(n)` average time.
- **Membership ("seen before?"):** Checking `x in seen` while iterating detects duplicates or cycles in `O(1)` per element instead of `O(n)` linear list scans.
- **Set algebra (Intersection, Union, Difference):** Intersection can use `O(min(n, m))` space. A union can contain `n + m` distinct values.

| Operation | List / Unsorted Array | Hash Set (`set` / `HashSet`) | Sorted Tree Set (`TreeSet`) |
| :--- | :--- | :--- | :--- |
| Check membership (`has(x)`) | `O(n)` | `O(1)` average | `O(log n)` |
| Insert `add(x)` | `O(1)` amortized append (dynamic array) | `O(1)` average (dedupes) | `O(log n)` |
| Delete `remove(x)` | `O(n)` (shift or search) | `O(1)` average | `O(log n)` |
| Ordered iteration / range query | Preserves insertion order | Arbitrary order | Always sorted |

> [!TIP]
> For intersection, hash the smaller input and scan the larger. Difference is directional. For `A - B`, build a set from `A` and discard each member of `B`.

### How to spot it

Look for a set whenever a problem statement involves:

- **"Return unique elements" or "remove duplicates"**: Hash sets enforce uniqueness automatically.
- **"Contains duplicate?" or "have we visited this state/node before?"**: Store visited items, coordinates `(r, c)`, or graph nodes in a `seen` set.
- **"Intersection, union, or missing elements between two collections"**: Build a set on one collection and scan the other in `O(1)` per lookup.
- **"Longest consecutive sequence in an unsorted array"**: Dump all numbers into a set, then count streak lengths starting only at numbers where `x - 1` is *not* in the set (`O(n)` total).

## Worked example

Consider **Intersection of Two Arrays**: given two integer arrays `nums1` and `nums2`, return an array of their unique common elements (each common number appears at most once in the result).

To minimize memory, build `lookup` from the smaller array (`nums1`), then walk `nums2`: whenever `x in lookup`, add `x` to `result` and remove `x` from `lookup` (or collect into a `result_set`) so duplicates in `nums2` are ignored cleanly.

Let's trace `nums1 = [4, 9, 5]` and `nums2 = [9, 4, 9, 8, 4]`:

| Step | Current `x` in `nums2` | `x in lookup`? | Action | `lookup` after step | `result` after step |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Init | — | — | Build `lookup = set(nums1)` | `{4, 5, 9}` | `[]` |
| `0` | `9` | Yes | Append `9`, delete `9` from `lookup` | `{4, 5}` | `[9]` |
| `1` | `4` | Yes | Append `4`, delete `4` from `lookup` | `{5}` | `[9, 4]` |
| `2` | `9` | No | Already consumed -> skip | `{5}` | `[9, 4]` |
| `3` | `8` | No | Not in `lookup` -> skip | `{5}` | `[9, 4]` |
| `4` | `4` | No | Already consumed -> skip | `{5}` | `[9, 4]` |

Deleting from `lookup` upon match guarantees each common item enters `result` once without needing a second result set.

## Code

### Brute force (`O(n * m)` time, `O(1)` auxiliary space plus `O(k)` for the `k` results)

For each element in `nums1`, linearly scan `nums2` to see if it appears, and linearly check `result` (or deduplicate) so each value is appended at most once.

```python
def intersection_brute(nums1: list[int], nums2: list[int]) -> list[int]:
    result: list[int] = []
    for x in nums1:
        if x in nums2 and x not in result:
            result.append(x)
    return result


if __name__ == "__main__":
    print(sorted(intersection_brute([4, 9, 5], [9, 4, 9, 8, 4])))  # [4, 9]
    print(sorted(intersection_brute([1, 2, 2, 1], [2, 2])))        # [2]
```

### Optimal (`O(n + m)` time, `O(min(n, m))` space)

Convert the smaller array into a hash set, then scan the larger array once. Removing a matched element immediately from `lookup` avoids adding duplicates without allocating a second set.

```python
def intersection(nums1: list[int], nums2: list[int]) -> list[int]:
    if len(nums1) > len(nums2):
        nums1, nums2 = nums2, nums1

    lookup = set(nums1)
    result: list[int] = []

    for x in nums2:
        if x in lookup:
            result.append(x)
            lookup.remove(x)

    return result


if __name__ == "__main__":
    # Sorted only in driver for deterministic print order
    print(sorted(intersection([4, 9, 5], [9, 4, 9, 8, 4])))  # [4, 9]
    print(sorted(intersection([1, 2, 2, 1], [2, 2])))        # [2]
    print(sorted(intersection([1, 3], [2, 4])))              # []
```

```java
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class Main {
    public static int[] intersection(int[] nums1, int[] nums2) {
        if (nums1.length > nums2.length) {
            int[] tmp = nums1;
            nums1 = nums2;
            nums2 = tmp;
        }

        Set<Integer> lookup = new HashSet<>();
        for (int x : nums1) {
            lookup.add(x);
        }

        List<Integer> matched = new ArrayList<>();
        for (int x : nums2) {
            if (lookup.remove(x)) {
                matched.add(x);
            }
        }

        int[] result = new int[matched.size()];
        for (int i = 0; i < matched.size(); i++) {
            result[i] = matched.get(i);
        }
        return result;
    }

    public static void main(String[] args) {
        int[] r1 = intersection(new int[]{4, 9, 5}, new int[]{9, 4, 9, 8, 4});
        Arrays.sort(r1); // sorted in driver for deterministic output
        System.out.println(Arrays.toString(r1)); // [4, 9]

        int[] r2 = intersection(new int[]{1, 2, 2, 1}, new int[]{2, 2});
        Arrays.sort(r2);
        System.out.println(Arrays.toString(r2)); // [2]
    }
}
```

In Java, `lookup.remove(x)` checks membership and deletes `x` in one call, returning `true` only on the first match.

### Variations

- **Longest Consecutive Sequence**: Iterate over distinct values in the set. Start a run only where `x - 1` is absent, then count upward. Each value belongs to one run (`O(n)` total time).
- **Happy Number (cycle detection)**: Store seen sums of squared digits in a set to detect loops (`O(1)` extra space alternative: [Fast & Slow Pointers](/dsa/linked-list/fast-slow-pointer)).
- **Intersection II (keep duplicate counts)**: Replace the `Set` with a [Frequency Counting](/dsa/hashing/frequency-count) map decrementing counts on match.
- **Disjoint Set / Connected Components**: When elements merge dynamically into equivalence groups rather than static membership checks, use [Disjoint Set Union](/dsa/advanced/disjoint-set-union).

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (list scans) | `O(n * m)` | `O(1)` extra (plus output) | Every item in `nums1` scans `nums2` linearly (`O(m)`) |
| Optimal (hash set) | `O(n + m)` average | `O(min(n, m))` | Builds set on smaller array, then scans larger array with `O(1)` lookups |

Building a hash set from the smaller input eliminates the inner scan while bounding auxiliary memory by `min(n, m)`.

## Common mistakes

- **Using `x in my_list` instead of `x in my_set`:** Both look identical in Python, yet `list` membership scans linearly (`O(n)`), silently degrading loops to `O(n^2)`. Convert lists to a `set` before doing repeated membership checks.
- **Expecting preserved order from a `HashSet`:** Hash sets store entries by hash bucket, so iteration order is unpredictable (and in Python changes across interpreter runs due to randomized string hashes). Sort explicitly or use `LinkedHashSet` / `dict.fromkeys(arr)` when order matters.
- **Forgetting that mutable elements cannot live in a set:** Trying to track 2D grid coordinates using lists `seen.add([r, c])` fails in Python; wrap coordinates in immutable tuples `(r, c)`.
- **Iterating over a set while adding or removing elements:** Changing the set during iteration can raise `RuntimeError` in Python or `ConcurrentModificationException` in Java. In `Longest Consecutive Sequence`, iterate over `num_set` without mutating it, or collect additions separately.
- **Using a `Set` when duplicates actually count:** Removing duplicates from `[2, 2]` loses multiplicity; use a frequency map instead whenever an element appearing twice must match twice.

## Go deeper

When datasets grow large or memory gets tight, standard object-heavy hash sets give way to specialized structures:

- **Memory cost of HashSet vs. Bitset:** Storing `100,000,000` integers inside a Java `HashSet<Integer>` consumes multiple gigabytes (boxed `Integer` headers, `HashMap.Node` objects, table array). When keys come from a dense integer range `0..U`, a **Bitset** (`BitSet` / byte array) represents each integer as a single bit—fitting `100,000,000` flags inside `12.5 MB` (`10^8 / 8` bytes) with deterministic `O(1)` worst-case lookup and bitwise `AND`/`OR` intersections!
- **Bloom Filters for massive scale:** When checking membership across billions of URLs or blacklisted tokens that will not fit in RAM as exact sets, a **Bloom filter** maps each item via `k` hash functions onto a compact bit array. It guarantees **zero false negatives** (if a bit is `0`, the item is definitely absent) with a tunable **false-positive rate** (no deletion in basic form, fixed tiny memory). Databases like RocksDB and Cassandra query Bloom filters before touching disk SSTables.
- **Ordered Sets (`TreeSet` / Balanced BST) vs. Hash Sets:** Java’s `TreeSet` supports logarithmic updates and neighbor queries (`higher`/`lower` for strict neighbors). Efficient kth-smallest queries require subtree sizes or another rank index. Python’s `bisect` searches a sorted list in `O(log n)`, but insertion may shift `O(n)` items.
- **Why Longest Consecutive Sequence is `O(n)` despite a nested `while`:** Checking `if x - 1 not in num_set` ensures the inner `while (x + length) in num_set` loop runs **only** from the minimum element of each maximal streak. Every element in `num_set` is visited at most once inside an inner `while` loop, keeping total lookups strictly `O(n)`.

## Interview questions

**Q:** Why is `if x in my_set` faster than `if x in my_list`, and when is a list actually faster?
**A:** `my_set` hashes `x` and checks one bucket (`O(1)` average), whereas `my_list` scans sequentially (`O(n)`). For tiny collections, scanning a few adjacent entries may cost less than hashing.

**Q:** How would you return the intersection of two *sorted* arrays using `O(1)` extra space (excluding the output)?
**A:** Place two pointers `i = 0` and `j = 0` at the starts of `nums1` and `nums2`. Advance the pointer holding the smaller element; when `nums1[i] == nums2[j]`, append it if `result` is empty or `result[-1] != nums1[i]`, then advance both (`O(n + m)` time, `O(1)` extra space).

**Q:** How can you deduplicate an array while preserving its *original* first-seen order?
**A:** Maintain a `seen` set alongside your output list (`if x not in seen: seen.add(x); res.append(x)`). In Python, `list(dict.fromkeys(arr))` does this concisely in `O(n)`; in Java, `new LinkedHashSet<>(...)` preserves insertion order.

**Q:** In Longest Consecutive Sequence, why do we loop over `num_set` instead of the original `nums` array, and why check `x - 1 not in num_set`?
**A:** Iterating over `num_set` skips duplicates in `nums` (preventing repeated inner loops on `[1, 1, 1, 2, 3]`), and checking `x - 1 not in num_set` ensures we only count upward from true sequence starts, making total work `O(n)` instead of `O(n^2)`.

**Q:** When would a Bloom filter be a better fit than a HashSet in a real backend service?
**A:** When checking membership against huge sets (billions of keys) where an exact HashSet exceeds memory and occasional false positives are acceptable because a negative answer definitively avoids an expensive disk or database lookup.

## Practice

- [HashMaps & Dictionaries](/dsa/hashing/hashmap) — extend key sets to key-value mappings and collision handling.
- [Frequency Counting](/dsa/hashing/frequency-count) — upgrade from boolean presence (`Set`) to exact counts (`Map`).
- [Cycle Detection](/dsa/linked-list/cycle-detection) — compare `O(n)` visited-set cycle detection against `O(1)` pointer math.
- [Pattern Trainer](/patterns) — sharpen your ability to spot `Set` cues immediately.

## Key takeaways

- Hash sets provide `O(1)` average insert, delete, and membership checks while enforcing uniqueness automatically.
- For intersection, hash the smaller collection to use `O(min(n, m))` auxiliary space.
- Use `x - 1 not in num_set` to guarantee `O(n)` linear work on consecutive sequence problems, and switch to a frequency map whenever duplicate counts matter.
- Remember that `HashSet` / `set` iteration order is unordered, hash and equality must stay stable, and dense integer ranges can drop memory drastically with bitsets.
