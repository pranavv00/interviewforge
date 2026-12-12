---
title: "Space Complexity"
description: "Measure auxiliary memory, recursion call stacks, and in-place trade-offs so algorithms stay fast under strict RAM limits."
difficulty: beginner
---

Fast code that runs out of memory still crashes in production and fails interview constraints. **Space complexity** measures how the total memory required by an algorithm grows as input size `n` increases, covering both explicit data structures and hidden stack frames.

## In plain English

Imagine you are sorting a row of labeled shipping crates in a narrow hallway. If you rent a second empty warehouse, move every crate over in your desired order, and copy them back, you finish quickly—but you needed twice the floor space.

If the hallway has no spare room, you have to swap crates around inside the same floor footprint using only one small hand truck. Space complexity measures how many "extra warehouses" or "hand trucks" your algorithm needs as the number of crates grows.

## How it works

When interviewers ask for space complexity, they usually mean **auxiliary space**—the extra memory allocated by your algorithm *beyond* the space already occupied by the input itself.

```text
Total Memory = Input Space + Auxiliary Space + Separate Output
                             |
                             +--> Heap (temporary arrays, maps, sets)
                             +--> Call stack (active frames)
```

Three rules govern almost every space-complexity analysis:

1. **Fixed scalars are `O(1)`:** A handful of integers, booleans, or pointers (`i`, `left`, `best`) occupy constant memory whether `n` is `10` or `10,000,000`.
2. **Data structures scale with stored elements:** Copying an array, building a hash map of unique values, or allocating an `n x n` grid takes `O(n)` or `O(n^2)` auxiliary space.
3. **Recursion consumes stack memory:** Every active recursive call pushes a **stack frame** (local variables plus return address) onto the call stack. Even if a recursive function creates zero lists or maps, a recursion depth of `d` takes `O(d)` auxiliary space.

| Pattern | Typical Space | Why |
| :--- | :--- | :--- |
| Two pointers or sliding indices | `O(1)` | Only fixed index variables stored |
| Binary search (iterative) | `O(1)` | Loop updates `low` and `high` in place |
| Binary search (recursive) | `O(log n)` | Halving depth holds `O(log n)` stack frames at peak |
| Hash map / frequency table | `O(n)` | Stores up to `n` distinct keys in worst case |
| Linear recursion or DFS on skewed tree | `O(n)` | Call stack reaches depth `n` before returning |
| Adjacency matrix or 2D DP grid | `O(n^2)` | Allocates `n` rows of length `n` |

> [!NOTE]
> Here we report required output separately from auxiliary space. Temporary copies still count as auxiliary space. State both bounds explicitly.

### How to spot it

Look for these signals when a prompt asks you to optimize memory:

- **"Modify the array in place" or "`O(1)` extra space"**: Avoid creating a new result array or hash map; use swaps, reversals, or two pointers instead.
- **"Input size `n = 10^7` with tight memory limit"**: Storing an `O(n)` hash set of 64-bit references may overflow RAM; look for sorting in place, bitsets, or streaming variables.
- **"Convert recursive solution to iterative"**: Usually prompted when linear recursion depth (`n >= 10^5`) risks overflowing the call stack.
- **"Only the previous row of the DP table is needed"**: Shrinks `O(n^2)` space down to `O(n)` for rolling rows. Constant space requires only a fixed number of live values.

## Worked example

Consider **Rotate Array**: given an integer array `nums` and a non-negative integer `k`, rotate the array to the right by `k` steps.

Allocating a second array `copy` of length `n` makes the rotation trivial (`copy[(i + k) % n] = nums[i]`), but costs `O(n)` auxiliary space. We can achieve `O(1)` auxiliary space in place using **three reversals**: reverse the entire array, reverse the first `k` elements, then reverse the remaining `n - k` elements.

Let's trace `nums = [1, 2, 3, 4, 5, 6, 7]` with `k = 3` (after `k = k % 7 = 3`):

| Step | Operation | Range reversed | Array state after step | Extra memory used |
| :--- | :--- | :--- | :--- | :--- |
| 0 | Start | — | `[1, 2, 3, 4, 5, 6, 7]` | `O(1)` |
| 1 | Reverse entire array | `[0..6]` | `[7, 6, 5, 4, 3, 2, 1]` | `O(1)` (one swap temp) |
| 2 | Reverse first `k` items | `[0..2]` | `[5, 6, 7, 4, 3, 2, 1]` | `O(1)` |
| 3 | Reverse remaining `n - k` | `[3..6]` | `[5, 6, 7, 1, 2, 3, 4]` | `O(1)` |

