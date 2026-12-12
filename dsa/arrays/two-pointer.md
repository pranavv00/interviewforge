---
title: "Two Pointer Technique"
description: "Eliminate nested O(n^2) scans using inward or lockstep pointers that converge in O(n) time and O(1) space."
difficulty: intermediate
---

The **two pointer technique** maintains two indices moving through an array or string—either starting at opposite ends and stepping inward toward each other, or moving in the same direction at different speeds. Whenever each pointer moves only one direction based on a clear invariant, nested `O(n^2)` loops collapse into a single `O(n)` pass with `O(1)` extra space.

## In plain English

Suppose two friends stand at opposite ends of a bookshelf holding books sorted by thickness, looking for two books whose combined width fills a `10`-inch gap. You pick the thinnest book on the left, and your friend picks the thickest book on the right.

Together they measure `12` inches—too wide. Because moving the left friend rightward could only pick an even *thicker* book, you know for certain that the current right-hand book cannot pair with *anything* at or to the right of the left friend. So the right friend steps one book inward, and you never recheck eliminated pairs.

## How it works

Two pointer problems fall into two core geometries:

1. **Opposite-direction (inward) pointers:** Start `left = 0` and `right = n - 1`, stepping inward while `left < right`. At every step, comparing values at `left` and `right` lets you **provably discard** one end because no remaining partner on the opposite side can beat or match the target with it.
2. **Same-direction (read/write or fast/slow) pointers:** Start both near index `0`, advancing `fast` (`read`) every step while advancing `slow` (`write`) selectively to deduplicate, partition, or locate midpoints.

```text
Opposite-direction invariant (Container With Most Water):
height:  [ 1,  8,  6,  2,  5,  4,  8,  3,  7 ]
           ^                               ^
          left                            right
  min(1, 7) = 1 limits height -> left cannot form a wider or taller
  container with any index inside (left..right), so move left++
```

Why is moving only the shorter (or too-small/too-large) side safe? Think in terms of **eliminating an entire row or column** of the `n x n` pair matrix `(i, j)` in a single step: proving `left` cannot do better with any `k <= right` eliminates `right - left` pairs at once!

> [!TIP]
> When an interviewer gives you an *unsorted* array and asks for pairs or triplets (`Two Sum` or `3Sum`), ask whether modifying or sorting the array (`O(n log n)`) is permitted. Sorting unlocks `O(1)`-space inward two pointers whenever you do not need original indices.

### How to spot it

Look for these signals in problem statements:

- **"Sorted array" + "find a pair, triplet, or closest sum"**: Opposite-direction pointers eliminate the need for an `O(n)` hash map.
- **"Palindrome" or "reverse in place"**: Compare or swap `s[left]` and `s[right]` moving inward.
- **"Remove duplicates in place" or "partition elements"**: Same-direction `write` / `read` pointers keep memory `O(1)`.
- **"Two sorted lists — merge or find intersection"**: Place one pointer on each list and advance whichever points to the smaller element.
- **"Area / width between two lines `(i, j)`"**: Width decreases as pointers move inward, so only advancing the limiting height can possibly raise area.

## Worked example

Consider **Container With Most Water**: given an integer array `height` of non-negative line heights, choose two indices `left < right` that maximize `min(height[left], height[right]) * (right - left)`.

Wait—why can we discard the shorter wall? Suppose `height[left] <= height[right]`. The current area is `height[left] * (right - left)`. Any other partner `k` between `left` and `right` has strictly smaller width `(k - left) < (right - left)` and height `min(height[left], height[k]) <= height[left]`, so its area can *never* exceed the current area. Moving `left` inward is therefore guaranteed not to miss the global optimum!

Let's trace `height = [1, 8, 6, 2, 5, 4, 8, 3, 7]`:

| Step | `left` (`h[L]`) | `right` (`h[R]`) | Width `R - L` | Height `min` | Area | `best` | Move |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `0` (`1`) | `8` (`7`) | `8` | `1` | `8` | `8` | `1 < 7` -> `left = 1` |
| 2 | `1` (`8`) | `8` (`7`) | `7` | `7` | `49` | `49` | `8 > 7` -> `right = 7` |
| 3 | `1` (`8`) | `7` (`3`) | `6` | `3` | `18` | `49` | `8 > 3` -> `right = 6` |
| 4 | `1` (`8`) | `6` (`8`) | `5` | `8` | `40` | `49` | Tie -> `right = 5` |
| 5 | `1` (`8`) | `5` (`4`) | `4` | `4` | `16` | `49` | `8 > 4` -> `right = 4` |
| 6 | `1` (`8`) | `4` (`5`) | `3` | `5` | `15` | `49` | `8 > 5` -> `right = 3` |
| 7 | `1` (`8`) | `3` (`2`) | `2` | `2` | `4` | `49` | `8 > 2` -> `right = 2` |
| 8 | `1` (`8`) | `2` (`6`) | `1` | `6` | `6` | `49` | `8 > 6` -> `right = 1` (stop) |

