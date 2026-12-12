---
title: "How to Approach Any Coding Problem"
description: "A calm, repeatable six-step workflow for tackling unfamiliar coding questions, communicating clearly, and getting unstuck."
difficulty: beginner
---

Staring at a blank editor when you meet an unfamiliar problem is one of the hardest parts of coding interviews. Beginners often assume strong engineers spot the optimal trick immediately. In reality, experienced engineers rely on a repeatable process that breaks a vague prompt into small, verifiable steps.

Using the same structured workflow keeps you calm under pressure, surfaces edge cases before you write code, and gives your interviewer clear checkpoints to follow.

## In plain English

Imagine assembling a complicated piece of furniture without rushing. Before picking up a screwdriver, you check the parts list, lay out a few pieces to see how they fit, try the simplest assembly, and only then look for shortcuts.

Coding interviews work the same way. You first make sure you understand the exact rules, test tiny examples by hand, propose a straightforward working solution, and then trim out repeated work before writing final code.

## How it works

Use these six steps to go from a prompt to a tested solution.

```text
1. Understand   --> Restate goal, inputs, outputs, and constraints
2. Examples     --> Trace 2-3 small cases plus edge cases by hand
3. Brute force  --> State the simplest correct approach first
4. Optimize     --> Spot repeated work and remove it
5. Implement    --> Write clean code from your verified plan
6. Review       --> Dry-run variables line by line, state Big-O
```

1. **Understand the problem:** Read the prompt twice and state the **inputs** (data passed in) and **outputs** (value returned) in your own words. Ask about **constraints** (limits on input size and values): can the list be empty, contain negative numbers or duplicates, and how large can `n` get?
2. **Make examples:** Invent one ordinary input and at least two **edge cases** (boundary inputs such as an empty array, duplicates, or a single item). Writing concrete inputs forces hidden rules into the open.
3. **Propose brute force first:** A **brute-force solution** checks all candidates directly without clever tricks. Sharing it takes twenty seconds, proves you understand the problem, and exposes what work is being repeated.
4. **Optimize repeated work:** Ask *"What is the inner loop re-computing or re-scanning?"* Replacing a repeated linear scan with a hash set, sorting, or two pointers is usually where the optimal solution lives.
5. **Implement cleanly:** Use descriptive names (`seen`, `needed`, `left`), handle empty or impossible inputs near the top, and briefly explain each block as you write it.
6. **Review with a dry run:** Walk through your finished code line by line on actual values, updating variables by hand before saying you are done.

> [!TIP]
> Never write code until you can explain your plan in two or three plain sentences and confirm it works on your small examples.

### How to spot it

When your mind goes blank during step 4, let the problem statement's constraints point you toward the missing optimization:

- **"Unsorted array, find a pair or match fast"**: Store visited items in a hash map or hash set to trade `O(n)` memory for `O(1)` average lookup.
- **"Input is sorted" or "order can be changed"**: Try binary search (`O(log n)`) or two pointers (`O(n)`).
- **"Contiguous subarray or substring"**: Look for sliding window (positive/monotonic rules) or prefix sums (exact sums with negatives).
- **"Input size is tiny (`n <= 20`)" or "generate all combinations"**: Think recursion and backtracking.
- **If you are still stuck**: Shrink the input to two or three elements, solve it by hand, and watch what your own eyes scan twice.

## Worked example

Consider this prompt: *"Given an integer array `nums` and an integer `target`, return `true` if any two distinct indices hold values summing to `target`, and `false` otherwise."*

Let's trace the optimal one-pass approach on `nums = [4, 1, 5, 3]` with `target = 6`. At each element `num`, we compute its **complement** (`needed = target - num`) and check `seen` *before* adding `num` so an element is never paired with itself.

| Step | Index `i` | `num` | `needed = 6 - num` | `needed` in `seen`? | `seen` after step |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `0` | `4` | `2` | No | `{4}` |
| 2 | `1` | `1` | `5` | No | `{4, 1}` |
| 3 | `2` | `5` | `1` | Yes | Return `True` |

Notice how testing edge cases earlier saves you from bugs:
- On `nums = [3, 4], target = 6`: checking `3 in seen` before inserting `3` prevents matching index `0` with itself, returning `False`.
- On `nums = [3, 3], target = 6`: the first `3` enters `seen`, and the second `3` finds `3` already in `seen`, returning `True`.

## Code

### Brute force (`O(n^2)` time, `O(1)` space)

Start with the direct nested-loop baseline. Starting `j` at `i + 1` ensures we never pair an element with itself.

```python
def has_pair_sum_brute(nums: list[int], target: int) -> bool:
    n = len(nums)
    for i in range(n):
        for j in range(i + 1, n):
            if nums[i] + nums[j] == target:
                return True
    return False


if __name__ == "__main__":
    print(has_pair_sum_brute([4, 1, 5, 3], 6))  # True
    print(has_pair_sum_brute([3, 4], 6))        # False
```

### Optimal (`O(n)` average time, `O(n)` space)

The inner loop repeatedly scans the rest of the array asking *"does `target - nums[i]` exist?"* Storing already-visited values in a hash set turns each scan into an `O(1)` average lookup.

```python
def has_pair_sum(nums: list[int], target: int) -> bool:
    seen: set[int] = set()
    for num in nums:
        needed = target - num
        if needed in seen:
            return True
        seen.add(num)
    return False


if __name__ == "__main__":
    print(has_pair_sum([4, 1, 5, 3], 6))  # True
    print(has_pair_sum([3, 3], 6))        # True
    print(has_pair_sum([3, 4], 6))        # False
```

