---
title: "Kadane's Algorithm"
description: "Find the maximum-sum contiguous subarray in O(n) time and O(1) space by deciding when to extend or restart a streak."
difficulty: intermediate
---

**Kadane's algorithm** finds the largest possible sum of any non-empty contiguous **subarray** (an unbroken slice of adjacent elements) in a single linear pass using constant extra memory. Interviewers love it because it condenses a seemingly tricky `O(n^2)` or dynamic-programming problem into five clean lines built around one sharp invariant.

## In plain English

Imagine walking down a street picking up envelopes: some contain cash (`+5`, `+2`), and some are parking tickets (`-3`, `-8`). You must choose one unbroken stretch of blocks to walk, keeping every envelope along that stretch.

At each block, ask one simple question: *"Does carrying my running bag from earlier help me here, or is my bag so deep in debt that I'd be richer starting fresh at this exact block?"* Whenever your running total drops below zero before the current item, dragging it forward only lowers your sum—so you drop the old streak and restart right here, while separately writing down the highest total you ever held along the way.

## How it works

Let `current_sum` represent the **maximum sum of a contiguous subarray ending exactly at index `i`**. To compute `current_sum` for index `i`, there are only two possibilities for a subarray ending at `i`:

1. **Extend** the best subarray ending at `i - 1` by appending `nums[i]`: total `current_sum + nums[i]`.
2. **Start fresh** with a one-element subarray `[nums[i]]`: total `nums[i]`.

Taking the larger choice gives the recurrence:

```text
current_sum = max(nums[i], current_sum + nums[i])
best_sum    = max(best_sum, current_sum)
```

Notice the mathematical equivalence: `nums[i] > current_sum + nums[i]` happens if and only if `current_sum < 0`. Whenever the running prefix ending at `i - 1` is negative, keeping it can never help `nums[i]` or any later index `j > i`.

```text
Index:     0     1     2     3     4     5     6     7     8
nums:    [-2,    1,   -3,    4,   -1,    2,    1,   -5,    4]
                             |<--- best = 6 -->|
curr:     -2     1    -2     4     3     5     6     1     5
best:     -2     1     1     4     4     5     6     6     6
```

> [!WARNING]
> Always initialize both `current_sum` and `best_sum` to `nums[0]`, **not** `0`. Initializing `best_sum = 0` breaks on arrays of all negative numbers like `[-5, -2, -8]`, returning `0` instead of the true non-empty maximum `-2`.

### How to spot it

Look for these cues in a problem statement:

- **"Maximum sum" (or minimum sum) of a "contiguous subarray"**: Classic direct signal for Kadane's algorithm.
- **Array mixes positive and negative numbers**: The usual sum-based shrink rule fails because negative elements break window monotonicity; Kadane's handles negatives naturally.
- **"Best single gain/loss streak" or "one buy-then-sell"**: Difference arrays `prices[i] - prices[i - 1]` reduce mandatory single-trade profit to Kadane's algorithm. If trading is optional, allow a profit of zero.
- **"Circular array maximum subarray"**: Combines standard max-Kadane and min-Kadane (`total_sum - min_subarray`).

## Worked example

Let's trace `nums = [-2, 1, -3, 4, -1, 2, 1, -5, 4]` step by step. We start at `i = 0` with `current_sum = -2` and `best_sum = -2`.

| Step (`i`) | `nums[i]` | `current_sum + nums[i]` | Decision | `current_sum` after | `best_sum` after |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Init (`0`) | `-2` | — | Start streak | `-2` | `-2` |
| `1` | `1` | `-2 + 1 = -1` | Restart (`1 > -1`) | `1` | `1` |
| `2` | `-3` | `1 + (-3) = -2` | Extend (`-2 > -3`) | `-2` | `1` |
| `3` | `4` | `-2 + 4 = 2` | Restart (`4 > 2`) | `4` | `4` |
| `4` | `-1` | `4 + (-1) = 3` | Extend (`3 > -1`) | `3` | `4` |
| `5` | `2` | `3 + 2 = 5` | Extend (`5 > 2`) | `5` | `5` |
| `6` | `1` | `5 + 1 = 6` | Extend (`6 > 1`) | `6` | `6` |
| `7` | `-5` | `6 + (-5) = 1` | Extend (`1 > -5`) | `1` | `6` |
| `8` | `4` | `1 + 4 = 5` | Extend (`5 > 4`) | `5` | `6` |

At index `4`, notice we *extend* even though `nums[4] = -1` shrinks `current_sum` from `4` to `3`—because `+3` is still positive and boosts indices `5` and `6` to reach the global best sum `6` (`[4, -1, 2, 1]`).

## Code

### Brute force (`O(n^2)` time, `O(1)` space)

Fix each starting index `i`, expand the ending index `j` rightward while accumulating the subarray sum, and track the global maximum.

