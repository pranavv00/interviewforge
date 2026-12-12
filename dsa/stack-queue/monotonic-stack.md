---
title: "Monotonic Stack"
description: "Find the next or previous greater/smaller element for every item in O(n) by keeping a stack sorted while scanning."
difficulty: intermediate
---

A **monotonic stack** is a standard stack whose elements always stay sorted in either **increasing** or **decreasing** order from bottom to top. Whenever a new element arrives that violates that order, you pop elements off the top until order is restored—resolving nearest-neighbor range boundaries (`Next Greater`, `Previous Smaller`, histogram areas) in `O(n)` total time instead of `O(n^2)`.

## In plain English

Imagine students standing in a row facing right, each trying to spot the **first taller person** standing somewhere ahead of them. Any student who still hasn't seen someone taller stays on a "still waiting" bench.

Now a tall student walks up at the right end of the line. Everyone on the waiting bench who is **shorter** than the newcomer immediately shouts *"Found my answer!"* and leaves the bench forever—because the newcomer just blocked them from ever needing anyone further right. Everyone taller stays waiting, and the newcomer sits down on the bench. Because every shorter person gets popped before a taller one sits down, the bench always stays lined up tallest-to-shortest!

## How it works

A monotonic stack stores **indices** (rarely raw values alone, because indices give you *both* the value `arr[idx]` and distance `i - idx`). Two variants solve almost every range-boundary problem:

- **Monotonically decreasing stack** (values never increase from bottom to top): Pop while `arr[i] > arr[stack[-1]]` to find each popped item's **Next Greater Element** (at `i`) and simultaneously know its **Previous Greater/Equal Element** (the item remaining underneath it on the stack!).
- **Monotonically increasing stack** (values never decrease from bottom to top): Pop while `arr[i] < arr[stack[-1]]` to find each popped item's **Next Smaller Element** (at `i`) and its **Previous Smaller/Equal Element** (the index sitting right below it on the stack!).

```text
Decreasing stack (finding Next Greater):
temps: [75, 71, 69]  <-- incoming 72!
  pop 69 (72 > 69 -> wait = 5 - 4 = 1 day)
  pop 71 (72 > 71 -> wait = 5 - 3 = 2 days)
  75 >= 72 -> stop popping! Push 72 -> stack: [75, 72]
```

Why is a `while` loop inside a `for` loop strictly `O(n)`? Every index `0..n-1` is **pushed onto the stack once** and **popped from the stack at most once**. Across the entire `for` loop, total pushes `<= n` and total pops `<= n`, yielding `O(n)` amortized time (`O(1)` amortized per element).

> [!TIP]
> Think carefully about **strict (`>`) vs. non-strict (`>=`)** comparisons when popping equal values. For *"strictly warmer day"*, pop only on `temps[i] > temps[top]` so equal temperatures stay stacked together until an actually warmer temperature arrives.

### How to spot it

Look for monotonic stack cues whenever a prompt asks about:

- **"Next greater / next smaller / previous smaller element for every item"**: Classic direct signal for a monotonic stack.
- **"How many days until a warmer temperature" or "Online Stock Span"**: For warmer days, subtract the popped index from `i`. For stock span, pop prices at most today’s price and subtract the remaining top index (or `-1`) from `i`.
- **"Largest Rectangle in Histogram" or "Maximal Rectangle"**: Use a stack to find limiting bars in one pass. Break ties consistently for equal heights.
- **"Sum of Subarray Minimums" or "Trapping Rain Water"**: Popped elements act as valley floors or subarray extrema bounded on both left and right.
- **"Smallest lexicographical subsequence / Remove K Digits"**: Maintain an increasing stack of digits while you still have budget `k` to pop larger digits ahead of smaller ones.

## Worked example

Consider **Daily Temperatures**: given an integer array `temperatures`, return an array `answer` where `answer[i]` is the number of days you must wait after day `i` to get a warmer temperature (or `0` if no warmer day ever comes).

