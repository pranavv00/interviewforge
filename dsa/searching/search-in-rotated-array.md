---
title: "Search in Rotated Array"
description: "Locate targets and pivot minimums in rotated sorted arrays in O(log n) by identifying which half remains ordered."
difficulty: intermediate
---

A **rotated sorted array** starts with distinct values sorted in ascending order and is then shifted cyclically around an unknown **pivot** (for instance `[0, 1, 2, 4, 5, 6, 7]` rotated right by 4 becomes `[4, 5, 6, 7, 0, 1, 2]`). Even though the full array is no longer globally sorted, **at least one half** around every midpoint remains strictly sorted—letting binary search still find elements in `O(log n)` time.

## In plain English

Imagine taking a sorted deck of numbered cards (`0` through `7` except `3`), cutting the deck once, and putting the bottom half on top (`4, 5, 6, 7, 0, 1, 2`). There is now a single steep cliff where `7` drops back down to `0`.

If you open the deck right at the middle card, that cliff can only sit on *one* side of your finger—either to your left or to your right. The *other* side is guaranteed to be a clean, unbroken, normal ascending run. So you look at the normal side first: if your target number fits inside its `[start .. end]` range, search there; otherwise, discard the normal side and jump into the side containing the cliff!

## How it works

Given a rotated sorted array with **distinct** elements, pick `mid = low + (high - low) // 2`. Because at most one pivot drop exists in `[low..high]`:

1. If `nums[mid] == target`, return `mid`.
2. **Test whether the left half `[low..mid]` is sorted** via `nums[low] <= nums[mid]`:
   - If **left is sorted** (`nums[low] <= nums[mid]`):
     - If `nums[low] <= target < nums[mid]`, `target` lies inside this clean sorted left half -> `high = mid - 1`.
     - Otherwise, `target` must live in the right half -> `low = mid + 1`.
   - Else (**right half `[mid..high]` is guaranteed sorted**):
     - If `nums[mid] < target <= nums[high]`, `target` lies inside this clean sorted right half -> `low = mid + 1`.
     - Otherwise, `target` must live in the left half -> `high = mid - 1`.

```text
Index:     0   1   2   3   4   5   6
nums:    [ 4,  5,  6,  7,  0,  1,  2 ]    target = 0
          low         mid         high
  nums[low]=4 <= nums[mid]=7 -> left [4..7] is sorted!
  Is 4 <= 0 < 7? NO -> discard left, search right [0, 1, 2] (low = 4)
```

> [!WARNING]
> Writing `nums[low] <= nums[mid]` (including **`=`**) is mandatory, *not* optional! When `high == low + 1` (a 2-element range like `[3, 1]` searching for `1`), `mid` equals `low`, so `nums[low] == nums[mid]`. Using `<` instead of `<=` misclassifies the left 1-element slice as unsorted and drops the right half containing `1`!

### How to spot it

Look for rotated-array binary search whenever prompts mention:

- **"Sorted array rotated at an unknown pivot" + "`O(log n)` runtime required"**: Rules out `O(n)` linear scans and signals half-sorted binary search.
- **"Find minimum / pivot point in rotated sorted array"**: Compare `nums[mid]` with `nums[high]` (`if nums[mid] > nums[high]: low = mid + 1 else: high = mid`).
- **"How many times was a sorted array rotated?"**: For distinct values, the minimum index `p` gives the right rotation modulo `n`. The left rotation is `(n - p) % n`.
- **"Rotated sorted array that may contain duplicates"**: Watch for the `nums[low] == nums[mid] == nums[high]` tie case (which degrades worst-case to `O(n)`).

## Worked example

Let's trace `search([4, 5, 6, 7, 0, 1, 2], target = 0)`:

| Step | `low` (`val`) | `high` (`val`) | `mid` (`val`) | Sorted half detected | `target = 0` inside sorted range? | Update |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `1` | `0` (`4`) | `6` (`2`) | `3` (`7`) | Left (`4 <= 7`) | `4 <= 0 < 7`? False | `low = 4` |
| `2` | `4` (`0`) | `6` (`2`) | `5` (`1`) | Left (`0 <= 1`) | `0 <= 0 < 1`? True | `high = 4` |
| `3` | `4` (`0`) | `4` (`0`) | `4` (`0`) | — | `nums[4] == 0`! | Return `4` |

Let's also check the tricky 2-element boundary `nums = [3, 1], target = 1`:
- `low = 0 (3), high = 1 (1), mid = 0 (3)`: `nums[mid] != 1`. Since `nums[low] (3) <= nums[mid] (3)`, left `[3..3]` is identified as sorted; `3 <= 1 < 3` is False, so `low = mid + 1 = 1`.
- Next iteration: `low = 1, high = 1, mid = 1 -> nums[1] == 1 -> return 1`!

## Code

### Brute force (`O(n)` time, `O(1)` space)

Scanning linearly from left to right works on rotated arrays without checking sort order, yet fails `O(log n)` interview requirements when `n = 10^5` or `10^6`.

```python
def search_rotated_brute(nums: list[int], target: int) -> int:
    for i, val in enumerate(nums):
        if val == target:
            return i
    return -1


if __name__ == "__main__":
    print(search_rotated_brute([4, 5, 6, 7, 0, 1, 2], 0))  # 4
    print(search_rotated_brute([4, 5, 6, 7, 0, 1, 2], 3))  # -1
```

### Optimal (`O(log n)` time, `O(1)` space)

At each step, verify which side of `mid` is monotonically ordered, check if `target` sits within that ordered interval, and eliminate half of the remaining range.

```python
def search_rotated(nums: list[int], target: int) -> int:
    low = 0
    high = len(nums) - 1

    while low <= high:
        mid = low + (high - low) // 2
        if nums[mid] == target:
            return mid

        if nums[low] <= nums[mid]:
            if nums[low] <= target < nums[mid]:
                high = mid - 1
            else:
                low = mid + 1
        else:
            if nums[mid] < target <= nums[high]:
                low = mid + 1
            else:
                high = mid - 1

    return -1


if __name__ == "__main__":
    print(search_rotated([4, 5, 6, 7, 0, 1, 2], 0))  # 4
    print(search_rotated([4, 5, 6, 7, 0, 1, 2], 6))  # 2
    print(search_rotated([4, 5, 6, 7, 0, 1, 2], 3))  # -1
    print(search_rotated([3, 1], 1))                 # 1
```

```java
public class Main {
    public static int searchRotated(int[] nums, int target) {
        int low = 0;
        int high = nums.length - 1;

        while (low <= high) {
            int mid = low + (high - low) / 2;
            if (nums[mid] == target) {
                return mid;
            }

            if (nums[low] <= nums[mid]) {
                if (nums[low] <= target && target < nums[mid]) {
                    high = mid - 1;
                } else {
                    low = mid + 1;
                }
            } else {
                if (nums[mid] < target && target <= nums[high]) {
                    low = mid + 1;
                } else {
                    high = mid - 1;
                }
            }
        }
        return -1;
    }

    public static void main(String[] args) {
        System.out.println(searchRotated(new int[]{4, 5, 6, 7, 0, 1, 2}, 0)); // 4
        System.out.println(searchRotated(new int[]{4, 5, 6, 7, 0, 1, 2}, 6)); // 2
        System.out.println(searchRotated(new int[]{4, 5, 6, 7, 0, 1, 2}, 3)); // -1
        System.out.println(searchRotated(new int[]{3, 1}, 1));                // 1
    }
}
```

Checking `nums[low] <= target` (inclusive on `low`) and `target < nums[mid]` (strict on `mid`, since `nums[mid] == target` already returned) guarantees accurate range filtering even when `target` sits directly at an endpoint `low` or `high`.

### Variations

