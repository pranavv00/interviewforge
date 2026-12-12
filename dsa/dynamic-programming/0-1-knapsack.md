---
title: "0-1 Knapsack Problem"
description: "Derive the 0/1 knapsack recurrence, fill a capacity table, and see why scanning backward prevents an item from being taken twice."
difficulty: advanced
---

The 0/1 knapsack problem asks for the highest total value that fits within a weight limit when each item can be taken once or left behind. Interviewers use it to test whether your state captures every remaining choice and whether a memory optimization preserves the rules.

## In plain English

You are packing a ten-kilogram bag for a trip. A six-kilogram package is worth ten points to you. Two other packages weigh five kilograms each and are worth six points apiece. You have to take a whole package or leave it at home.

The first package looks best. It is worth the most on its own and also gives the most points per kilogram because `10 × 5 = 50` exceeds `6 × 6 = 36`. But after taking it you have `10 - 6 = 4` kilograms left. Neither other package fits.

Leave it behind and the two smaller packages weigh `5 + 5 = 10` kilograms and earn `6 + 6 = 12` points. The winning pair excludes the strongest individual item. To make the decision reliably, compare what each choice lets you do with the remaining room.

## How it works

Assume n distinct items with positive integer weights, nonnegative integer values, and nonnegative integer capacity W. Two items with identical numbers still represent two separate objects. Unused capacity is allowed. The symbols zero and one mean an item is absent or present.

**Dynamic programming** stores answers to smaller questions so repeated choices can reuse them. We need two pieces of information to describe a smaller question. Which items are available, and how much weight can the bag still hold?

### State and base cases

Define `D[i][c]` as the maximum total value using only the first i items with total weight **at most** c. Rows count available items from zero through n. Columns count capacity from zero through W.

- `D[0][c] = 0` for every capacity because there is nothing to take.
- `D[i][0] = 0` for every row because every weight is positive.
- The requested answer is `D[n][W]`.

### Transition

Consider item i, with weight w and value v. The current row counts items starting at one, so the corresponding input index is i minus one.

| Choice | Legal when | Best value for this choice |
| --- | --- | --- |
| Skip item i | Always | D[i - 1][c] |
| Take item i | w is at most c | v + D[i - 1][c - w] |

Set the cell to the larger legal value. Both alternatives use the previous row because the current item has already been decided. Every feasible packing either uses it or leaves it out. In the take case, removing that item leaves a packing from earlier items within capacity c minus w. If that remainder were worse than the previous row's answer, substituting the better one would improve the packing. This proves the transition covers the optimum.

The **invariant** is that after completing row i, each column gives the best possible value for its capacity using exactly the first i items as the available pool. The empty row starts the proof. The two alternatives extend it one row at a time.

### How to spot it

- “Each item at most once” points to two decisions per item.
- “Maximum value within a budget” suggests a capacity coordinate.
- “Can you select a subset totaling a target?” suggests recording reachability instead of value.
- “Only a small integer budget” makes an array indexed by budget practical.

## Worked example

Use A with weight 6 and value 10, B with weight 5 and value 6, and C with weight 5 and value 6. Capacity is 10. Fill rows from top to bottom. Each cell gives the best total value for its column’s weight limit.

| Available items / capacity | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| None | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| A | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 10 | 10 | 10 | 10 |
| A, B | 0 | 0 | 0 | 0 | 0 | 6 | 10 | 10 | 10 | 10 | 10 |
| A, B, C | 0 | 0 | 0 | 0 | 0 | 6 | 10 | 10 | 10 | 10 | 12 |

At row B and capacity 5, skipping earns 0 and taking earns `6 + D[1][0] = 6`. At capacity 10, taking B earns `6 + D[1][5] = 6` because A cannot fit in the remaining five. Skipping keeps 10.

At row C and capacity 10, the previous row has changed. Taking C earns `6 + D[2][5] = 6 + 6 = 12`. Skipping earns 10. The final cell records 12, and the earlier value at capacity five represents B.

> [!TIP]
> Read the cell at capacity nine before moving on. It still holds ten because carrying A with three kilograms unused is legal. Requiring an exact fill would change the meaning of nearly every cell.

## Code

Brute force branches into taking and skipping every item that fits. It needs O(2^n) time in the worst case and O(n) active calls. The table avoids recalculating a state. The optimized code keeps just one row because both alternatives use the previous one.

Assume each capacity array fits in memory, the weight and value arrays have matching lengths, and totals fit in a Java long.

### Python

```python
def brute(weights, values, capacity):
    def solve(i, c):
        if i == 0:
            return 0
        w, v = weights[i - 1], values[i - 1]
        best = solve(i - 1, c)
        if w <= c:
            best = max(best, v + solve(i - 1, c - w))
        return best

    return solve(len(weights), capacity)


def pack(weights, values, capacity):
    dp = [0] * (capacity + 1)
    for w, v in zip(weights, values):
        for c in range(capacity, w - 1, -1):
            dp[c] = max(dp[c], v + dp[c - w])
    return dp[capacity]


if __name__ == "__main__":
    weights = [6, 5, 5]
    values = [10, 6, 6]
    print(brute(weights, values, 10))  # 12
    print(pack(weights, values, 10))   # 12
```