Let's trace `temperatures = [73, 74, 75, 71, 69, 72, 76, 73]` (indices `0..7`):

| Day `i` | `temp[i]` | Popped indices (while `temp[i] > temp[top]`) | Answer updates | Stack indices (temps) after push |
| :--- | :--- | :--- | :--- | :--- |
| `0` | `73` | None | — | `[0]` (`[73]`) |
| `1` | `74` | `0` (`74 > 73`) | `ans[0] = 1 - 0 = 1` | `[1]` (`[74]`) |
| `2` | `75` | `1` (`75 > 74`) | `ans[1] = 2 - 1 = 1` | `[2]` (`[75]`) |
| `3` | `71` | None (`71 <= 75`) | — | `[2, 3]` (`[75, 71]`) |
| `4` | `69` | None (`69 <= 71`) | — | `[2, 3, 4]` (`[75, 71, 69]`) |
| `5` | `72` | `4` (`72 > 69`), `3` (`72 > 71`) | `ans[4] = 1`, `ans[3] = 2` | `[2, 5]` (`[75, 72]`) |
| `6` | `76` | `5` (`76 > 72`), `2` (`76 > 75`) | `ans[5] = 1`, `ans[2] = 4` | `[6]` (`[76]`) |
| `7` | `73` | None (`73 <= 76`) | — | `[6, 7]` (`[76, 73]`) |

Remaining indices `[6, 7]` never get popped, keeping their initialized value `0`: `answer = [1, 1, 4, 2, 1, 1, 0, 0]`.

## Code

### Brute force (`O(n^2)` time, `O(1)` extra space)

For each day `i`, scan forward `j = i + 1 .. n - 1` until finding `temperatures[j] > temperatures[i]`.

```python
def daily_temperatures_brute(temperatures: list[int]) -> list[int]:
    n = len(temperatures)
    ans = [0] * n
    for i in range(n):
        for j in range(i + 1, n):
            if temperatures[j] > temperatures[i]:
                ans[i] = j - i
                break
    return ans


if __name__ == "__main__":
    print(daily_temperatures_brute([73, 74, 75, 71, 69, 72, 76, 73]))  # [1, 1, 4, 2, 1, 1, 0, 0]
    print(daily_temperatures_brute([70, 70, 75]))                      # [2, 1, 0]
```

### Optimal (`O(n)` time, `O(n)` space)

Maintain a monotonically decreasing stack of unresolved day indices. Whenever a warmer temperature arrives, resolve every cooler index sitting on top of the stack.

```python
def daily_temperatures(temperatures: list[int]) -> list[int]:
    n = len(temperatures)
    ans = [0] * n
    stack: list[int] = []  # indices with non-increasing temperatures

    for i, temp in enumerate(temperatures):
        while stack and temp > temperatures[stack[-1]]:
            prev = stack.pop()
            ans[prev] = i - prev
        stack.append(i)

    return ans


if __name__ == "__main__":
    print(daily_temperatures([73, 74, 75, 71, 69, 72, 76, 73]))  # [1, 1, 4, 2, 1, 1, 0, 0]
    print(daily_temperatures([70, 70, 75]))                      # [2, 1, 0]
    print(daily_temperatures([90, 80, 70]))                      # [0, 0, 0]
```

```java
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;

public class Main {
    public static int[] dailyTemperatures(int[] temperatures) {
        int n = temperatures.length;
        int[] ans = new int[n];
        Deque<Integer> stack = new ArrayDeque<>(); // indices with non-increasing temperatures

        for (int i = 0; i < n; i++) {
            while (!stack.isEmpty() && temperatures[i] > temperatures[stack.peek()]) {
                int prev = stack.pop();
                ans[prev] = i - prev;
            }
            stack.push(i);
        }
        return ans;
    }

    public static void main(String[] args) {
        System.out.println(Arrays.toString(
            dailyTemperatures(new int[]{73, 74, 75, 71, 69, 72, 76, 73}))); // [1, 1, 4, 2, 1, 1, 0, 0]
        System.out.println(Arrays.toString(
            dailyTemperatures(new int[]{70, 70, 75})));                     // [2, 1, 0]
        System.out.println(Arrays.toString(
            dailyTemperatures(new int[]{90, 80, 70})));                     // [0, 0, 0]
    }
}
```

