---
title: "Priority Queue"
description: "Serve highest-priority elements in O(log n) using binary heaps, bounded size-k Top-K filters, and two-heap streams."
difficulty: intermediate
---

A **priority queue** is an abstract data type where every element carries a **priority**, and popping always removes the element with the highest priority (smallest or largest key) rather than the earliest arrival. Backed by a **binary heap**, it supports `O(1)` peek of the top priority item and `O(log n)` insert and pop—powering Top-K selection, K-way merges, task schedulers, and Dijkstra's shortest path.

## In plain English

Think of an emergency room triage desk rather than a coffee shop line. In a normal queue, whoever walked through the door at 8:00 AM sees the doctor before someone who arrived at 8:15 AM.

In an emergency room, arrival time does not dictate order: someone with a broken bone or chest pain jumps straight ahead of someone with a mild sprain, even if they arrived last. A priority queue acts as that triage board, always keeping the single most urgent case ready at the top without sorting every patient in the waiting room from scratch.

## How it works

While you could keep items in a sorted array (`O(n)` insert) or scan an unsorted array on every pop (`O(n)` extract), a **binary heap** stores a **complete binary tree** inside a flat array so both `push` and `pop` run in `O(log n)` time:

- **Min-Heap:** Every parent `<=` its children, placing the global **minimum** at index `0`.
- **Max-Heap:** Every parent `>=` its children, placing the global **maximum** at index `0`.

```text
Min-Heap Tree:         Stored flat in array:
      [2]              index:  0   1   2   3   4
     /   \             value: [2,  3,  5,  7,  6]
   [3]   [5]           left(i)  = 2*i + 1
  /   \                right(i) = 2*i + 2
[7]   [6]              parent(i)= (i - 1) // 2
```

For **Top-K / K-th Largest** problems, beginners often pick the opposite heap type! Think carefully:
- To find the **K-th Largest** element, keep a **Min-Heap of size `k`**. Why? A size-`k` club of the `k` biggest numbers seen so far only needs to kick out its *weakest* member (`heap[0]`, the minimum!) whenever a stronger candidate arrives. Once all `n` numbers finish passing through, the root `heap[0]` is the `k`-th largest!
- Conversely, to find the **K-th Smallest** element, keep a **Max-Heap of size `k`** so the *largest* member pops whenever something smaller enters.

| Operation | Binary Heap | Sorted Array | Unsorted Array |
| :--- | :--- | :--- | :--- |
| `peek()` (read min/max) | `O(1)` | `O(1)` | `O(n)` |
| `push(x)` (insert) | `O(log n)` | `O(n)` (shift) | `O(1)` amortized |
| `pop()` (extract min/max) | `O(log n)` | `O(1)` (tail) or `O(n)` | `O(n)` |
| Organize an existing array of `n` items | **`O(n)`** | `O(n log n)` | `O(1)` |

> [!NOTE]
> Python's `heapq` and Java's `PriorityQueue` are both **min-heaps** by default. In Python, simulate a max-heap by negating numeric keys (`-x`), and in Java pass `Collections.reverseOrder()` or `(a, b) -> Integer.compare(b, a)`.

### How to spot it

Reach for a priority queue whenever a prompt mentions:

- **"K-th largest, K-th smallest, or Top K most frequent / closest points"**: Maintain a bounded heap of size `k` (`O(n log k)` time, `O(k)` heap space). Frequency problems also need counts.
- **"Merge K sorted lists or arrays"**: Push the head of each of the `k` streams into a min-heap (`O(N log k)` total).
- **"Running median from a data stream"**: Pair a Max-Heap (smaller half) and a Min-Heap (larger half) balanced within 1 element (`O(log n)` insert, `O(1)` median).
- **"Always pick the current smallest/largest item repeatedly (Dijkstra, Task Scheduler, Connect Ropes)"**: Dynamic insertion mixed with repeated minimum/maximum extraction requires a heap instead of one-time sorting.

## Worked example

Consider **Kth Largest Element in an Array**: given an unsorted integer array `nums` and integer `k`, return the `k`-th largest element in sorted order (not the `k`-th distinct element).

