---
title: "Prefix Sum"
description: "Precompute cumulative totals to answer O(1) range-sum queries and count exact-sum subarrays in O(n) even with negatives."
difficulty: intermediate
---

A **prefix sum** is a precomputed array of running totals where each position stores the sum of all elements up to that point. Once built in `O(n)` time, any contiguous range sum reduces to a single subtraction—and pairing running sums with a hash map solves exact subarray-sum counting problems in linear time, even when arrays contain negative numbers.

## In plain English

Imagine keeping a mileage odometer on a long road trip. When you pass exit 10, the odometer reads `1,240` miles; when you pass exit 15, it reads `1,415` miles.

If a friend asks how far it is between exits 10 and 15, you do not get out of the car and re-measure every mile marker between them. You subtract the two odometer readings: `1,415 - 1,240 = 175` miles. A prefix sum array turns every array index into an odometer reading from the start.

## How it works

Given an array `nums` of length `n`, define a padded prefix array `prefix` of length `n + 1`:

- `prefix[0] = 0` (the sum of zero elements—empty prefix)
- `prefix[i + 1] = prefix[i] + nums[i]` for `0 <= i < n`

Padding with a leading `0` eliminates `if left == 0` special cases because the sum of any inclusive range `[left, right]` becomes uniformly:

```text
Index:        0     1     2     3     4
nums:      [  2,    4,   -1,    3,    5  ]

prefix:    [  0,    2,    6,    5,    8,   13 ]
index:       [0]   [1]   [2]   [3]   [4]  [5]
                    ^                 ^
sum(1..3) = prefix[3 + 1] - prefix[1] = 8 - 2 = 6   (4 + (-1) + 3)
```

This same equation unlocks counting **Subarray Sum Equals K**: a contiguous subarray `[i..j]` has sum `k` if and only if:

```text
prefix[j + 1] - prefix[i] == k   <==>   prefix[i] == prefix[j + 1] - k
```

As we walk `j` left-to-right maintaining the running `current_sum` (`prefix[j + 1]`), we ask a hash map: *"How many earlier prefixes had sum equal to `current_sum - k`?"* Each matching earlier prefix marks one valid subarray ending right at `j`.

> [!TIP]
> Always seed the prefix-frequency map with `{0: 1}` before starting the loop. That `0` represents the empty prefix `prefix[0] = 0` so subarrays starting at index `0` (`current_sum == k`) are counted automatically.

### How to spot it

Prefix sum signals appear across two distinct families of prompts:

- **"Multiple queries asking for sum over range `[left, right]`"**: Precompute `prefix` of size `n + 1` to answer each query in `O(1)`.
- **"Count subarrays (or longest subarray) with sum equal to `k` or divisible by `k`"**: Map prefix sums to counts for counting or to earliest indices for length. For divisibility by positive `k`, key the map by normalized remainders.
- **"Array includes negative numbers or zeros"**: [Sliding Window](/dsa/arrays/sliding-window) breaks with negatives because adding items can shrink sums; prefix sum handles negatives cleanly.
- **"2D submatrix sum queries"**: Build a 2D `(R + 1) x (C + 1)` prefix table using inclusion-exclusion (`top + left - top_left + cell`).

## Worked example

Consider **Subarray Sum Equals K**: given an integer array `nums` (which may include negatives) and integer `k`, return the total number of contiguous subarrays whose sum equals `k`.

Let's trace `nums = [1, 2, 3, -3, 3]` with `k = 3`:

| Step (`i`) | `nums[i]` | `curr` (`prefix`) | `need = curr - 3` | Matches in `counts` | `ans` after | `counts` after step |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Init | — | `0` | — | — | `0` | `{0: 1}` |
| `0` | `1` | `1` | `-2` | `0` | `0` | `{0: 1, 1: 1}` |
| `1` | `2` | `3` | `0` | `1` (`[1, 2]`) | `1` | `{0: 1, 1: 1, 3: 1}` |
| `2` | `3` | `6` | `3` | `1` (`[3]`) | `2` | `{0: 1, 1: 1, 3: 1, 6: 1}` |
| `3` | `-3` | `3` | `0` | `1` (`[1, 2, 3, -3]`) | `3` | `{0: 1, 1: 1, 3: 2, 6: 1}` |
| `4` | `3` | `6` | `3` | `2` (`[3, -3, 3]`, `[3]`) | `5` | `{0: 1, 1: 1, 3: 2, 6: 2}` |

Look at step 4: `curr = 6`, so `need = 3`. Because `3` appeared *twice* earlier (after index `1` and after index `3`, since `[3, -3]` adds zero), we add `2` to `ans`, capturing both `[3, -3, 3]` and `[3]` in `O(1)` time.

## Code

### Brute force (`O(n^2)` time, `O(1)` space)

