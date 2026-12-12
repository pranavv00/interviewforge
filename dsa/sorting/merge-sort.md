---
title: "Merge Sort"
description: "Trace a stable merge, prove the running time, and see how the same two-pointer technique sorts data larger than memory."
difficulty: intermediate
---

Merge sort divides an array into smaller ranges, sorts each range, and combines them in order. Interviewers care about the step where two sorted inputs become one because it also solves problems involving logs, linked lists, and counting pairs.

## In plain English

Imagine sorting a giant pile of socks by size. Give half to a friend and keep half. Keep dividing until each person has a single sock, which is already in order.

Now pair up. Each person lays out their socks smallest first. Look at just the sock at the front of each line. Take the smaller one and put it at the end of a new line. Nothing hidden behind either front can be smaller than the one you chose.

If the fronts match, take the one from the earlier pile. With that little rule, socks of the same size come out in the order they went in. Once either line empties, move the other line across intact.

## How it works

This is **divide and conquer**, a strategy that solves smaller pieces independently and combines their answers. **Recursion** means a function calls itself on those smaller pieces. Each call promises to sort a range `[lo, hi)`, including index lo and excluding hi, without disturbing anything outside it.

- **Base case.** A range of length zero or one is sorted. Return immediately.
- **Divide.** Compute `mid = lo + floor((hi - lo)/2)`. The ranges `[lo, mid)` and `[mid, hi)` cover every position exactly once.
- **Conquer.** Sort the left range, then the right. Both lengths are smaller, so the process reaches the base case.
- **Merge.** Write the smaller available front to a scratch array, a temporary place to hold results. Copy the completed range back.

Use two **pointers**, here just indices i and j marking the first unread element in each half. The merge **invariant** is that before writing position k, the scratch range `[lo, k)` contains the smallest `k - lo` items in their correct final order. Initially that range is empty. Choosing the smaller front extends it by one because both remaining ranges are sorted. Advancing exactly one pointer consumes exactly one item. At hi the promise covers the entire range.

A **stable** sort preserves arrival order among equal keys, the values used for comparisons. Within each half the pointers only move forward. Across halves the entire left range originally preceded the right, so taking the left on equality preserves that order too.

### How to spot it

- “Combine two lists already sorted by timestamp.” Use the merge step alone.
- “Sort records while preserving the order of ties.” Keep the left-first rule throughout.
- “Count pairs out of order across an array.” A right-side win can expose many pairs at once.
- “Sort a file larger than memory.” Merge a sequence of smaller sorted files.

## Worked example

Sort `[4, 2, 4, 1, 3]`. Mark the first 4 as A and the second as B to track ties. For five items the first split is at `floor(5/2) = 2`.

```text
             [4A, 2, 4B, 1, 3]
              /             \
          [4A, 2]        [4B, 1, 3]
          /    \          /       \
        [4A]   [2]      [4B]     [1, 3]
                                 /    \
                               [1]    [3]
```

The first merge produces `[2, 4A]`. The pair 1 and 3 merges into `[1, 3]`, then merging with 4B gives `[1, 3, 4B]`. The final merge reads from `[2, 4A, 1, 3, 4B]`. Indices below are shown **after** each write.

| Write | Decision | i | j | Scratch so far |
| --- | --- | --- | --- | --- |
| Start | Compare positions 0 and 2 | 0 | 2 | Empty |
| 0 | 1 beats 2 | 0 | 3 | 1 |
| 1 | 2 beats 3 | 1 | 3 | 1, 2 |
| 2 | 3 beats 4A | 1 | 4 | 1, 2, 3 |
| 3 | 4A wins the tie | 2 | 4 | 1, 2, 3, 4A |
| 4 | Left exhausted | 2 | 5 | 1, 2, 3, 4A, 4B |

> [!TIP]
> At the last write, i still names a valid array position. It belongs to the other half. Test the end of the left range against mid.

## Code

Brute-force selection scans repeatedly for the largest remaining item in O(n²) time and O(1) extra space. The problem here asks for ascending integers. Merge sort additionally guarantees stable ordering if comparisons use a record key. Both drivers print each method's result separately.

### Python

```python
def selection(a):
    for end in range(len(a) - 1, 0, -1):
        best = 0
        for i in range(1, end + 1):
            if a[i] > a[best]:
                best = i
        a[best], a[end] = a[end], a[best]


def mergeSort(a):
    buf = [0] * len(a)

    def sort(lo, hi):
        if hi - lo <= 1:
            return
        mid = (lo + hi) // 2
        sort(lo, mid)
        sort(mid, hi)
        i, j = lo, mid
        for k in range(lo, hi):
            if j == hi or (i < mid and a[i] <= a[j]):
                buf[k] = a[i]
                i += 1
            else:
                buf[k] = a[j]
                j += 1
        for k in range(lo, hi):
            a[k] = buf[k]

    sort(0, len(a))


if __name__ == "__main__":
    for sort in (selection, mergeSort):
        values = [4, 2, 4, 1, 3]
        sort(values)
        print(values)
    # [1, 2, 3, 4, 4]
    # [1, 2, 3, 4, 4]
```