- **Find Minimum in Rotated Sorted Array (distinct)**: Use `while low < high:`: if `nums[mid] > nums[high]`, the pivot drop is strictly right (`low = mid + 1`); else `high = mid`. Returns `nums[low]` in `O(log n)`!
- **Search in Rotated Sorted Array II (with duplicates)**: After checking for a match at `mid`, if `nums[low] == nums[mid] == nums[high]`, shrink both ends (`low += 1; high -= 1`) because neither half's sort status is known (`O(n)` worst case when all values are equal and the target is absent).
- **Two-Pass Pivot + Standard Binary Search**: First locate the minimum index `pivot` in `O(log n)`, then run standard binary search on either `[0..pivot - 1]` or `[pivot..n - 1]`.
- **Search in Bitonic (Mountain) Array**: First locate the peak index via binary search (`nums[mid] < nums[mid + 1]`), then binary search ascending left `[0..peak]` and descending right `[peak + 1..n - 1]`.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (linear scan) | `O(n)` | `O(1)` | Scans all elements sequentially ignoring partial sorted structure |
| Optimal (single-pass rotated binary search) | `O(log n)` | `O(1)` | Discards half of `[low..high]` each step using only three scalar indices |

Even when rotated, at least one side of `mid` is always strictly sorted, allowing one-pass logarithmic elimination with zero extra memory.

## Common mistakes

- **Writing `nums[low] < nums[mid]` instead of `nums[low] <= nums[mid]`:** Fails on 2-element slices `[3, 1]` looking for `1` because `mid == low` causes `3 < 3` to evaluate false and discards the right side containing `1`.
- **Using strict `<` instead of `<=` on endpoint bounds (`nums[low] < target` or `target < nums[high]`):** Misses targets located directly at `low` or `high` (for example `[4, 5, 6, 7, 0, 1, 2]` with target `4`, or `[6, 7, 0, 1, 2, 4, 5]` with target `5`). Include `<=` on `nums[low]` and `nums[high]`.
- **Forgetting the `nums[low] == nums[mid] == nums[high]` case when duplicates are allowed:** On `[1, 0, 1, 1, 1]` searching for `0`, `nums[low] == nums[mid] == 1` wrongly claims `[low..mid]` is sorted and discards the `0`! Shrink `low += 1; high -= 1` when both ends tie `mid`.
- **Confusing `Find Minimum` comparison (`nums[mid]` vs `nums[low]` instead of `nums[mid]` vs `nums[high]`):** Comparing `nums[mid] > nums[low]` breaks on an **unrotated** sorted array `[1, 2, 3, 4, 5]` (where `mid = 2 (3) > 1`, pushing `low` right past the true minimum `1`!). Always compare `nums[mid]` against **`nums[high]`** in Find Minimum.
- **Forgetting empty arrays (`[]`):** `while low <= high` with `high = -1` skips cleanly and returns `-1`, whereas `Find Minimum` must guard empty inputs explicitly before indexing `nums[0]`.

## Go deeper

Rotated binary search clarifies subtle invariants around partial order, duplicate ambiguity, and real-world ring buffers:

- **Why `Find Minimum` compares `nums[mid]` vs `nums[high]` (and NOT `nums[low]`):** Consider two arrays with `nums[low] <= nums[mid]`:
  - `[1, 2, 3, 4, 5]` (unrotated: minimum `1` is on the **left**).
  - `[3, 4, 5, 1, 2]` (rotated: `nums[low] = 3 < nums[mid] = 5`, yet minimum `1` is on the **right**!).
  `nums[low] < nums[mid]` cannot distinguish those two cases! By contrast, comparing against `nums[high]` resolves both: whenever `nums[mid] > nums[high]`, the drop *must* lie in `[mid + 1 .. high]`, and whenever `nums[mid] <= nums[high]`, the right side `[mid .. high]` is monotonically increasing so the minimum must lie in `[low .. mid]`.
