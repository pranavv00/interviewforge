---
title: "Array Basics"
description: "Understand contiguous memory layout, index math, dynamic resizing, and in-place pointer techniques for array interviews."
difficulty: beginner
---

An **array** stores elements side by side in a single unbroken block of memory, giving instant `O(1)` access to any position by index. Because arrays are the building blocks behind hash tables, strings, heaps, and dynamic programming tables, almost every coding interview starts with array manipulation.

## In plain English

Think of an array as a row of numbered lockers along a school hallway, starting at locker `0`. Because every locker is the exact same width and sits right next to the previous one, you can calculate the exact location of locker `47` in your head and walk straight there without opening lockers `0` through `46`.

The catch comes when you want to wedge a new locker into spot `2` while keeping everyone in order: every locker from `2` onward has to slide one spot to the right to make space. Arrays make reading by position instant, while inserting or deleting in the middle costs shifting work.

## How it works

In memory, an array stores elements **contiguously** (in consecutive address slots). Knowing the starting **base address** and the fixed byte size of each element lets the CPU compute the address of index `i` in a single multiplication and addition:

```text
Memory address:  1000    1004    1008    1012    1016
                +-------+-------+-------+-------+-------+
Value:          |  10   |  20   |  30   |  40   |  50   |
                +-------+-------+-------+-------+-------+
Index:             [0]     [1]     [2]     [3]     [4]
                   ^
                   addr(i) = 1000 + i * 4 bytes  -->  O(1) access
```

Two core implementations exist across interview languages:

- **Static arrays** (such as `int[]` in Java or C arrays) allocate a fixed capacity upfront. You cannot append past the end without creating a larger array and copying elements over.
- **Dynamic arrays** (such as Python `list` or Java `ArrayList`) wrap a static array with extra **capacity** (spare slots at the tail). Appending into spare capacity takes `O(1)` time. Growing a full buffer may require copying all `n` elements. Geometric growth keeps the amortized cost at `O(1)` per append.

| Operation | Time Complexity | Why |
| :--- | :--- | :--- |
| Read or overwrite `arr[i]` | `O(1)` | Direct pointer arithmetic (`base + i * element_size`) |
| Append to end (dynamic array) | `O(1)` amortized | Writes into spare tail slot; resizes rarely by geometric factor |
| Insert or delete at front/middle | `O(n)` | Must shift up to `n` subsequent elements to preserve contiguity |
| Linear search (unsorted) | `O(n)` | May inspect every element until target appears |

> [!NOTE]
> In Python, `list` stores an array of **references** (memory pointers) to objects rather than inline integers, so index access is still `O(1)`, even when items have mixed types.

### How to spot it

Array fundamentals and in-place manipulation show up whenever prompts say:

- **"Modify the array in place" or "`O(1)` extra space"**: Maintain a `write` index separately from your `read` scan index instead of building a second array.
- **"Preserve relative order" while filtering or partitioning**: Move kept items forward with a write pointer rather than repeatedly deleting (`pop(i)` / shifting left).
- **"Values are integers in range `0..n-1` or `1..n`"**: For `0..n-1`, use `x` directly as an index. For `1..n`, use `abs(x) - 1` when marking visits by sign. Zero cannot carry a negative sign.
- **"Insert/remove at index `0` repeatedly"**: Switch away from plain array shifts (`pop(0)`) to a [Queue](/dsa/stack-queue/queue) or two-ended buffer.

## Worked example

Consider **Move Zeroes**: given an integer array `nums`, move all `0`s to the end while keeping the relative order of all non-zero elements intact, modifying `nums` in place.

Instead of deleting zeros and shifting remaining elements left one by one, keep two indices: `read` scans every slot left-to-right, and `write` marks the next position where a non-zero element belongs. Whenever `nums[read] != 0`, swap `nums[write]` and `nums[read]` and advance `write`.

Let's trace `nums = [0, 1, 0, 3, 12]`:

| Step | `read` | `nums[read]` | `write` before | Action | Array after step | `write` after |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `0` | `0` | `0` | Skip zero | `[0, 1, 0, 3, 12]` | `0` |
| 2 | `1` | `1` | `0` | Swap indices `0` and `1` | `[1, 0, 0, 3, 12]` | `1` |
| 3 | `2` | `0` | `1` | Skip zero | `[1, 0, 0, 3, 12]` | `1` |
| 4 | `3` | `3` | `1` | Swap indices `1` and `3` | `[1, 3, 0, 0, 12]` | `2` |
| 5 | `4` | `12` | `2` | Swap indices `2` and `4` | `[1, 3, 12, 0, 0]` | `3` |