Initializing `ans` with `0` automatically handles trailing elements still sitting on the stack at the end of the array without needing a post-loop cleanup pass.

### Variations

- **Next Greater Element II (Circular Array)**: Loop `i` from `0` to `2 * n - 1` indexing `nums[i % n]` (only push indices during the first pass `i < n`) so elements wrap around (`O(n)` time).
- **Largest Rectangle in Histogram**: Push indices in non-decreasing height order (append a trailing `0` sentinel height to flush every positive bar!). When popping bar `h`, right boundary is `i`, left boundary is the new `stack[-1]` (or `-1` if empty), giving `width = i - left_bound - 1`.
- **Sum of Subarray Minimums**: Use strict `<` on one boundary and `<=` on the other so duplicate minimum elements are never double-counted across overlapping subarrays!
- **Sliding Window Maximum (Monotonic Deque)**: Upgrade the monotonic stack to a **double-ended queue** (`deque`) so expired out-of-window indices pop from the front in `O(1)` (`O(n)` total).

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (nested forward scan) | `O(n^2)` | `O(1)` extra (plus output) | Decreasing sequences like `[90, 89, ..., 1]` scan to the end on every index |
| Optimal (monotonic stack) | `O(n)` | `O(n)` | Each index is pushed once and popped at most once (`<= 2n` stack ops) |

Keeping unresolved elements ordered on the stack turns repeated linear look-ahead scans into one amortized `O(1)` pass per item.

## Common mistakes

- **Storing values instead of indices on the stack:** Without indices, you cannot compute distances (`i - prev`), rectangle widths (`i - left - 1`), or map answers back to original output slots when duplicate values exist. Always push indices.
- **Double-counting duplicates in range-contribution problems (like *Sum of Subarray Minimums*):** If an array has `[2, 4, 2]` and both sides use `<` (or both use `<=`), both `2`s claim the entire subarray `[2, 4, 2]`, or neither does! Break ties asymmetrically: use strictly `<` for Previous Less and `<=` for Next Less-or-Equal (or vice versa).
- **Forgetting a trailing flush sentinel when remaining items still need answers:** In *Daily Temperatures*, leftover indices cleanly keep `0`; in *Largest Rectangle in Histogram*, leftover increasing bars never pop unless you append a sentinel height `0` (or process `i == n` with height `0`).
- **Getting the increasing vs. decreasing direction backward:** To find the **Next Greater** element, the stack must hold items waiting for something larger—meaning top elements are no larger than deeper ones (**decreasing** stack, popping while `curr > top`). To find **Next Smaller**, keep an **increasing** stack, popping while `curr < top`.
- **Using `>=` instead of `>` for strictly greater conditions:** On `[70, 70, 75]`, popping `70` when another `70` arrives wrongly treats equal temperatures as "warmer."

## Go deeper

Monotonic stacks extend cleanly into tree construction, convex hull optimizations, and `O(1)`-space reverse jumps:

- **Cartesian Trees & All Nearest Smaller Values (ANSV):** With a fixed tie-breaker for equal values, every array corresponds to a unique **Cartesian Tree** (min-heap property + in-order traversal equals original array). A single `O(n)` monotonic increasing stack constructs the entire Cartesian tree in linear time—connecting monotonic stacks directly to **Range Minimum Queries (RMQ)** and **Lowest Common Ancestor (LCA)** reductions!
- **Both left and right boundaries in one single pass:** Notice that when an item `x = stack.pop()` gets popped by incoming element `i` in a non-decreasing stack (pop only for a strictly smaller value):
  - `i` is the **first smaller element to `x`'s right**, AND
  - the element *sitting right underneath `x`* on the stack (`stack[-1]`) is the **closest smaller-or-equal element to `x`'s left**!
  That single observation turns two-pass left/right precomputations (in *Largest Rectangle in Histogram* or *Maximal Rectangle*) into a tight one-pass loop with a trailing `0` sentinel.
