---
title: "Queue"
description: "Master First-In, First-Out (FIFO) queues, circular ring buffers, and O(1) amortized sliding-time rate limiting."
difficulty: beginner
---

A **queue** is a linear collection obeying the **First-In, First-Out (FIFO)** rule: elements enter exclusively at the **rear (tail)** and leave exclusively from the **front (head)**. Queues govern breadth-first graph traversal, task scheduling, streaming buffers, and time-window rate limiters—yet naive array implementations trap beginners into hidden `O(n)` front-removal penalties.

## In plain English

Think of a single-file line at an airport security checkpoint. Whoever arrived in line first gets screened and walks through first (**dequeue**); every newly arriving traveler joins the very back of the line (**enqueue**).

If everyone had to stand on fixed painted tiles and shuffle one tile forward each time the front person left, one departure from a 1,000-person line would force the other 999 travelers to step forward. Smart queues avoid that shuffling completely by simply moving a "Line Starts Here" sign forward—or linking people hand-to-shoulder.

## How it works

A proper queue supports all core operations in **`O(1)` time** (or `O(1)` amortized when resizing):

- **`enqueue(x)`** (`append` / `offer`): Add `x` to the back (`tail`) of the queue.
- **`dequeue()`** (`popleft` / `poll`): Remove and return the item at the front (`head`).
- **`peek()`** (`q[0]` / `peek`): Inspect the front item without removing it.
- **`is_empty()` / `size()`**: Check remaining count in `O(1)`.

```text
Dequeue (front)                                   Enqueue (rear)
  <--- [ 100 ] <--- [ 3001 ] <--- [ 3002 ] <--------  6500
        head                         tail
```

Why does `list.pop(0)` in Python (or `ArrayList.remove(0)` / `array.shift()` in JS) break `O(1)`? Because removing index `0` from a contiguous array shifts all `n - 1` remaining items left (`O(n)` per dequeue -> `O(n^2)` across `n` items!). Two clean structures achieve amortized `O(1)` FIFO behavior:

1. **Double-ended queue / linked blocks (`collections.deque` in Python):** Internally a doubly linked list of fixed-size contiguous blocks (`64` pointers per block), giving `O(1)` `append()` and `popleft()` with low allocation overhead.
2. **Circular array / Ring Buffer (`ArrayDeque` in Java):** Uses a contiguous array with wrapping `head` and `tail` indices modulo capacity (`(idx + 1) % cap`, or `idx + 1 & (cap - 1)` when `cap` is a power of two)—delivering `O(1)` amortized enqueue/dequeue plus superior CPU cache locality!

| Implementation | Enqueue (back) | Dequeue (front) | Cache Locality | Extra Notes |
| :--- | :--- | :--- | :--- | :--- |
| Python `list` (`append` + `pop(0)`) | `O(1)` amortized | **`O(n)`** | High | Never use `pop(0)` for queues |
| Python `collections.deque` | `O(1)` | `O(1)` | Medium (block array) | Standard Python interview queue |
| Java `ArrayDeque` | `O(1)` amortized | `O(1)` | High (ring buffer) | Faster than `LinkedList`, rejects `null` |
| Singly Linked List w/ `head` + `tail` | `O(1)` | `O(1)` | Low (pointer hops) | Supports strict `O(1)` worst-case per op |

> [!WARNING]
> Avoid `queue.Queue` in Python algorithms unless building multi-threaded producer-consumer pipelines; it wraps a `deque` in heavy mutex locks. For single-threaded interviews and BFS, always import `from collections import deque`.

### How to spot it

Look for a queue whenever a prompt specifies or implies:

- **"Breadth-First Search (BFS), level-order traversal, or shortest path in an unweighted grid/graph"**: Queues explore nodes strictly layer by layer (`distance = 0, 1, 2, ...`).
- **"Sliding time window or recent events within last `T` milliseconds"**: Enqueue timestamps in non-decreasing order and `popleft` expired ones older than `t - T`.
- **"First-come, first-served scheduling, printer spooler, or round-robin simulation"**: Re-enqueue unfinished tasks to the rear after processing one slice.
- **"Design a bounded circular buffer"**: Track `(head, count, capacity)` over a fixed-size array using `(head + count) % capacity` for the next write index.

## Worked example

Consider **Number of Recent Calls**: implement `RecentCounter` where `ping(t)` records a request at strictly increasing timestamp `t` (in milliseconds) and returns the number of requests received in the inclusive window `[t - 3000, t]`.

Enqueue each new `t` at the rear, then `popleft` from the front while `q[0] < t - 3000`. Because timestamps arrive in non-decreasing order, expired entries can never become valid again for any future `t' > t`.

Let's trace `pings = [1, 100, 3001, 3002, 6500]`:

