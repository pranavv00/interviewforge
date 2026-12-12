---
title: "Priority Queue Problems"
description: "Find the kth largest value in a stream, merge sorted sequences, and maintain a running median by choosing what the heap root represents."
difficulty: intermediate
---

A priority queue keeps the next item you need within easy reach as the available items change. Interviewers ask about rankings, merging, and medians because the hard part is deciding which items to retain and which one should be easiest to remove.

## In plain English

Imagine a leaderboard with room for three scores. The first three scores fill the board. When a fourth score arrives, you need to know whether it beats the lowest displayed score. If so, erase that lowest score and write in the newcomer. Otherwise leave the board alone.

You can answer “What is third place worth?” without knowing which of the other two entries is first. All you need is the smallest score still on display. That explains the seemingly backward choice of using a structure that exposes the minimum to find a large value.

Now imagine merging several lines of people who already stand in ticket order. Only the person at the front of each line can be next. Again you keep a small group of candidates. This time the smallest candidate leaves because it won.

## How it works

A **heap** is a tree stored in an array with a priority rule between each parent and its children. In a **min-heap** a parent is no larger than either child, so the root holds a minimum. A **max-heap** reverses the comparison. A priority queue built on a heap can inspect its root in constant time and repair the tree after insertion or removal in logarithmic time.

### Keep the k largest occurrences

Given a sequence of n integers and a rank k between one and n, return the kth value in descending order. Equal values occupy separate positions. For example, the second largest in `[9, 9, 2]` is 9.

Maintain this **invariant**, a promise after every arrival. After seeing t values the min-heap contains the largest `min(t, k)` occurrences seen so far, with any choice among tied occurrences.

1. If the heap has fewer than k entries, insert the new value.
2. Otherwise inspect its minimum, the **threshold** for getting on the board.
3. Ignore a value at or below the threshold. Replace the minimum with any larger value.

Why is ignoring safe? At least k stored values already match or beat the newcomer. Why is replacement safe? All previously discarded values are at most the old threshold. After replacement, the retained values still beat or tie every discarded one. The threshold can only stay the same or rise once the board fills. This proves the invariant one arrival at a time.

### Choose the root by its job

| Problem | What to store | What the root tells you |
| --- | --- | --- |
| Largest k | Min-heap of winners | Weakest retained winner |
| Smallest k | Max-heap of winners | Largest retained value |
| Merge k sorted inputs | Min-heap of current fronts | Next item to emit |
| Median | Max-heap below and min-heap above | Values bordering the middle |

### How to spot it

- “Numbers arrive one at a time and cannot be reread” favors retaining only necessary candidates.
- “Return a rank after every update” suggests maintaining a boundary between groups.
- “Merge already ordered inputs” lets you expose one candidate per input.
- “Return all sorted values once” may be simpler with a full sort. Check whether a changing candidate set is really needed.

## Worked example

Find the third largest in `[5, 1, 5, 2, 9, 5, 7]`. The table displays heap contents in increasing order for readability. Only the minimum has a guaranteed position in the actual array.

| Arrival | Decision | Retained scores | Third largest |
| --- | --- | --- | --- |
| 5 | Fill first slot | 5 | Unavailable |
| 1 | Fill second slot | 1, 5 | Unavailable |
| 5 | Fill final slot | 1, 5, 5 | 1 |
| 2 | Replace 1 | 2, 5, 5 | 2 |
| 9 | Replace 2 | 5, 5, 9 | 5 |
| 5 | Tie, keep existing entries | 5, 5, 9 | 5 |
| 7 | Replace one 5 | 5, 7, 9 | 5 |

Check the answer by sorting all seven values descending. The order is `9, 7, 5, 5, 5, 2, 1`. The third entry is 5. Notice the last replacement changed the retained group without changing the threshold because another 5 remained.

> [!TIP]
> Ask whether ties occupy multiple ranks. For the kth distinct value, track which values are currently retained and skip repeats of those values. Once evicted, a value cannot beat the current threshold.

## Code

The brute-force baseline repeatedly removes the largest remaining value from a copy. It uses O(nk) time and O(n) extra space. The heap version reads each score once and holds at most k values. Both drivers use the same array, but the heap loop has no need to revisit an earlier index.

### Python

```python
from heapq import heappush, heapreplace


def brute(values, k):
    if not 1 <= k <= len(values):
        raise ValueError("invalid rank")
    a = list(values)
    for _ in range(k):
        answer = max(a)
        a.remove(answer)
    return answer


def kth(values, k):
    if not 1 <= k <= len(values):
        raise ValueError("invalid rank")
    heap = []
    for x in values:
        if len(heap) < k:
            heappush(heap, x)
        elif x > heap[0]:
            heapreplace(heap, x)
    return heap[0]


if __name__ == "__main__":
    scores = [5, 1, 5, 2, 9, 5, 7]
    print(brute(scores, 3))  # 5
    print(kth(scores, 3))    # 5
```

### Java

