---
title: "Heap Sort"
description: "Build a max-heap in linear time, then move each maximum to its final position using constant extra space."
difficulty: intermediate
---

Heap sort keeps the largest remaining value at the front of an array and moves it to the back on each pass. Interviewers use it to test whether you can maintain an ordering rule while the part of the array governed by that rule shrinks.

## In plain English

Imagine a king-of-the-hill contest. Each player outranks or ties the players immediately below them. Following any path toward the summit can only increase your score or leave it unchanged. That makes the player at the summit a winner.

Give the winner the rightmost spot on a podium. Move the last player into the vacant summit position. If a player directly below scores higher, promote the stronger of the two challengers and let the replacement try again one level down. Everyone away from that path can stay put.

Repeat, filling the podium from right to left. The first winner has the largest score, so reading the finished podium from left to right gives increasing order with ties allowed.

## How it works

A **binary heap** is a tree whose nodes have at most two children. Every level is full except possibly the last, which fills from left to right. This shape lets us store the tree in an array in order of depth, with no separate links.

In a **max-heap** each parent is at least as large as either child. A min-heap reverses this comparison. Siblings have no required order. The following array already satisfies the max-heap rule.

```text
Index       0   1   2   3   4
Value       4   3   4   1   2

                4
              /   \
             3     4
            / \
           1   2
```

For a parent at index `i`, children occupy `2*i + 1` and `2*i + 2` when those indices fall below the heap size. With `n` items, indices starting at `floor(n/2)` have no children. These **leaves** already satisfy the rule.

### Repair one path

**Sifting down** repairs a parent whose child trees are already heaps. Compare its value to the larger child. If the parent is at least as large, stop. Otherwise exchange them. The promoted child beats both the old parent and its sibling. Only the demoted value could now violate the rule, so follow it down.

Build the heap by sifting parents from the last parent back to the root, the top node at index zero. Children always have larger indices, so the repair condition holds each time.

### Keep two regions separate

Before every extraction, the prefix, or first part of the array, is a max-heap. The suffix, or remaining tail, is sorted and everything in it is at least as large as everything in the heap. This is our **invariant**, the promise restored after every step.

Exchange the root with the last active item. Shrink the heap by one before sifting. The extracted maximum belongs immediately before the old suffix, and the exchange disturbed only the root of the smaller heap. Repairing that root restores the invariant.

### How to spot it

- “Sort the array with constant auxiliary storage.” Auxiliary means memory beyond the input.
- “Guarantee O(n log n) time even for a hostile input order.” Each repair follows a bounded path.
- “Repeatedly find and remove the largest remaining value.” A heap saves repeated full scans.

## Worked example

Sort `[4, 2, 4, 1, 3]`. With five entries, the last parent is at `floor(5/2) - 1 = 1`. The table shows each region after the indicated repair.

| Action | Active size | Heap or partial heap | Finished tail |
| --- | --- | --- | --- |
| Start | 5 | 4, 2, 4, 1, 3 | Empty |
| Sift index 1 | 5 | 4, 3, 4, 1, 2 | Empty |
| Sift index 0 | 5 | 4, 3, 4, 1, 2 | Empty |
| Move 4 to index 4 | 4 | 4, 3, 2, 1 | 4 |
| Move 4 to index 3 | 3 | 3, 1, 2 | 4, 4 |
| Move 3 to index 2 | 2 | 2, 1 | 3, 4, 4 |
| Move 2 to index 1 | 1 | 1 | 2, 3, 4, 4 |

Look closely at the first extraction. Swapping brings 2 to the root above 3 and 4. Promoting 3 would leave 4 above its parent in value. Promoting 4 instead places 2 at index 2, a leaf. The two fours finish in reverse arrival order. This sort is **unstable**, meaning ties may change order.

> [!WARNING]
> The active size is an exclusive boundary. An index equal to the size holds a finished value once extraction begins.

## Code

The brute-force selection method spends O(n²) time scanning for successive maxima with O(1) extra space. Heap sort uses the same destination for each maximum. It pays for one construction and then repairs only the path affected by removal.

### Python

