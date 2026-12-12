---
title: "Quick Sort"
description: "Learn three-way quicksort, trace duplicate pivots, and bound stack use even when partitions are badly unbalanced."
difficulty: intermediate
---

Quicksort orders an array by grouping values around a chosen value called the pivot, then sorting the smaller and larger groups independently. Interviewers use it to see whether you can explain exactly where each group ends and why every step makes progress.

## In plain English

Ask a class to line up by height. Choose one student's height as a reference. Send shorter students left, keep students of that height together in the middle, and send taller students right.

The middle group can stay put forever. Nobody on the left will ever need to cross it, and the same goes for the right. Repeat the exercise separately with each outer group until each remaining group fits in a single spot.

Imagine everyone happens to be the same height. You finish in one round. This is the reason to give equal values a group of their own.

## How it works

A **partition** rearranges a range into groups with known relationships to the pivot. It makes no promise about order inside the outer groups. We use a **half-open range** `[lo, hi)` that includes lo and ends just before hi. Save a randomly chosen element's value in p before moving anything.

Three indices divide the range into four regions. The following **invariant**, or rule maintained throughout the loop, tells you how to interpret each position.

```text
lo           lt          i              gt           hi
| smaller    | equal     | unexamined   | greater    |
```

Initially `lt = i = lo` and `gt = hi`. Only the unexamined region has any entries. Inspect the value at i.

- **Smaller than p.** Swap it with the first equal value at lt, or with itself if the equal region is empty. Advance both lt and i. Any displaced equal value joins the end of the equal group.
- **Equal to p.** Advance i. The equal region grows by one.
- **Greater than p.** Decrease gt and exchange the inspected value with the entry there. Keep i still because the incoming value hasn't been classified.

Each step decreases `gt - i` by exactly one. At zero, the middle group `[lt, gt)` is final. It contains at least one value because p came from this range. Sorting `[lo, lt)` and `[gt, hi)` therefore means solving strictly smaller problems. Once those are sorted the whole range is sorted, with no merging required.

### How to spot it

- “Rearrange the original array with little extra storage.” Partitioning needs only indices and a pivot value.
- “There are many repeated keys.” Three groups can finish every copy of a key together.
- “Find the value at a given sorted position.” Partitioning can discard a whole side without sorting it.
- “Separate three categories in one scan.” A known middle category lets you use the partition directly.

## Worked example

Sort `[4, 2, 4, 1, 3]`. Suppose the first random choice gives p equal to 3. Here are the indices after each decision. The boundary gt is the first position known to contain a larger value, or the exclusive end.

| Inspected | Action | lt | i | gt | Array |
| --- | --- | --- | --- | --- | --- |
| Start | Save 3 | 0 | 0 | 5 | 4, 2, 4, 1, 3 |
| 4 | Swap with index 4 | 0 | 0 | 4 | 3, 2, 4, 1, 4 |
| 3 | Extend equal group | 0 | 1 | 4 | 3, 2, 4, 1, 4 |
| 2 | Swap with index 0 | 1 | 2 | 4 | 2, 3, 4, 1, 4 |
| 4 | Swap with index 3 | 1 | 2 | 3 | 2, 3, 1, 4, 4 |
| 1 | Swap with index 1 | 2 | 3 | 3 | 2, 1, 3, 4, 4 |

The middle contains just 3. The right group `[4, 4]` takes two equality checks and finishes. Choosing 2 on the left moves 1 before it, leaving `[1, 2, 3, 4, 4]`. Different pivot choices change the intermediate arrays while preserving the final integer sequence.

> [!WARNING]
> At the second 4, advancing i after the exchange would skip 1. The loop would end with 1 incorrectly classified as equal to 3.

## Code

Brute-force selection finds each maximum with another scan in O(n²) time and constant extra space. Quicksort instead uses one scan to divide a whole range. Both versions below use **recursion**, calling a function on a smaller range, only for the smaller outer group. A loop handles the larger one.

### Python

```python
from random import randrange


def selection(a):
    for end in range(len(a) - 1, 0, -1):
        best = 0
        for i in range(1, end + 1):
            if a[i] > a[best]:
                best = i
        a[best], a[end] = a[end], a[best]


def quickSort(a):
    def sort(lo, hi):
        while hi - lo > 1:
            p = a[randrange(lo, hi)]
            lt, i, gt = lo, lo, hi
            while i < gt:
                if a[i] < p:
                    a[lt], a[i] = a[i], a[lt]
                    lt += 1
                    i += 1
                elif a[i] > p:
                    gt -= 1
                    a[i], a[gt] = a[gt], a[i]
                else:
                    i += 1
            if lt - lo < hi - gt:
                sort(lo, lt)
                lo = gt
            else:
                sort(gt, hi)
                hi = lt

    sort(0, len(a))


if __name__ == "__main__":
    for sort in (selection, quickSort):
        values = [4, 2, 4, 1, 3]
        sort(values)
        print(values)
    # [1, 2, 3, 4, 4]
    # [1, 2, 3, 4, 4]
```

### Java

