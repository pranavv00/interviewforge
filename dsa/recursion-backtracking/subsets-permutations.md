---
title: "Subsets & Permutations"
description: "Distinguish subsets from permutations, trace pick-and-skip decisions, and generate orderings without reusing an item."
difficulty: intermediate
---

Subsets describe which items you choose. Permutations describe the order you put them in. Interviewers ask for both because a small change in what counts as a distinct answer changes the search, the stopping rule, and the cost of returning results.

## In plain English

At an ice cream shop you can choose chocolate, sprinkles, and nuts. Choosing chocolate and then nuts gives the same toppings as choosing nuts and then chocolate. You can answer the toppings question by saying yes or no once for each jar. Saying no to every jar is allowed.

Now imagine tasting all three flavors in a particular order. Chocolate followed by nuts is a different start from nuts followed by chocolate. At each step you can choose any flavor you haven't tasted yet. Once you finish one order, put the last flavor back and see if another choice was possible.

That act of making a choice, exploring it, and undoing it is **backtracking**. You can use one working list for the whole search, provided you restore it whenever you return to an earlier decision.

## How it works

Assume the input contains n distinct items. A **subset** contains any number of those items, each at most once. A **permutation** here contains every item exactly once in a specified order. A **combination** of size k is a subset containing exactly k items.

| Question | Subsets | Permutations |
| --- | --- | --- |
| What does depth d mean? | Decided the first d items | Filled the first d positions |
| What choices remain? | Take or skip item d | Pick any unused item |
| When is an answer complete? | Every item has a decision | Every position has an item |
| How many answers? | 2^n | n! |

For subsets, fix the input order. At index i, append item i, explore index i plus one, then remove the item and explore index i plus one again. At the end save a copy of the list. Each subset specifies exactly one sequence of yes and no decisions. There are two choices for every item, giving `2 × 2 × ... × 2 = 2^n` possible answers.

For permutations, maintain an **invariant**, a fact true at every call. The first d positions form a fixed prefix, and the remaining positions contain each unused item exactly once. Exchange one remaining item with position d, recurse at depth d plus one, then exchange the same positions again. Each branch fixes a different next item. Undoing the exchange restores the pool for its siblings, the other branches of the same call.

The number of choices drops from n to one. Their product is called **factorial**, written `n!`. For an empty input there is one way to order nothing, the empty ordering. This matches `0! = 1`.

### How to spot it

- “All groups, including the empty group” suggests independent yes or no decisions.
- “Choose exactly k people for a committee” suggests combinations with a size limit.
- “All possible seating orders” gives different meanings to different positions.
- “Use each item at most once” suggests an unused region or a flag per item.

## Worked example

Use the distinct letters A, B, and C. On the subset side, taking before skipping produces `ABC, AB, AC, A, BC, B, C, empty`. The count is `2 × 2 × 2 = 8`. To reach AC you take A, skip B, and take C. You never revisit A after choosing C.

For permutations, follow the swaps below. A dash in the prefix column means nothing has been fixed yet. A completed row includes the last position, whose only possible choice is itself.

| Action | Fixed prefix | Array | Answers saved |
| --- | --- | --- | --- |
| Start | - | ABC | 0 |
| Keep A first | A | ABC | 0 |
| Keep B second, finish | ABC | ABC | 1 |
| Exchange B and C, finish | ACB | ACB | 2 |
| Undo and leave A branch | - | ABC | 2 |
| Put B first | B | BAC | 2 |
| Try A then C as second | BAC, BCA | BAC then BCA | 4 |
| Restore original order | - | ABC | 4 |
| Put C first | C | CBA | 4 |
| Try B then A as second | CBA, CAB | CBA then CAB | 6 |
| Undo all exchanges | - | ABC | 6 |

The count is `3 × 2 × 1 = 6`. Notice CBA comes before CAB. The swap method promises every ordering exactly once. It does not promise dictionary order.

> [!WARNING]
> Saving a reference to the working array would make every answer change with later swaps. Save a separate copy or build an immutable string at the moment of success.

## Code

Generate every permutation of a string of distinct uppercase English letters. The brute-force version generates all length n strings with repetition, then rejects any containing repeated characters. It spends O(n × n^n) time with a linear check per candidate. The optimized version never creates such a candidate. The drivers show the brute count and the actual optimized orderings.

### Python

```python
from itertools import product


def brute(s):
    return ["".join(t) for t in product(s, repeat=len(s))
            if len(set(t)) == len(s)]


def permutations(s):
    a = list(s)
    out = []

    def visit(d):
        if d == len(a):
            out.append("".join(a))
            return
        for i in range(d, len(a)):
            a[d], a[i] = a[i], a[d]
            visit(d + 1)
            a[d], a[i] = a[i], a[d]

    visit(0)
    return out


def subsets(s):
    path, out = [], []

    def visit(i):
        if i == len(s):
            out.append("".join(path))
            return
        path.append(s[i])
        visit(i + 1)
        path.pop()
        visit(i + 1)

    visit(0)
    return out


if __name__ == "__main__":
    print(len(brute("ABC")))  # 6
    print(subsets("ABC"))  # ['ABC', 'AB', 'AC', 'A', 'BC', 'B', 'C', '']
    print(" ".join(permutations("ABC")))  # ABC ACB BAC BCA CBA CAB
```

### Java