- **Information-theoretic lower bound when duplicates exist:** Why can't *any* algorithm guarantee `O(log n)` on `[1, 1, ..., 1, 0, 1, ..., 1]`? Because every element except one equals `1`; checking `k` indices reveals only `1` until you physically inspect the single `0`—forcing an adversary `Omega(n)` worst-case bound. That proves `low += 1; high -= 1` degradation to `O(n)` is mathematically unavoidable, not a weakness of your implementation!
- **Real-world rotated sorted arrays (Circular Time-Series Ring Buffers):** A full ring buffer of strictly increasing timestamps is a rotated sorted array. With an unknown start, use rotated search. With a known start, map logical index `i` to `(start + i) % capacity` and use ordinary binary search.

## Interview questions

**Q:** Why can we always find the target in `O(log n)` in a rotated sorted array with distinct elements?
**A:** Because rotating a sorted array creates at most one pivot drop. Splitting at `mid` means that drop can fall in at most one half (`[low..mid]` or `[mid..high]`), guaranteeing the *other* half is strictly sorted. Comparing `target` against that sorted half's endpoints always lets us eliminate one half in `O(1)`.

**Q:** What single-character bug causes `[3, 1], target = 1` to fail in rotated binary search?
**A:** Writing `if nums[low] < nums[mid]` instead of `if nums[low] <= nums[mid]`. When `low = 0, high = 1`, integer division sets `mid = 0 = low`, so `nums[low] == nums[mid]`. Using strict `<` sends execution into the right-sorted branch and shrinks `high = -1`, missing index `1`.

**Q:** What changes if the rotated array can contain duplicate values, and what is the worst-case runtime?
**A:** After ruling out a match at `mid`, when `nums[low] == nums[mid] == nums[high]` you cannot tell which half holds the pivot (for example `[1, 0, 1, 1, 1]` vs `[1, 1, 1, 0, 1]`). You must step inward (`low += 1; high -= 1`) until the tie clears, making the worst-case time `O(n)` while distinct inputs guarantee `O(log n)`.

**Q:** In *Find Minimum in Rotated Sorted Array*, why should you compare `nums[mid]` with `nums[high]` rather than `nums[low]`?
**A:** When `nums[low] < nums[mid]`, the minimum could be at `low` (if unrotated like `[1, 2, 3, 4, 5]`) *or* to the right of `mid` (if rotated like `[3, 4, 5, 1, 2]`). Comparing `nums[mid] > nums[high]` unambiguously proves the pivot cliff sits strictly right of `mid` (`low = mid + 1`), while `nums[mid] <= nums[high]` proves `[mid..high]` is sorted so the minimum sits in `[low..mid]` (`high = mid`).

**Q:** Is the two-pass approach (find pivot minimum first, then run standard binary search) asymptotically slower than single-pass rotated binary search?
**A:** No—both are `O(log n)` time and `O(1)` space! Single-pass uses one halving loop but may make several comparisons per iteration. Two-pass separates pivot detection from ordinary binary search.

## Practice

- [Binary Search](/dsa/searching/binary-search) — review overflow-safe midpoint calculation and standard `[low, high]` loops.
- [Lower & Upper Bound](/dsa/searching/lower-bound-upper-bound) — handle duplicates and boundary positions cleanly in `O(log n)`.
- [Pattern Trainer](/patterns) — spot rotated vs. bitonic vs. standard sorted binary search cues.
- [Debug Drills](/debug) — practice catching `<=` vs `<` midpoint bugs in binary search variants.

## Key takeaways

- Around any `mid` in a distinct rotated sorted array, at least one half (`[low..mid]` or `[mid..high]`) is guaranteed sorted.
- Always test `nums[low] <= nums[mid]` (inclusive!) so two-element ranges (`mid == low`) classify the left side properly.
- Duplicates break half-identification when `nums[low] == nums[mid] == nums[high]`, requiring `low += 1; high -= 1` and causing `O(n)` worst-case runtime.
- For finding the minimum/pivot itself, compare `nums[mid]` against `nums[high]`—not `nums[low]`—so unrotated sorted arrays work seamlessly.
