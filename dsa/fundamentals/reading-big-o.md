---
title: "Big-O for Beginners"
description: "Build intuition for Big-O notation from real code, compare growth rates, and avoid common analysis mistakes."
difficulty: beginner
---

When two solutions both produce the right answer, how do you tell which one scales? Timing them with a stopwatch depends on your laptop speed, background tasks, and programming language.

**Big-O notation** solves this by measuring how the number of operations—and extra memory—grows as the **input size** (`n`) increases. Interviewers use it to verify that your solution will still survive when `n` jumps from 10 to 1,000,000.

## In plain English

Imagine handing out flyers to `n` people standing in a park versus introducing every person in that park to every other person. Handing out flyers scales one-to-one with crowd size: double the crowd, double the steps.

Introducing every pair scales much faster: with 10 people there are 45 handshakes, with 100 people there are 4,950, and with 1,000 people nearly half a million. Big-O captures that *shape of growth* so you can spot bottlenecks before running anything.

## How it works

Big-O expresses an upper bound on **growth rate**, dropping constant multipliers (`2n -> n`) and smaller lower-order terms (`n^2 + n -> n^2`) because the dominant term controls behavior at large `n`.

```text
Operations
  ^                              O(2^n)   O(n^2)
  |                            .          /
  |                           .         /       O(n log n)
  |                          .        /       /
  |                        .       /      /     O(n)
  |                     .       /     /     ___---
  |                 .       /   /   ___---
  |            .       /  / ___---              O(log n)
  |________._______/__/___---___________________________  O(1)
  +--------------------------------------------------> Input size (n)
```

Here are the six growth rates you will meet in almost every coding round:

| Big-O | Name | Mental model | Rough steps (`n = 1,000`) | Common example |
| :--- | :--- | :--- | :--- | :--- |
| `O(1)` | Constant | Direct jump by index or key | `~1` | Reading `arr[i]` or `map[k]` (hash map average) |
| `O(log n)` | Logarithmic | Cut search space in half each step | `~10` | Binary search on sorted array |
| `O(n)` | Linear | Single pass over all elements | `~1,000` | Finding max or building a frequency map |
| `O(n log n)` | Linearithmic | Split repeatedly and merge levels | `~10,000` | Built-in sorting (`sorted`, `Arrays.sort`) |
| `O(n^2)` | Quadratic | Pair every element with every other | `~1,000,000` | Nested loops over the same array |
| `O(2^n)` | Exponential | Work doubles per added element | Astronomical | Visiting all subsets with constant work per node, excluding output copies |

Four practical rules let you read Big-O straight from code:

1. **Add sequential loops, multiply nested loops:** Two separate `O(n)` loops run in `O(n + n) = O(n)` time; one `O(n)` loop inside another runs in `O(n * n) = O(n^2)`.
2. **Keep only the fastest-growing term:** An `O(n^2)` pass followed by an `O(n)` pass is `O(n^2)`.
3. **Use distinct variables for distinct inputs:** Checking every `u` in `users` (length `U`) against every `b` in `banned` (length `B`) takes `O(U * B)`, not `O(n^2)`.
4. **Count hidden work in built-in helpers:** `x in my_list`, `list.pop(0)`, and string concatenation `s += ch` in a loop can each cost `O(n)` per call, turning a single loop into `O(n^2)`.

> [!NOTE]
> By convention, interviewers treat hash-table lookups (`set` / `dict` / `HashMap`) as `O(1)` average time, but Big-O itself just bounds growth. Specify whether you are bounding worst-case, average or amortized cost.

### How to spot it

Problem constraints often tell you the target Big-O before you design the algorithm:

- **`n <= 10^5` or `10^6`**: Aim for `O(n)` or `O(n log n)`. Here `n²` ranges from `10^10` to `10^12` at those limits.
- **`n <= 1,000` to `5,000`**: Usually allows `O(n^2)` dynamic programming or pair checks.
- **`n <= 20`**: Strongly hints at `O(2^n)` backtracking or bitmask subsets.
- **Sorted input and `O(log n)` required**: Signals binary search directly.

## Worked example