- **`O(1)` extra space jump-pointer optimization on `Daily Temperatures`:** If modifying or reading `ans` backward (`i = n - 1` down to `0`) is allowed, you do not even need a stack! To find the next warmer day for `i`, start `j = i + 1`: while `j < n and temps[j] <= temps[i]`, if `ans[j] == 0` then no warmer day exists (`break`); otherwise jump `j += ans[j]` straight over the cooled plateau! Because each element is jumped past at most once while moving right, it runs in **`O(n)` time and `O(1)` extra space** (excluding output `ans`)—a standout senior optimization!
- **Monotonic Deque & Convex Hull Trick:** A deque supports sliding maxima in linear total time. For linear functions `m * x + b`, the deque version of the convex hull trick also needs ordered slopes and monotone query points to achieve linear total time.

## Interview questions

**Q:** Why is a monotonic stack algorithm `O(n)` time even though it has a `while` loop nested inside a `for` loop?
**A:** Every index `0..n-1` enters the stack exactly once and can be popped at most once. The `while` loop body therefore executes at most `n` times total across the *entire* `for` loop, making total work at most `2n = O(n)`.

**Q:** Why should you usually push array indices rather than element values onto a monotonic stack?
**A:** From an index `idx`, you can always read the value via `arr[idx]`, *and* you retain position information needed to compute distances (`i - idx`), widths, or assign results directly into `ans[idx]` even when duplicate values exist.

**Q:** In *Largest Rectangle in Histogram*, why do you append a `0` sentinel height (or loop to `i == n`) at the end?
**A:** Bars are only popped and evaluated for area when a strictly shorter bar arrives on the right. If the histogram ends with increasing heights (e.g., `[1, 2, 3]`), nothing would pop them without a final height `0` forcing every remaining positive bar off the stack.

**Q:** How can you solve *Daily Temperatures* in `O(n)` time and `O(1)` extra space (beyond the `ans` array)?
**A:** Walk backward from `n - 1` down to `0`, keeping `hottest` to early-exit with `0` when `temps[i] >= hottest`. Otherwise set `days = 1`, and while `temps[i + days] <= temps[i]`, jump forward by `days += ans[i + days]`—reusing already-computed answers in `ans` instead of an explicit stack.

**Q:** What is the difference between a monotonic stack and a monotonic deque?
**A:** A monotonic stack pops only from the top (`back`), solving global nearest greater/smaller problems. A monotonic deque can *also* evict expired out-of-range indices from the front (`popleft`), solving bounded sliding-window min/max problems in `O(n)` total time.

## Practice

- [Stack Foundations](/dsa/stack-queue/stack) — review core LIFO stack operations and expression parsing.
- [Sliding Window](/dsa/arrays/sliding-window) — combine monotonic deques with fixed-width windows for Sliding Window Maximum.
- [Two Pointer Technique](/dsa/arrays/two-pointer) — compare monotonic stack vs. inward two pointers on Trapping Rain Water.
- [Pattern Trainer](/patterns) — practice spotting Next Greater/Smaller and histogram cues in 30 seconds.

## Key takeaways

- Keep a monotonically **decreasing** stack for Next Greater elements and a monotonically **increasing** stack for Next Smaller elements.
- Push **indices** (not raw values) so you can compute spans, widths, and write directly into `ans[popped_idx]`.
- Total time is strictly `O(n)` because each element is pushed once and popped at most once across the full scan.
- Check strict (`>`) vs non-strict (`>=`) tie-breaking carefully—especially in subarray contribution problems where duplicate extrema must not be double-counted.
