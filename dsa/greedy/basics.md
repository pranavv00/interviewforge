---
title: "Greedy Algorithms"
description: "Prove a greedy choice with fractional knapsack, then test where the same rule fails for whole items and coin change."
difficulty: intermediate
---

A greedy algorithm commits to a locally preferred choice and solves what remains. Interviewers want to hear why that commitment preserves the best possible final answer, especially when a similar-looking problem makes the same choice unsafe.

## In plain English

Imagine a shopping contest with a bag that holds ten kilograms. A six-kilogram package is worth ten points. Each of two five-kilogram packages is worth six. Taking the most valuable package leaves `10 - 6 = 4` kilograms of space. Neither remaining package fits. Taking both smaller ones earns `6 + 6 = 12` points.

Now imagine the packages contain loose material that you can scoop out by weight. Each kilogram from the first package is worth `10 / 6` points. Each kilogram from either other package is worth `6 / 5`. Suddenly you can fill the four remaining kilograms from a second package. The same first choice now makes sense.

The question that changed the answer was whether you can take part of a package. A good greedy argument identifies the exact permission that makes the choice safe.

## How it works

In **fractional knapsack** each item has a positive weight and a nonnegative value. You may take any fraction from zero through one. Taking a fraction gives the same fraction of the value. The objective is to maximize total value without exceeding capacity.

Define **density** as value divided by weight. Sort items by decreasing density. For each item take as much as fits, subtract that weight from the capacity, and add the proportional value. Stop when full or out of items.

Two ideas explain why this works.

- The **greedy-choice property** means some optimal solution agrees with the proposed first choice. We only need one such solution, even if several tie.
- **Optimal substructure** means that after fixing this choice, the remaining part must be optimal for the capacity and items left. Otherwise a better remainder would improve the whole answer.

### Prove the choice by exchange

An **exchange argument** starts with an optimal solution and modifies it to agree with the greedy algorithm without making it worse. Let A be a highest-density item. Suppose the optimal bag contains less of A than the greedy step would take.

If the bag has space, add A until either A is exhausted or the space is filled. This cannot decrease value. If it is full and still lacks some desired A, remove an equal weight of other material and put A in its place. For an exchanged weight x from item B the change in value is `x × (density A - density B)`, which is at least zero.

Repeat until the bag agrees with the first decision. The ability to exchange exactly the requested weight is essential. Apply the same reasoning to the remaining capacity. The **invariant** after each step is that some optimal packing agrees with every choice made so far.

### How to spot it

- “Take any proportion” suggests comparing benefits per unit of a shared resource.
- “Maximize the number of compatible activities” suggests a choice that leaves room for future activities.
- “Make an irreversible decision” calls for an exchange argument or another proof.
- “Choose whole items” should make you test density against leftover capacity before trusting it.

## Worked example

Capacity is ten kilograms. Item A weighs six and is worth ten points. B and C each weigh five and are worth six points. The density comparison can be exact because `10 × 5 = 50` exceeds `6 × 6 = 36`. Keep B before C to resolve their tie.

| Step | Remaining capacity before | Weight taken | Gain | Capacity after | Total |
| --- | --- | --- | --- | --- | --- |
| Start | 10 | 0 | 0 | 10 | 0 |
| A | 10 | 6 | 6 × 10 / 6 = 10 | 4 | 10 |
| B | 4 | 4 | 4 × 6 / 5 = 4.8 | 0 | 14.8 |
| C | 0 | 0 | 0 | 0 | 14.8 |

Check the exchange directly. Start from a full bag holding only B and C, worth 12. Replace six kilograms of that material with A. The removed value is `6 × 6 / 5 = 7.2`. The gain is `10 - 7.2 = 2.8`, so the new total is `12 + 2.8 = 14.8`.

> [!TIP]
> When a density rule looks plausible, try to complete the sentence “I can replace exactly this much of a worse item because…” If the item is indivisible, that step needs a different argument.

## Code

The brute-force method tries every order, filling as much as possible from each item in turn. The exchange proof guarantees that at least one such ordering is optimal. Trying all n factorial orders with a linear evaluation takes O(n × n!) time and O(n) working space. Sorting directly finds a suitable order in O(n log n) time.

Use positive integer weights, nonnegative integer values and capacity, all within Java int range. Comparisons use exact fractions in Python and cross products widened to long in Java. The displayed totals use floating-point arithmetic, rounded to one decimal place for this example.

### Python

```python
from fractions import Fraction
from itertools import permutations


def fill(items, capacity):
    total = 0.0
    for weight, value in items:
        take = min(weight, capacity)
        total += take * value / weight
        capacity -= take
        if capacity == 0:
            break
    return total


def brute(items, capacity):
    return max(fill(order, capacity) for order in permutations(items))


def greedy(items, capacity):
    order = sorted(items, key=lambda p: Fraction(p[1], p[0]), reverse=True)
    return fill(order, capacity)


if __name__ == "__main__":
    items = [(6, 10), (5, 6), (5, 6)]
    print(f"{brute(items, 10):.1f}")   # 14.8
    print(f"{greedy(items, 10):.1f}")  # 14.8
```

### Java

