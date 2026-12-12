---
title: "Longest Increasing Subsequence"
description: "Build the longest increasing subsequence table, speed it up with binary search, and reconstruct a valid sequence of original indices."
difficulty: advanced
---

The longest increasing subsequence (LIS) problem asks how many values you can keep in their original order while making each selected value strictly larger than the last. Interviewers like it because a clear quadratic solution leads to a faster one once you identify which earlier answers still matter.

## In plain English

Imagine cars passing a window one at a time. You can photograph a car or let it go by. Each car in your photo collection must be taller than the one in the previous picture. You can skip as many cars as you want, but you cannot bring one back after it has passed.

Suppose you have two possible collections of three photos. One ends with a car of height nine and the other with a car of height five. Any future car tall enough to follow nine can also follow five. A car of height seven can follow only five.

For the purpose of finding the best length, the collection ending at five is at least as useful. Keep that idea in mind when we replace a long list of possibilities with one number per length.

## How it works

A **subsequence** uses indices in increasing order and may leave gaps. A contiguous subarray uses consecutive indices. In `[3, 1, 4, 2, 5]`, selecting indices 1, 3, and 4 gives `[1, 2, 5]`. Reordering values by sorting would break the original-index constraint.

### State, transition, and base cases

Define `dp[i]` as the longest strictly increasing subsequence length **ending exactly at index i**. That last phrase matters. It tells us the final value of the sequence, so we can decide whether a later value can extend it.

- Every single value gives a sequence of length one. Initialize every entry to one.
- For each earlier index j with `a[j] < a[i]`, consider `dp[j] + 1`.
- Take the maximum of one and all eligible candidates. The answer is the maximum table entry, or zero for empty input.

Any sequence of length greater than one ending at i has a penultimate index j meeting those conditions. Removing i leaves a sequence ending at j. Conversely, extending a best sequence at an eligible j always produces a legal sequence. These two directions prove the transition.

### Keep only the smallest useful ending

Maintain an array called `tails`. Its **invariant**, a promise after each processed input prefix, is that `tails[p]` is the smallest final value achievable by an increasing subsequence of length `p + 1`. Start with an empty array.

The entries increase strictly. Take a sequence realizing the minimum ending for length L plus one. Dropping its last value leaves a length L sequence ending strictly lower. The minimum ending for L can only be smaller still or equal to that shorter sequence's end.

For a new value x, use **binary search**, repeatedly halving a sorted search interval, to find the first position p whose value is at least x. This position is called the lower bound. If no such position exists, append x. Otherwise replace that entry with x.

If p is positive, the previous entry is strictly below x and represents a real sequence among earlier indices. Appending x to that sequence reaches length p plus one. If p is zero, x starts a singleton. A longer sequence ending at x would need an earlier sequence of length p plus one ending below x, contradicting the search result. This proves the update improves the right length without inventing a longer one.

This method is often called **patience sorting**, after a card game. Deal cards left to right onto piles, placing each card on the leftmost pile whose top card is at least as large, or starting a new pile on the right. Each pile top is one entry of `tails`, and the number of piles equals the LIS length.

### How to spot it

- “Delete as few values as possible to become strictly increasing” asks for the complement of LIS.
- “Keep the original order but allow gaps” signals a subsequence.
- “Build a longest chain where later items must be larger” suggests comparing eligible predecessors.
- “Equal values are allowed” changes the binary search boundary. Clarify the comparison first.

## Worked example

Use `[3, 5, 6, 2, 2, 4]`. The table shows both algorithms after every value. Eligible indices refer to the original array and use zero-based numbering.

| i | Value | Earlier smaller indices | Filled dp prefix | First tail at least x, or end | Tails after update |
| --- | --- | --- | --- | --- | --- |
| 0 | 3 | None | 1 | 0 | 3 |
| 1 | 5 | 0 | 1, 2 | 1 | 3, 5 |
| 2 | 6 | 0, 1 | 1, 2, 3 | 2 | 3, 5, 6 |
| 3 | 2 | None | 1, 2, 3, 1 | 0 | 2, 5, 6 |
| 4 | 2 | None | 1, 2, 3, 1, 1 | 0 | 2, 5, 6 |
| 5 | 4 | 0, 3, 4 | 1, 2, 3, 1, 1, 2 | 1 | 2, 4, 6 |

At the final index each eligible predecessor has length one, so the best sequence ending there has length `1 + 1 = 2`. The overall answer remains three because `[3, 5, 6]` was already available. The repeated 2 replaces the first tail without extending it.

> [!WARNING]
> The final tails array reads `[2, 4, 6]`, but 6 occurred before both 2 and 4. The entries describe separate possibilities for different lengths. Returning them as one subsequence would be wrong.

## Code

Brute force either skips or takes each value when legal. On increasing input that explores every subset in O(2^n) time with O(n) stack space. The middle solution fills the index table. The final solution searches the minimum endings and returns only the length.

### Python

```python
from bisect import bisect_left


def brute(a, i=0, last=-1):
    if i == len(a):
        return 0
    best = brute(a, i + 1, last)
    if last < 0 or a[last] < a[i]:
        best = max(best, 1 + brute(a, i + 1, i))
    return best


def table(a):
    dp = [1] * len(a)
    for i, x in enumerate(a):
        for j in range(i):
            if a[j] < x:
                dp[i] = max(dp[i], dp[j] + 1)
    return max(dp, default=0)


def lis(a):
    tails = []
    for x in a:
        p = bisect_left(tails, x)
        if p == len(tails):
            tails.append(x)
        else:
            tails[p] = x
    return len(tails)


if __name__ == "__main__":
    a = [3, 5, 6, 2, 2, 4]
    print(brute(a), table(a), lis(a))  # 3 3 3
```