Push the first `k` items into a **min-heap**. Once full, replace the root only when the new item is larger.

Let's trace `nums = [3, 2, 1, 5, 6, 4]` with `k = 2`:

| Step | Incoming `num` | Test | Action | Heap after step |
| :--- | :--- | :--- | :--- | :--- |
| `0` | `3` | Space available | Push `3` | `[3]` |
| `1` | `2` | Space available | Push `2` | `[2, 3]` |
| `2` | `1` | `1 <= 2` | Skip | `[2, 3]` |
| `3` | `5` | `5 > 2` | Replace `2` | `[3, 5]` |
| `4` | `6` | `6 > 3` | Replace `3` | `[5, 6]` |
| `5` | `4` | `4 <= 5` | Skip | `[5, 6]` |

The root `5` is the second largest. The heap holds at most `k` items. We write `O(n log k)` for `k >= 2`. For `k = 1` the scan takes `O(n)` time.

## Code

### Brute force (`O(n log n)` time, `O(n)` sort space)

Sort a copy of the entire array and index `k` positions from the end. Sorting orders all `n` items even when `k = 2` out of ten million elements.

```python
def find_kth_largest_sort(nums: list[int], k: int) -> int:
    if k < 1 or k > len(nums):
        raise ValueError("k must be between 1 and len(nums)")
    ordered = sorted(nums)
    return ordered[-k]


if __name__ == "__main__":
    print(find_kth_largest_sort([3, 2, 1, 5, 6, 4], 2))           # 5
    print(find_kth_largest_sort([3, 2, 3, 1, 2, 4, 5, 5, 6], 4))  # 4
```

### Streaming solution with a size-k Min-Heap (`O(n log k)` time, `O(k)` space)

Maintain a min-heap of at most `k` items so each incoming element takes at most `O(log k)` work and memory stays bounded at `O(k)`—even on an infinite stream where sorting all `n` items is impossible.

```python
import heapq


def find_kth_largest(nums: list[int], k: int) -> int:
    if k < 1 or k > len(nums):
        raise ValueError("k must be between 1 and len(nums)")

    min_heap: list[int] = []
    for num in nums:
        if len(min_heap) < k:
            heapq.heappush(min_heap, num)
        elif num > min_heap[0]:
            heapq.heapreplace(min_heap, num)

    return min_heap[0]


if __name__ == "__main__":
    print(find_kth_largest([3, 2, 1, 5, 6, 4], 2))           # 5
    print(find_kth_largest([3, 2, 3, 1, 2, 4, 5, 5, 6], 4))  # 4
    print(find_kth_largest([-1, 2, 0], 2))                   # 0
```

```java
import java.util.PriorityQueue;

public class Main {
    public static int findKthLargest(int[] nums, int k) {
        if (k < 1 || k > nums.length) {
            throw new IllegalArgumentException("k must be between 1 and nums.length");
        }

        PriorityQueue<Integer> minHeap = new PriorityQueue<>();
        for (int num : nums) {
            if (minHeap.size() < k) {
                minHeap.offer(num);
            } else if (num > minHeap.peek()) {
                minHeap.poll();
                minHeap.offer(num);
            }
        }
        return minHeap.peek();
    }

    public static void main(String[] args) {
        System.out.println(findKthLargest(new int[]{3, 2, 1, 5, 6, 4}, 2));          // 5
        System.out.println(findKthLargest(new int[]{3, 2, 3, 1, 2, 4, 5, 5, 6}, 4)); // 4
        System.out.println(findKthLargest(new int[]{-1, 2, 0}, 2));                  // 0
    }
}
```

Checking `elif num > min_heap[0]: heapq.heapreplace(min_heap, num)` both skips heap updates entirely when `num` is too small to join the top `k` and performs pop+push in a **single** sift-down pass rather than two separate `O(log k)` tree walks.

### Variations