```java
import java.util.Arrays;
import java.util.concurrent.ThreadLocalRandom;

public class Main {
    static void swap(int[] a, int i, int j) {
        int t = a[i];
        a[i] = a[j];
        a[j] = t;
    }

    static void selection(int[] a) {
        for (int end = a.length - 1; end > 0; end--) {
            int best = 0;
            for (int i = 1; i <= end; i++)
                if (a[i] > a[best]) best = i;
            swap(a, best, end);
        }
    }

    static void quickSort(int[] a) {
        sort(a, 0, a.length);
    }

    static void sort(int[] a, int lo, int hi) {
        while (hi - lo > 1) {
            int p = a[ThreadLocalRandom.current().nextInt(lo, hi)];
            int lt = lo, i = lo, gt = hi;
            while (i < gt) {
                if (a[i] < p) swap(a, lt++, i++);
                else if (a[i] > p) swap(a, i, --gt);
                else i++;
            }
            if (lt - lo < hi - gt) {
                sort(a, lo, lt);
                lo = gt;
            } else {
                sort(a, gt, hi);
                hi = lt;
            }
        }
    }

    public static void main(String[] args) {
        int[] a = {4, 2, 4, 1, 3};
        int[] b = a.clone();
        selection(a);
        quickSort(b);
        System.out.println(Arrays.toString(a)); // [1, 2, 3, 4, 4]
        System.out.println(Arrays.toString(b)); // [1, 2, 3, 4, 4]
    }
}
```

The comparison `lt - lo < hi - gt` compares lengths. After the smaller group returns, changing just one endpoint turns the next loop iteration into the larger group's sort. The pivot is a saved value, so moving its original entry cannot change later comparisons.

## Complexity

| Method | Expected time | Worst time | Extra space including calls |
| --- | --- | --- | --- |
| Selection | O(n²) | O(n²) | O(1) |
| Random three-way quicksort here | O(n log n) | O(n²) | O(log n) |
| Three-way quicksort on equal keys | O(n) | O(n) | O(1) |

For n elements a partition classifies n positions. Balanced groups halve the remaining size along a path, giving logarithmically many levels with at most linear work per level. Repeated extreme pivots on distinct keys give `n + (n - 1) + ... + 2 = n(n + 1)/2 - 1` classifications. Selection always makes `n(n - 1)/2` comparisons.

The **call stack** stores unfinished function calls. Every nested call gets at most half the current range because we recurse on the smaller group. This bounds stack depth even on the quadratic path. Recursing directly on both groups could take linear stack space.

## Common mistakes

- Reading the pivot from a moving array slot changes the grouping rule. Copy the value first.
- Including the equal region in a recursive call can repeat the whole input. Exclude both boundaries correctly.
- Advancing after sending an item right skips an unknown value. Inspect that position again.
- Claiming random choices guarantee balanced splits overlooks unlucky sequences. State an expected bound.
- Assuming equal records keep arrival order ignores long-distance swaps. Choose stable merging when ties matter.

## Go deeper

### Why random pivots help

For distinct keys, choosing uniformly from the current range gives at least a half chance of a pivot leaving neither side larger than three quarters of the range, allowing integer rounding. Follow one element. Each such useful partition either finishes the element or reduces its remaining range by a constant factor. After O(log n) useful partitions its range has size at most one.

With fresh uniform choices, each useful step takes at most two trials in expectation because `1 + 1/2 + 1/4 + ... = 2`. Summing expected participation over n elements gives O(n log n) expected work. Repeated keys can only shrink the strict sides for a given chosen rank. A deterministic median of the first, middle, and last values may improve some inputs but lacks this random-choice argument.

### Partition contracts differ

A common Hoare partition scans inward from both ends and returns a boundary j separating two ranges. With inclusive endpoints its recursive calls can be `[lo, j]` and `[j + 1, hi]`. The pivot may be anywhere consistent with that split. A common Lomuto partition moves a pivot to its final index and excludes that index from both calls. Mixing these contracts can skip an unsorted position or repeat a range forever.

### Variations

- **Quickselect** follows only the group containing the requested rank.
- **Introsort** switches to heap sort when partition depth exceeds a logarithmic budget.
- **Dutch national flag** partitions three known colors once with the middle color as pivot.
- **Hybrid quicksort** handles short ranges with insertion sort to reduce partition overhead.

## Interview questions

**Q: Is a sorted array always a bad input?**

No. Pivot policy matters. Taking the first value with a partition that repeatedly leaves an ordered remainder can be disastrous.

**Q: Why does the equal group need no further work?**

Its values compare equally and both outer groups lie strictly on their proper sides.

**Q: Can a partition swap a value with itself?**

Yes. This happens when the smaller group grows before any equal value has appeared.

**Q: Does a logarithmic stack guarantee fast execution?**

No. A long sequence of very unequal splits can run in a loop with little stack use and quadratic work.

**Q: How would you enforce a worst-case time bound?**

Track partition depth, including iterations on the larger side. Switch to heap sort when the budget expires.

**Q: How would you test a randomized sort?**

Check that the result is ordered and retains every input frequency. Record pivot choices to replay a failure.

## Practice

- [Heap sort](/dsa/sorting/heap-sort) supplies a fallback with predictable worst-case time.
- [Merge sort](/dsa/sorting/merge-sort) explains how stable sorting handles equal records.
- [Debug a partition](/debug) by tracing a large value swapped with a small one.

## Key takeaways

- Name all four regions before writing the loop.
- Shrink the unknown region once per classification.
- Skip the entire equal group after partitioning.
- Random pivots improve expected time. Smaller-side recursion bounds stack use.