### Java

```java
public class Main {
    static long brute(int[] w, int[] v, int i, int c) {
        if (i == 0) return 0;
        long best = brute(w, v, i - 1, c);
        if (w[i - 1] <= c) {
            long take = v[i - 1] + brute(w, v, i - 1, c - w[i - 1]);
            best = Math.max(best, take);
        }
        return best;
    }

    static long pack(int[] w, int[] v, int capacity) {
        long[] dp = new long[capacity + 1];
        for (int i = 0; i < w.length; i++) {
            for (int c = capacity; c >= w[i]; c--)
                dp[c] = Math.max(dp[c], v[i] + dp[c - w[i]]);
        }
        return dp[capacity];
    }

    public static void main(String[] args) {
        int[] w = {6, 5, 5}, v = {10, 6, 6};
        System.out.println(brute(w, v, w.length, 10)); // 12
        System.out.println(pack(w, v, 10)); // 12
    }
}
```

The inner loop runs backward. Just before updating capacity c, larger columns hold the new row and c and all smaller columns still hold the old row. Since w is positive, `c - w` is smaller than c. The take branch therefore reads a value from before this item became available.

Try one item weighing five and worth six with capacity ten. A forward loop writes 6 at column five, then reads that fresh 6 at column ten and writes `6 + 6 = 12`. It has silently packed the same item twice. A backward loop visits ten first and reads the old zero at five, correctly writing 6.

## Complexity

| Approach | Worst time | Extra space |
| --- | --- | --- |
| Brute-force recursion | O(2^n) | O(n) |
| Full table | O((n + 1)(W + 1)) | O((n + 1)(W + 1)) |
| One descending row | O((n + 1)(W + 1)) | O(W + 1) |

When capacity holds everything, all `2^n` subsets appear in the brute search. The full example table contains `(3 + 1)(10 + 1) = 44` cells. Compression keeps only `10 + 1 = 11` values. The inner loops perform `5 + 6 + 6 = 17` updates because columns below an item's weight need no changes. For positive dimensions the usual table time shorthand is O(nW).

## Common mistakes

- Sorting by value density assumes divisible items. Compare skip and take for whole packages.
- Using capacity alone as a recursive cache key mixes different available items. Include the item boundary.
- Reading the current row in the take branch may reuse the item. Use the previous row or descend through capacities.
- Deduplicating equal packages loses valid choices. Track items by position.
- Initializing every exact-fill state to zero treats impossible weights as reachable. Use a distinct unreachable marker.

## Go deeper

### Recover the chosen items

With the full table start at the final cell. If the value matches the cell above, skipping the current item preserves an optimum. Otherwise record it and subtract its weight from the capacity. In both cases move up a row. On our input 12 differs from 10, so record C and move to capacity five. Six differs from zero, so record B and move to capacity zero. Ties may permit multiple optimal sets.

A single overwritten row loses this history. Saving only a mutable predecessor for each capacity is risky because later items may replace the state a pointer was supposed to reference. Keep the full decisions, persist separate history records, or recompute needed rows during reconstruction.

### Why capacity can be the wrong dimension

The time bound is **pseudo-polynomial**. Work grows with the numeric capacity even though representing W in binary takes only `floor(log2 W) + 1` bits for positive W. Doubling capacity roughly doubles the row length while adding one bit to its representation.

If the sum of integer values is small, reverse the question. Store the minimum weight required for each exact value. Initialize value zero to weight zero and other values to infinity. For each item update value indices downward, minimizing the old weight against the weight of taking the item. Return the largest value whose minimum weight fits. The table now depends on total value instead of capacity.

### Variations

- **Equal partition** rejects an odd total, then asks whether a subset reaches half the total weight.
- **Unbounded knapsack** allows repeated copies, so increasing capacity order intentionally reads the current row.
- **Exact fill** requires a reachable state at precisely W and forbids treating unused capacity as success.
- **Fractional knapsack** permits splitting packages and admits a greedy density ordering.

## Interview questions

**Q: Why are there n plus one rows?**

Row zero represents an empty pool of items and provides the base for the first decision.

**Q: Why can an item with a lower value still be useful?**

Its smaller weight may let another valuable item fit alongside it.

**Q: Does increasing capacity ever lower the optimum?**

No. Every packing feasible at the smaller capacity remains feasible at the larger one.

**Q: Can the same cell represent different chosen sets?**

Yes. Multiple subsets may earn the same value. The table stores only the best score.

**Q: Why can the compressed loop skip small capacities?**

An item heavier than the column cannot be taken, so that column keeps its previous value.

**Q: What if weights and values are both enormous but n is small?**

Split items into two halves, enumerate subset weights and values in each, and combine compatible pairs after removing dominated options.

## Practice

- [Greedy algorithms](/dsa/greedy/basics) solves the divisible version of this example.
- [Memoization versus tabulation](/dsa/dynamic-programming/memoization-vs-tabulation) explains how to choose an evaluation order.
- [Debug a table update](/debug) with a single item that would fit twice.

## Key takeaways

- A state needs both the available items and the capacity.
- Both take and skip consume the current decision.
- Descending capacity order preserves the previous row.
- Choose a table dimension whose numeric range is manageable.
