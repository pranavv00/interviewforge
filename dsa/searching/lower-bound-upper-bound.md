---
title: "Lower & Upper Bound"
description: "Locate exact first and last occurrences, insertion indices, and frequency counts in sorted arrays with duplicates in O(log n)."
difficulty: intermediate
---

Standard binary search stops as soon as it touches *any* copy of the target, which returns an arbitrary middle index when duplicates exist. **Lower bound** and **upper bound** eliminate that ambiguity by finding the exact left and right **boundaries** of a target value (or its sorted insertion point if absent) in `O(log n)` time.

## In plain English

Imagine a library shelf storing books sorted alphabetically by genre:
`["Fantasy", "Horror", "Horror", "Horror", "Sci-Fi", "Sci-Fi"]`.

Standard binary search might grab `"Horror"` at index `2`—right in the middle of the horror block. If you instead want to count how many horror books exist or replace every horror book, you need two exact landmarks:
- **Lower bound:** the **first** shelf slot holding `"Horror"` (or the first slot `>=` `"Horror"`, index `1`).
- **Upper bound:** the first slot strictly **past** all `"Horror"` books (`>` `"Horror"`, index `4`, where `"Sci-Fi"` begins).

Subtracting `upper - lower` (`4 - 1 = 3`) gives the exact count of `"Horror"` books in `O(log n)` without scanning a single book sequentially!

## How it works

Both bounds share one clean **half-open interval** template `[low, high)` where `low = 0` and **`high = len(nums)`** (note: `n`, *not* `n - 1`, because an element larger than everything inserts at index `n`!).

```text
Index:        0    1    2    3    4    5     [6]
nums:       [ 5,   7,   7,   8,   8,  10 ]   (end)
                             ^         ^
                     lower_bound(8)=3  upper_bound(8)=5

First occurrence = lower_bound(8) = 3
Last occurrence  = upper_bound(8) - 1 = 4
Total count of 8 = 5 - 3 = 2
```

Notice the single comparison character separating the two functions:

- **Lower Bound (`first index i where nums[i] >= target`):**
  - If `nums[mid] >= target`: `mid` could be the first valid index, or something even earlier works -> keep `mid` as a possible answer at the excluded upper edge of the untested range: `high = mid`.
  - Else (`nums[mid] < target`): `mid` is strictly too small -> discard `0..mid`: `low = mid + 1`.
- **Upper Bound (`first index i where nums[i] > target`):**
  - If `nums[mid] > target`: `mid` could be the first strictly greater index -> `high = mid`.
  - Else (`nums[mid] <= target`): `mid` is not strictly greater -> `low = mid + 1`.

Because `while low < high:` stops the instant `low == high`, and `mid = low + (high - low) // 2` always satisfies `low <= mid < high`, **both** branches (`high = mid` and `low = mid + 1`) strictly shrink `high - low` on every step—guaranteeing zero infinite loops!

> [!TIP]
> You do not even need two separate functions in interviews if you remember: **Upper Bound of `target` is literally `lower_bound(nums, target + 1)`** for integer arrays! After confirming that the target exists, subtract one from its upper bound to get its last index. Use a direct `>` test when `target + 1` could overflow.

### How to spot it

Reach for `lower_bound` and `upper_bound` whenever a prompt asks for:

- **"First and last position of element in sorted array"**: Return `[lb, ub - 1]` if `lb < n and nums[lb] == target` else `[-1, -1]`.
- **"Count occurrences of `target` in a sorted array in `O(log n)`"**: Return `upper_bound(target) - lower_bound(target)`.
- **"Search insert position" or "smallest element `>= target`"**: Use `i = lower_bound(nums, target)`. If `i == len(nums)`, there is an insertion position but no qualifying element.
- **"First bad version" or "k-th missing positive / minimum feasible threshold"**: Any monotonic predicate `is_valid(mid)` mirrors `lower_bound` (`if is_valid(mid): high = mid else: low = mid + 1`).
- **"Count elements in range `[L, R]` in a sorted array"**: Simply `upper_bound(R) - lower_bound(L)`!

## Worked example

Consider **Find First and Last Position of Element in Sorted Array**: given a non-decreasing integer array `nums` and `target`, return `[first_idx, last_idx]` (or `[-1, -1]` if absent) in `O(log n)` time.