Suppose we want to detect whether an integer array `nums` contains any duplicate value. Let's trace the optimal hash-set approach on `nums = [4, 2, 7, 2, 9]`.

| Step | Index `i` | `num` | `num in seen`? | Operation cost | `seen` after step |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `0` | `4` | No | `O(1)` avg | `{4}` |
| 2 | `1` | `2` | No | `O(1)` avg | `{4, 2}` |
| 3 | `2` | `7` | No | `O(1)` avg | `{4, 2, 7}` |
| 4 | `3` | `2` | Yes | `O(1)` avg | Return `True` |

Even if there were no duplicates in an array of length `n = 1,000,000`, the loop performs at most `n` lookups and `n` insertions (`O(n)` total), whereas comparing every pair `(i, j)` could perform `1,000,000 * 999,999 / 2 ≈ 5 * 10^11` comparisons.

## Code

### Brute force (`O(n^2)` time, `O(1)` space)

Comparing every pair `(i, j)` with `j > i` avoids extra memory but checks quadratically many pairs.

```python
def contains_duplicate_brute(nums: list[int]) -> bool:
    n = len(nums)
    for i in range(n):
        for j in range(i + 1, n):
            if nums[i] == nums[j]:
                return True
    return False


if __name__ == "__main__":
    print(contains_duplicate_brute([4, 2, 7, 2, 9]))  # True
    print(contains_duplicate_brute([1, 2, 3, 4]))     # False
```

### Optimal (`O(n)` average time, `O(n)` space)

Using a hash set turns each element check into a constant-time average lookup, dropping total work from `O(n^2)` to `O(n)` at the cost of `O(n)` space.

```python
def contains_duplicate(nums: list[int]) -> bool:
    seen: set[int] = set()
    for num in nums:
        if num in seen:
            return True
        seen.add(num)
    return False


if __name__ == "__main__":
    print(contains_duplicate([4, 2, 7, 2, 9]))  # True
    print(contains_duplicate([1, 2, 3, 4]))     # False
```

```java
import java.util.HashSet;
import java.util.Set;

public class Main {
    public static boolean containsDuplicate(int[] nums) {
        Set<Integer> seen = new HashSet<>();
        for (int num : nums) {
            if (!seen.add(num)) {
                return true;
            }
        }
        return false;
    }

    public static void main(String[] args) {
        System.out.println(containsDuplicate(new int[]{4, 2, 7, 2, 9})); // true
        System.out.println(containsDuplicate(new int[]{1, 2, 3, 4}));    // false
    }
}
```

In Java, `seen.add(num)` inserts `num` and returns `false` if it was already present, combining the lookup and insert in one call.

### Variations

- **Constant extra space allowed to sort**: Use iterative heapsort (`O(n log n)` time) and scan adjacent pairs (`nums[i] == nums[i - 1]`) for `O(1)` auxiliary space.
- **Duplicate within distance `k`**: Maintain a sliding hash set of at most `k` recent elements (`O(n)` time, `O(min(n, k))` space).
- **Values constrained to `1..n`**: Mark visited indices by negating `nums[abs(x) - 1]` in place for `O(n)` time and `O(1)` space.
- **Common items across two lists (`U`, `B`)**: Build a hash set from the smaller list (`O(min(U, B))` space) and scan the other (`O(U + B)` time).

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (nested loops) | `O(n^2)` | `O(1)` | Checks up to `n(n - 1) / 2` pairs with constant variables |
| Optimal (hash set) | `O(n)` average | `O(n)` | Performs one `O(1)` lookup/insert per element, storing up to `n` items |

A hash set replaces the repeated linear scan of prior elements with direct bucket lookup, eliminating the inner loop.

## Common mistakes

