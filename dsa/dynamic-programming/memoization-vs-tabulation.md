---
title: "DP: Memoization vs Tabulation"
description: "Compare top-down caching with bottom-up tables by tracing Fibonacci calls, counting repeated work, and reducing storage to two values."
difficulty: intermediate
---

Dynamic programming (DP) solves a problem by reusing answers to smaller questions. Interviewers ask you to compare memoization and tabulation because choosing what to remember, when to compute it, and when to discard it matters more than memorizing a loop.

## In plain English

Imagine doing a long worksheet. Several questions ask for the same multiplication. The first time you work out `12 × 12 = 144`, put the result on a sticky note. When another question needs it, read the note. This is **memoization**, saving answers as you encounter them.

Alternatively, look at the worksheet before starting. Make a table of smaller calculations in an order that puts every ingredient before the question that needs it. Build upward like a house whose next floor requires the one below. This is **tabulation**, filling answers in a planned order.

Both approaches can produce the same notes. The first discovers what to compute while working backward from the goal. The second begins with known answers and works forward.

## How it works

A **state** is a precise description of one smaller question. Its answer must depend only on that description and any fixed input. A **transition** says how to combine smaller answers. A **base case** supplies an answer without needing any other state.

Consider the Fibonacci sequence. Each number after the first two is the sum of the two immediately before it. Number the positions starting at zero.

| Ingredient | Definition |
| --- | --- |
| State | F(i) is the number at position i |
| Base cases | F(0) = 0 and F(1) = 1 |
| Transition | F(i) = F(i - 1) + F(i - 2) for i at least 2 |
| Requested answer | F(n) for a nonnegative integer n |
| Bottom-up order | Increasing i from zero through n |

A direct recursive function calls itself for both earlier positions. Draw part of the resulting call tree for position five.

```text
                 F(5)
               /      \
            F(4)      F(3)
           /    \     /   \
        F(3)   F(2) F(2) F(1)
       /    \
    F(2)   F(1)
```

The same state F(3) appears below both F(5) and F(4). This is **overlap**, where different paths ask the same question. Because i decreases on every dependency, no state needs its own unfinished answer.

### Memoization from the top down

Start at F(n). Before doing work, check a **cache**, storage indexed by the state. Return the saved answer if present. Otherwise compute it using the same cached function for smaller states, save it, and return it. The invariant, or promise, is that every filled cache entry equals the complete answer for its index.

### Tabulation from the bottom up

Write the available base cases first. Before filling position i, every earlier position is already correct. The transition reads two of those finished positions and adds them, preserving the promise. At the end the table contains the requested answer.

For optimization problems another idea is **optimal substructure**. Once you fix a choice, a best solution can use a best solution to the remaining question. If a better remainder existed, substituting it would improve the original solution. Fibonacci illustrates reuse without needing a minimum or maximum.

### How to spot it

- “How many ways?” Look for smaller counts that combine without double counting.
- “Minimum cost” or “maximum reward” suggests comparing choices that lead to repeated states.
- “The same arguments appear in different branches” suggests caching.
- “Only a few previous answers are read” suggests a smaller rolling table.

## Worked example

Compute F(6). A top-down search that evaluates the first argument first asks for `6 → 5 → 4 → 3 → 2 → 1` and then 0. The table below shows the bottom-up fill. A dash means an entry has not been written yet.

| Position | Calculation | Table from index 0 through 6 |
| --- | --- | --- |
| 0 | Base value 0 | 0, -, -, -, -, -, - |
| 1 | Base value 1 | 0, 1, -, -, -, -, - |
| 2 | 1 + 0 = 1 | 0, 1, 1, -, -, -, - |
| 3 | 1 + 1 = 2 | 0, 1, 1, 2, -, -, - |
| 4 | 2 + 1 = 3 | 0, 1, 1, 2, 3, -, - |
| 5 | 3 + 2 = 5 | 0, 1, 1, 2, 3, 5, - |
| 6 | 5 + 3 = 8 | 0, 1, 1, 2, 3, 5, 8 |

On the return trip in memoization, F(2) completes after both base cases. F(3) reuses F(1), F(4) reuses F(2), F(5) reuses F(3), and F(6) reuses F(4). Both methods evaluate exactly `6 - 1 = 5` additions. The order of the two base cases can differ without changing the result.

> [!TIP]
> To test a state definition, imagine two different histories leading to the same cache key. If they have different legal next moves or different future costs, the key probably lacks essential information.

## Code

The brute-force recursive version has an O(2^n) time upper bound and O(n) stack space. The other versions compute each needed sum once. Use nonnegative n small enough for the result to fit in a signed Java long. Keep the brute-force driver small because its repeated calls grow exponentially.

### Python

```python
from functools import lru_cache


def brute(n):
    if n < 2:
        return n
    return brute(n - 1) + brute(n - 2)


def memo(n):
    @lru_cache(maxsize=None)
    def f(i):
        if i < 2:
            return i
        return f(i - 1) + f(i - 2)

    return f(n)


def table(n):
    if n == 0:
        return 0
    dp = [0] * (n + 1)
    dp[1] = 1
    for i in range(2, n + 1):
        dp[i] = dp[i - 1] + dp[i - 2]
    return dp[n]


def rolling(n):
    if n == 0:
        return 0
    a, b = 0, 1
    for _ in range(2, n + 1):
        a, b = b, a + b
    return b


if __name__ == "__main__":
    print(brute(6), memo(6), table(6), rolling(6))  # 8 8 8 8
```

### Java