Let's trace both `lower_bound(nums, 8)` and `upper_bound(nums, 8)` on `nums = [5, 7, 7, 8, 8, 10]` (`n = 6`):

| Search | Step | `low` | `high` | `mid` | `nums[mid]` | Condition | Update |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `lower_bound(8)` | `1` | `0` | `6` | `3` | `8` | `8 >= 8` (True) | `high = 3` |
| `lower_bound(8)` | `2` | `0` | `3` | `1` | `7` | `7 >= 8` (False) | `low = 2` |
| `lower_bound(8)` | `3` | `2` | `3` | `2` | `7` | `7 >= 8` (False) | `low = 3` (done -> `3`) |
| `upper_bound(8)` | `1` | `0` | `6` | `3` | `8` | `8 > 8` (False) | `low = 4` |
| `upper_bound(8)` | `2` | `4` | `6` | `5` | `10` | `10 > 8` (True) | `high = 5` |
| `upper_bound(8)` | `3` | `4` | `5` | `4` | `8` | `8 > 8` (False) | `low = 5` (done -> `5`) |

Since `lb = 3 < 6` and `nums[3] == 8`, `8` exists, and its inclusive range is `[lb, ub - 1] = [3, 4]`. On `target = 6`, `lb = 1` (`nums[1] = 7 != 6`), so we immediately return `[-1, -1]` without even needing `upper_bound`!

## Code

### Brute force (`O(n)` time, `O(1)` space)

Scanning linearly from left to right records the first and last indices where `nums[i] == target`, yet fails `O(log n)` time constraints on large sorted arrays.

```python
def search_range_brute(nums: list[int], target: int) -> list[int]:
    first = -1
    last = -1
    for i, val in enumerate(nums):
        if val == target:
            if first == -1:
                first = i
            last = i
    return [first, last]


if __name__ == "__main__":
    print(search_range_brute([5, 7, 7, 8, 8, 10], 8))  # [3, 4]
    print(search_range_brute([5, 7, 7, 8, 8, 10], 6))  # [-1, -1]
```

### Optimal (`O(log n)` time, `O(1)` space)

Implement clean half-open `[low, high)` `lower_bound` and `upper_bound` helpers. Notice how checking `if lb == len(nums) or nums[lb] != target` handles empty arrays, missing values smaller than all elements, missing values larger than all elements, and gaps cleanly.

```python
def lower_bound(nums: list[int], target: int) -> int:
    low, high = 0, len(nums)
    while low < high:
        mid = low + (high - low) // 2
        if nums[mid] >= target:
            high = mid
        else:
            low = mid + 1
    return low


def upper_bound(nums: list[int], target: int) -> int:
    low, high = 0, len(nums)
    while low < high:
        mid = low + (high - low) // 2
        if nums[mid] > target:
            high = mid
        else:
            low = mid + 1
    return low


def search_range(nums: list[int], target: int) -> list[int]:
    first = lower_bound(nums, target)
    if first == len(nums) or nums[first] != target:
        return [-1, -1]
    last = upper_bound(nums, target) - 1
    return [first, last]


if __name__ == "__main__":
    print(search_range([5, 7, 7, 8, 8, 10], 8))  # [3, 4]
    print(search_range([5, 7, 7, 8, 8, 10], 6))  # [-1, -1]
    print(search_range([8], 8))                  # [0, 0]
    print(search_range([], 8))                   # [-1, -1]
```

```java
import java.util.Arrays;

public class Main {
    public static int lowerBound(int[] nums, int target) {
        int low = 0;
        int high = nums.length;
        while (low < high) {
            int mid = low + (high - low) / 2;
            if (nums[mid] >= target) {
                high = mid;
            } else {
                low = mid + 1;
            }
        }
        return low;
    }

    public static int upperBound(int[] nums, int target) {
        int low = 0;
        int high = nums.length;
        while (low < high) {
            int mid = low + (high - low) / 2;
            if (nums[mid] > target) {
                high = mid;
            } else {
                low = mid + 1;
            }
        }
        return low;
    }

    public static int[] searchRange(int[] nums, int target) {
        int first = lowerBound(nums, target);
        if (first == nums.length || nums[first] != target) {
            return new int[]{-1, -1};
        }
        int last = upperBound(nums, target) - 1;
        return new int[]{first, last};
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(searchRange(new int[]{5, 7, 7, 8, 8, 10}, 8))); // [3, 4]
        System.out.println(Arrays.toString(searchRange(new int[]{5, 7, 7, 8, 8, 10}, 6))); // [-1, -1]
        System.out.println(Arrays.toString(searchRange(new int[]{8}, 8)));                 // [0, 0]
        System.out.println(Arrays.toString(searchRange(new int[]{}, 8)));                  // [-1, -1]
    }
}
```