### Java

```java
public class Main {
    static int brute(int[] a, int i, int last) {
        if (i == a.length) return 0;
        int best = brute(a, i + 1, last);
        if (last < 0 || a[last] < a[i])
            best = Math.max(best, 1 + brute(a, i + 1, i));
        return best;
    }

    static int table(int[] a) {
        int[] dp = new int[a.length];
        int best = 0;
        for (int i = 0; i < a.length; i++) {
            dp[i] = 1;
            for (int j = 0; j < i; j++)
                if (a[j] < a[i]) dp[i] = Math.max(dp[i], dp[j] + 1);
            best = Math.max(best, dp[i]);
        }
        return best;
    }

    static int lis(int[] a) {
        int[] tails = new int[a.length];
        int size = 0;
        for (int x : a) {
            int lo = 0, hi = size;
            while (lo < hi) {
                int mid = lo + (hi - lo) / 2;
                if (tails[mid] < x) lo = mid + 1;
                else hi = mid;
            }
            tails[lo] = x;
            if (lo == size) size++;
        }
        return size;
    }

    public static void main(String[] args) {
        int[] a = {3, 5, 6, 2, 2, 4};
        System.out.println(brute(a, 0, -1) + " " + table(a) + " " + lis(a)); // 3 3 3
    }
}
```

Python's `bisect_left` returns the first position with a value greater than or equal to x. Java implements the same search over the occupied portion of the array. The right boundary is exclusive. If the returned index equals the current size, writing there creates a new achievable length. Otherwise it improves or repeats an existing ending.

## Complexity

| Approach | Worst time | Extra space |
| --- | --- | --- |
| Enumerate legal choices | O(2^n) | O(n) |
| Index-based DP | O(n²) | O(n) |
| Minimum endings with binary search | O(n log(n + 1)) | O(n) |

Every subset of an increasing input is increasing, giving `2^n` leaves in the brute search. The table compares `0 + 1 + ... + (n - 1) = n(n - 1)/2` pairs. For the six-item example that is `6 × 5 / 2 = 15` comparisons. The faster method searches at most L active entries per value, where L is the final length. Its time is O(n log(L + 1)). Python's growing list uses O(L) space while the Java array reserves n slots.

## Common mistakes

- Sorting the input before solving changes which items can follow which. Preserve input order.
- Returning the last DP entry misses a better earlier ending. Take the maximum.
- Searching for the first strictly larger tail allows equal values to extend a sequence. Use the first greater or equal for strict LIS.
- Inserting into the middle shifts later entries and invents an extra length. Replace the existing entry.
- Returning tails as a witness mixes different histories. Store predecessor indices.

## Go deeper

### Reconstruct one valid answer

Keep `end[p]`, the original index realizing the current minimum tail at position p, and `prev[i]`, the predecessor index chosen when processing i. After finding p, set `prev[i]` to the current `end[p - 1]` if p is positive, otherwise minus one. Then replace `end[p]` with i.

On the example, indices 0, 1, and 2 form a chain. Later replacements change the ending index for length one to 4 and for length two to 5. The ending index for length three stays 2. Its saved predecessor is still 1, whose predecessor is 0. Following `2 → 1 → 0` and reversing recovers `[3, 5, 6]`. Store original indices as snapshots so later updates to the best endings cannot rewrite history.

### When one ending loses information

For counting longest subsequences by index, two different prefixes of the same length can both contribute. In `[1, 2, 2, 3]` either 2 extends 1 and can precede 3. There are `1 + 1 = 2` longest index sequences. A single tail at length two loses this multiplicity.

In quadratic DP store a length and a count per ending index. Initialize each count to one. A strictly better candidate replaces both the length and the count with the new length and predecessor count. A tie adds the predecessor count. Sum counts only at indices achieving the global best length.

### Variations

- **Longest nondecreasing subsequence** searches for the first tail strictly greater than x.
- **Maximum sum increasing subsequence** starts each score at its own value and compares eligible earlier sums plus that value.
- **Russian doll envelopes** sorts widths ascending and equal widths by descending height before strict LIS on heights.
- **Longest string chain** processes words by length and looks up predecessors formed by deleting one character.

## Interview questions

**Q: Why is a singleton always legal?**

It contains no adjacent selected pair that could violate strict increase.

**Q: What does a decreasing nonempty array return?**

One. Each value replaces the first ending and none can extend an earlier value.

**Q: Why can a smaller ending replace a larger one?**

Every future value that can extend the larger ending can also extend the smaller one for the same length.

**Q: What does the length of tails measure?**

Each slot witnesses an achievable length and a new slot appears exactly when a longer sequence becomes possible.

**Q: Why sort equal envelope widths by descending height?**

A strictly increasing height sequence cannot take two entries from the same descending group, excluding equal-width nesting.

**Q: How many deletions make an array strictly increasing?**

Keep a longest increasing subsequence and delete the other n minus L values. Fewer deletions would leave a longer valid sequence.

## Practice

- [Memoization versus tabulation](/dsa/dynamic-programming/memoization-vs-tabulation) connects state counts with transition work.
- [Subsets and permutations](/dsa/recursion-backtracking/subsets-permutations) explains the brute selection tree.
- [Debug binary search](/debug) using equal values and a late small element.

## Key takeaways

- Define the quadratic state by its final index.
- For length alone, keep the smallest ending for every achievable length.
- Strict increase requires the first greater-or-equal boundary.
- Reconstruct a sequence with original predecessor indices.