Every reversal swaps pairs `(left, right)` inward toward the center, never allocating a second array.

## Code

### Naive copy (`O(n)` time, `O(n)` extra space)

Allocating an auxiliary buffer places each element directly at its rotated index, then copies back into `nums`.

```python
def rotate_with_copy(nums: list[int], k: int) -> None:
    n = len(nums)
    if n == 0:
        return
    k %= n
    rotated = [0] * n
    for i in range(n):
        rotated[(i + k) % n] = nums[i]
    nums[:] = rotated


if __name__ == "__main__":
    arr = [1, 2, 3, 4, 5, 6, 7]
    rotate_with_copy(arr, 3)
    print(arr)  # [5, 6, 7, 1, 2, 3, 4]
```

### Optimal in-place (`O(n)` time, `O(1)` extra space)

Three two-pointer reversals rearrange every element in place using only `left`, `right`, and a single swap variable.

```python
def reverse_range(nums: list[int], left: int, right: int) -> None:
    while left < right:
        nums[left], nums[right] = nums[right], nums[left]
        left += 1
        right -= 1


def rotate_in_place(nums: list[int], k: int) -> None:
    n = len(nums)
    if n == 0:
        return
    k %= n
    if k == 0:
        return

    reverse_range(nums, 0, n - 1)
    reverse_range(nums, 0, k - 1)
    reverse_range(nums, k, n - 1)


if __name__ == "__main__":
    arr = [1, 2, 3, 4, 5, 6, 7]
    rotate_in_place(arr, 3)
    print(arr)  # [5, 6, 7, 1, 2, 3, 4]

    single = [42]
    rotate_in_place(single, 5)
    print(single)  # [42]
```

```java
import java.util.Arrays;

public class Main {
    private static void reverseRange(int[] nums, int left, int right) {
        while (left < right) {
            int tmp = nums[left];
            nums[left] = nums[right];
            nums[right] = tmp;
            left++;
            right--;
        }
    }

    public static void rotateInPlace(int[] nums, int k) {
        int n = nums.length;
        if (n == 0) {
            return;
        }
        k %= n;
        if (k == 0) {
            return;
        }

        reverseRange(nums, 0, n - 1);
        reverseRange(nums, 0, k - 1);
        reverseRange(nums, k, n - 1);
    }

    public static void main(String[] args) {
        int[] arr = {1, 2, 3, 4, 5, 6, 7};
        rotateInPlace(arr, 3);
        System.out.println(Arrays.toString(arr)); // [5, 6, 7, 1, 2, 3, 4]

        int[] single = {42};
        rotateInPlace(single, 5);
        System.out.println(Arrays.toString(single)); // [42]
    }
}
```

Taking `k %= n` handles `k >= n` (including `k = 5` on length 1) and avoids out-of-bounds slicing. Note that `reverse_range` runs iteratively so recursion stack usage stays `O(1)`.

### Variations

- **Left rotation by `k` steps**: Same as right rotation by `n - (k % n)` steps, or reverse `[0..k-1]`, `[k..n-1]`, then `[0..n-1]`.
- **Reverse words in a character array**: Reverse the whole buffer in place, then reverse each space-delimited word (`O(1)` extra space).
- **Space-optimized 1D/2D DP**: Replace an `O(n)` array in Climbing Stairs or an `O(m * n)` table in Edit Distance with two variables or a single rolling row (`O(1)` or `O(min(m, n))` space).
- **Find duplicate in `1..n` (`O(1)` space)**: Given `n + 1` entries in that range, start at index `0`. Treat indices as pointers and apply [Fast & Slow Pointers](/dsa/linked-list/fast-slow-pointer) instead of allocating a hash set.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Auxiliary copy (`rotate_with_copy`) | `O(n)` | `O(n)` | Allocates a second `n`-element array before writing back |
| Three reversals (`rotate_in_place`) | `O(n)` | `O(1)` | Reverses every element twice using only fixed index pointers |

Reversing subarrays moves elements to their final positions through direct in-place swaps, keeping runtime linear while cutting extra memory from `O(n)` to `O(1)`.

## Common mistakes