### Java

```java
import java.util.Arrays;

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

    static void mergeSort(int[] a) {
        sort(a, new int[a.length], 0, a.length);
    }

    static void sort(int[] a, int[] buf, int lo, int hi) {
        if (hi - lo <= 1) return;
        int mid = lo + (hi - lo) / 2;
        sort(a, buf, lo, mid);
        sort(a, buf, mid, hi);
        int i = lo, j = mid;
        for (int k = lo; k < hi; k++) {
            if (j == hi || (i < mid && a[i] <= a[j]))
                buf[k] = a[i++];
            else
                buf[k] = a[j++];
        }
        System.arraycopy(buf, lo, a, lo, hi - lo);
    }

    public static void main(String[] args) {
        int[] a = {4, 2, 4, 1, 3};
        int[] b = a.clone();
        selection(a);
        mergeSort(b);
        System.out.println(Arrays.toString(a)); // [1, 2, 3, 4, 4]
        System.out.println(Arrays.toString(b)); // [1, 2, 3, 4, 4]
    }
}
```

Try merging two singletons, both equal to four. The first write takes the left four. Now i equals mid, so the left side is exhausted. The next write takes the right four without reading the left again. Changing just the comparison from `<=` to `<` would reverse the labeled pair, even though both drivers would still print the same numbers.

The first condition handles an empty right side. Otherwise we may choose the left only if it still has data and wins the comparison. Both languages skip unnecessary tests, preventing reads past the end. The copy back happens after all input for that merge has been read, so no unread value gets overwritten.

## Complexity

| Approach | Worst time | Extra space |
| --- | --- | --- |
| Selection baseline | O(n²) | O(1) |
| Merge two sorted halves | O(n) | O(n) |
| Full merge sort | O(n log n) | O(n) |

Selection examines `1 + ... + (n - 1) = n(n - 1)/2` pairs of candidates. Merge sort halves the largest remaining length, rounding up, so it takes at most `ceil(log2 n)` splits along a path for positive n. Each level merges disjoint ranges totaling at most n elements. Every element in a merge is written and copied back once. This implementation performs those passes even on sorted data.

One array of length n serves every call. The O(log n) pending calls on the **stack**, the memory for unfinished functions, fit within the overall linear space bound.

## Common mistakes

- Using a strict less-than test for the left side sends equal right items first. Include equality.
- Stopping only at length one leaves an empty range splitting forever. Accept zero too.
- Writing directly over the original fronts destroys unread values. Use temporary storage until the merge finishes.
- Advancing both pointers on a tie drops a duplicate. Consume one item per output position.
- Removing the first element of an array repeatedly shifts the remaining elements. Advance an index instead.

## Go deeper

### Counting many inversions at once

An inversion is a pair of positions where the earlier value exceeds the later one. When the right front wins strictly, every remaining left item exceeds it. Add `mid - i` to a counter. The trace adds two for 1 and one for 3 at the final merge. The earlier merges contribute one for `[4A, 2]` and two for 4B against 1 and 3. That gives `2 + 1 + 1 + 2 = 6`. Each pair separates at exactly one split, preventing double counting. Use a wide counter because the maximum grows quadratically.

### Moving data efficiently

For external sorting, read memory-sized chunks and write each sorted chunk as a **run**, a sequence already in order. Keep a small input buffer per run and one output buffer. A min-heap selects the smallest current front. More simultaneous runs reduce the number of full passes, but leave less buffer space per run. With ties, compare run order as a secondary key when runs cover consecutive original ranges.

### Variations

- **Bottom-up merge sort** merges widths one, two, four and onward by doubling, avoiding recursion.
- **Linked list merge sort** reconnects existing nodes and can avoid an array-sized buffer.
- **Adaptive merging** skips a merge when the largest left key already fits before the smallest right key.

## Interview questions

**Q: Why can we ignore everything behind the two fronts?**

Each front is the minimum of its remaining range, so a global minimum is available there.

**Q: What happens to an odd extra item?**

The right range receives it with this midpoint rule. Both ranges still shrink.

**Q: Can a merge use fewer than n comparisons?**

Yes. Each comparison consumes an item and the final item needs no comparison, giving at most n minus one for positive n.

**Q: Why use one scratch array?**

Calls operate on separate ranges or finish before their parent writes. Reuse reduces repeated allocations.

**Q: When might quicksort be preferable?**

When temporary array storage is limited and ties may change order, partitioning in place is attractive.

**Q: How can parallel merges share storage safely?**

Assign disjoint output ranges to independent child calls and wait for both before merging their results.

## Practice

- [Basic sorting](/dsa/sorting/bubble-selection-insertion-sort) compares stable insertion with selection.
- [Priority queue problems](/dsa/heaps/priority-queue-problems) extends merging to multiple inputs.
- [Practice explaining a merge](/mock) with one empty side.

## Key takeaways

- Split into disjoint ranges that shrink to zero or one item.
- Read two sorted fronts and choose the left on ties.
- Reuse a temporary array across all recursion levels.
- Count cross-range inversions when the right front wins strictly.