```python
def selection(a):
    for end in range(len(a) - 1, 0, -1):
        best = 0
        for i in range(1, end + 1):
            if a[i] > a[best]:
                best = i
        a[best], a[end] = a[end], a[best]


def sift(a, i, size):
    while i < size // 2:
        child = 2 * i + 1
        if child + 1 < size and a[child + 1] > a[child]:
            child += 1
        if a[i] >= a[child]:
            break
        a[i], a[child] = a[child], a[i]
        i = child


def heapSort(a):
    for i in range(len(a) // 2 - 1, -1, -1):
        sift(a, i, len(a))
    for end in range(len(a) - 1, 0, -1):
        a[0], a[end] = a[end], a[0]
        sift(a, 0, end)


if __name__ == "__main__":
    for sort in (selection, heapSort):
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

    static void sift(int[] a, int i, int size) {
        while (i < size / 2) {
            int child = 2 * i + 1;
            if (child + 1 < size && a[child + 1] > a[child])
                child++;
            if (a[i] >= a[child]) break;
            swap(a, i, child);
            i = child;
        }
    }

    static void heapSort(int[] a) {
        for (int i = a.length / 2 - 1; i >= 0; i--)
            sift(a, i, a.length);
        for (int end = a.length - 1; end > 0; end--) {
            swap(a, 0, end);
            sift(a, 0, end);
        }
    }

    public static void main(String[] args) {
        int[] a = {4, 2, 4, 1, 3};
        int[] b = a.clone();
        selection(a);
        heapSort(b);
        System.out.println(Arrays.toString(a)); // [1, 2, 3, 4, 4]
        System.out.println(Arrays.toString(b)); // [1, 2, 3, 4, 4]
    }
}
```

The parent test comes before computing child indices. It ensures a left child exists and keeps the Java index arithmetic within range. Checking the right child separately handles an even heap size, where the last parent has just one child. Empty arrays and singletons skip both outer loops.

## Complexity

| Approach | Worst time | Extra space |
| --- | --- | --- |
| Repeated maximum scan | O(n²) | O(1) |
| Bottom-up construction alone | O(n) | O(1) |
| Full iterative heap sort | O(n log n) | O(1) |

Selection makes `n(n - 1)/2` comparisons by summing scan lengths minus one. A heap level roughly doubles the number of available positions, so a repair descends at most `floor(log2 n)` edges for a nonempty heap. There are `n - 1` removals for positive n. Iterative repair uses a fixed set of indices. Recursive repair would also consume stack space for pending calls.

## Common mistakes

- Choosing a min-heap while filling the right end first produces descending order. Use a max-heap for ascending output.
- Repairing the root first during construction assumes its children already form heaps. Work backward through parents.
- Taking the first child that beats the parent can leave a larger sibling behind. Compare both children first.
- Including the finished tail in a repair can pull the maximum back inside. Pass the new size explicitly.
- Reading a heap as a sorted sequence confuses parent order with sibling order. Extract repeatedly to obtain sorted values.

## Go deeper

### Why construction is linear

Charging every node the full tree height overcounts work. A node can descend at least one level only if it has a child, so at most `floor(n/2)` nodes qualify. To descend twice it needs a grandchild, leaving at most `floor(n/4)` candidates. More generally the leftmost descendant d levels below index i has index `(i + 1) * 2^d - 1`. Requiring this to be below n gives at most `floor(n/2^d)` candidates.

Sum the possible moves by level. The series `n/2 + n/4 + n/8 + ...` approaches n. Each move costs constant work, as does the final check per parent. This gives linear construction even though a single root repair can take logarithmic time.

In practice, descendants become farther apart in memory as a search moves down. A merge over adjacent ranges may use the processor's cache, its small fast memory, more effectively. Heap sort remains useful as a fallback for quicksort when too many poor partitions threaten quadratic work.

### Variations

- **Top k largest** keeps a min-heap of k winners and rejects values at or below its root when full.
- **Partial heap sort** stops after k extractions when only the largest k values need sorted positions.
- **Descending order** reverses the comparison and extracts minima into the right end.
- **Stable ordering by decoration** compares value and original index together, paying for index storage.

## Interview questions

**Q: Why is the root globally maximal?**

Every node has a chain of parents leading to the root. Each step upward preserves or increases the value.

**Q: Does the second largest have to be at index 1?**

No. A largest remaining value after excluding the root can be found among its children, including index 2 if present.

**Q: Why stop with one active value?**

The invariant makes it no larger than the entire sorted tail. It is already in place.

**Q: Why avoid building by repeated insertion?**

Each arriving maximum can climb from a leaf to the root. Bottom-up construction limits total descent to linear work.

**Q: Is every execution proportional to n log n?**

No. With all keys equal, each repair stops immediately, giving linear total work in this implementation.

**Q: When would you prefer merge sort?**

When ties must retain arrival order and enough temporary storage is available, stable merging provides that guarantee.

## Practice

- [Heap basics](/dsa/heaps/basics) explains how insertion restores the same parent rule.
- [Quick sort](/dsa/sorting/quick-sort) offers a different way to rearrange an array in place.
- [Review code](/code-review) for accidental reads beyond a shrinking heap.

## Key takeaways

- Build from the last parent toward the root.
- Place the maximum, shrink the heap, then repair.
- Most nodes have little distance to travel during construction.
- Iterative heap sort gives constant extra space and a worst-case O(n log n) time bound.