- **Calling any code with two loops `O(n^2)`:** Sequential loops add (`O(n) + O(n) = O(n)`), and loops whose inner work advances a shared pointer (like sliding window) also stay `O(n)`. Always count total work per element rather than counting `for` keywords.
- **Ignoring hidden `O(n)` helpers inside loops:** Calling `x in my_list`, `arr.pop(0)`, or `s += ch` inside a loop over `n` items can multiply `O(n)` by `O(n)` to create `O(n^2)` runtime. Use sets for lookup, `collections.deque` for front pops, and `"".join(parts)` for string assembly.
- **Forgetting separate input sizes:** Writing `O(n^2)` when iterating `users` inside `banned` hides the real cost `O(U * B)`, which may actually be fast if `B` is bounded at 5. Name each input dimension explicitly.
- **Treating `O(n log n)` as slow:** At `n = 1,000,000`, `n log2 n` is roughly `2 * 10^7` operations while `n^2` is `10^12`—a 50,000x gap. Sorting first is often fast enough when linear time is not required.

## Go deeper

Understanding what Big-O hides separates senior engineers from textbook memorization:

- **Asymptotic bounds (`O`, `Ω`, `Θ`):** Formally, `O(g(n))` is an *upper* bound (at most proportional to `g(n)` for large `n`), `Ω(g(n))` is a *lower* bound, and `Θ(g(n))` is a tight two-sided bound. A `Θ(n log n)` worst-case bound for merge sort gives both an upper and a lower bound on worst-case work.
- **Amortized vs. worst-case:** Appending to a Python `list` or Java `ArrayList` occasionally triggers an `O(n)` resize and copy, yet geometric capacity growth guarantees `O(1)` **amortized** (averaged over a sequence of operations) cost per append.
- **Cache locality vs. pointer chasing:** Asymptotically, `O(n)` beats `O(n log n)`, yet for realistic sizes (`n = 10,000`), scanning a contiguous sorted array (`O(n log n)` setup + linear scan) can outperform an `O(n)` hash set full of random heap allocations and CPU cache misses.

## Interview questions

**Q:** Why does Big-O drop constant factors like `O(2n)` to `O(n)`?
**A:** Big-O captures how runtime scales as `n` grows arbitrarily large; whether code takes `n` steps or `2n` steps, doubling `n` doubles runtime in both cases, while CPU speed and compiler optimizations easily shift constant multipliers anyway.

**Q:** What is the difference between `O(1)` worst-case and `O(1)` amortized?
**A:** Worst-case `O(1)` guarantees every single call completes within a fixed step limit, whereas amortized `O(1)` means occasional expensive calls (like resizing a dynamic array) are rare enough that total cost across `n` calls stays `O(n)`.

**Q:** Why is `list.insert(0, x)` `O(n)` in Python or `ArrayList` in Java?
**A:** Elements sit in contiguous memory, so inserting at index `0` requires shifting all `n` existing elements one slot to the right to preserve index order.

**Q:** Can an `O(n^2)` algorithm ever run faster than an `O(n)` algorithm?
**A:** Yes, for small `n` (such as checking four integers for duplicates with nested loops versus a hash set) or when the `O(n)` algorithm suffers heavy constant overhead from hash collisions, heap allocations, or cache misses.

**Q:** If a function sorts an input string of length `k` inside a loop over `n` strings, what is the complexity?
**A:** Sorting each string costs `O(k log k)` and runs `n` times, giving `O(n * k log k)` time—not `O(n log n)`. Counting frequencies instead reduces this to `O(n * k)`.

## Practice

- [Time Complexity](/dsa/fundamentals/time-complexity) — analyze real loop patterns, recurrences, and amortized costs.
- [Space Complexity](/dsa/fundamentals/space-complexity) — track auxiliary structures and hidden recursion stack frames.
- [Pattern Trainer](/patterns) — match problem statements to optimal complexity classes under a timer.
- [Arena](/arena) — drill rapid-fire complexity questions against the clock.

## Key takeaways

- Big-O measures how operations and memory scale with input size `n`, ignoring constant factors and smaller terms.
- Sequential work adds (`O(n) + O(n) -> O(n)`), nested work multiplies (`O(n) * O(n) -> O(n^2)`), and separate inputs need separate variables (`O(U * B)`).
- Always inspect built-in operations like `in` on lists, `pop(0)`, slicing, and string concatenation for hidden `O(n)` work.
- Match target complexity to input constraints before coding: `n = 10^5` usually rules out a full quadratic scan.