| Call | Valid range `[t-3000, t]` | Enqueue `t` | Popped expired (`< t-3000`) | Queue state (`front -> rear`) | Returned count |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ping(1)` | `[-2999, 1]` | `1` | None | `[1]` | `1` |
| `ping(100)` | `[-2900, 100]` | `100` | None | `[1, 100]` | `2` |
| `ping(3001)` | `[1, 3001]` | `3001` | None (`1 >= 1`) | `[1, 100, 3001]` | `3` |
| `ping(3002)` | `[2, 3002]` | `3002` | `1` (`1 < 2`) | `[100, 3001, 3002]` | `3` |
| `ping(6500)` | `[3500, 6500]` | `6500` | `100, 3001, 3002` | `[6500]` | `1` |

Across `n` calls to `ping`, each timestamp enters the queue once and leaves at most once—averaging `O(1)` time per call while keeping memory bounded to only the active 3-second window!

## Code

### Brute force (`O(W)` amortized per `ping`, `O(nW)` total, `O(n)` space)

Store every timestamp and scan backward to the first expired entry. Let `W` be the largest number of active requests at any point. Each scan checks at most `W + 1` entries. With strictly increasing integer milliseconds, `W <= 3001`, so even this scan is linear overall for a fixed window. With an unrestricted window, `W` can reach `n` and total time can be quadratic.

```python
class RecentCounterBrute:
    def __init__(self) -> None:
        self.history: list[int] = []

    def ping(self, t: int) -> int:
        self.history.append(t)
        cutoff = t - 3000
        count = 0
        for i in range(len(self.history) - 1, -1, -1):
            if self.history[i] >= cutoff:
                count += 1
            else:
                break
        return count


if __name__ == "__main__":
    rc = RecentCounterBrute()
    print([rc.ping(t) for t in [1, 100, 3001, 3002, 6500]])  # [1, 2, 3, 3, 1]
```

### Optimal (`O(1)` amortized per `ping` / `O(n)` total, `O(W)` space)

Maintain a true `O(1)` FIFO queue (`deque` / `ArrayDeque`) holding only active timestamps within `[t - 3000, t]`. Note `W <= 3001` when `t` increments by integer milliseconds—meaning memory stays strictly bounded by the window width rather than growing over days!

```python
from collections import deque


class RecentCounter:
    def __init__(self) -> None:
        self.window: deque[int] = deque()

    def ping(self, t: int) -> int:
        self.window.append(t)
        cutoff = t - 3000
        while self.window[0] < cutoff:
            self.window.popleft()
        return len(self.window)


if __name__ == "__main__":
    rc = RecentCounter()
    print([rc.ping(t) for t in [1, 100, 3001, 3002, 6500]])  # [1, 2, 3, 3, 1]
```

```java
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

public class Main {
    static class RecentCounter {
        private final Deque<Integer> window = new ArrayDeque<>();

        public int ping(int t) {
            window.offerLast(t);
            long cutoff = (long) t - 3000;
            while (!window.isEmpty() && window.peekFirst() < cutoff) {
                window.pollFirst();
            }
            return window.size();
        }
    }

