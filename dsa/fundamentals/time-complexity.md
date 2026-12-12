---
title: "Time Complexity"
description: "Analyze loop patterns, recursive branching, and amortized operations to predict how algorithm runtime scales with input size."
difficulty: beginner
---

Writing code that passes small sample tests is only half the battle; in production and interviews, your solution also has to finish within strict latency budgets when inputs grow by orders of magnitude. **Time complexity** counts how the number of basic operations performed by an algorithm scales as input size `n` grows, independent of hardware or language speed.

## In plain English

Suppose you run a warehouse and need to check whether a specific box is on a shelf. If boxes are numbered `1` through `n` and parked in exact slot order, you walk straight to slot `42` in one step regardless of whether the warehouse holds 100 boxes or 1,000,000.

If the boxes are unsorted, you have to scan them one by one from the front—twice as many boxes means twice as much walking. And if you have to check every box against every other box for matching labels, doubling the inventory quadruples your work. Time complexity gives precise names to those scaling behaviors.

## How it works

To evaluate time complexity reliably, break a function into independent code blocks and inspect how many times each primitive operation (comparison, arithmetic, index read, hash lookup) executes as a function of input sizes.

```text
Loop structure               Iterations            Time complexity
-------------------------------------------------------------------
i = 0..n-1 (single pass)     n                     O(n)
i = 0..n-1, j = i+1..n-1     n(n-1)/2              O(n^2)
i = 1, 2, 4, ..., < n        ceil(log2(n))         O(log n)
i = 0..n-1, inner halves     ~n * log2(n)          O(n log n)
two branches per step depth  1 + 2 + 4 + ... 2^n   O(2^n)
```

Three patterns confuse beginners most often when analyzing code:

1. **Dependent nested loops:** When `j` runs from `i + 1` to `n - 1`, the inner loop does `(n - 1) + (n - 2) + ... + 1 = n(n - 1) / 2` steps. Dropping constants and lower-order terms leaves `O(n^2)`, not `O(n)`.
2. **Shrinking or growing step sizes:** A loop whose variable multiplies or divides by a constant each step (`i *= 2` or `n //= 2`) finishes in `O(log n)` iterations. Even if an inner loop runs `j` times where `j` doubles each iteration (`1 + 2 + 4 + ... + n`), the geometric series sums to `2n - 1 = O(n)`.
3. **Two-pointer / sliding-window loops:** A `while` loop inside a `for` loop is still `O(n)` if the inner pointer (`left`) only moves forward and never resets across iterations. Each element enters once and leaves at most once (`<= 2n` moves total).

> [!TIP]
> When you see a `while` loop nested inside a `for` loop, ask: *"Can the inner pointer ever move backward or reset?"* If each pointer makes at most `n` total advances across the entire run, the combined work is `O(n)`, not `O(n^2)`.

### How to spot it

Look at both the problem's scale constraints and the shape of the work your solution performs:

- **`n <= 10^5` or `10^6`**: Aim for `O(n)` or `O(n log n)`. At `n = 10^6`, `n log2(n) ≈ 2 × 10^7`. Whether that fits depends on the work per step and the runtime.
- **Repeatedly asking for past min, max, or match**: Replacing an inner scan over `0..i-1` with a running variable (`min_so_far`) or hash lookup collapses `O(n^2)` to `O(n)`.
- **Halving or doubling each step**: Signals `O(log n)` (binary search, exponentiation by squaring, balanced tree height).
- **Recurrence `T(n) = 2T(n/2) + O(n)`**: Divides into two halves and does linear work per level (`log n` levels), yielding `O(n log n)` (merge sort).

## Worked example

Consider **Best Time to Buy and Sell Stock**: given non-negative daily prices `prices`, find the maximum profit from one buy followed by one later sell (or `0` if prices only drop).

Rather than checking every `(buy, sell)` pair, we maintain `min_price` (the lowest price seen before day `i`, initialized from day `0`) and test selling on day `i`. Let's trace `prices = [7, 1, 5, 3, 6, 4]`:

| Day `i` | `price` | `min_price` before update | `price - min_price` | `min_price` after | `max_profit` after |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `0` | `7` | — | Initialize | `7` | `0` |
| `1` | `1` | `7` | Skipped (new minimum) | `1` | `0` |
| `2` | `5` | `1` | `4` | `1` | `4` |
| `3` | `3` | `1` | `2` | `1` | `4` |
| `4` | `6` | `1` | `5` | `1` | `5` |
| `5` | `4` | `1` | `3` | `1` | `5` |

