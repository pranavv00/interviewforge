---
title: "Basic Sorting Algorithms"
description: "Compare bubble, selection, and insertion sort by tracing which values move, which stay in order, and how much work each pass saves."
difficulty: beginner
---

Bubble sort, selection sort, and insertion sort all put values in order using comparisons. Interviewers ask about them because the same worst-case running time can hide very different behavior on nearly sorted data, expensive writes, and equal keys.

## In plain English

Deal yourself a hand of cards one at a time. Keep the cards in your hand sorted. When a new card arrives, slide larger cards to the right until the new one fits. That's insertion sort. If the cards come in increasing order, you barely move your hand.

For selection sort, lay all the cards face up. Find the smallest, swap it into the first position, then repeat with the cards left over. You have to look through the remaining cards even when they happen to be in perfect order.

For bubble sort, walk along the line comparing neighbors. Whenever the left card is larger, exchange them. A big card keeps moving right like a bubble rising through soda. After one complete walk the largest card has reached the far end.

## How it works

Our task is to rearrange an array of integers in nondecreasing order, meaning each value is at least as large as the one before it. All three algorithms work **in place**, using a fixed number of extra variables. A **pass** is one round of the outer loop.

Ask what you could promise another person after every pass. Such a promise is a loop **invariant**, a fact that stays true as the algorithm progresses.

| Algorithm | Promise after k passes | How to extend it |
| --- | --- | --- |
| Bubble | The last k entries are final | Carry the largest remaining entry right through neighboring comparisons |
| Selection, largest first | The last k entries are final | Scan the unfinished part and swap its maximum to the end |
| Insertion | The first k + 1 entries are sorted among themselves | Insert the next value into that group |

Selection can fill either end. The code picks the largest so you can compare it directly with bubble sort. Insertion gives a different guarantee. A later card might still move every member of the sorted **prefix**, the part starting at index zero.

Insertion starts with one card, already sorted. Save the next value in a variable called `key`. Treat its old position as a hole. While the card immediately before the hole exceeds the key, copy that card right and move the hole left. The shifted cards remain sorted because they all move one place and never cross. Once the hole reaches the beginning or follows a smaller or equal card, placing the key there restores the promise. When the prefix covers the array, the job is done.

### How to spot it

- “The next reading arrives and the earlier readings are sorted.” Insert it into the existing order.
- “Only adjacent swaps are allowed.” Think about bubble sort and count pairs that must cross.
- “Swapping records costs much more than comparing them.” Consider selection sort's single exchange per pass.
- “Keep equal scores in arrival order.” Look for a **stable** sort, one that preserves ties.

## Worked example

Sort `[4, 2, 4, 1, 3]`. Label the fours A and B in arrival order. The labels help us observe stability and play no role in comparisons. Indices start at zero.

| Index | Saved key | Cards shifted, in order | Array after insertion |
| --- | --- | --- | --- |
| Start | None | None | 4A, 2, 4B, 1, 3 |
| 1 | 2 | 4A | 2, 4A, 4B, 1, 3 |
| 2 | 4B | None | 2, 4A, 4B, 1, 3 |
| 3 | 1 | 4B, 4A, 2 | 1, 2, 4A, 4B, 3 |
| 4 | 3 | 4B, 4A | 1, 2, 3, 4A, 4B |

Pause at index 3. Copying 4B right overwrites the only array slot containing 1. The saved key keeps it safe. After three shifts the hole sits at index zero. That explains why the loop checks the boundary before looking left.

Now try largest-first selection on the original input. The first maximum is 4A. Swapping it with 3 produces `[3, 2, 4B, 1, 4A]`. The last position is correct by value, yet B has crossed A. One long swap is enough to lose stability.

> [!TIP]
> To test a stability claim, write arrival numbers on equal cards. Printing only the sorted integers hides any reversal.

## Code

The brute-force baseline scans for a maximum from scratch on each pass, taking O(n²) time and O(1) extra space for n items. Insertion sort reuses the ordered prefix and stops scanning as soon as the key fits. Both programs give each method a fresh copy of the same input.

### Python

```python
def selection(a):
    for end in range(len(a) - 1, 0, -1):
        best = 0
        for i in range(1, end + 1):
            if a[i] > a[best]:
                best = i
        a[best], a[end] = a[end], a[best]


def bubble(a):
    for end in range(len(a) - 1, 0, -1):
        changed = False
        for i in range(end):
            if a[i] > a[i + 1]:
                a[i], a[i + 1] = a[i + 1], a[i]
                changed = True
        if not changed:
            break


def insertion(a):
    for i in range(1, len(a)):
        key = a[i]
        hole = i
        while hole > 0 and a[hole - 1] > key:
            a[hole] = a[hole - 1]
            hole -= 1
        a[hole] = key


if __name__ == "__main__":
    for sort in (selection, bubble, insertion):
        values = [4, 2, 4, 1, 3]
        sort(values)
        print(values)
    # [1, 2, 3, 4, 4]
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

    static void bubble(int[] a) {
        for (int end = a.length - 1; end > 0; end--) {
            boolean changed = false;
            for (int i = 0; i < end; i++) {
                if (a[i] > a[i + 1]) {
                    swap(a, i, i + 1);
                    changed = true;
                }
            }
            if (!changed) break;
        }
    }

    static void insertion(int[] a) {
        for (int i = 1; i < a.length; i++) {
            int key = a[i];
            int hole = i;
            while (hole > 0 && a[hole - 1] > key) {
                a[hole] = a[hole - 1];
                hole--;
            }
            a[hole] = key;
        }
    }

    public static void main(String[] args) {
        int[] a = {4, 2, 4, 1, 3};
        int[] b = a.clone();
        int[] c = a.clone();
        selection(a);
        bubble(b);
        insertion(c);
        System.out.println(Arrays.toString(a)); // [1, 2, 3, 4, 4]
        System.out.println(Arrays.toString(b)); // [1, 2, 3, 4, 4]
        System.out.println(Arrays.toString(c)); // [1, 2, 3, 4, 4]
    }
}
```