```java
import java.util.*;

public class Main {
    static void brute(String s, char[] a, int d, List<String> out) {
        if (d == a.length) {
            boolean[] seen = new boolean[26];
            for (char c : a) {
                if (seen[c - 'A']) return;
                seen[c - 'A'] = true;
            }
            out.add(new String(a));
            return;
        }
        for (int i = 0; i < s.length(); i++) {
            a[d] = s.charAt(i);
            brute(s, a, d + 1, out);
        }
    }

    static void swap(char[] a, int i, int j) {
        char t = a[i];
        a[i] = a[j];
        a[j] = t;
    }

    static void visit(char[] a, int d, List<String> out) {
        if (d == a.length) {
            out.add(new String(a));
            return;
        }
        for (int i = d; i < a.length; i++) {
            swap(a, d, i);
            visit(a, d + 1, out);
            swap(a, d, i);
        }
    }

    static void subsets(String s, int i, StringBuilder path, List<String> out) {
        if (i == s.length()) {
            out.add(path.toString());
            return;
        }
        path.append(s.charAt(i));
        subsets(s, i + 1, path, out);
        path.setLength(path.length() - 1);
        subsets(s, i + 1, path, out);
    }

    public static void main(String[] args) {
        List<String> out = new ArrayList<>();
        brute("ABC", new char[3], 0, out);
        System.out.println(out.size()); // 6
        out.clear();
        visit("ABC".toCharArray(), 0, out);
        System.out.println(String.join(" ", out)); // ABC ACB BAC BCA CBA CAB
        out.clear();
        subsets("ABC", 0, new StringBuilder(), out);
        System.out.println(out.size()); // 8
    }
}
```

The subset helpers share the same working path across calls. Removing its last character before the second call makes that call the skip branch. The empty string at the end represents taking nothing.

The first swap puts a candidate into the next fixed position. The second swap reverses it after the child has restored its own changes. This relies on the same promise at every depth. In Java, constructing a String from the array preserves its current characters. In Python, joining the characters produces the same kind of independent snapshot.

## Complexity

| Method | Time including copies | Working space | Stored answers |
| --- | --- | --- | --- |
| Repeated choices then filter | O(n × n^n) | O(n) | O(n × n!) |
| Swap permutations | O(n × n!) | O(n) | O(n × n!) |
| Pick or skip subsets | O(n × 2^n) | O(n) | O(n × 2^n) |

These bounds count character operations for positive n and assume constant-time membership flags. The brute approach has n choices in every position. The improved search has n factorial leaves, each requiring n characters to be written. That output alone sets a lower bound if all strings must be returned. The working array and active calls grow only with depth.

Each item appears in exactly half the subsets because toggling its membership pairs every subset containing it with one omitting it. That gives `n × 2^(n - 1)` stored item occurrences, even before accounting for the lists themselves.

## Common mistakes

- Taking and skipping from the same index prevents progress. Advance in both branches.
- Recording subsets only when the working list reaches length n loses shorter answers. Stop when decisions run out.
- Starting permutation candidates after the last original index chosen misses reversed orders. Consider all unused items.
- Forgetting the reverse swap changes later branches. Restore the exact state seen on entry.
- Treating equal values as distinct when the question wants unique value sequences creates duplicates. Group identical choices at each depth.

## Go deeper

### Repeated values change the search tree

For input AAB, labeling the two copies separately gives `3! = 6` orderings. Every visible string appears twice because exchanging the A labels changes nothing. The distinct count is `3! / 2! = 3`, namely AAB, ABA, and BAA. In general divide n factorial by the product of the factorials of the frequencies.

Generate those strings directly by maintaining a count per value. Choose any value with positive count, decrement it, explore, then increment it. The state now describes what remains available. A single global set of values already tried would prevent legitimate reuse in deeper positions.

### Skipping entire branches

With distinct values and a sorted pool, each first choice owns `(n - 1)!` consecutive results in dictionary order. For ABC and zero-based rank four, each block holds `2! = 2` strings. Integer division gives `4 / 2 = 2`, selecting C, and the remainder is zero, selecting the first order of A and B. The result is CAB. This direct rank-to-order conversion avoids enumerating earlier answers.

### Variations

- **Combination sum** tracks a remaining target and a starting candidate index to avoid reordered duplicates.
- **Palindrome partitioning** chooses a first piece that reads the same backward, then partitions the remaining string.
- **Fixed-size groups** stop when too few remaining items can fill the group.
- **Streaming permutations** send each answer to a consumer immediately to avoid retaining the entire output.

## Interview questions

**Q: Why include the empty subset?**

Skipping every item is a complete and valid decision sequence.

**Q: Why can the swap method avoid a used array?**

The boundary between fixed and remaining positions already encodes membership.

**Q: Can a faster algorithm return all distinct orderings in polynomial time?**

Explicitly writing every answer requires factorially many strings for distinct inputs.

**Q: Why is a shallow copy enough for letters?**

Letters are immutable here. A separate container prevents later position changes from affecting earlier results.

**Q: How can you produce dictionary order?**

Try unused values in sorted order at every depth, using flags or counts to track availability.

**Q: What changes when only existence matters?**

Return as soon as a valid answer appears and consider saving results for repeated states.

## Practice

- [N-Queens](/dsa/recursion-backtracking/n-queens) applies extra rules to a permutation of columns.
- [0/1 knapsack](/dsa/dynamic-programming/0-1-knapsack) combines take-or-skip decisions with a weight limit.
- [Practice choosing a pattern](/patterns) by deciding whether rearranging items changes an answer.

## Key takeaways

- Decide membership for subsets and position for permutations.
- Restore the working state before exploring another branch.
- Snapshot results that must survive later changes.
- Include the cost of writing every answer in your time bound.