Initializing `high = nums.length` (one past the end) lets `lowerBound` naturally return `nums.length` when `target` exceeds every element in the array, without special-casing `nums.length - 1`.

### Variations

- **Search Insert Position**: Directly returns `lower_bound(nums, target)`.
- **Count Occurrences in Sorted Array**: Return `upper_bound(nums, target) - lower_bound(nums, target)` (`O(log n)`).
- **Time-Based Key-Value Store (`get(key, timestamp)`)**: Binary search timestamps with `upper_bound(times, timestamp) - 1` to find the largest timestamp `<= target` (`-1` if none).
- **Longest Increasing Subsequence in `O(n log n)`**: Maintain a `tails` array and overwrite `tails[lower_bound(tails, x)] = x` (or append if `idx == len(tails)`), covered in [Longest Increasing Subsequence](/dsa/dynamic-programming/long-increasing-subsequence).
- **Random Pick with Weight**: Build a prefix-sum array of weights and draw `r` in `[1..total]`, using `lower_bound(prefix, r)` to map uniform random draws to weighted indices in `O(log n)`.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (linear pass) | `O(n)` | `O(1)` | Scans through all elements in the worst case |
| Optimal (two `O(log n)` boundary searches) | `O(log n)` | `O(1)` | Runs at most two searches of up to `ceil(log2(n + 1))` iterations each using scalar bounds only |

Using half-open binary searches directly locates both duplicate boundaries in `2 * O(log n) = O(log n)` without scanning sequentially across long duplicate runs.

## Common mistakes

- **Setting `high = len(nums) - 1` instead of `len(nums)` with `while low < high`:** If `target` is greater than every element in `[1, 3, 5]`, setting `high = 2` caps the answer at index `2` instead of returning insertion index `3`! Half-open `[0, len(nums))` lets every index `0..n` be returned cleanly.
- **Finding one match via standard binary search and expanding outward with `while nums[left] == target: left -= 1`:** If the array is `[8, 8, 8, ..., 8]` (all million items equal `8`), expanding linearly from the midpoint degrades to **`O(n)`**! Always run binary search for *both* boundaries.
- **Using `Java Arrays.binarySearch()` expecting the *first* occurrence:** The Javadoc explicitly states `Arrays.binarySearch` offers **no guarantee** which duplicate index it returns—it can return the middle copy! Implement `lowerBound` explicitly in Java, or use `bisect.bisect_left` / `bisect.bisect_right` in Python.
- **Forgetting `first == len(nums)` before checking `nums[first] != target`:** When `target` exceeds the largest element, `lower_bound` returns `len(nums)`, so checking `nums[first]` first without checking `first == len(nums)` crashes with `IndexError` / `ArrayIndexOutOfBoundsException`.
- **Mixing up `<=` vs `<` in `upper_bound` vs `lower_bound`:** Remember the definitions: `lower_bound` finds first `>= target` (`if nums[mid] >= target: high = mid`); `upper_bound` finds first `> target` (`if nums[mid] > target: high = mid`).

## Go deeper

Lower and upper bounds generalize across standard libraries, database storage engines, and dynamic programming:

- **Standard Library Equivalents (and their subtle rules):**
  - **Python `bisect` module:** `bisect_left(arr, x)` equals `lower_bound` (first index `>= x`); `bisect_right(arr, x)` (alias `bisect`) equals `upper_bound` (first index `> x`). Both accept optional `(lo, hi)` bounds and a `key=` parameter in modern Python (`O(log n)` comparisons).
  - **C++ `<algorithm>`:** `std::lower_bound` and `std::upper_bound` operate on forward iterators—note that on random-access containers (`std::vector`) they take `O(log n)` steps, whereas on `std::list` or `std::set` iterators `std::lower_bound` must advance iterators linearly (`O(n)`! Use `set.lower_bound()` member method instead for `O(log n)`!).
