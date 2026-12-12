---
title: "Sliding Window"
description: "Optimize contiguous subarray and substring problems from O(n^2) to O(n) by expanding and shrinking a running window."
difficulty: intermediate
---

The **sliding window** technique tracks a contiguous range `[left..right]` across an array or string and updates its state incrementally as boundaries move. Instead of recomputing sums or character counts from scratch for every starting index, you add only the entering element and subtract only the leaving element—turning `O(n^2)` brute-force scans into a single `O(n)` pass.

## In plain English

Imagine watching freight cars roll past a narrow train-station window that frames three cars at a time. When the train inches forward by one car, you do not re-count all three cars inside the frame from scratch.

You only care about two changes: the single car that just rolled **out** of view on the left and the single car that just rolled **into** view on the right. Sliding window algorithms apply that exact update shortcut to subarrays and substrings.

## How it works

Sliding windows come in two flavors depending on whether the segment length is fixed upfront or adapts to a constraint:

1. **Fixed-size window (`k` given):** Advance `right` and `left` together so `right - left + 1 == k`. Once the first `k` elements fill the window, each shift adds `arr[right]` and drops `arr[right - k]`.
2. **Variable-size (dynamic) window:** Advance `right` to expand the window and absorb `arr[right]`, then advance `left` inside a `while` loop whenever you need to restore validity or tighten a minimal window.

```text
Array:   [  2,    3,    1,    2,    4,    3  ]    target = 7
                        ^           ^
                      left         right
                        |<-- sum=7 ->|   (len = 3, shrink left)
```

For variable-size windows, notice the two opposite shrink patterns:

- **Longest valid window** (e.g., *at most `k` distinct chars*): Expand `right`, then shrink `left` **while the window is invalid**; update `best = max(best, right - left + 1)` *after* the `while` loop when validity is restored.
- **Shortest valid window** (e.g., *sum `>= target`*): Expand `right`, then update `best = min(best, right - left + 1)` and shrink `left` **while the window remains valid**, stopping as soon as dropping `nums[left]` breaks the constraint.

Both patterns stay `O(n)` because `right` moves rightward `n` times and `left` only moves rightward—never resetting backward—giving at most `2n` total pointer advances.

> [!WARNING]
> These **variable-size** shrink rules need a monotone constraint. Negative numbers can break sum thresholds because adding an element can decrease the sum and shrinking can increase it. Consider [Prefix Sum](/dsa/arrays/prefix-sum) with a monotonic deque for the shortest subarray with sum at least a threshold. Fixed-size windows still work with negatives.

### How to spot it

Look for these problem-statement cues:

- **"Contiguous subarray" or "substring"**: Non-contiguous subsequences cannot use a single `[left..right]` window.
- **"Longest / shortest / minimum / maximum" segment or "count subarrays with at most `k`..."**: Classic variable-window optimization signals.
- **"Average or maximum over every `k` consecutive elements"**: Fixed-size window of width `k`.
- **Sums of non-negative values or distinct counts with a one-sided threshold** change monotonically as the window grows. Check that the particular constraint supports your shrink rule.

## Worked example

Consider **Minimum Size Subarray Sum**: given an array of positive integers `nums` and a positive integer `target`, find the minimal length of a contiguous subarray whose sum is `>= target` (or `0` if none exists).

Let's trace `nums = [2, 3, 1, 2, 4, 3]` with `target = 7`. We start with `left = 0`, `window_sum = 0`, and `best = inf`:

| `right` | `nums[right]` | Window after expand | `window_sum` | Shrink step(s) while `window_sum >= 7` | `best` after step |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `0` | `2` | `[2]` | `2` | None (`2 < 7`) | `inf` |
| `1` | `3` | `[2, 3]` | `5` | None (`5 < 7`) | `inf` |
| `2` | `1` | `[2, 3, 1]` | `6` | None (`6 < 7`) | `inf` |
| `3` | `2` | `[2, 3, 1, 2]` | `8` | Record len `4`; pop `2` -> `sum=6`, `left=1` | `4` |
| `4` | `4` | `[3, 1, 2, 4]` | `10` | Record len `4`; pop `3` -> `sum=7`; record len `3`; pop `1` -> `sum=6`, `left=3` | `3` |
| `5` | `3` | `[2, 4, 3]` | `9` | Record len `3`; pop `2` -> `sum=7`; record len `2`; pop `4` -> `sum=3`, `left=5` | `2` |

At `right = 5`, removing `2` leaves the shortest valid subarray `[4, 3]` of length `2`. Removing `4` then leaves `[3]`, which fails the threshold.

## Code

### Brute force (`O(n^2)` time, `O(1)` space)

Try every starting index `left`, expand `right` rightward while accumulating the sum, and break early once `running >= target`.

