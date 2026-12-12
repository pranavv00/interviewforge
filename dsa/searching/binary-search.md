---
title: "Binary Search"
description: "Cut sorted search spaces in half each step to locate targets and solve monotonic optimization problems in O(log n) time."
difficulty: beginner
---

**Binary search** locates a target value inside a **sorted** sequence by repeatedly testing the midpoint and discarding whichever half cannot contain the target. Eliminating half of the remaining candidates on every comparison runs in `O(log n)` time—searching a billion sorted items in at most 30 steps instead of a billion.

## In plain English

Suppose someone picks a secret number between `1` and `1,000` and replies *"higher"*, *"lower"*, or *"correct"* to each guess. Guessing `1, 2, 3, ...` could take `1,000` tries.

Instead, you always guess right down the middle: `500`. If they say *"lower"*, you immediately throw away `500` through `1,000` in one move and guess the middle of the remaining half (`250`). Even if the range jumped from `1,000` to `1,000,000`, cutting the search space in half takes at most 20 guesses instead of a million.

## How it works

Binary search maintains a candidate index interval `[low, high]` guaranteed to contain `target` if it exists anywhere in `nums`. At each iteration while `low <= high`:

1. Compute the midpoint without integer overflow: `mid = low + (high - low) // 2`.
2. If `nums[mid] == target`, return `mid`.
3. If `nums[mid] < target`, all indices `<= mid` are too small, so discard the left half: `low = mid + 1`.
4. Otherwise (`nums[mid] > target`), all indices `>= mid` are too large, so discard the right half: `high = mid - 1`.

```text
Index:     0    1    2    3    4    5    6    7
nums:    [ 2,   5,   8,  12,  16,  23,  38,  56 ]    target = 16
          low            mid                 high
                      12 < 16 -> discard [0..3], set low = 4
```

Why does `low + (high - low) // 2` matter? In fixed-width integer languages like Java or C++, `low + high` overflows 32-bit signed integers whenever `low + high > 2,147,483,647`, which wraps in Java and has undefined behavior in C++. For nonnegative indices, subtracting `high - low` first stays inside bounds cleanly.

> [!NOTE]
> Binary search does not strictly require a pre-built sorted array—it only requires **monotonicity** (`False, False, ..., True, True`). Whenever checking whether candidate answer `x` is feasible takes `O(f(n))` and feasibility flips once across an ordered domain `[lo, hi]`, **Binary Search on Answer** finds the optimal threshold in `O(f(n) log U)`.

### How to spot it

Look for binary search cues whenever a prompt reads:

- **"Sorted array" + "find target, insertion index, or `O(log n)` time"**: Direct binary search over array indices.
- **"Peak element" or "bitonic / mountain array"**: Even without global sorting, comparing `nums[mid]` with `nums[mid + 1]` reveals which side climbs toward a peak (`O(log n)`).
- **"Minimize the maximum..." or "find minimum speed/capacity to finish within `H` hours"**: **Binary Search on Answer**—test feasibility for a guessed `mid` value and halve the answer range `[min_ans, max_ans]`.
- **"Integer square root `sqrt(x)`" or "search a matrix sorted in flattened row-major order"**: Treat a flat index `0 .. R*C - 1` or `[0 .. x]` range as a virtual sorted array.

## Worked example

Let's trace `binary_search` on `nums = [2, 5, 8, 12, 16, 23, 38, 56]` looking for `target = 16`:

| Step | `low` | `high` | `mid` | `nums[mid]` | Comparison vs `16` | Action |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `1` | `0` | `7` | `3` | `12` | `12 < 16` | Discard `[0..3]` -> `low = 4` |
| `2` | `4` | `7` | `5` | `23` | `23 > 16` | Discard `[5..7]` -> `high = 4` |
| `3` | `4` | `4` | `4` | `16` | `16 == 16` | Return `4` |

Now trace a missing value (`target = 20`) on the same array: step 3 hits `nums[4] = 16 < 20`, sets `low = 5`, and `low <= high` (`5 <= 4`) terminates immediately, returning `-1`.

## Code

### Brute force (`O(n)` time, `O(1)` space)

Linear search scans every element left to right until finding `target` or passing it, using the sorted order to stop early.

```python
def linear_search(nums: list[int], target: int) -> int:
    for i, val in enumerate(nums):
        if val == target:
            return i
        if val > target:
            break
    return -1


if __name__ == "__main__":
    print(linear_search([2, 5, 8, 12, 16, 23, 38, 56], 16))  # 4
    print(linear_search([2, 5, 8, 12, 16, 23, 38, 56], 20))  # -1
```