Test every starting index `i` and sum forward through every ending index `j >= i`, incrementing `count` whenever `running == k`.

```python
def subarray_sum_brute(nums: list[int], k: int) -> int:
    count = 0
    n = len(nums)
    for i in range(n):
        running = 0
        for j in range(i, n):
            running += nums[j]
            if running == k:
                count += 1
    return count


if __name__ == "__main__":
    print(subarray_sum_brute([1, 2, 3, -3, 3], 3))  # 5
    print(subarray_sum_brute([1, 1, 1], 2))         # 2
```

### Optimal (`O(n)` time, `O(n)` space)

Store how many times each running prefix sum has appeared so far. Notice we look up `curr - k` *before* updating `counts[curr]`—critical when `k == 0`, so the current prefix does not match itself.

```python
def subarray_sum(nums: list[int], k: int) -> int:
    counts: dict[int, int] = {0: 1}
    curr = 0
    ans = 0

    for num in nums:
        curr += num
        ans += counts.get(curr - k, 0)
        counts[curr] = counts.get(curr, 0) + 1

    return ans


if __name__ == "__main__":
    print(subarray_sum([1, 2, 3, -3, 3], 3))  # 5
    print(subarray_sum([1, 1, 1], 2))         # 2
    print(subarray_sum([0, 0, 0], 0))         # 6
```

```java
import java.util.HashMap;
import java.util.Map;

public class Main {
    public static long subarraySum(int[] nums, int k) {
        Map<Long, Long> counts = new HashMap<>();
        counts.put(0L, 1L);
        long curr = 0;
        long ans = 0;

        for (int num : nums) {
            curr += num;
            ans += counts.getOrDefault(curr - k, 0L);
            counts.put(curr, counts.getOrDefault(curr, 0L) + 1);
        }
        return ans;
    }

    public static void main(String[] args) {
        System.out.println(subarraySum(new int[]{1, 2, 3, -3, 3}, 3)); // 5
        System.out.println(subarraySum(new int[]{1, 1, 1}, 2));        // 2
        System.out.println(subarraySum(new int[]{0, 0, 0}, 0));        // 6
    }
}
```

Seeding `counts` with `{0: 1}` handles full-prefix matches cleanly, and querying `curr - k` before incrementing `counts[curr]` guarantees every counted subarray is non-empty (so `[0, 0, 0], k = 0` yields `1 + 2 + 3 = 6`, not `9`).

### Variations

- **Immutable Range Sum Query (`sumRange(L, R)`)**: Precompute `prefix` of length `n + 1` once (`O(n)`), then answer queries as `prefix[R + 1] - prefix[L]` in `O(1)`.
- **Longest Subarray With Sum K**: Store `{prefix_sum: first_seen_index}` (seeded with `{0: -1}`) and never overwrite an earlier index so `i - seen[curr - k]` maximizes length.
- **Subarray Sums Divisible by K**: Store counts of `(curr % k + k) % k` (handling negative remainders cleanly in Java/C++) instead of raw `curr`.
- **Contiguous Array (Equal 0s and 1s)**: Treat `0` as `-1` and look for the longest subarray with sum `0`.
- **2D Matrix Range Sum**: Build `p[r][c]` over `(R + 1) x (C + 1)` and query rectangles in `O(1)` using `p[r2+1][c2+1] - p[r1][c2+1] - p[r2+1][c1] + p[r1][c1]`.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (all `(i, j)` pairs) | `O(n^2)` | `O(1)` | Evaluates `n(n + 1) / 2` subarrays with scalar running sums |
| Optimal (prefix sum + hash map) | `O(n)` average | `O(n)` | Performs one `O(1)` map lookup and insert per element; up to `n + 1` distinct sums stored |

Recording seen prefix frequencies replaces scanning backward over all prior start indices `i <= j` with a single hash lookup for `curr - k`.

## Common mistakes