Pointers meet at `1`, returning the maximum area `49`.

## Code

### Brute force (`O(n^2)` time, `O(1)` space)

Check every distinct pair `(left, right)` with `left < right` and compute its area directly.

```python
def max_area_brute(height: list[int]) -> int:
    best = 0
    n = len(height)
    for left in range(n):
        for right in range(left + 1, n):
            area = min(height[left], height[right]) * (right - left)
            if area > best:
                best = area
    return best


if __name__ == "__main__":
    print(max_area_brute([1, 8, 6, 2, 5, 4, 8, 3, 7]))  # 49
    print(max_area_brute([1, 1]))                        # 1
```

### Optimal (`O(n)` time, `O(1)` space)

Start at the widest possible container `(0, n - 1)` and always move the shorter side inward to chase taller bounding heights as width shrinks.

```python
def max_area(height: list[int]) -> int:
    left = 0
    right = len(height) - 1
    best = 0

    while left < right:
        width = right - left
        if height[left] < height[right]:
            best = max(best, height[left] * width)
            left += 1
        else:
            best = max(best, height[right] * width)
            right -= 1

    return best


if __name__ == "__main__":
    print(max_area([1, 8, 6, 2, 5, 4, 8, 3, 7]))  # 49
    print(max_area([1, 1]))                        # 1
    print(max_area([4, 3, 2, 1, 4]))               # 16
```

```java
public class Main {
    public static long maxArea(int[] height) {
        int left = 0;
        int right = height.length - 1;
        long best = 0;

        while (left < right) {
            long width = right - left;
            if (height[left] < height[right]) {
                best = Math.max(best, height[left] * width);
                left++;
            } else {
                best = Math.max(best, height[right] * width);
                right--;
            }
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println(maxArea(new int[]{1, 8, 6, 2, 5, 4, 8, 3, 7})); // 49
        System.out.println(maxArea(new int[]{1, 1}));                       // 1
        System.out.println(maxArea(new int[]{4, 3, 2, 1, 4}));              // 16
    }
}
```

When `height[left] == height[right]`, advancing either pointer (here `right--`) is safe because *neither* `left` nor `right` can pair with any interior bar `k` to yield a larger area than `height[left] * width`.

### Variations

- **Two Sum II (Sorted Input)**: Compute `curr = nums[left] + nums[right]`; increment `left` if `curr < target`, decrement `right` if `curr > target` (`O(n)` time, `O(1)` space).
- **3Sum (`a + b + c == 0`)**: Sort first (`O(n log n)`), fix `i`, run opposite two pointers on `[i + 1..n - 1]`, and skip duplicate values for `i`, `left`, and `right` (`O(n^2)` time).
- **Trapping Rain Water**: Maintain `left_max` and `right_max`; advance whichever side has the smaller running max because the opposite wall guarantees water cannot spill past that smaller bound (`O(n)` time, `O(1)` space).
- **Squares of a Sorted Array**: Since negative numbers squared flip order at the left end, compare `abs(nums[left])` vs `abs(nums[right])` and fill the result array from back to front (`O(n)` time).

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (all `(i, j)` pairs) | `O(n^2)` | `O(1)` | Tests all `n(n - 1) / 2` pairs using index variables only |
| Optimal (inward two pointers) | `O(n)` | `O(1)` | Each iteration moves `left` or `right` inward by `1`, closing `n - 1` gap in `n - 1` steps |

Eliminating the shorter wall discards all inferior pairings with that wall in one step, avoiding nested iteration.

## Common mistakes

- **Applying opposite-direction two pointers on an unsorted array:** Pair-sum pointers fail if the array is not sorted; clarify whether sorting (`O(n log n)`) is allowed or switch to a [HashMap](/dsa/hashing/hashmap) when original indices or unsorted `O(n)` time are required.
- **Using `while left <= right` when distinct elements are required:** Allowing `left == right` pairs an element with itself (e.g., `nums[i] + nums[i]` in Two Sum or zero-width container); use `left < right` when two distinct indices are needed, and `left <= right` only when the middle index itself must be processed (such as Squares of a Sorted Array).
- **Missing duplicate-skipping in 3Sum:** Skipping duplicates only for `i` still leaves duplicate `(left, right)` pairs; skip equal neighbors inside the `sum == 0` branch as well, *after* recording the match and *inside* `left < right`.
- **Advancing the taller wall in Container With Most Water:** Moving the taller wall can never raise `min(h[left], h[right])` while strictly shrinking width, so you may discard the optimal pair.
- **Forgetting short inputs (`n < 2`):** Pair problems need at least two elements; ensure `while left < right:` safely returns `0` or `[]` when `len(nums) < 2`.