### Optimal (`O(log n)` time, `O(1)` space)

Using an iterative closed interval `[low, high]` updates boundaries by `mid + 1` or `mid - 1` so the search interval strictly shrinks every iteration and finishes in logarithmic time with zero recursion stack overhead.

```python
def binary_search(nums: list[int], target: int) -> int:
    low = 0
    high = len(nums) - 1

    while low <= high:
        mid = low + (high - low) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            low = mid + 1
        else:
            high = mid - 1

    return -1


if __name__ == "__main__":
    arr = [2, 5, 8, 12, 16, 23, 38, 56]
    print(binary_search(arr, 16))  # 4
    print(binary_search(arr, 20))  # -1
    print(binary_search([], 5))    # -1
```

```java
public class Main {
    public static int binarySearch(int[] nums, int target) {
        int low = 0;
        int high = nums.length - 1;

        while (low <= high) {
            int mid = low + (high - low) / 2;
            if (nums[mid] == target) {
                return mid;
            } else if (nums[mid] < target) {
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return -1;
    }

    public static void main(String[] args) {
        int[] arr = {2, 5, 8, 12, 16, 23, 38, 56};
        System.out.println(binarySearch(arr, 16));      // 4
        System.out.println(binarySearch(arr, 20));      // -1
        System.out.println(binarySearch(new int[]{}, 5)); // -1
    }
}
```

Checking `while (low <= high)` handles the single-element window `[4, 4]` cleanly, and shrinking by `mid + 1` / `mid - 1` prevents infinite loops on 1-element or 2-element ranges.

### Variations

- **Lower Bound / Upper Bound (First/Last Occurrence)**: Narrow `high = mid` (with `low < high`) instead of stopping on first match—covered in [Lower & Upper Bound](/dsa/searching/lower-bound-upper-bound).
- **Search in Rotated Sorted Array**: Determine which half `[low..mid]` or `[mid..high]` stays sorted before deciding which half to discard—covered in [Search in Rotated Array](/dsa/searching/search-in-rotated-array).
- **Binary Search on Answer (e.g., Koko Eating Bananas, Capacity to Ship Packages)**: Binary search `[min_val, max_val]` running an `O(n)` feasibility helper `can_finish(mid)` (`O(n log(max_val - min_val + 2))` total).
- **Search a 2D Sorted Matrix (`R x C`)**: If rows concatenate into one sorted sequence, map virtual index `mid` in `0 .. R*C - 1` directly to `matrix[mid // C][mid % C]` (`O(log(R * C))`).
- **Peak Element (`nums[mid] < nums[mid + 1]`)**: Even in an unsorted array with distinct neighbors, step toward the rising slope (`low = mid + 1` vs `high = mid`) to locate a local peak in `O(log n)`.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (linear scan) | `O(n)` | `O(1)` | Checks up to `n` elements sequentially |
| Optimal (iterative binary search) | `O(log n)` | `O(1)` | Halves the remaining search range `[low..high]` on every step using index scalars only |

Note that recursive binary search takes `O(log n)` stack space for active frames, making iterative binary search strictly better (`O(1)` space).

## Common mistakes

- **Infinite loop when updating `low = mid` or `high = mid` inside `while low <= high`:** If `low == high` (or `low + 1 == high` with integer floor division), setting `low = mid` fails to shrink the interval and loops forever! Always advance past `mid` (`low = mid + 1`, `high = mid - 1`) in `low <= high` exact search, or pair `low < high` with `high = mid; low = mid + 1` for boundary search.
- **Using `while low < high` for exact existence checks without checking the final element:** With `while low < high`, the loop stops when `low == high` without inspecting `nums[low]`; either check `low == high and nums[low] == target` afterward or use `while low <= high`.
- **Integer overflow in `(low + high) / 2`:** Fails in Java/C++ when `low + high > Integer.MAX_VALUE` (for instance searching huge offset ranges or binary-searching answers up to `2^31 - 1`). Always use `low + (high - low) / 2` (or unsigned right shift `(low + high) >>> 1` in Java).
- **Running binary search on an unsorted array without sorting first:** Calling `sort()` (`O(n log n)`) just to run one `O(log n)` binary search is slower than a single `O(n)` linear scan! Consider sorting for repeated queries.
- **Floating-point binary search infinite loops (`while high - low > 1e-9`):** For huge values (say `1e12`), `1e-9` may fall below IEEE-754 double precision (`ULP > 1e-9`), so `(low + high) / 2` rounds back to `low` or `high` and loops forever! Cap the iteration count and stop when the midpoint equals either bound.