- **Ignoring recursion call-stack memory:** Calling a recursive function `n` levels deep allocates `n` stack frames (`O(n)` space) even if the function allocates zero arrays or maps.
- **Confusing slicing with an `O(1)` view:** In Python and JavaScript, `nums[k:]` and `arr.slice(k)` allocate brand-new arrays in memory; pass `(left, right)` indices instead when writing `O(1)` space algorithms.
- **Forgetting sorting's hidden space:** Standard library sorts are not always `O(1)` space—Python's Timsort uses up to `O(n)` temporary buffer space, and Java primitive sorting can also need temporary merge buffers depending on the implementation and input.
- **Building strings with `+=` in loops:** In Python and Java, concatenating immutable strings inside a loop repeatedly allocates temporary copies on the heap; collect parts in a list or `StringBuilder`.
- **Mixing up input space with auxiliary space:** Creating a hash set over `n` items takes `O(n)` auxiliary space *in addition* to the input array, not `O(1)`.

## Go deeper

In real systems, memory complexity extends well beyond element counts into object overhead, allocator behavior, and CPU caches:

- **Per-element byte overhead matters:** For `10^7` Java `int` values, the payload is `4 × 10^7 = 40 MB`. With 8-byte references and 28 bytes per distinct small integer object, a CPython list would need about `(8 + 28) × 10^7 = 360 MB` before spare capacity and allocator overhead. Actual sizes depend on the runtime.
- **Stack overflow thresholds:** A recursive DFS on a `10^5`-node path can exceed the CPython recursion limit (`sys.getrecursionlimit()`) or a JVM thread’s available stack. An explicit stack avoids deep calls while still using `O(n)` space in the worst case.
- **Tail-call optimization (TCO):** Languages like Scheme or optimized C/Rust compilers can reuse the current stack frame when a recursive call is the very last operation (`O(1)` stack space), whereas Python and Java code cannot generally rely on this optimization.
- **Time-space trade-offs in systems:** Caching, precomputed [Prefix Sum](/dsa/arrays/prefix-sum) tables, and bloom filters intentionally burn memory to avoid `O(n)` CPU scans or disk seeks; conversely, external merge sort and streaming quantiles sacrifice extra passes or bounded approximation error to stay within fixed RAM.

## Interview questions

**Q:** What is the difference between auxiliary space and total space complexity?
**A:** Total space counts everything—the input itself plus any memory your algorithm allocates—whereas auxiliary space counts only temporary work space and the call stack, excluding separate output here.

**Q:** Why does recursive DFS on a balanced binary tree take `O(log n)` space rather than `O(n)`?
**A:** Stack frames are popped as soon as each subtree returns, so memory usage is bounded by the *maximum simultaneous stack depth* (tree height `h = O(log n)`), not the total number of calls made over the run (`n`).

**Q:** Why is `O(n)` auxiliary space sometimes unacceptable even when `n = 1,000,000`?
**A:** If each item is a large object or hash map entry, `O(n)` extra heap allocations can exhaust tight container RAM, trigger stop-the-world garbage collection pauses, or blow out CPU cache lines.

**Q:** Does an iterative `while` loop ever take `O(n)` space?
**A:** Only if the loop allocates data that grows with `n` (such as appending to a list, queue, or hash map); updating fixed scalar variables takes `O(1)` space regardless of iteration count.

**Q:** When might you choose the `O(n)` copy version of Rotate Array over the `O(1)` in-place reversal?
**A:** If the caller needs the original array, return `rotated` directly. The code above copies it back into `nums` and thus mutates the input. A buffer also works for a stream of known length.

**Q:** How can you reduce 2D Dynamic Programming from `O(m * n)` space to `O(min(m, n))`?
**A:** When each row depends only on the previous row, keep two rolling rows or overwrite one row in a safe order—choosing the shorter dimension (`min(m, n)`) as the row length minimizes memory further.

## Practice

- [Time Complexity](/dsa/fundamentals/time-complexity) — pair memory analysis with loop and recurrence speed analysis.
- [Recursion Basics](/dsa/fundamentals/recursion-basics) — see how nested calls push and pop frames on the call stack.
- [Arrays: The Basics](/dsa/arrays/basics) — master contiguous memory layout and in-place array operations.
- [Debug Drills](/debug) — hunt down hidden memory copies and space leaks in tricky snippets.

## Key takeaways

- Space complexity measures extra heap allocations plus maximum recursion stack depth, not just variables you name explicitly.
- Deep linear recursion takes `O(n)` stack space and can crash with stack overflow even without creating any lists or maps.
- Reversal tricks, two pointers, and rolling DP variables often shrink `O(n)` space to `O(1)` without hurting `O(n)` runtime.
- Always account for hidden copies from slicing (`arr[1:]`), string concatenation, and sorting internals.