- **Forgetting to seed `{0: 1}` (or `prefix[0] = 0`):** Skipping the empty-prefix base misses every valid subarray starting at index `0` and forces clunky `if left == 0` branches in range queries.
- **Using a `set` or overwriting counts instead of counting occurrences:** With zeros or negatives, the same prefix sum can occur multiple times; storing only a boolean loses duplicate valid subarrays.
- **Updating `counts[curr]` before checking `curr - k`:** When `k = 0`, updating first causes `curr - 0 == curr` to match the current index against itself, counting invalid empty subarrays.
- **Using sliding window when negatives exist:** Candidates try shrinking a window whenever `sum > k`, which skips valid longer subarrays whose later negative elements bring the sum back down to `k`.
- **Negative modulo bugs in Java/C++:** In `Subarray Sums Divisible by K`, `-7 % 5` evaluates to `-2` in Java/C++ (unlike Python's `3`); for positive `k`, add `k` to the remainder only if it is negative.

## Go deeper

Prefix sums generalize into a fundamental algebraic pattern—**invertible prefix operations** and **difference arrays**:

- **Which operators support prefix queries?** Prefix computation works for any associative operation with an **inverse** (`+` / `-`, XOR where `a ^ a = 0`, modular multiplication when invertible). It does *not* directly answer `min` or `max` over arbitrary `[L, R]` ranges because `max` has no inverse—that requires Sparse Tables (`O(1)` static RMQ) or Segment Trees (`O(log n)` dynamic).
- **Difference Arrays (the dual of Prefix Sums):** Suppose instead of `Q` range sum queries on a static array, you get `Q` **range updates** (`add +val to [L, R]`) followed by reading the final array. Instead of updating `O(n)` elements per operation, initialize `diff` with `n + 1` zeros, store `diff[L] += val` and `diff[R + 1] -= val` in `O(1)` each, then add the running sum of `diff` to the original elements in `O(n)` (`O(Q + n)` total instead of `O(Q * n)`).
- **Dynamic updates + queries (Fenwick Tree / BIT):** If range sum queries and point updates *interleave* (`update(idx, delta)` mixed with `sumRange(L, R)`), maintaining a raw prefix sum costs `O(n)` per update. A **Binary Indexed Tree (Fenwick Tree)** keeps partial prefix sums over power-of-two blocks (`idx & -idx`), giving `O(log n)` updates and `O(log n)` prefix queries in `O(n)` space with tight array locality.
- **Prefix products and zero handling:** Product-except-self problems fail naive division (`total / nums[i]`) when zeros exist; keeping separate left-prefix and right-suffix products avoids division completely and keeps zero semantics exact.

## Interview questions

**Q:** Why does Sliding Window fail on Subarray Sum Equals K when the array has negative numbers?
**A:** Sliding window shrinks from the left under the assumption that removing elements strictly lowers (or changes monotonically) the sum toward the target. With negatives, shrinking could skip a valid subarray or miss that extending further right later subtracts enough to hit `k`. Prefix sum + hash map makes no monotonicity assumption.

**Q:** Why must we store frequency counts rather than `True/False` in Subarray Sum Equals K?
**A:** Because positive and negative elements (or zeros) can cause the same prefix sum `S` to occur at multiple earlier array endpoints `i1 < i2` (so `prefix[i1 + 1] = prefix[i2 + 1] = S`). When a later prefix equals `S + k`, both `[i1 + 1 .. j]` and `[i2 + 1 .. j]` are distinct valid subarrays.

**Q:** How would you modify the algorithm if the prompt asks for the *longest* subarray summing to `k` instead of the *count*?
**A:** Map each prefix sum `curr` to the **earliest** index where it appeared (`first_idx`), initialized with `{0: -1}`. Only store `first_idx[curr] = i` if `curr` is not already in the map, and when `curr - k` exists, update `best_len = max(best_len, i - first_idx[curr - k])`.

**Q:** What changes if the array is mutated frequently between sum queries?
**A:** A static prefix sum costs `O(n)` to rebuild on every update. Switch to a **Fenwick Tree (Binary Indexed Tree)** or **Segment Tree** to support both single-element updates and range-sum queries in `O(log n)` time.

**Q:** Explain the inclusion-exclusion formula for a 2D prefix sum rectangle query `(r1, c1)` to `(r2, c2)`.
**A:** `prefix[r2 + 1][c2 + 1]` includes everything from `(0, 0)`. Subtracting the top strip `prefix[r1][c2 + 1]` and left strip `prefix[r2 + 1][c1]` removes the upper-left overlap `(0, 0)..(r1 - 1, c1 - 1)` twice, so we add `prefix[r1][c1]` back once.

## Practice

- [Sliding Window](/dsa/arrays/sliding-window) — compare prefix sums against monotonic window techniques.
- [HashMaps & Dictionaries](/dsa/hashing/hashmap) — master constant-time map lookups behind prefix counting.
- [Kadane's Algorithm](/dsa/arrays/kadane-algorithm) — connect prefix sums to maximum subarray optimization.
- [Pattern Trainer](/patterns) — practice recognizing when negatives force Prefix Sum over Sliding Window.

## Key takeaways

- Pad prefix arrays with `prefix[0] = 0` so `sum(L, R)` is uniformly `prefix[R + 1] - prefix[L]` in `O(1)`.
- Combine running prefix sums with a frequency map (seeded with `{0: 1}`) to solve Subarray Sum Equals K in `O(n)` even with negatives and zeros.
- Query `curr - k` *before* recording `curr` in the map to prevent zero-length self-matches when `k == 0`.
- When updates and range queries interleave, upgrade from static prefix sums to a Fenwick or Segment Tree (`O(log n)`).