## Go deeper

Binary search hides surprising hardware realities and performance variants at systems scale:

- **Why sorted arrays + binary search beat hash maps sometimes, and lose other times:** A hash map uses expected constant-time lookups for fixed-size keys. Binary search uses `O(log n)` comparisons and can incur cache misses and branch mispredictions. The relative cost depends on the query distribution and memory layout.
- **Branchless binary search & Eytzinger memory layout:**
  - **Branchless binary search** can use conditional moves to avoid a data-dependent branch. Whether that helps depends on code generation and cache behavior.
  - **Eytzinger layout** packs the binary-search tree in **level-order** (heap layout: root at `1`, children at `2i`, `2i + 1`) instead of sorted order! The top levels sit close together, which can improve cache locality.
- **Ternary Search vs. Binary Search on unimodal functions:** On a strictly unimodal continuous curve, compare values at two interior points to discard a third of the interval. On a strictly increasing then strictly decreasing integer sequence, comparing `f(mid)` with `f(mid + 1)` lets you discard half. Flat stretches below the maximum can invalidate that slope test.
- **Binary search on answer with huge domains:** In 64-bit problems (`[0, 10^18]`), check feasibility carefully for `mid * mid` multiplication overflow in Java/C++ by handling zero separately and using `mid <= x / mid` for positive `mid` or 128-bit/BigInteger guards.

## Interview questions

**Q:** Why does `low + (high - low) / 2` prevent integer overflow compared to `(low + high) / 2`?
**A:** If `low` and `high` are both around `1.5 * 10^9` in 32-bit signed integers, `low + high` exceeds `2^31 - 1` (`2,147,483,647`) and wraps negative in Java. Because `high >= low >= 0`, `high - low` never exceeds `high`, so `low + (high - low) / 2` stays safely within signed 32-bit bounds. (In Java, `(low + high) >>> 1` also works via unsigned right shift.)

**Q:** When is it worth sorting an unsorted array before running binary search vs. just scanning linearly?
**A:** For a single lookup (`1` query), linear scan takes `O(n)` while sorting takes `O(n log n)`, so a scan usually makes sense. For `k` queries compare `O(kn)` with `O((n + k) log n)`. Around `log n` full scans can cost as much as sorting, but actual break-even depends on constants.

**Q:** Why can a binary search over floating-point numbers (`while high - low > 1e-9`) hang forever, and how do you fix it?
**A:** Near large magnitudes like `10^12`, adjacent IEEE-754 64-bit floats are spaced further apart than `1e-9`, so `(low + high) / 2.0` equals `low` or `high` and the gap never narrows below `1e-9`. Fix it by running a fixed iteration loop (e.g., `for _ in range(80):` or `100`), which guarantees termination. Rounding can prevent further progress even before the cap.

**Q:** Explain "Binary Search on Answer" with a concrete example.
**A:** Instead of searching indices of an input array, you search the sorted space of possible *answers* `[min_ans, max_ans]` whenever feasibility is monotonic. For example, to find the minimum eating speed `k` to finish piles within `H` hours, if speed `k` works, any `k' > k` also works; testing `can_finish(mid)` in `O(n)` inside binary search finds the minimum valid `k` in `O(n log max_pile)`.

**Q:** Why is iterative binary search usually preferred over recursive binary search?
**A:** Both run in `O(log n)` time, yet iterative binary search uses `O(1)` space whereas recursive binary search allocates `O(log n)` call-stack frames and incurs function-call overhead per step.

## Practice

- [Lower & Upper Bound](/dsa/searching/lower-bound-upper-bound) — master `>= target` and `> target` boundary searches with duplicates.
- [Search in Rotated Array](/dsa/searching/search-in-rotated-array) — adapt binary search when a sorted array has been pivoted.
- [String Hashing](/dsa/strings/hashing) — see Binary Search on Answer paired with rolling hashes.
- [Pattern Trainer](/patterns) — distinguish sorted-array binary search cues from binary-search-on-answer cues.

## Key takeaways

- Binary search reduces sorted search from `O(n)` to `O(log n)` by halving `[low, high]` on every comparison.
- Compute `mid = low + (high - low) // 2` to avoid signed overflow, and shrink strictly (`mid + 1` / `mid - 1`) in `low <= high` loops.
- Beyond sorted arrays, **Binary Search on Answer** solves any monotonic optimization problem (`False..False..True..True`) in `O(check * log U)`.
- Cap iterations and check for stalled midpoints when binary searching floating-point ranges.
