---
title: "Heap Basics"
description: "Implement a binary min-heap, trace both directions of repair, and see how an array keeps the smallest waiting item easy to reach."
difficulty: intermediate
---

A binary heap keeps a minimum or maximum ready while values arrive and leave. Interviewers ask you to implement one because the key to efficient updates is knowing exactly where the ordering rule can break.

## In plain English

Imagine a repair desk that takes jobs by urgency. A smaller priority number means a more urgent repair. A new urgent job should be able to go ahead of earlier jobs, and the clerk needs to know which ticket to pick up next.

The clerk could leave tickets in a pile and scan the entire pile whenever a technician becomes free. Another option is to arrange them in rows. Give each ticket up to two tickets below it and insist that every ticket be at least as urgent as the ones directly below.

The top ticket must be a most urgent job. To add a ticket, put it in the next open spot and let it climb past less urgent tickets above it. To remove the top ticket, bring the last ticket to the top and move it down until the rule holds again.

## How it works

A **priority queue** describes the operations a caller needs. Insert an item, inspect the highest priority item, or remove it. A **binary heap** implements those operations using two rules, called invariants because each completed operation preserves them.

- **Shape.** The tree is complete. Every level except possibly the last is full and the last fills from left to right.
- **Order.** In a min-heap every parent is less than or equal to its children. In a max-heap every parent is greater than or equal to them.

Walking from any item toward the root, the top node, can only decrease or preserve its value in a min-heap. That proves the minimum is at the root. The rule allows siblings in either order, so the second position need not contain the second smallest item.

### Store the tree in an array

Write each level from left to right, beginning at index zero. Completeness guarantees that there are no gaps. For example, the array `[2, 5, 3, 9, 7]` represents this min-heap.

```text
            2
          /   \
         5     3
        / \
       9   7
```

| Relative of index i | Position | Condition |
| --- | --- | --- |
| Parent | floor((i - 1) / 2) | i is positive |
| Left child | 2i + 1 | Below the active size |
| Right child | 2i + 2 | Below the active size |

The root occupies position zero. Every parent before i accounts for two potential child slots, so the next pair starts at `1 + 2i`. Reversing that calculation gives the parent formula.

### Repair a single path

Insertion appends a leaf. Only its link to its parent can initially be wrong. **Sift up** by exchanging the new value with a larger parent until reaching the root or a parent that is small enough. Each displaced parent already satisfied the order against its descendants.

Removal saves the root and fills its position with the last item, reducing the active size. Both child subtrees still obey the rule. **Sift down** by promoting the smaller child whenever that child beats the replacement. Promoting the larger child could leave the smaller one under a parent that exceeds it. Once the replacement beats or ties both children, stop.

### How to spot it

- “Return the next most urgent job after each arrival” suggests alternating inserts and removals.
- “Repeatedly combine the two cheapest items” requires two removals and one insertion per round.
- “Track the largest few readings” suggests keeping the weakest qualifying reading at the root.
- “Find any given ID quickly” needs another index because heap order cannot choose a single search branch.

## Worked example

Insert `7, 5, 3, 9, 2`, then remove the two smallest values. The table shows the active array after each complete operation. A path lists indices visited during repair.

| Operation | Repair path | Array | Returned |
| --- | --- | --- | --- |
| Insert 7 | 0 | 7 | Nothing |
| Insert 5 | 1 to 0 | 5, 7 | Nothing |
| Insert 3 | 2 to 0 | 3, 7, 5 | Nothing |
| Insert 9 | Stay at 3 | 3, 7, 5, 9 | Nothing |
| Insert 2 | 4 to 1 to 0 | 2, 3, 5, 9, 7 | Nothing |
| Remove | 0 to 1 | 3, 7, 5, 9 | 2 |
| Remove | 0 to 2 | 5, 7, 9 | 3 |

On the first removal 7 replaces 2. Its children are 3 and 5, so 3 rises. Now 7 has just one child, 9, which can stay put. On the second removal 9 replaces 3 and the smaller child is on the right. The final minimum is 5.

> [!NOTE]
> The earlier diagram and the five-item trace contain the same values in different legal arrangements. Test the heap rule and removal order instead of insisting on one particular array.

## Code

Insert the example jobs and return the first two priorities in order. Brute force scans a list for each minimum, taking O(n) time per removal and O(n) storage. The heap implementations below allocate space for the known number of arrivals. Only entries before `size` are live. Call pop on a nonempty heap and push while capacity remains.

### Python

```python
def brute(values):
    a = list(values)
    out = []
    for _ in range(2):
        x = min(a)
        a.remove(x)
        out.append(x)
    return out


class Heap:
    def __init__(self, capacity):
        self.a = [0] * capacity
        self.size = 0

    def push(self, x):
        a = self.a
        i = self.size
        self.size += 1
        a[i] = x
        while i > 0:
            p = (i - 1) // 2
            if a[p] <= a[i]:
                break
            a[i], a[p] = a[p], a[i]
            i = p

    def pop(self):
        a = self.a
        result = a[0]
        self.size -= 1
        a[0] = a[self.size]
        i = 0
        while i < self.size // 2:
            c = 2 * i + 1
            if c + 1 < self.size and a[c + 1] < a[c]:
                c += 1
            if a[i] <= a[c]:
                break
            a[i], a[c] = a[c], a[i]
            i = c
        return result


if __name__ == "__main__":
    values = [7, 5, 3, 9, 2]
    print(brute(values))  # [2, 3]
    heap = Heap(len(values))
    for x in values:
        heap.push(x)
    print([heap.pop(), heap.pop()])  # [2, 3]
```