```java
import java.util.HashSet;
import java.util.Set;

public class Main {
    public static boolean hasPairSum(int[] nums, int target) {
        Set<Long> seen = new HashSet<>();
        for (int num : nums) {
            long needed = (long) target - num;
            if (seen.contains(needed)) {
                return true;
            }
            seen.add((long) num);
        }
        return false;
    }

    public static void main(String[] args) {
        System.out.println(hasPairSum(new int[]{4, 1, 5, 3}, 6)); // true
        System.out.println(hasPairSum(new int[]{3, 3}, 6));       // true
        System.out.println(hasPairSum(new int[]{3, 4}, 6));       // false
    }
}
```

Checking `seen.contains(needed)` before `seen.add((long) num)` is the subtle invariant: it guarantees two *distinct* indices form the sum without needing index tracking.

### Variations

- **Return the two indices (Two Sum)**: Store `{num: index}` in a hash map instead of a hash set so you can return `[seen[needed], i]`.
- **Sorted input array**: Use left and right [Two Pointers](/dsa/arrays/two-pointer) moving inward for `O(n)` time and `O(1)` extra space.
- **Three Sum (`a + b + c == 0`)**: Sort the array (`O(n log n)`), fix one element `a`, and run two pointers on the suffix, skipping duplicates.
- **Subarray Sum Equals K**: Track cumulative sums in a frequency map using [Prefix Sum](/dsa/arrays/prefix-sum) to count matching contiguous ranges.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (nested loops) | `O(n^2)` | `O(1)` | Checks up to `n(n - 1) / 2` pairs using only loop counters |
| Optimal (hash set) | `O(n)` average | `O(n)` | Each element triggers one `O(1)` lookup and at most one insert |

Trading `O(n)` memory for a hash set eliminates the repeated inner scan, cutting runtime from quadratic to linear.

## Common mistakes

- **Jumping into code after reading once:** People miss constraints like duplicates, negative numbers, or return types (`-1` vs empty array), forcing a full rewrite mid-interview. Always clarify constraints and trace two small examples first.
- **Hiding the brute-force baseline:** Skipping the naive plan makes it look like you are guessing when an optimization stalls. State the brute-force complexity in 20 seconds, then explicitly name the repeated work you want to eliminate.
- **Updating state before checking the invariant:** Calling `seen.add(num)` before `if needed in seen` falsely returns `True` on `[3, 4], target = 6` because `3` matches itself. Always test self-reuse and duplicate inputs.
- **Going silent when stuck:** Sitting quietly leaves the interviewer with no signal to help you. Share what repeated work you see and which data structures you are considering so they can nudge you productively.

## Go deeper

Senior interviews evaluate the same problem-solving loop against production constraints rather than fixed textbook assumptions:

- **Input scale vs. memory budget:** If `nums` fits in L2 cache or memory is strictly bounded (`O(1)` auxiliary space), sorting in place (`O(n log n)` time) followed by two pointers can beat a hash table in both memory footprint and cache locality.
- **Streaming vs. static data:** If integers arrive as an unbounded stream (`add(x)`, `find(target)`), you must balance read vs. write frequency—storing a frequency map makes `add` `O(1)` and `find` `O(n)` over unique keys, whereas precomputing all sums flips the cost.
- **Integer overflow and edge bounds:** In Java or C++, `target - num` can overflow 32-bit `int` if `target` is positive and `num` is `Integer.MIN_VALUE`; widen before subtracting with Java `long` or C++ `long long`. Java wraps on signed overflow, while C++ signed overflow is undefined.

## Interview questions

**Q:** Why should I explain a brute-force solution if I already know it is too slow?
**A:** It proves you understand the problem specification, sets a verified correctness baseline, gives you a concrete bottleneck to optimize, and can earn partial credit if you run short on time on a follow-up optimization.

**Q:** What five clarifying questions cover most array and string prompts?
**A:** Ask whether the input can be empty, whether it is sorted, whether negative values or duplicates are allowed, what maximum `n` to expect (to target `O(n)` vs `O(n log n)`), and what to return when no valid answer exists.

**Q:** How do you prevent reusing the same element in the one-pass hash set approach?
**A:** Query `target - num` in `seen` *before* inserting `num`. Because `seen` only holds elements from earlier indices `0..i-1`, any match automatically comes from a distinct earlier index.

**Q:** When is sorting plus two pointers better than a hash set for pair sum?
**A:** When extra memory is constrained (`O(1)` auxiliary space with an in-place sort such as iterative heapsort if mutation is allowed), when the input is already sorted, or when you need to return values rather than original indices and want predictable worst-case behavior without hash collisions.

**Q:** What should you do if you cannot find the `O(n)` solution after five minutes?
**A:** Tell the interviewer what bottleneck you are trying to remove, test a tiny 3-element example by hand, ask if sorting helps, and implement the clean brute-force solution if needed so you still demonstrate working code before exploring hints.

## Practice

- [Big-O for Beginners](/dsa/fundamentals/reading-big-o) — learn how to read complexity directly from loops and built-in calls.
- [Sets & Uniqueness](/dsa/hashing/set-usage) — master `O(1)` membership checks and deduplication patterns.
- [Pattern Trainer](/patterns) — practice spotting the right algorithm from problem cues in 30 seconds.
- [AI Mock Interview](/mock) — rehearse explaining your six steps out loud under realistic follow-ups.

## Key takeaways

- Follow the six-step loop every time: understand, make examples, brute force, optimize, implement, and dry-run.
- Small normal and edge-case examples catch self-reuse, duplicates, and empty inputs before you write code.
- Naming the repeated work in a brute-force loop usually points directly to the optimal data structure.
- Trace finished code variable by variable on real values before declaring yourself done.