- **Generalizing to ANY monotonic boolean predicate (`first True` vs `last True`):**
  - **First `True`** in `[False, False, ..., True, True]` (identical to `lower_bound`):
    `while low < high: mid = low + (high - low) // 2; if pred(mid): high = mid else: low = mid + 1`.
  - **Last `True`** in `[True, True, ..., False, False]`:
    Find the first False and subtract 1 (returns `-1` if all are False). Alternatively, with an inclusive interval containing a known True, compute the upper-biased midpoint **`mid = low + (high - low + 1) // 2`** (`if pred(mid): low = mid else: high = mid - 1`)! Failing to round `mid` *up* (`+ 1`) when setting `low = mid` causes the famous `low + 1 == high` infinite loop!
- **B+ Tree Range Scans in Databases:** For an inclusive range on an indexed key, a database can descend a B+ tree to the first entry `>= start_key` and follow linked leaves until the key exceeds `end_key`. The optimizer may choose a different plan.

## Interview questions

**Q:** Why can't you find any match with standard binary search and then scan left and right to find the first and last occurrence?
**A:** If an array consists mostly or entirely of `target` (e.g., `[5, 5, 5, ..., 5]` of length `10^6`), expanding left and right linearly scans up to `O(n)` elements, breaking the `O(log n)` runtime guarantee. Running `lower_bound` and `upper_bound` keeps total comparisons strictly `O(log n)`.

**Q:** Explain the difference between `lower_bound` and `upper_bound` in one sentence each.
**A:** `lower_bound` returns the smallest index `i` where `nums[i] >= target` (first occurrence or insertion spot before ties), while `upper_bound` returns the smallest index `i` where `nums[i] > target` (one past the last occurrence).

**Q:** Why does `[low, high)` set `high = len(nums)` instead of `len(nums) - 1`?
**A:** Because valid insertion indices for a target range from `0` (smaller than all elements) up to `len(nums)` (strictly larger than every element). Using half-open `[0, len(nums))` allows the loop `while low < high` to converge naturally onto `len(nums)` when needed without special-casing out-of-bounds targets.

**Q:** How do you use `lower_bound` and `upper_bound` to count how many elements in a sorted array fall in the inclusive range `[L, R]`?
**A:** Compute `upper_bound(nums, R) - lower_bound(nums, L)`. `upper_bound(R)` stops just past the last element `<= R`, and `lower_bound(L)` lands on the first element `>= L`, so their difference gives the exact count in `O(log n)` time.

**Q:** Why does setting `low = mid` in a `while low < high` loop hang if you compute `mid = low + (high - low) // 2`?
**A:** When `high == low + 1`, integer division rounds `mid` down to `low`. If the branch sets `low = mid`, neither `low` nor `high` changes and the loop runs forever. Whenever a branch updates `low = mid`, bias `mid` upward with `low + (high - low + 1) // 2` (or avoid `low = mid` altogether by searching for `first False` and subtracting 1).

## Practice

- [Binary Search](/dsa/searching/binary-search) — review core `[low, high]` exact binary search and Binary Search on Answer.
- [Search in Rotated Array](/dsa/searching/search-in-rotated-array) — handle pivoted sorted arrays in `O(log n)`.
- [Longest Increasing Subsequence](/dsa/dynamic-programming/long-increasing-subsequence) — apply `lower_bound` patience sorting for `O(n log n)` LIS.
- [Pattern Trainer](/patterns) — spot boundary-search cues immediately in interview prompts.

## Key takeaways

- Half-open `[0, len(nums))` with `while low < high:` unifies `lower_bound` (`>= target`) and `upper_bound` (`> target`) without infinite-loop bugs.
- Check `first == len(nums) or nums[first] != target` before reading `nums[first]` to handle missing or out-of-range targets safely.
- Never expand linearly from a single binary-search hit on arrays with duplicates; run two `O(log n)` boundary searches instead.
- Know your standard library tools (`bisect_left`/`bisect_right` in Python, manual `lowerBound`/`upperBound` in Java since `Arrays.binarySearch` ignores duplicate ordering).