```python
def min_subarray_len_brute(target: int, nums: list[int]) -> int:
    n = len(nums)
    best = float("inf")

    for left in range(n):
        running = 0
        for right in range(left, n):
            running += nums[right]
            if running >= target:
                best = min(best, right - left + 1)
                break

    return 0 if best == float("inf") else int(best)


if __name__ == "__main__":
    print(min_subarray_len_brute(7, [2, 3, 1, 2, 4, 3]))  # 2
    print(min_subarray_len_brute(10, [1, 1, 1]))          # 0
```

### Optimal (`O(n)` time, `O(1)` space)

Keep a single running `window_sum` across `[left..right]`. Because all numbers are positive, once `[left..right]` reaches `target`, keeping `left` fixed and extending `right` further can only produce longer subarrays—so we immediately advance `left` to test tighter windows.

```python
def min_subarray_len(target: int, nums: list[int]) -> int:
    left = 0
    window_sum = 0
    best = len(nums) + 1

    for right, val in enumerate(nums):
        window_sum += val
        while window_sum >= target:
            best = min(best, right - left + 1)
            window_sum -= nums[left]
            left += 1

    return 0 if best > len(nums) else best


if __name__ == "__main__":
    print(min_subarray_len(7, [2, 3, 1, 2, 4, 3]))  # 2
    print(min_subarray_len(4, [1, 4, 4]))           # 1
    print(min_subarray_len(10, [1, 1, 1]))          # 0
```

```java
public class Main {
    public static int minSubArrayLen(int target, int[] nums) {
        int left = 0;
        long windowSum = 0;
        int best = nums.length + 1;

        for (int right = 0; right < nums.length; right++) {
            windowSum += nums[right];
            while (windowSum >= target) {
                best = Math.min(best, right - left + 1);
                windowSum -= nums[left];
                left++;
            }
        }
        return best > nums.length ? 0 : best;
    }

    public static void main(String[] args) {
        System.out.println(minSubArrayLen(7, new int[]{2, 3, 1, 2, 4, 3})); // 2
        System.out.println(minSubArrayLen(4, new int[]{1, 4, 4}));          // 1
        System.out.println(minSubArrayLen(10, new int[]{1, 1, 1}));         // 0
    }
}
```

Initializing `best = nums.length + 1` uses a length larger than any valid window and detects when no valid subarray was ever found.

### Variations

- **Maximum Sum Subarray of Size K (fixed window)**: Compute the first `k` sum, then slide `window_sum += nums[i] - nums[i - k]` (`O(n)` time, `O(1)` space).
- **Longest Substring Without Repeating Characters**: Track `{char: last_index}` or character counts in a hash map; shrink `left` whenever a duplicate enters (`O(n)` time, `O(min(n, alphabet))` space).
- **Minimum Window Substring**: Track `matched_chars` against a target frequency map; shrink `left` while all target characters are covered (`O(n + m)` time).
- **Subarrays with K Different Integers**: Count `at_most(k) - at_most(k - 1)`, since "at most `k`" is monotonic while "exactly `k`" is not.
- **Sliding Window Maximum**: Maintain a decreasing **monotonic deque** of indices so the window maximum sits at `deque[0]` in `O(n)` total time.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (restart at each `left`) | `O(n^2)` | `O(1)` | Re-scans overlapping elements for every starting index |
| Optimal (sliding window) | `O(n)` | `O(1)` | `right` advances `n` times and `left` advances at most `n` times (`<= 2n` steps) |

Because `left` only moves forward and never resets when `right` advances, the nested `while` loop performs `O(n)` total work across the entire run.

## Common mistakes

- **Shrinking by sum threshold with negative numbers:** With negatives, shrinking `left` can accidentally *increase* the sum or miss a later negative drop that brings the sum back into a valid range. Verify positive/monotonic inputs first, or switch to [Prefix Sum](/dsa/arrays/prefix-sum).
- **Updating `best` in the wrong place:** For shortest-valid problems (`>= target`), update `best` *inside* the `while` loop before shrinking `left`; for longest-valid problems (`<= k`), update `best` *outside* the `while` loop after the window becomes valid again.
- **Deleting zero-count keys sloppily in frequency maps:** In substring problems using `len(counts)` to count distinct characters, forgetting `if counts[ch] == 0: del counts[ch]` leaves stale zero entries and miscounts distinct keys.
- **Assuming `while` inside `for` means `O(n^2)`:** Candidates sometimes skip sliding window thinking it is quadratic; explicitly explain to your interviewer that `left` only increments up to `n` times total.
- **Forgetting empty inputs or `k > len(nums)`:** Fixed-window code that loops `range(k)` crashes if `len(nums) < k`; always guard boundary sizes upfront.

## Go deeper