```python
def max_subarray_brute(nums: list[int]) -> int:
    if not nums:
        raise ValueError("nums must be non-empty")

    best = nums[0]
    n = len(nums)
    for i in range(n):
        running = 0
        for j in range(i, n):
            running += nums[j]
            if running > best:
                best = running
    return best


if __name__ == "__main__":
    print(max_subarray_brute([-2, 1, -3, 4, -1, 2, 1, -5, 4]))  # 6
    print(max_subarray_brute([-5, -2, -8]))                     # -2
```

### Optimal (`O(n)` time, `O(1)` space)

By maintaining `current_sum` (the best subarray ending at `i`) and updating `best_sum` at each step, we evaluate every optimal ending position in a single pass.

```python
def max_subarray(nums: list[int]) -> int:
    if not nums:
        raise ValueError("nums must be non-empty")

    current_sum = nums[0]
    best_sum = nums[0]

    for i in range(1, len(nums)):
        current_sum = max(nums[i], current_sum + nums[i])
        best_sum = max(best_sum, current_sum)

    return best_sum


if __name__ == "__main__":
    print(max_subarray([-2, 1, -3, 4, -1, 2, 1, -5, 4]))  # 6
    print(max_subarray([-5, -2, -8]))                     # -2
    print(max_subarray([42]))                             # 42
```

```java
public class Main {
    public static long maxSubArray(int[] nums) {
        if (nums.length == 0) {
            throw new IllegalArgumentException("nums must be non-empty");
        }

        long currentSum = nums[0];
        long bestSum = nums[0];

        for (int i = 1; i < nums.length; i++) {
            currentSum = Math.max(nums[i], currentSum + nums[i]);
            bestSum = Math.max(bestSum, currentSum);
        }
        return bestSum;
    }

    public static void main(String[] args) {
        System.out.println(maxSubArray(new int[]{-2, 1, -3, 4, -1, 2, 1, -5, 4})); // 6
        System.out.println(maxSubArray(new int[]{-5, -2, -8}));                    // -2
        System.out.println(maxSubArray(new int[]{42}));                            // 42
    }
}
```

Checking `nums[i]` against `currentSum + nums[i]` starts a new streak whenever `currentSum < 0`, while tracking `bestSum` independently remembers peaks achieved before a dip.

### Variations