## Go deeper

Two-pointer reasoning generalizes beyond simple array tricks into greedy exchange proofs and multi-way merge algorithms:

- **Proof by exchange / dominance:** Why does inward pointer movement never miss an optimal pair `(i*, j*)`? Suppose the pointers start at `(0, n - 1)` and, without loss of generality, `left` reaches `i*` while `right > j*` (the symmetric case where `right` hits `j*` first works identically). If `area(i*, right) == area(i*, j*)`, `best` has already recorded the maximum area. Otherwise `area(i*, j*) > area(i*, right)`, which means `min(h[i*], h[j*]) * (j* - i*) > min(h[i*], h[right]) * (right - i*)`. Since `j* - i* < right - i*`, it must hold that `min(h[i*], h[j*]) > min(h[i*], h[right])`, forcing `h[right] < h[i*]`. Therefore `height[right] < height[left]`, so the algorithm advances `right--`, keeping `left` pinned at `i*` until `right` reaches `j*`. Two Sum II and Trapping Rain Water need separate proofs based on sorted sums and running maxima.
- **General `k`-Sum decomposition:** `k`-Sum (`k >= 3`) reduces recursively by sorting once (`O(n log n)`), fixing one element, and calling `(k - 1)`-Sum until hitting the `k == 2` two-pointer base case—yielding `O(n^(k - 1))` time with `O(k)` stack space (no extra hash maps needed).
- **Database merge joins & external sorting:** A **sort-merge join** can scan two sorted streams with constant working space when keys are unique. For many-to-many matches it may need to buffer or revisit a group of duplicate keys to emit every matching pair.

## Interview questions

**Q:** What is the difference between Two Pointers and Sliding Window?
**A:** Both maintain two indices in `O(n)` time, but Sliding Window specifically tracks a contiguous subarray/substring `[left..right]` and aggregates *all* elements inside the window, whereas Two Pointers typically inspects only the two endpoints (`nums[left]`, `nums[right]`) or partitions elements in place.

**Q:** Why can't we use opposite-direction two pointers on an unsorted array for Two Sum without sorting first?
**A:** Without sorted order, knowing `nums[left] + nums[right] < target` does not tell you whether increasing `left` makes the sum bigger or smaller—a larger number could sit to the left of `right` or to the right of `left`.

**Q:** In Container With Most Water, what happens if `height[left] == height[right]`—do we have to check both branches (`left + 1` and `right - 1`)?
**A:** No! If `height[left] == height[right] = H`, neither `left` nor `right` can ever pair with an interior index `k` to exceed `H * (right - left)`, because any pair retaining one endpoint and using an interior index has width strictly smaller than `right - left` and height at most `H`. Advancing `left` or `right` (or both!) preserves optimality.

**Q:** Why does `3Sum` have `O(n^2)` time complexity even though sorting takes `O(n log n)`?
**A:** Sorting is `O(n log n)`, while fixing each of `n` elements and running an `O(n)` inward two-pointer sweep takes `O(n^2)`. Because `n^2` dominates `n log n`, overall complexity is `O(n^2)`.

**Q:** How does the two-pointer solution for Trapping Rain Water work in `O(1)` space without prefix and suffix max arrays?
**A:** Maintain `left_max` and `right_max` as pointers move inward. Include the current endpoints in the running maxima. When `left_max <= right_max`, the right side already has a wall at least as high as `left_max`. Add `left_max - height[left]` and advance `left`. Otherwise process `right` symmetrically. Only the pointers, maxima and total are needed.

## Practice

- [Array Basics](/dsa/arrays/basics) — master same-direction `read`/`write` in-place pointers.
- [Sliding Window](/dsa/arrays/sliding-window) — track contiguous segment properties between two indices.
- [Palindrome Mastery](/dsa/strings/palindrome) — apply inward two pointers to string symmetry problems.
- [Pattern Trainer](/patterns) — sharpen your intuition for sorting + two pointers vs. hashing.

## Key takeaways

- Two pointers eliminate nested loops by proving one endpoint can no longer beat the current state, discarding all its remaining pairs in `O(1)`.
- Use opposite-direction pointers (`left < right`) on sorted pairs or geometry bounds, and same-direction pointers (`read`/`write`) for in-place filtering.
- Always check whether sorting is allowed and handle duplicate-skipping carefully on multi-sum variants like 3Sum.
- Back your pointer movement rule with an elimination proof: if you cannot justify why a discarded pointer cannot form the answer, two pointers may not hold.