```java
public class Main {
    static long brute(int n) {
        if (n < 2) return n;
        return brute(n - 1) + brute(n - 2);
    }

    static long memo(int n, Long[] cache) {
        if (cache[n] == null) {
            cache[n] = n < 2 ? (long) n :
                memo(n - 1, cache) + memo(n - 2, cache);
        }
        return cache[n];
    }

    static long table(int n) {
        if (n == 0) return 0;
        long[] dp = new long[n + 1];
        dp[1] = 1;
        for (int i = 2; i <= n; i++)
            dp[i] = dp[i - 1] + dp[i - 2];
        return dp[n];
    }

    static long rolling(int n) {
        if (n == 0) return 0;
        long a = 0, b = 1;
        for (int i = 2; i <= n; i++) {
            long next = a + b;
            a = b;
            b = next;
        }
        return b;
    }

    public static void main(String[] args) {
        int n = 6;
        System.out.println(brute(n) + " " + memo(n, new Long[n + 1])
            + " " + table(n) + " " + rolling(n)); // 8 8 8 8
    }
}
```

Python's cache belongs to the inner function created for a single call. Java uses boxed Long entries so null can mean unknown while zero remains a legitimate answer. The tabulated versions handle zero before writing position one. The rolling versions compute the new sum from both old values before discarding the older one.

## Complexity

| Approach | Time | Extra storage | Call stack |
| --- | --- | --- | --- |
| Brute recursion | O(2^n) upper bound | O(1) outside calls | O(n) |
| Memoization | O(n) | O(n) | O(n) |
| Tabulation | O(n) | O(n) | O(1) |
| Rolling values | O(n) | O(1) | O(1) |

These bounds count fixed-width arithmetic and assume constant-time cache access on average. Brute recursion makes at most two children per call with depth at most n. The tighter call count follows `C(n) = 1 + C(n - 1) + C(n - 2)` with `C(0) = C(1) = 1`. For six the counts are `1, 1, 3, 5, 9, 15, 25`. Only seven distinct indices appear. Saving results replaces repeated expansions with lookups.

## Common mistakes

- Caching by index while another input such as remaining budget changes mixes different questions. Include every changing dependency.
- Using zero as the unknown marker recomputes legitimate zero results. Use membership, null, or a separate flag.
- Calling the uncached helper inside the cached one leaves most repetition intact. Recurse through the cache.
- Filling a table before its inputs are ready reads defaults as answers. Draw dependencies and order the loops accordingly.
- Updating one rolling variable too early loses an old addend. Compute a temporary sum or assign simultaneously.

## Go deeper

### Count reachable states and transition work

Think of states as vertices in a dependency graph. Draw an arrow from a prerequisite to the state that needs it. A **topological order** puts each prerequisite before every state consuming it. A bottom-up loop implements such an order. Memoization discovers dependencies from the target and fills entries when recursive calls return.

With a table covering every possible state, top-down computation can still save work if only a few states are reachable, but allocating and initializing a dense table already costs time. A dictionary can store only reached entries at the cost of hashing and additional memory per entry. In Fibonacci almost every earlier position is needed, so a compact array or two variables are natural choices.

Time depends on the work per state too. A problem with n states that each inspect all earlier states can take `0 + 1 + ... + (n - 1) = n(n - 1)/2` comparisons. Caching each answer once alone cannot guarantee linear time.

### When rolling storage is safe

After computing F(i), future transitions need only F(i) and F(i minus one) from the completed prefix. Older values can be forgotten. If the caller wants the entire sequence, losing those values changes the output contract. In optimization problems the same issue arises when the caller wants the choices that produced the best score. Keep predecessor information or plan a reconstruction pass.

For arbitrarily large integers, a constant number of variables can still occupy increasing numbers of bits. Reporting constant storage in machine words assumes values fit in those words.

### Variations

- **Climbing stairs** counts one-step and two-step endings with one way to climb zero steps.
- **House robber** compares skipping the current house with taking it and skipping its neighbor.
- **Word break** marks a prefix reachable if a dictionary word follows an already reachable prefix.
- **Longest common subsequence** uses two prefix lengths to describe the remaining comparison.

## Interview questions

**Q: Can memoization use an array?**

Yes. Dense integer keys make an array convenient. The defining feature is computing a result when requested.

**Q: Does tabulation always compute every imaginable state?**

No. A planned order can cover only a useful subset when you know that subset in advance.

**Q: Why can memoization still overflow the call stack?**

The initial chain of unresolved calls may be long even when later requests reuse answers.

**Q: What if a state depends on itself before it is cached?**

Ordinary memoization cannot return a completed value yet. Revisit the state definition or use a method suited to cyclic dependencies.

**Q: How do you estimate the benefit of caching?**

Compare the number of distinct reached states with the number of repeated calls, then account for transition and lookup costs.

**Q: Why keep a full table after finding a rolling solution?**

Later queries or reconstruction may require older entries that the rolling computation discards.

## Practice

- [Recursion](/dsa/recursion-backtracking/basics) traces active calls and returns.
- [0/1 knapsack](/dsa/dynamic-programming/0-1-knapsack) shows why a compressed table needs a specific update order.
- [Longest increasing subsequence](/dsa/dynamic-programming/long-increasing-subsequence) illustrates many transitions per state.
- [Debug a recurrence](/debug) by checking the first two inputs.

## Key takeaways

- Define the state, transition, and base cases before choosing storage.
- Memoization requests answers on demand.
- Tabulation computes answers in dependency order.
- Discard an entry only when no remaining computation or output needs it.