- **Return the subarray indices `[start, end]`**: Track `temp_start = 0`; reset `temp_start = i` whenever restarting (`nums[i] > current_sum + nums[i]`), and record `(best_start, best_end) = (temp_start, i)` whenever `current_sum > best_sum`.
- **Maximum Circular Subarray Sum**: The best wrap-around subarray is `total_sum - min_subarray_sum`; return `max(max_kadane, total - min_kadane)` unless all numbers are negative (`max_kadane < 0`, in which case return `max_kadane`).
- **Maximum Product Subarray**: Maintain both `cur_max` and `cur_min` at each step because multiplying a negative number by the most negative running product can flip it into the largest positive product.
- **2D Maximum Sum Submatrix**: Fix top and bottom row pairs `(r1, r2)` (`O(R^2)`), compress column sums into a 1D array, and run 1D Kadane across columns (`O(R^2 * C)`).

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (all `(i, j)` pairs) | `O(n^2)` | `O(1)` | Scans `n(n + 1) / 2` subarrays while accumulating running sum |
| Optimal (Kadane's algorithm) | `O(n)` | `O(1)` | Evaluates optimal ending sum once per index using two scalar variables |

Recomputing subarrays ending at `i` from `i - 1` avoids enumerating all `i <= j` pairs, dropping quadratic work to a single pass.

## Common mistakes

- **Initializing `best_sum = 0` for non-empty subarrays:** Fails when all values are negative (e.g., `[-5, -2, -8]`), returning `0` instead of `-2`. Always seed with `nums[0]`.
- **Returning `current_sum` instead of `best_sum`:** At the end of `[-2, 1, -3, 4, -1, 2, 1, -5, 4]`, `current_sum` is `5` while the true peak `6` occurred at index `6`. Always maintain a separate global maximum.
- **Resetting when `nums[i] < 0` instead of when `current_sum < 0`:** Dropping a streak on every negative number throws away `[4, -1, 2, 1]` at the `-1`. Only a negative *prefix* (`current_sum < 0`) hurts future elements.
- **Confusing subsequence with subarray:** Subsequences can skip elements (for a non-empty maximum-sum subsequence, sum the positives or take the largest element if none are positive), whereas subarrays must be contiguous.
- **Forgetting empty-array or circular all-negative guards:** In the circular variant, if all values are negative, `total - min_subarray` equals `0` (representing the empty subarray), which violates the non-empty rule unless guarded by `if max_kadane < 0: return max_kadane`.

## Go deeper

Kadane's algorithm looks simple on the surface, yet connects cleanly to dynamic programming, divide-and-conquer, and range-query data structures:

- **Connection to Dynamic Programming:** Kadane's is a space-compressed 1D DP where `dp[i]` = max subarray sum ending at `i`, and `dp[i] = max(nums[i], dp[i - 1] + nums[i])`. Because `dp[i]` depends only on `dp[i - 1]`, the `O(n)` table collapses into one scalar variable (`O(1)` space).
- **Divide-and-Conquer & Segment Tree formulation (`O(n)` / `O(log n)` updates):** What if the array receives dynamic point updates (`nums[idx] = val`) and asks for the maximum subarray sum inside arbitrary ranges `[L, R]`? Every segment tree node stores four values for its interval: `(total_sum, best_prefix_sum, best_suffix_sum, best_subarray_sum)`. Merging left (`A`) and right (`B`) takes `O(1)`:
  `best = max(A.best, B.best, A.best_suffix + B.best_prefix)`.
  That gives `O(log n)` updates and `O(log n)` range Kadane queries—an interview favorite at senior/staff level.
- **Prefix-sum interpretation:** Since `sum(i..j) = prefix[j + 1] - prefix[i]`, maximizing `sum(i..j)` over all `i <= j` is equivalent to scanning `j` left to right and tracking `min(prefix[0..j])`, subtracting the lowest earlier valley from the current cumulative elevation—identical to Best Time to Buy and Sell Stock run on prefix sums!
- **Streaming & overflow:** Because Kadane processes elements strictly left-to-right with `O(1)` state, it can process streams without buffering data, assuming sums fit in a machine word. In Java use `long` and in C++ use `long long` for sums if elements approach `10^9` to prevent 32-bit signed overflow.

## Interview questions

**Q:** Why can Kadane's algorithm handle negative numbers while a naive sliding window cannot?
**A:** Sliding window relies on window sums changing monotonically when expanding or shrinking; negative numbers break monotonicity because adding an element can shrink the sum and dropping an element can grow it. Kadane's avoids sliding left/right pointers altogether by checking only whether the accumulated prefix ending before `i` helps or hurts `nums[i]`.

**Q:** How would you modify Kadane's algorithm to also return the start and end indices of the maximum subarray?
**A:** Keep `start = 0`, `best_start = 0`, `best_end = 0`. Whenever `nums[i] > current_sum + nums[i]` (starting a fresh streak), set `current_sum = nums[i]` and `start = i`; otherwise set `current_sum += nums[i]`. Whenever `current_sum > best_sum`, update `best_sum = current_sum`, `best_start = start`, and `best_end = i`.

**Q:** How does the all-negative edge case behave, and what if empty subarrays *are* allowed?
**A:** With non-empty subarrays, initializing `current_sum = best_sum = nums[0]` returns the single largest (least negative) number. If empty subarrays of sum `0` are permitted, return `max(0, best_sum)` (or clamp `current_sum = max(0, current_sum + x)`).

**Q:** Explain the Circular Maximum Subarray trick and its corner case.
**A:** A circular maximum subarray either sits wholly inside the array (standard `max_kadane`) or wraps across the ends, leaving a contiguous *non-wrapping* middle segment removed. Minimizing the removed middle (`min_kadane`) maximizes the wrapped remainder (`total - min_kadane`). If every number is negative, `min_kadane == total` makes `total - min_kadane = 0`, so return `max_kadane` whenever `max_kadane < 0`.

**Q:** How do you support point updates and arbitrary range queries `[L, R]` for maximum subarray sum?
**A:** Store a Segment Tree where each node holds `(total, max_prefix, max_suffix, max_subarray)` for its span; merging two child nodes combines cross-boundary sums via `left.max_suffix + right.max_prefix` in `O(1)`, answering queries and updates in `O(log n)`.

## Practice

- [Array Basics](/dsa/arrays/basics) — master array indexing and in-place invariants.
- [Prefix Sum](/dsa/arrays/prefix-sum) — see how Kadane's relates to `prefix[j] - min_prefix[i]`.
- [DP: Memoization vs Tabulation](/dsa/dynamic-programming/memoization-vs-tabulation) — understand Kadane's as space-optimized 1D DP.
- [Pattern Trainer](/patterns) — distinguish Kadane cues from Sliding Window and Prefix Sum cues.

## Key takeaways

- Kadane's invariant tracks the best subarray *ending at the current index*: `current = max(x, current + x)`.
- Restart the streak only when the previous running sum turns negative (`current < 0`), not merely on encountering a negative element.
- Seed both `current_sum` and `best_sum` with `nums[0]` so all-negative inputs return the largest single element rather than `0`.
- Variants like subarray index recovery, circular arrays, max product, and segment-tree range Kadane build directly on the same core state.