Sliding window scales seamlessly from classic coding puzzles to production stream processing and subtle algorithmic tricks:

- **Shortest Subarray with Sum at Least `K` when negatives exist:** What if `nums` allows negative numbers in *Minimum Size Subarray Sum*? Plain two-pointer sliding window fails, yet you can still solve it in `O(n)`! Build `prefix` sums (`O(n)`), and note we want the closest earlier `i < j` with `prefix[i] <= prefix[j] - K`. Maintain a **monotonically increasing deque** of prefix indices: pop from the front while `prefix[j] - prefix[dq[0]] >= K` (recording lengths—earlier indices can never produce shorter lengths for future `j' > j`), and pop from the back while `prefix[dq[-1]] >= prefix[j]` (because a later, smaller prefix strictly dominates an earlier, larger one). Then append `j` to the deque.
- **Non-shrinking window trick (`max_len` problems):** In *Longest Repeating Character Replacement*, you do not even need a `while` loop that recomputes `max_freq` over 26 buckets when shrinking. Keep `max_freq` as the historical peak frequency seen so far and shift `left` by at most `1` step per `right` step (`if (right - left + 1) - max_freq > k:`). Since you only care if a *strictly longer* valid window ever appears, never shrinking the window below `best` preserves exact `O(n)` correctness with zero inner `while` overhead.
- **Counting exact matches via `atMost(k) - atMost(k - 1)`:** Directly maintaining a window with *exactly* `k` distinct items is awkward because you don't know when to move `left` without losing valid shorter subarrays ending at `right`. Converting *"exactly `k`"* into *"at most `k` minus at most `k - 1`"* restores monotonicity cleanly because in `atMost(k)`, every valid window `[left..right]` contributes `right - left + 1` valid subarrays ending at `right`.
- **Production streaming windows:** Network rate limiters, Kafka stream aggregators, and anomaly detectors use **tumbling** (non-overlapping fixed-size) and **sliding/hopping** windows—often backed by ring buffers or time-bucketed circular arrays to bound memory for fixed-size aggregates. Storing every event still takes space proportional to the number in the window.

## Interview questions

**Q:** Why is a variable-size sliding window `O(n)` even though it has a `while` loop inside a `for` loop?
**A:** `right` increments once per iteration (`n` total increments), and `left` never resets backward—it only increments inside the `while` loop up to `n` times across the entire execution. Each element enters the window once and leaves at most once (`<= 2n` total operations).

**Q:** When does sliding window break, and what replaces it?
**A:** It breaks when adding or removing elements does not change the window constraint monotonically—most famously when arrays contain negative numbers in sum problems. Replace it with [Prefix Sum](/dsa/arrays/prefix-sum) + hash map for exact sums (`== k`), or prefix sums + monotonic deque for shortest subarray `>= k`.

**Q:** How do you count subarrays with *exactly* `k` distinct elements using sliding window?
**A:** Write a helper `at_most(k)` that counts subarrays with at most `k` distinct elements (for each `right`, add `right - left + 1` after shrinking until `distinct <= k`), then return `at_most(k) - at_most(k - 1)`.

**Q:** What is the difference between `Minimum Size Subarray Sum` (`while valid: update & shrink`) and `Longest Substring Without Repeating Characters` (`while invalid: shrink; update`)?
**A:** When minimizing length, you want the *tightest* valid window, so you record answers inside the shrink loop before losing validity. When maximizing length, you shrink only until the window becomes valid again, then record `right - left + 1` outside the `while` loop.

**Q:** How do you maintain the *maximum* element inside a sliding window of size `k` in `O(n)` total time?
**A:** Use a monotonic decreasing double-ended queue (`deque`) storing indices: before pushing `right`, pop smaller/equal elements from the back (they can never be the max while `nums[right]` is in the window), and pop `dq[0]` from the front once `dq[0] <= right - k`.

## Practice

- [Two Pointer Technique](/dsa/arrays/two-pointer) — contrast sliding windows against inward opposite-direction pointers.
- [Prefix Sum](/dsa/arrays/prefix-sum) — solve exact subarray sums when negative numbers break monotonicity.
- [Monotonic Stack](/dsa/stack-queue/monotonic-stack) — see how monotonic deques extend sliding windows to min/max queries.
- [Pattern Trainer](/patterns) — practice spotting fixed vs. dynamic sliding window cues quickly.

## Key takeaways

- Sliding window converts `O(n^2)` subarray re-scans into `O(n)` by incrementally updating state at `right` and `left`.
- Maximize length by shrinking *while invalid* and updating afterward; minimize length by updating and shrinking *while valid*.
- For variable-size shrink rules, verify that negatives cannot break your shrink condition before choosing sliding window.
- Convert non-monotonic "exactly `k`" window counts into `atMost(k) - atMost(k - 1)`.