After initialization each day takes one comparison to the minimum. Only when the price is at least that minimum do we subtract and compare with the best profit.

## Code

### Brute force (`O(n^2)` time, `O(1)` space)

The naive version checks every buy day `i` against every future sell day `j > i`.

```python
def max_profit_brute(prices: list[int]) -> int:
    best = 0
    n = len(prices)
    for i in range(n):
        for j in range(i + 1, n):
            profit = prices[j] - prices[i]
            if profit > best:
                best = profit
    return best


if __name__ == "__main__":
    print(max_profit_brute([7, 1, 5, 3, 6, 4]))  # 5
    print(max_profit_brute([7, 6, 4, 3, 1]))     # 0
```

### Optimal (`O(n)` time, `O(1)` space)

Instead of re-scanning earlier days to find the cheapest buy price for day `j`, track the running minimum in a single variable.

```python
def max_profit(prices: list[int]) -> int:
    if not prices:
        return 0

    min_price = prices[0]
    best = 0

    for i in range(1, len(prices)):
        price = prices[i]
        if price < min_price:
            min_price = price
        else:
            best = max(best, price - min_price)

    return best


if __name__ == "__main__":
    print(max_profit([7, 1, 5, 3, 6, 4]))  # 5
    print(max_profit([7, 6, 4, 3, 1]))     # 0
```

```java
public class Main {
    public static int maxProfit(int[] prices) {
        if (prices.length == 0) {
            return 0;
        }

        int minPrice = prices[0];
        int best = 0;

        for (int i = 1; i < prices.length; i++) {
            if (prices[i] < minPrice) {
                minPrice = prices[i];
            } else {
                best = Math.max(best, prices[i] - minPrice);
            }
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println(maxProfit(new int[]{7, 1, 5, 3, 6, 4})); // 5
        System.out.println(maxProfit(new int[]{7, 6, 4, 3, 1}));    // 0
    }
}
```

Using an index loop (`range(1, len(prices))`) instead of slicing (`prices[1:]`) avoids allocating a copy of the list, keeping Python strictly `O(1)` extra space just like the Java loop.

### Variations