The variable `hole` always names the destination available for the next write. Python permits negative indices, so omitting the boundary check could silently read the far end. Java would throw an exception. Both languages skip the second condition when the first one fails.

## Complexity

An **inversion** is a pair of positions where the earlier value is strictly larger. Write I for the number of inversions in the original array. Each insertion shift resolves exactly one, giving `1 + 0 + 3 + 2 = 6` shifts in our trace.

| Method | Best time | Worst time | Extra space | Stable here |
| --- | --- | --- | --- | --- |
| Selection baseline | O(n²) | O(n²) | O(1) | No |
| Bubble with early exit | O(n) | O(n²) | O(1) | Yes, with strict swaps |
| Insertion | O(n) | O(n²) | O(1) | Yes |

Selection makes `(n - 1) + ... + 1 = n(n - 1)/2` comparisons. Bubble can stop after a pass with no exchanges because every neighboring pair in the unfinished region is ordered. Insertion spends constant overhead per card plus one step per shift, so its time is proportional to `n + I`. Reverse distinct input maximizes I at `n(n - 1)/2`. For a uniformly shuffled set of distinct cards each pair is inverted half the time, giving `n(n - 1)/4` expected inversions and quadratic average work for insertion and adjacent-swap bubble sort.

## Common mistakes

- Swapping equal neighbors breaks stability. Use a strict greater-than comparison.
- Treating a sorted prefix as final loses smaller cards that arrive later. Let the hole reach zero.
- Resetting the bubble swap flag on each comparison forgets earlier exchanges. Reset once per pass.
- Swapping on every new selection maximum wastes writes. Save its index and exchange once after scanning.
- Timing the second method on the first method's output gives insertion a sorted array. Copy the original first.

## Go deeper

### When fewer comparisons matter

Binary insertion sort halves the search interval repeatedly to locate the first value greater than the key. Choosing that boundary places new equal keys after old ones. Finding a slot takes O(log n) comparisons per insertion, but an array still needs one shift for every larger predecessor. This can help when comparing long strings is expensive and moving a reference is cheap. On already sorted data, a quick comparison with the last prefix element can avoid the binary search entirely.

Adjacent exchanges have a useful lower bound. An exchange of neighbors changes their relative order alone, so it can remove at most one inversion. Any algorithm restricted to those exchanges needs at least I swaps. Strict bubble sort achieves that swap count even when it wastes comparisons. For `[2, 3, 4, 5, 1]`, the last card can move left only once per forward pass. Insertion moves it all the way in one insertion. Counting comparisons separately explains the difference.

### Variations

- **Cocktail shaker sort** alternates forward and backward bubble passes to carry small cards left sooner.
- **Stable selection** removes the first minimum and shifts the intervening block right to preserve ties.
- **Hybrid merge sort** sorts short pieces by insertion before merging them into larger ordered ranges.
- **Online insertion** maintains a sorted array as values arrive, budgeting for possible shifts on each arrival.

## Interview questions

**Q: Why can bubble sort ignore the last position after a pass?**

After each comparison the larger value continues to the next pair. The running maximum therefore reaches the end.

**Q: Can selection sort finish early if its first swap does nothing?**

No. In `[2, 1, 3]` the maximum is already last while the first pair is reversed.

**Q: Which algorithm suits a short, nearly sorted array?**

Insertion sort. Each card pays only for the larger predecessors it crosses plus constant loop overhead.

**Q: Why does stability matter for records?**

If orders already follow arrival time, a stable sort by priority keeps earlier orders first within each priority.

**Q: Can binary search make array insertion sort O(n log n) overall?**

Only the comparison count gets that bound. Reverse input still forces a quadratic number of moves.

**Q: What if the input is large and arbitrary?**

Choose a general comparison sort such as merge sort for a predictable O(n log n) bound if its extra storage fits.

## Practice

- [Merge sort](/dsa/sorting/merge-sort) shows how to preserve ties across two sorted groups.
- [Heap sort](/dsa/sorting/heap-sort) reuses information about the largest remaining value.
- [Debug a loop](/debug) with duplicate keys and a minimum at the end.

## Key takeaways

- Bubble and selection finalize one endpoint per pass.
- Insertion maintains a sorted prefix and performs one shift per inversion.
- Strict comparisons preserve ties when values move past neighbors.
- Count writes, comparisons, and space separately when choosing a sort.