- **Merge K Sorted Lists**: Seed a min-heap with `(node.val, tie_breaker, node)` for each non-empty list head; pop minimum, attach to result tail, and push `node.next` (`O(N log k)` time, `O(k)` heap space).
- **Find Median from Data Stream**: Balance a Max-Heap `low` and Min-Heap `high` so `len(low) == len(high)` or `len(low) == len(high) + 1` (`O(log n)` add, `O(1)` median).
- **Top K Frequent Elements**: Build a frequency map (`O(n)`), then keep a size-`k` min-heap keyed by `(freq, val)` (`O(n log k)`) or bucket-sort by frequency (`O(n)`).
- **Task Scheduler / Reorganize String**: Always pop the highest-remaining-frequency task from a Max-Heap, hold cooled tasks in a temporary cooldown queue, and re-insert once eligible.
- **Dijkstra's Shortest Path**: For nonnegative edge weights, pop `(dist, node)` from a min-heap and skip stale entries (`if dist > best[node]: continue`), covered in [Dijkstra's Algorithm](/dsa/graphs/dijkstra-shortest-path).

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (full sort) | `O(n log n)` | `O(n)` (`sorted` copy) | Orders every element even though only the top `k` matter |
| Size-`k` Min-Heap | `O(n log k)` | `O(k)` | Heap depth stays bounded at `log k` and stores only `k` items |

When `k << n` (such as top 10 out of 10 million records) or data arrives as an unbounded stream, keeping a `k`-bounded heap cuts memory from `O(n)` to `O(k)` and beats full sorting.

## Common mistakes

- **Using a Max-Heap for "K Largest" (and Min-Heap for "K Smallest"):** Heapifying all `n` items and extracting `k` maxima takes `O(n + k log n)` time and needs all `n` items available, though it can reuse a mutable input array; capping a Max-Heap at size `k` pops the *largest* item and throws away the answer! Use a **Min-Heap** of size `k` for K Largest so the weakest of the top `k` is immediately accessible at `heap[0]`.
- **Tuple comparison crashes in Python `heapq`:** Pushing `(priority, node)` into `heapq` throws `TypeError: '<' not supported between instances of 'ListNode' and 'ListNode'` whenever two items tie on `priority`! Always add a unique tie-breaking counter `(priority, idx, node)`.
- **Integer overflow in Java custom comparators (`(a, b) -> a - b`):** Subtracting large negative and positive ints overflows 32-bit `int` and flips sort order (e.g., `-2_000_000_000 - 2_000_000_000` wraps positive!). Always use `Integer.compare(a, b)`.
- **Expecting iterating over `PriorityQueue` or `heap` to yield sorted order:** A heap only guarantees partial heap order (`heap[0]` is minimum; `heap[1..]` are *not* globally sorted). You must call `pop()`/`poll()` repeatedly to extract sorted sequence.
- **Trying to delete or update an arbitrary key's priority in `O(log n)` without an index map:** Standard `heapq` / `PriorityQueue.remove(obj)` takes `O(n)` to find an arbitrary item! For Dijkstra or updatable queues, use **lazy deletion** (push a new `(new_prio, node)` entry and ignore stale popped entries).

## Go deeper

Understanding heap mechanics, selection algorithms, and alternative priority structures gives senior engineers sharp trade-offs:

- **Three ways to solve Top-K (`O(n log k)` vs `O(n + k log n)` vs `O(n)`):**
  1. **Min-heap of size `k`:** `O(n log k)` time, `O(k)` space—works on **streams** without storing the input!
  2. **Bottom-up `heapify` (Max-Heap) + `k` pops:** Building a heap in place via bottom-up sift-down takes **`O(n)`** time (not `O(n log n)`, because most nodes sit near the leaves and sift 0–1 levels), then `k` pops take `O(k log n)`. Total `O(n + k log n)`—both approaches are linear for fixed `k`, but heapifying requires all `n` items upfront.
  3. **Quickselect (three-way partition):** Partitions in place around a random pivot, iterating on the side containing index `n - k`. With three-way partitioning this takes `O(n)` expected time and `O(1)` auxiliary space. Worst-case time is `O(n^2)` with unlucky pivots. Median-of-medians can guarantee linear time. Note also that if inputs contain many duplicates, 3-way Dutch-Flag partitioning prevents `O(n^2)` blowup on all-equal arrays.