```java
import java.util.*;

public class Main {
    static double fill(int[][] items, int capacity) {
        double total = 0;
        for (int[] item : items) {
            int take = Math.min(item[0], capacity);
            total += (double) take * item[1] / item[0];
            capacity -= take;
            if (capacity == 0) break;
        }
        return total;
    }

    static void swap(int[][] a, int i, int j) {
        int[] t = a[i];
        a[i] = a[j];
        a[j] = t;
    }

    static double brute(int[][] a, int i, int capacity) {
        if (i == a.length) return fill(a, capacity);
        double best = 0;
        for (int j = i; j < a.length; j++) {
            swap(a, i, j);
            best = Math.max(best, brute(a, i + 1, capacity));
            swap(a, i, j);
        }
        return best;
    }

    static double greedy(int[][] items, int capacity) {
        int[][] a = items.clone();
        Arrays.sort(a, (x, y) -> Long.compare(
            (long) y[1] * x[0], (long) x[1] * y[0]));
        return fill(a, capacity);
    }

    public static void main(String[] args) {
        int[][] items = {{6,10}, {5,6}, {5,6}};
        System.out.printf(Locale.ROOT, "%.1f%n", brute(items, 0, 10)); // 14.8
        System.out.printf(Locale.ROOT, "%.1f%n", greedy(items, 10)); // 14.8
    }
}
```

In Java the cast comes before multiplication so the product is computed in a wider type. Returning a negative comparison when the first density is higher places it earlier. Python uses each weight and value pair to construct an exact sorting key. Neither driver relies on rounded densities to decide the order.

## Complexity

| Approach | Worst time | Extra space |
| --- | --- | --- |
| Enumerate orders | O(n × n!) | O(n) |
| Sort by density and scan | O(n log n) | O(n) |
| Scan already ordered items | O(n) | O(1) |

The brute method generates `n × (n - 1) × ... × 1` orders. For the optimized solution, sorting dominates one pass that reads at most n items. The examples create ordered copies to preserve the caller's order. These bounds assume fixed-width input arithmetic and constant-cost comparisons. Reading already sorted items needs only the remaining capacity and total.

## Common mistakes

- Choosing the highest total value ignores how much space it consumes. Compare value per unit when fractions are legal.
- Comparing rounded densities can reverse two close choices. Use exact fractions or safe cross multiplication.
- Applying the exchange proof to whole items assumes you can remove any weight. Test indivisible cases separately.
- Adding the entire item's value for a partial scoop overcounts the gain. Multiply by the fraction actually taken.
- Treating a few successful examples as proof overlooks adversarial inputs. Show that an optimum survives each commitment.

## Go deeper

### Find a counterexample before writing code

With unlimited coins of values 1, 3, and 4, make a total of 6 using the fewest coins. Largest-first chooses `4 + 1 + 1 = 6`, spending three coins. The alternative `3 + 3 = 6` spends two. One coin cannot make 6, so two is optimal. Replacing a smaller coin by a larger one changes the remaining amount and can force several extra coins. The equal-weight exchange from fractional packing has no equivalent here.

Dynamic programming can retain the best known count for each smaller amount and compare possible final coins. It also uses optimal substructure. What it avoids is committing to a single denomination before comparing the remainders.

### Use a relaxed problem as a bound

Allowing fractions enlarges the set of legal packings. Every whole-item solution is still allowed, so the fractional optimum is an upper bound on the whole-item optimum. In a search over whole-item choices, add the value already fixed to the best fractional completion of the remaining capacity. If even that optimistic total cannot beat the best complete packing found, discard the branch. This technique is called **branch and bound**. Use exact arithmetic or safe rounding upward when pruning so numerical error cannot discard a better answer.

### Variations

- **Interval scheduling** picks the earliest compatible finish to maximize the number of activities.
- **Optimal merge cost** combines the two smallest file sizes repeatedly when each merge costs their sum.
- **Huffman coding** repeatedly joins the two least frequent nodes to construct a minimum weighted-length binary prefix code.
- **Fractional packing with limited supplies** caps each item's contribution at its available weight before proceeding.

## Interview questions

**Q: Does a greedy algorithm always start by sorting?**

No. Some problems expose the next choice during a scan or through a priority queue.

**Q: Why can two equal-density items be exchanged?**

Equal weights from either produce the same value, so any split respecting supplies gives the same contribution.

**Q: What if capacity exceeds total supply?**

Take all available material. With nonnegative values there is no benefit to discarding any.

**Q: Why does optimal substructure alone fall short?**

It describes the remainder after a choice. It does not tell you which first choice preserves an optimum.

**Q: How many partially taken items does this scan need?**

At most one. A partial take fills all remaining capacity.

**Q: Can a fractional answer help solve an indivisible problem?**

Yes. It bounds the best possible whole-item value from above and can eliminate unpromising search branches.

## Practice

- [0/1 knapsack](/dsa/dynamic-programming/0-1-knapsack) solves the same example with indivisible packages.
- [Interval scheduling](/dsa/greedy/interval-scheduling) proves a different greedy choice by exchange.
- [Practice in a mock interview](/mock) by stating the assumption that makes the exchange legal.

## Key takeaways

- State exactly what the local choice optimizes.
- Prove an optimal solution can agree with that choice.
- Density works when equal weights can be exchanged freely.
- A small counterexample can rule out an appealing greedy rule.