```java
import java.util.*;

public class Main {
    static int brute(int[] values, int k) {
        if (k < 1 || k > values.length) throw new IllegalArgumentException();
        List<Integer> a = new ArrayList<>();
        for (int x : values) a.add(x);
        int answer = 0;
        for (int i = 0; i < k; i++) {
            answer = Collections.max(a);
            a.remove(Integer.valueOf(answer));
        }
        return answer;
    }

    static int kth(int[] values, int k) {
        if (k < 1 || k > values.length) throw new IllegalArgumentException();
        PriorityQueue<Integer> heap = new PriorityQueue<>();
        for (int x : values) {
            if (heap.size() < k) heap.add(x);
            else if (x > heap.element()) {
                heap.remove();
                heap.add(x);
            }
        }
        return heap.element();
    }

    public static void main(String[] args) {
        int[] scores = {5, 1, 5, 2, 9, 5, 7};
        System.out.println(brute(scores, 3)); // 5
        System.out.println(kth(scores, 3)); // 5
    }
}
```

Python's `heapreplace` removes the minimum and inserts its replacement as one heap operation. It accepts a smaller replacement too, so the comparison before calling it matters. Java's queue defaults to the smallest integer first. Removing that entry before insertion keeps the size at most k.

## Complexity

| Method | Worst time | Extra space |
| --- | --- | --- |
| Repeated maximum scans | O(nk) | O(n) |
| Comparison merge sort on a copy | O(n log n) | O(n) |
| Bounded min-heap | O(n log(k + 1)) | O(k) |

The scans consider `n + (n - 1) + ... + (n - k + 1) = k(2n - k + 1)/2` entries. Removing from a list can add another linear shift per round. A heap holding k items has logarithmic height. There are n inspections and at most n updates. Writing `log(k + 1)` keeps the bound meaningful when k equals one, where a running maximum suffices.

## Common mistakes

- Keeping a max-heap of the largest k exposes the strongest entry, making eviction difficult. Expose the weakest winner.
- Reading the root before k entries arrive returns a rank that does not exist yet. Wait or report insufficient input.
- Removing duplicates changes occurrence ranks. Deduplicate only for a distinct-rank request.
- Returning the backing array as sorted output assumes siblings are ordered. Sort the retained entries if presentation order matters.
- Forgetting a source identifier during a merge leaves no way to advance the winning stream. Store the source with its value.

## Go deeper

### Merge multiple sorted streams

Insert the first value of each nonempty stream together with its stream index. Remove the smallest pair, emit its value, then request just the next value from that same stream. Every hidden value is at least its own stream's front, so the smallest exposed front is globally safe to emit.

For `[1, 8]`, `[2, 3]`, and `[4]`, removing 1 exposes 8. The next winner is 2, which exposes 3. The full output is `1, 2, 3, 4, 8`. With k streams and N emitted values, initialization and processing take O(k + N log(k + 1)) time using bottom-up construction and O(k) queue space. A source index also gives deterministic tie handling without comparing unrelated payload objects.

### Maintain a median

Keep the lower half in a max-heap and the upper half in a min-heap. Every lower value must be at most every upper value. Keep equal sizes or one extra item below. Insert by comparing with the lower maximum, treating an empty lower half as the first destination. Move one boundary item across if sizes violate the rule.

With odd count, the lower maximum is the median. With even count, average the two roots, widening integer operands before addition to avoid overflow. Each insertion takes O(log(n + 1)) time, reading the median takes O(1), and exact storage here grows to O(n). Deleting expired entries from a moving window needs additional bookkeeping because the outgoing value may be buried.

### Variations

- **Closest points** retain k smallest squared distances in a max-heap, using arithmetic wide enough for the sum.
- **Most frequent words** count occurrences before ranking and include the specified alphabetical tie rule.
- **Reorganize a string** hold the previously used character out of a frequency heap until a different character is chosen.
- **Jobs with cooldowns** separate currently eligible priorities from jobs waiting for their next permitted time.

## Interview questions

**Q: Why does a min-heap solve a largest-value problem?**

It exposes the smallest retained score, which determines whether a new score belongs.

**Q: What if k equals the input length?**

The requested value is the overall minimum. A single scan suffices when that fact is known.

**Q: How would you handle a stream of unknown length?**

Reject nonpositive k immediately and check the retained count when the stream ends before answering.

**Q: Can you combine results from separate workers?**

Yes. Any score omitted locally has at least k local scores equal or better. Merge the local winners using the same ranking policy.

**Q: Why do two heaps suffice for the median?**

Their size and ordering rules put the middle position or positions at the roots.

**Q: When might selection by partitioning be preferable?**

For one rank query on a mutable array, randomized quickselect can find the answer in expected linear time without maintaining future updates.

## Practice

- [Heap basics](/dsa/heaps/basics) traces the underlying repairs.
- [Merge sort](/dsa/sorting/merge-sort) starts with the two-input version of merging.
- [Practice pattern selection](/patterns) by naming the root before choosing a heap.

## Key takeaways

- Keep the weakest winner visible in a bounded ranking heap.
- For merging, advance only the stream whose front just left.
- For medians, maintain both order and size across the two heaps.
- Specify duplicate and tie behavior before coding.