Notice the loop **invariant** (a condition that remains true at every step): everything strictly before `write` (`0..write-1`) holds non-zero values in original relative order, and after each step, slots `write` through `read` inclusive hold zeros if that range is nonempty.

## Code

### Brute force (`O(n^2)` time, `O(1)` space)

Scanning left to right and shifting every subsequent element left whenever a `0` appears preserves order in place, but each shift takes `O(n)` work.

```python
def move_zeroes_brute(nums: list[int]) -> None:
    n = len(nums)
    i = 0
    checked = 0
    while checked < n:
        if nums[i] == 0:
            for j in range(i, n - 1):
                nums[j] = nums[j + 1]
            nums[n - 1] = 0
        else:
            i += 1
        checked += 1


if __name__ == "__main__":
    sample = [0, 1, 0, 3, 12]
    move_zeroes_brute(sample)
    print(sample)  # [1, 3, 12, 0, 0]
```

### Optimal (`O(n)` time, `O(1)` space)

Using a `write` pointer swaps each non-zero value directly into its final slot in one pass without ever shifting elements.

```python
def move_zeroes(nums: list[int]) -> None:
    write = 0
    for read in range(len(nums)):
        if nums[read] != 0:
            if read != write:
                nums[write], nums[read] = nums[read], nums[write]
            write += 1


if __name__ == "__main__":
    sample = [0, 1, 0, 3, 12]
    move_zeroes(sample)
    print(sample)  # [1, 3, 12, 0, 0]

    no_zeros = [4, 5, 6]
    move_zeroes(no_zeros)
    print(no_zeros)  # [4, 5, 6]
```

```java
import java.util.Arrays;

public class Main {
    public static void moveZeroes(int[] nums) {
        int write = 0;
        for (int read = 0; read < nums.length; read++) {
            if (nums[read] != 0) {
                if (read != write) {
                    int tmp = nums[write];
                    nums[write] = nums[read];
                    nums[read] = tmp;
                }
                write++;
            }
        }
    }

    public static void main(String[] args) {
        int[] sample = {0, 1, 0, 3, 12};
        moveZeroes(sample);
        System.out.println(Arrays.toString(sample)); // [1, 3, 12, 0, 0]

        int[] noZeros = {4, 5, 6};
        moveZeroes(noZeros);
        System.out.println(Arrays.toString(noZeros)); // [4, 5, 6]
    }
}
```

Checking `if read != write:` avoids redundant self-writes when an array starts with many non-zero elements, reducing memory writes.

### Variations

- **Remove Duplicates from Sorted Array**: Keep the first element if present, then advance `write` only when `nums[read] != nums[write - 1]` (`O(n)` time, `O(1)` space).
- **Remove Element (`val`)**: Same read/write filter, overwriting `nums[write] = nums[read]` whenever `nums[read] != val`, returning `write`.
- **Sort Colors (Dutch National Flag)**: Partition `0`s, `1`s, and `2`s in one pass using three pointers (`low`, `mid`, `high`).
- **Find All Numbers Disappeared in `[1..n]`**: Set `i = abs(x) - 1` and `nums[i] = -abs(nums[i])` to mark presence even on repeated visits without extra memory (`O(n)` time, `O(1)` space).

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (shift on zero) | `O(n^2)` | `O(1)` | Each zero can shift up to `n - 1` trailing elements left |
| Optimal (read/write swap) | `O(n)` | `O(1)` | Both `read` and `write` advance monotonically in one pass with constant pointers |

Moving each non-zero element straight to `write` avoids repeatedly sliding elements across zeros, cutting quadratic shifting to a single linear pass.

## Common mistakes

- **Deleting elements while iterating forward (`pop(i)` or `remove`):** Removing from index `i` shifts later items left, both causing `O(n^2)` runtime and skipping the next element if you increment `i` normally. Use a `write` pointer or build a filtered output cleanly.
- **Off-by-one bounds on `len(arr) - 1`:** Accessing `arr[i + 1]` up to `range(len(arr))` throws `IndexError` / `ArrayIndexOutOfBoundsException` on the last item; loop to `len(arr) - 1` when reading pairs `(i, i + 1)`.
- **Assuming `O(1)` for slicing (`arr[l:r]`):** Slicing creates a shallow copy taking `O(r - l)` time and memory in Python and Java (`Arrays.copyOfRange`); pass `(left, right)` indices instead when efficiency matters.
- **Mutating an input array when callers still need it:** In-place swaps destroy the original order; clarify in interviews whether mutating the input is allowed before modifying `nums` directly.
- **Forgetting empty or single-element arrays:** Loops initialized with `nums[0]` crash on `[]`; add an explicit length guard at the top.