- **Unlimited trades without cooldown or fees**: Sum every positive day-over-day increase (`max(0, prices[i] - prices[i - 1])`) in `O(n)` time and `O(1)` space.
- **At most two transactions**: Track prefix best profit (`0..i`) and suffix best profit (`i..n-1`) in two `O(n)` passes.
- **Maximum Subarray Sum**: Convert prices to daily differences `prices[i] - prices[i - 1]` and take the larger of zero and the result of [Kadane's Algorithm](/dsa/arrays/kadane-algorithm) in `O(n)` time.
- **Minimum distance between matching values**: Store the last seen index of each value in a hash map so each check takes `O(1)` instead of scanning backward (`O(n)` total).

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (nested loops) | `O(n^2)` | `O(1)` | Evaluates `n(n - 1) / 2` buy-sell pairs without extra storage |
| Optimal (running minimum) | `O(n)` | `O(1)` | Visits each day once and stores only `min_price` and `best` |

Tracking the running minimum eliminates the inner loop because only the lowest prior price can maximize profit on the current day.

## Common mistakes

- **Assuming `n * m` is `O(n^2)` when `m` is fixed:** Looping over `n` strings and checking 26 lowercase letters (`O(26n)`) is `O(n)`, not `O(n^2)`. Constants or fixed alphabet sizes drop out.
- **Misreading `O(n)` slice operations inside loops:** Writing `arr[1:]` inside a recursive function of depth `n` copies `(n - 1) + (n - 2) + ... + 1` elements, turning linear recursion into `O(n^2)` time and memory. Pass `start`/`end` indices instead.
- **Calling geometric loops `O(n log n)`:** A loop whose inner work does `n + n/2 + n/4 + ... + 1` steps sums to `2n - 1 = O(n)` for powers of two, not `O(n log n)`—the classic mistake when analyzing heap construction (`buildHeap`).
- **Forgetting sorting costs inside a loop or helper:** Calling `sorted(word)` on each of `n` words of length `k` costs `O(n * k log k)`, not `O(n log n)`.
- **Confusing average and worst case:** Quicksort runs in `O(n log n)` expected time with random pivots, but always choosing the first element on sorted input can degrade to `O(n^2)`. Always clarify which bound you are stating.

## Go deeper

Senior engineers look past simplified Big-O models to understand how runtime actually behaves on real hardware and workloads:

- **Amortized analysis (potential & accounting methods):** Why does dynamic array `append`/`add` average `O(1)` even though resizing copies `n` items? If capacity doubles (`1 -> 2 -> 4 -> ... -> n`), total copies across `n` appends form a geometric series `1 + 2 + 4 + ... < 2n` (copy only capacities below `n`), averaging fewer than 2 copies per insert. By contrast, growing by a fixed constant (`+100`) copies `O(n^2 / 100) = O(n^2)` items total (`O(n)` amortized per append).
- **Master Theorem for recurrences:** Divide-and-conquer recurrences `T(n) = a * T(n / b) + f(n)` compare leaf work `n^(log_b a)` against merge work `f(n)`:
  - Binary search (`a = 1, b = 2, f(n) = O(1)`): `n^(log_2 1) = n^0 = 1`, matching `f(n)` -> `O(log n)`.
  - Merge sort (`a = 2, b = 2, f(n) = O(n)`): `n^(log_2 2) = n`, matching `f(n)` -> `O(n log n)`.
  - Finding the size of a perfect binary tree (`a = 2, b = 2, f(n) = O(1)`): leaves dominate (`n^1 > 1`) -> `O(n)`.
- **Constant factors and hardware reality:** Big-O hides CPU cache lines, branch misprediction, and garbage collection pauses. Sequential array traversal (`O(n)`) streams through L1 cache via hardware prefetching, whereas traversing `n` scattered heap nodes in a linked list (`O(n)`) can incur more cache misses.
- **Input-size ceiling rule of thumb:** Estimate actual work first. For instance, `2^20 = 1,048,576` subsets, `500^3 = 125,000,000` triples and `5,000^2 = 25,000,000` ordered pairs have very different costs. Include the work per candidate before judging feasibility.

## Interview questions

**Q:** What is the time complexity of two nested loops where `i` goes from `1` to `n` and `j` goes from `i` to `n`?
**A:** `O(n^2)`. The inner loop executes `n + (n - 1) + ... + 1 = n(n + 1) / 2` times, whose dominant term is `n^2 / 2`.

**Q:** What is the time complexity of `for i in range(n):` with an inner loop `j = 1; while j < n: j *= 2`?
**A:** `O(n log n)`. The outer loop runs `n` times, and for each iteration `j` doubles until reaching `n`, taking `ceil(log2(n))` steps for positive `n`.

**Q:** Why is building a binary heap bottom-up (`heapify`) `O(n)` instead of `O(n log n)`?
**A:** Half the nodes are leaves requiring `0` swaps, a quarter sit one level up requiring at most `1` swap, and only the single root can sink `log n` levels. Summing `sum(k / 2^(k+1))` converges to a small constant per element, giving `O(n)` total work.

**Q:** How does a two-pointer loop inside a `for` loop still run in `O(n)`?
**A:** When `left` only increments and never resets when `right` advances, `left` can increment at most `n` times across the entire algorithm (`<= 2n` pointer advances total), giving amortized `O(1)` inner work per step.

**Q:** When does `O(n log n)` beat `O(n)` in real systems?
**A:** When `n` is moderate and the `O(n)` solution relies on heavy hashing, pointer-chasing, or memory allocation while the `O(n log n)` solution sorts a contiguous primitive array in cache and runs a tight branch-friendly scan.

**Q:** What happens to time complexity if a dynamic array grows by `+10` slots on each resize instead of multiplying by `2`?
**A:** Total copies over `n` appends become `10 + 20 + ... = Θ(n^2)` (copy only capacities below `n`), turning amortized `append` from `O(1)` into `O(n)`.

## Practice

- [Big-O for Beginners](/dsa/fundamentals/reading-big-o) — review the six core growth classes and loop rules.
- [Space Complexity](/dsa/fundamentals/space-complexity) — pair time analysis with auxiliary and call-stack memory.
- [Kadane's Algorithm](/dsa/arrays/kadane-algorithm) — apply single-pass state tracking to maximum contiguous subarrays.
- [Arena](/arena) — test your speed on timed complexity analysis drills.

## Key takeaways

- Time complexity tracks how operations scale with `n`, not wall-clock milliseconds on one machine.
- Nested loops multiply unless the inner pointer is monotonic across iterations (`<= 2n` total advances stays `O(n)`).
- Hidden copies (string `+=`, list slicing inside recursion, `pop(0)`) silently inflate `O(n)` loops to `O(n^2)`.
- Tracking a running summary (like `min_price`) or hashing past values is the fastest path from `O(n^2)` to `O(n)`.