    public static void main(String[] args) {
        RecentCounter rc = new RecentCounter();
        int[] pings = {1, 100, 3001, 3002, 6500};
        List<Integer> out = new ArrayList<>();
        for (int t : pings) {
            out.add(rc.ping(t));
        }
        System.out.println(out); // [1, 2, 3, 3, 1]
    }
}
```

The queue retains `t` itself because `t >= cutoff`. Java widens the subtraction to `long` to avoid underflow.

### Variations

- **Design Circular Queue (`MyCircularQueue`)**: Maintain fixed array `data[k]`, `head = 0`, `size = 0`, computing `tail = (head + size - 1) % k` and `next_write = (head + size) % k` in `O(1)` worst-case time with zero heap allocations per push.
- **Implement Queue using Two Stacks**: Push onto `in_stack`; pop from `out_stack`, pouring all items from `in_stack` to `out_stack` only when `out_stack` is empty (`O(1)` amortized per op).
- **Moving Average from Data Stream**: Maintain a fixed-capacity queue of at most `size` elements plus a running `window_sum`, subtracting the evicted `popleft()` value in `O(1)`.
- **BFS / Multi-Source Shortest Path**: Seed the queue with all starting coordinates `(r, c)`, mark visited **upon enqueuing** (not upon dequeuing!), and expand level by level using `level_size = len(q)`.

## Complexity

| Approach | Time per `ping` | Total Time (`n` pings) | Space Complexity | Why |
| :--- | :--- | :--- | :--- | :--- |
| Brute force (scan history) | `O(W)` amortized | `O(nW)` | `O(n)` | Scans the active suffix each call, with amortized constant-time append |
| Optimal (FIFO queue) | `O(1)` amortized | `O(n)` | `O(W)` (`<= 3001` for ms steps) | Each timestamp is enqueued once and dequeued at most once |

Evicting expired entries from the front in `O(1)` keeps only the active window in memory and avoids rescanning past requests.

## Common mistakes

- **Using `list.pop(0)` in Python (or `array.shift()` in JS) for a queue:** Each front removal shifts every remaining item left in `O(n)` time, silently degrading BFS or streaming queues into `O(n^2)`. Always use `collections.deque` (`popleft()`) or a circular index ring buffer.
- **Marking BFS nodes visited on *dequeue* instead of *enqueue*:** When multiple neighbors point to the same unvisited node `v`, deferring `visited.add(v)` until `v` leaves the queue allows `v` to be pushed many times, blowing up queue size and time complexity.
- **Building a circular buffer with `head == tail` ambiguity without tracking `size`:** If `head` and `tail` wrap around modulo `k`, `head == tail` happens both when the buffer is completely **empty** and completely **full** unless you either leave 1 sentinel slot unused or store an explicit `count` (`size`) integer.
- **Passing `null` into Java `ArrayDeque`:** `ArrayDeque` throws `NullPointerException` if you offer `null`; use a sentinel or `LinkedList` only if `null` elements must be stored (rare in algorithms).
- **Forgetting `level_size = len(q)` before iterating a BFS layer:** Rechecking `len(q)` in a `while` condition while appending children mixes consecutive distance levels together.

## Go deeper

Queues are workhorses of operating systems, distributed backends, and high-frequency systems engineering:

- **Lock-free Single-Producer Single-Consumer (SPSC) Ring Buffers:** In an SPSC queue, the producer updates the tail and reads the head to detect available space. The consumer updates the head and reads the tail to detect available data. Release stores and acquire loads can publish these changes safely. For a power-of-two capacity, `idx & (capacity - 1)` wraps indices.
- **Why `ArrayDeque` crushes `LinkedList` in Java:** `LinkedList` allocates a node per item. `ArrayDeque` uses a circular array of references, often reducing allocation and improving locality.
- **Sliding Window Log vs. Token Bucket / Fixed Window in real Rate Limiters:** `RecentCounter` counts requests in a sliding window. To enforce a limit, expire old entries and reject requests at the limit before recording accepted requests. For bounded state, services switch to **Token Bucket** (`O(1)` memory: just `(tokens, last_refill_ts)`) or **Sliding Window Counter** (weighted interpolation between two fixed buckets).
- **Two-Stack Queue amortization:** Reversing `in_stack` into `out_stack` can take `O(n)` on a single `pop`, yet every element moves `in -> out` at most once across its entire lifetime (at most four stack operations per element, counting both sides of the transfer), yielding `O(1)` amortized cost—though notice real-time hard-latency systems avoid two-stack queues because that single `O(n)` transfer creates a tail-latency spike!

## Interview questions

**Q:** Why is `list.pop(0)` in Python `O(n)` while `deque.popleft()` is `O(1)`?
**A:** Python `list` is backed by a contiguous array of object pointers, so deleting index `0` shifts every remaining pointer one position left (`O(n)`). `collections.deque` uses a doubly linked list of fixed-size memory blocks and simply advances its front block/offset pointer (`O(1)`).

**Q:** In BFS on a graph or grid, why must you add a node to `visited` *when pushing onto the queue* rather than when popping?
**A:** If you delay marking `v` as visited until popping it, multiple parents on the current frontier will discover `v` and enqueue duplicate copies of `v` before the first copy ever pops—increasing queue space. If duplicate entries are expanded again, the extra work can grow exponentially.

**Q:** How does a fixed-capacity circular array tell "empty" apart from "full" when `head == tail`?
**A:** Track an explicit integer `count` (`empty` when `count == 0`, `full` when `count == capacity`), so `tail` position is derived as `(head + count) % capacity`. Alternatively, allocate `capacity + 1` slots and never fill the final slot (`full` when `(tail + 1) % (cap + 1) == head`).

**Q:** Why is a Queue built from Two Stacks `O(1)` *amortized* rather than `O(1)` *worst-case*, and when does that matter?
**A:** Enqueuing `n` items followed by one `dequeue` forces all `n` items to transfer from `in_stack` to `out_stack` in one `O(n)` burst. That averages out to `O(1)` across all operations, yet violates strict real-time latency bounds where a circular array or linked-list queue keeps every single call `O(1)` worst-case.

**Q:** How would you implement a `Stack` using only FIFO `Queue` operations?
**A:** Either make `push` `O(n)` (enqueue `x`, then rotate all `size - 1` earlier elements from front to back so `x` sits at the front for `O(1)` `pop`/`top`), or maintain two queues rotating during `pop`.

## Practice

- [Stack Foundations](/dsa/stack-queue/stack) — compare LIFO stacks with FIFO queues.
- [Priority Queue Intro](/dsa/stack-queue/priority-queue) — serve elements by priority rank rather than arrival time.
- [Graph BFS & DFS](/dsa/graphs/bfs-dfs) — put queues to work on shortest paths and level-order traversal.
- [Pattern Trainer](/patterns) — spot BFS queue cues vs. DFS stack cues.

## Key takeaways

- Queues process items in strict FIFO order; always use `collections.deque` in Python or `ArrayDeque` in Java—never `list.pop(0)`.
- Circular ring buffers achieve `O(1)` worst-case enqueue/dequeue inside fixed contiguous arrays using modulo arithmetic and an explicit `size` counter.
- In BFS, mark nodes visited before enqueuing them so duplicates never flood the queue.
- Bounded time-window queues power sliding-log rate limiters and sliding-stream aggregators in `O(1)` amortized time per event.