## Go deeper

Contiguous memory makes arrays dominate real-world performance for reasons Big-O notation hides:

- **CPU cache lines and spatial locality:** Modern CPUs do not read single bytes from RAM; they pull contiguous **cache lines** (commonly 64 bytes—16 four-byte ints at once). Scanning an array sequentially triggers hardware **prefetching**, keeping data hot in L1/L2 cache. By contrast, chasing scattered node pointers in a linked list can stall the CPU on cache misses.
- **2D array traversal order (row-major vs. column-major):** Contiguous row-major matrices (such as C arrays of arrays) place `grid[r][c]` and `grid[r][c + 1]` next to each other. Column scans jump by a row stride. Java rows are separate arrays, so scanning within a row still favors locality, but there is no fixed stride between rows.
- **Dynamic array growth factor (`1.5x` vs `2x`):** OpenJDK's `ArrayList` typically grows by about `1.5x` on single appends, CPython's `list` over-allocates by roughly `~1.125x` for large lists, and `std::vector` typically uses `1.5x` or `2x`. A `2x` factor gives `O(log n)` resizes and `O(n)` total elements copied over `n` appends while wasting up to 50% capacity; a `1.5x` factor trades slightly more frequent copies for lower memory waste and may allow reuse of previously freed space.
- **Fixed-capacity ring buffers:** When you need `O(1)` inserts and deletes at *both* ends without shifting `O(n)` items or chasing linked-list pointers, wrap a static array using modulo arithmetic (`(head + 1) % capacity`)—Java's `ArrayDeque` uses a resizable version of this structure.

## Interview questions

**Q:** Why is reading `arr[i]` `O(1)` regardless of array length?
**A:** Because elements sit contiguously at equal byte intervals, the address of index `i` is `base_address + i * element_size`, computed in a single arithmetic step without traversing earlier slots.

**Q:** What happens when you append to a full dynamic array (`ArrayList` or Python `list`)?
**A:** Growing the buffer may require copying all `n` elements. Geometric growth spreads this cost over many appends for `O(1)` amortized time.

**Q:** When is a non-swapping overwrite (`nums[write] = nums[read]` followed by filling trailing zeros) better than swapping in Move Zeroes?
**A:** Unconditional overwrite plus zero-fill writes `n` slots. The guarded swap writes `2m` slots for `m` non-zeros after the first zero. Overwrite saves writes when `2m > n`, as in `[0, 1, 2, 3]` (4 versus 6). Swapping wins on `[0, 0, 0, 1]` (2 versus 4).

**Q:** Why is `pop(0)` slow on a Python list, and what should you use instead?
**A:** Removing index `0` requires shifting all `n - 1` remaining references one slot left (`O(n)`). Use `collections.deque` (a doubly-linked block structure) for `O(1)` pops from either end.

**Q:** In a language with row-major arrays, why can flipping `for col` / `for row` loops dramatically speed up matrix processing?
**A:** Scanning across columns inside each row reads adjacent addresses sequentially inside each 64-byte cache line, avoiding repeated cache misses caused by jumping across row strides.

**Q:** How can you check for a duplicate in an array of `n` integers strictly in range `1..n` using `O(1)` extra space?
**A:** Treat each `abs(val) - 1` as an index and negate `nums[abs(val) - 1]` on first visit; if you encounter a slot that is already negative, `abs(val)` is a duplicate.

## Practice

- [Two Pointer Technique](/dsa/arrays/two-pointer) — generalize read/write and opposite-end pointer scans.
- [Sliding Window](/dsa/arrays/sliding-window) — maintain contiguous subarray properties in `O(n)` time.
- [Space Complexity](/dsa/fundamentals/space-complexity) — analyze in-place swaps versus auxiliary allocations.
- [Debug Drills](/debug) — practice catching off-by-one and mutation bugs in array code.

## Key takeaways

- Contiguous storage makes indexed lookup `O(1)` and CPU cache-friendly, at the cost of `O(n)` shifts for middle insertions or deletions.
- A `read`/`write` two-pointer scan replaces `O(n^2)` shifting with `O(n)` time and `O(1)` space for in-place filtering.
- Always check for empty arrays, `i + 1` bounds, and hidden `O(n)` costs in slicing or front-pop helpers.
- Dynamic arrays achieve `O(1)` amortized append by growing capacity multiplicatively rather than by fixed increments.