- **Lazy deletion vs. Indexed Binary Heap (`increaseKey` / `decreaseKey`):** When graph algorithms or event schedulers need to cancel or reprioritize queued items, **indexed heaps** maintain a side map `{item_id: heap_index}` and swap positions inside sift-up/sift-down (`O(log n)` true update). In interviews, **lazy deletion** (push updated entry and skip outdated popped entries via a map/visited check) costs `O(log H)` per push or pop where `H` includes stale entries. One query may need to pop many stale entries.
- **Heap vs. Balanced BST (`TreeSet` / `TreeMap`):** A binary heap gives `O(1)` `peek()` and very low constant factors (contiguous array, zero node pointers), which can help when you only query one extremum. When you need *both* `min` and `max`, arbitrary-key `O(log n)` deletion, or strict predecessor/successor queries, choose a balanced BST.

## Interview questions

**Q:** Why do you use a **Min-Heap** of size `k` instead of a **Max-Heap** to find the K-th Largest element in a stream?
**A:** Keeping a Min-Heap of size `k` holds the `k` largest elements seen so far with the *smallest* of those `k` elites sitting at the root (`heap[0]`). Every new element only needs an `O(1)` comparison against `heap[0]` (evicting the weakest if beaten), using just `O(k)` space on an unbounded stream—a max-heap exposes the largest member, so it cannot directly evict the smallest of the retained items.

**Q:** What happens if you iterate over `minHeap` directly (`for x in min_heap`)—is it sorted?
**A:** No. A binary heap only guarantees that every parent is `<=` its children (`heap[0]` is minimum), not that sibling subtrees are sorted relative to one another. Extracting sorted elements requires calling `heappop()` / `poll()` `n` times (`O(n log n)`).

**Q:** Why does `heapq.heapify(arr)` take `O(n)` time rather than `O(n log n)`?
**A:** `heapify` sifts nodes downward starting from `n // 2 - 1` up to `0`. Half the array are leaves (0 swaps), a quarter sift at most 1 level, an eighth at most 2 levels, and only the single root sifts `log n` levels. The geometric sum `sum(k / 2^(k + 1))` converges to a small constant per node, yielding `O(n)` total work.

**Q:** How do you avoid Python `TypeError` when pushing `(priority, obj)` tuples into `heapq` if `obj` (like a `ListNode`) cannot be compared with `<`?
**A:** Insert a monotonically increasing tie-breaking counter as the second tuple element: `(priority, seq_id, obj)`. Because every `seq_id` is distinct, Python never falls through to comparing `obj`.

**Q:** Compare **Quickselect** vs. a **Size-k Min-Heap** for Top-K Largest.
**A:** Iterative randomized Quickselect achieves `O(n)` expected time and `O(1)` extra space, making it a good candidate on an in-memory mutable array when `k` is large (`k ~ n/2`), though it has `O(n^2)` worst-case risk and requires the whole array upfront. A Size-k Min-Heap runs in deterministic `O(n log k)` worst-case time, needs only `O(k)` memory, works cleanly on streaming inputs without mutating them, and shines when `k << n`.

## Practice

- [Heap Basics](/dsa/heaps/basics) — see how sift-up and sift-down maintain array heap invariants under the hood.
- [Priority Queue Patterns](/dsa/heaps/priority-queue-problems) — practice Top-K, K-Way Merge, and Two-Heap Median problems.
- [Queue Foundations](/dsa/stack-queue/queue) — contrast FIFO scheduling against priority-based ordering.
- [Dijkstra's Algorithm](/dsa/graphs/dijkstra-shortest-path) — apply min-heaps with lazy deletion to weighted shortest paths.

## Key takeaways

- Binary heaps deliver `O(1)` top-element peek and `O(log n)` push/pop using a flat contiguous array (`2i+1`, `2i+2`).
- Use a **Min-Heap** of size `k` for K Largest (`O(n log k)` time, `O(k)` space) and a **Max-Heap** of size `k` for K Smallest.
- Avoid `a - b` overflow in Java comparators (use `Integer.compare`), and break tuple ties in Python `heapq` with a counter so uncomparable objects never crash.
- Pair lazy deletion with `O(log n)` heap pushes for updates, or use Two Heaps (Max-Heap + Min-Heap) for `O(1)` streaming medians.