### Java

```java
import java.util.*;

public class Main {
    static List<Integer> brute(int[] values) {
        List<Integer> a = new ArrayList<>(), out = new ArrayList<>();
        for (int x : values) a.add(x);
        for (int i = 0; i < 2; i++) {
            Integer x = Collections.min(a);
            a.remove(x);
            out.add(x);
        }
        return out;
    }

    static class Heap {
        int[] a;
        int size;
        Heap(int capacity) { a = new int[capacity]; }

        void swap(int i, int j) {
            int t = a[i];
            a[i] = a[j];
            a[j] = t;
        }

        void push(int x) {
            int i = size++;
            a[i] = x;
            while (i > 0) {
                int p = (i - 1) / 2;
                if (a[p] <= a[i]) break;
                swap(i, p);
                i = p;
            }
        }

        int pop() {
            int result = a[0];
            a[0] = a[--size];
            int i = 0;
            while (i < size / 2) {
                int c = 2 * i + 1;
                if (c + 1 < size && a[c + 1] < a[c]) c++;
                if (a[i] <= a[c]) break;
                swap(i, c);
                i = c;
            }
            return result;
        }
    }

    public static void main(String[] args) {
        int[] values = {7, 5, 3, 9, 2};
        System.out.println(brute(values)); // [2, 3]
        Heap heap = new Heap(values.length);
        for (int x : values) heap.push(x);
        System.out.println(Arrays.asList(heap.pop(), heap.pop())); // [2, 3]
    }
}
```

Reading the minimum without removing it takes a single access to position zero in a nonempty heap. When removal leaves zero items, the loop has no parent to repair. The inactive slot can still hold an integer because the size controls every subsequent access.

## Complexity

| Operation with n live items | Unordered array | Binary heap |
| --- | --- | --- |
| Peek minimum | O(n) | O(1) |
| Insert with capacity | O(1) | O(log(n + 1)) for positive n |
| Remove minimum | O(n) | O(log(n + 1)) |
| Insert and remove n items one at a time, filling first | O(n²) | O(n log n) |
| Storage for capacity n | O(n) | O(n) |

The final occupied index is `n - 1`. Halving an index to move up reaches the root in at most `floor(log2 n)` steps for positive n. Sifting down follows the same height limit. For only two removals after a known batch, two scans take linear total time and can beat building by repeated insertion. Heaps become useful when the operations repeat or interleave.

## Common mistakes

- Removing the first array entry by shifting every item breaks the shape-to-index mapping for existing links. Replace it with the last item.
- Using the larger child during min-heap repair can leave a violation. Pick the smaller existing child.
- Applying the parent formula at zero can read an unrelated entry. Stop climbing at the root.
- Iterating the backing array as sorted output confuses partial order with full order. Remove minima repeatedly.
- Treating equal priorities as first-in, first-out assumes a guarantee the heap lacks. Include arrival sequence in the comparison.

## Go deeper

### Building and changing priorities

If all items are already available, repair parents from `floor(n/2) - 1` down to zero. Leaves need no work. At most half the nodes can move down one level, at most a quarter can move two, and so on. Total possible downward moves are bounded by `n/2 + n/4 + ...`, which approaches n. This bottom-up construction takes O(n) time.

Changing an existing job's priority requires locating its slot. Keep a table from stable job IDs to indices and update both entries after every exchange. A smaller new key can violate the parent edge, so sift up. A larger key can violate child edges, so sift down. With constant-time indexing this restores logarithmic updates. Without the index, finding the job can dominate the repair.

### Variations

- **Max-heap** reverses all ordering comparisons to expose the largest value.
- **Bounded top k** discards the weakest retained entry whenever a stronger candidate arrives.
- **Two-heap median** places smaller values in a max-heap and larger ones in a min-heap.
- **Heap sort** moves the maximum to the end of a shrinking active array.

## Interview questions

**Q: Why does a heap fit an array without pointers?**

Completeness fills every index up to the current size and makes relatives computable by arithmetic.

**Q: Does either child have to be the second smallest?**

With at least two items, the smaller root child supplies a second smallest occurrence because it bounds the remaining descendants.

**Q: Can you search for an arbitrary key in logarithmic time?**

Heap order may leave both branches possible at every step. Worst-case search is linear without another index.

**Q: What happens when priorities tie?**

Either item may emerge first unless the comparison defines a secondary order.

**Q: Why repair only one branch after removing the root?**

The promoted child satisfies the root rule and the untouched sibling subtree remains valid. Only the replacement may still be misplaced.

**Q: What changes with a dynamically growing array?**

Occasional resizing copies existing entries. Geometric growth spreads that copying cost over many inserts while a single resize can still take linear time.

## Practice

- [Priority queue problems](/dsa/heaps/priority-queue-problems) uses the minimum as a threshold.
- [Heap sort](/dsa/sorting/heap-sort) applies bottom-up construction to an existing array.
- [Practice debugging](/debug) with a parent that has only a left child.

## Key takeaways

- Shape determines storage and order determines the root.
- Append and sift up for insertion.
- Replace the root and sift down for removal.
- Build bottom up when the entire input is available.
