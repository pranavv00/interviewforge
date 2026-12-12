---
title: "Recursion Basics"
description: "Understand base cases, call stacks, and how breaking a problem into smaller self-similar subproblems powers trees and backtracking."
difficulty: beginner
---

**Recursion** is a technique where a function solves a problem by calling itself on smaller versions of the same problem until it hits a simple stopping point. It forms the backbone of tree traversals, divide-and-conquer sorting, graph search, and dynamic programming.

## In plain English

Imagine standing in line at a movie theater and wanting to know your row number in the dark. You tap the person in front of you and ask: *"What row are you in?"* They don't know either, so they tap the person ahead of them, and the question ripples forward until it reaches someone sitting in Row 1 against the front wall.

That front person says *"Row 1"* without asking anyone else. Now each person adds `1` and passes the answer backward (`1 -> 2 -> 3 -> ...`) until you get your exact row. Asking the smaller question forward is the **recursive step**; reaching the front wall is the **base case**.

## How it works

Every sound recursive function has three essential parts:

1. **Base case:** A small input whose answer is known directly, stopping further recursive calls. Without it, calls can hit a recursion limit or exhaust the stack.
2. **Recursive step:** Breaking the problem into one or more strictly smaller subproblems that move closer to the base case.
3. **Combination (return step):** Using the subproblem return values to compute the answer for the current call.

```text
climb_ways(4)
  |-- climb_ways(3)
  |     |-- climb_ways(2)  --> returns 2 (base)
  |     +-- climb_ways(1)  --> returns 1 (base)
  |     returns 2 + 1 = 3
  +-- climb_ways(2)        --> returns 2 (base)
  returns 3 + 2 = 5
```

When a function calls itself, the runtime pauses the caller and pushes a **stack frame** (holding its parameters, local variables, and the line to return to) onto the **call stack**. Frames stay suspended in Last-In, First-Out order until inner calls return. That is why recursion automatically consumes `O(depth)` memory even when you create no arrays.

> [!TIP]
> Avoid tracing a whole recursion tree inside your head while writing code. Verify the **base case**, verify that every recursive call shrinks toward it, and trust the **recursive leap of faith**: assume the smaller call returns the right answer.

### How to spot it

Problem statements often cue recursive thinking with these phrases:

- **"Tree", "nested folder", or "hierarchical JSON"**: Trees are defined recursively (a node plus left/right subtrees), making DFS traversal naturally recursive.
- **"Divide into halves and combine"**: Signals recursive divide-and-conquer ([Merge Sort](/dsa/sorting/merge-sort), [Quick Sort](/dsa/sorting/quick-sort)).
- **"Generate all subsets, permutations, or valid combinations"**: Backtracking explores choices one decision deep at a time.
- **"Number of ways to reach step `n`"**: Recurrence relations (`f(n) = f(n - 1) + f(n - 2)`) start cleanly as recursion before adding memoization.

## Worked example

Consider **Climbing Stairs**: you are climbing a staircase with `n` positive steps and can climb `1` or `2` steps at a time. How many distinct ways can you reach step `n`?

To land on step `n`, your last move came either from step `n - 1` (one step) or step `n - 2` (two steps), so `ways(n) = ways(n - 1) + ways(n - 2)` with base cases `ways(1) = 1` and `ways(2) = 2` (`ways(n) = 0` for `n <= 0`).

Let's trace the call stack for `ways(4)` (brute-force recursion, showing frames as they push and pop):

| Step | Event | Active Call Stack (bottom -> top) | Action / Return |
| :--- | :--- | :--- | :--- |
| 1 | Call `ways(4)` | `[w(4)]` | Needs `w(3) + w(2)` |
| 2 | Call `ways(3)` | `[w(4), w(3)]` | Needs `w(2) + w(1)` |
| 3 | Call `ways(2)` | `[w(4), w(3), w(2)]` | Base case: returns `2` |
| 4 | Call `ways(1)` | `[w(4), w(3), w(1)]` | Base case: returns `1` |
| 5 | Resume `ways(3)` | `[w(4), w(3)]` | Computes `2 + 1`, returns `3` |
| 6 | Call `ways(2)` again | `[w(4), w(2)]` | Base case: returns `2` |
| 7 | Resume `ways(4)` | `[w(4)]` | Computes `3 + 2`, returns `5` |

Notice step 6: naive recursion re-computes `ways(2)`. For `n = 40`, the call count follows `C(1) = C(2) = 1` and `C(n) = 1 + C(n - 1) + C(n - 2)`, giving `204,668,309` calls for just 40 distinct inputs. Saving each finished result in a cache (**memoization**) computes every subproblem at most once.

## Code

### Brute force (`O(2^n)` time, `O(n)` stack space)

Direct recursion mirrors the recurrence cleanly but explodes exponentially because each call spawns two branches without caching repeated states.

```python
def climb_stairs_brute(n: int) -> int:
    if n <= 0:
        return 0
    if n <= 2:
        return n
    return climb_stairs_brute(n - 1) + climb_stairs_brute(n - 2)


if __name__ == "__main__":
    print(climb_stairs_brute(4))  # 5
    print(climb_stairs_brute(5))  # 8
```

### Optimal memoized recursion (`O(n)` time, `O(n)` space)

Adding a dictionary (`memo`) turns repeated branches into `O(1)` lookups, preserving the recursive structure while cutting runtime from exponential to linear.

```python
def climb_stairs(n: int) -> int:
    if n <= 0:
        return 0

    memo: dict[int, int] = {1: 1, 2: 2}

    def solve(step: int) -> int:
        if step in memo:
            return memo[step]
        memo[step] = solve(step - 1) + solve(step - 2)
        return memo[step]

    return solve(n)


if __name__ == "__main__":
    print(climb_stairs(4))   # 5
    print(climb_stairs(5))   # 8
    print(climb_stairs(10))  # 89
```

```java
import java.util.HashMap;
import java.util.Map;

public class Main {
    public static int climbStairs(int n) {
        if (n > 45) {
            throw new ArithmeticException("count exceeds int range");
        }
        if (n <= 0) {
            return 0;
        }
        Map<Integer, Integer> memo = new HashMap<>();
        memo.put(1, 1);
        memo.put(2, 2);
        return solve(n, memo);
    }

    private static int solve(int step, Map<Integer, Integer> memo) {
        if (memo.containsKey(step)) {
            return memo.get(step);
        }
        int ways = solve(step - 1, memo) + solve(step - 2, memo);
        memo.put(step, ways);
        return ways;
    }

    public static void main(String[] args) {
        System.out.println(climbStairs(4));  // 5
        System.out.println(climbStairs(5));  // 8
        System.out.println(climbStairs(10)); // 89
    }
}
```

Java’s `int` fits `ways(45) = 1,836,311,903`. The next count is `1,134,903,170 + 1,836,311,903 = 2,971,215,073`, so use `BigInteger` for larger inputs. The table counts each arithmetic operation as constant time.

Checking `memo` before recursing prevents recomputing `solve(k)` for any `k` already solved. Note that we can optimize space further down to `O(1)` by iterating bottom-up with two rolling variables (`prev2`, `prev1`)—the bridge from recursion to dynamic programming.

### Variations

- **Tree Depth & Traversals**: Recurse on `node.left` and `node.right`, returning `0` on `None` (`O(n)` time, `O(height)` stack space).
- **Fast Exponentiation (`pow(x, n)`)**: Compute `half = pow(x, n // 2)` once rather than twice to keep complexity `O(log n)` instead of `O(n)`.
- **Sum / Reverse an Array Recursively**: Pass `(arr, index)` rather than slicing `arr[1:]` so each call stays `O(1)` work instead of copying `O(n)` slices.
- **Subsets and Permutations**: Append a choice, recurse, and pop the choice afterward to explore all branches with [Backtracking](/dsa/recursion-backtracking/subsets-permutations).

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force recursion | `O(2^n)` | `O(n)` | Each non-base call branches twice. The tight time bound is `Θ(φ^n)` with `φ = (1 + √5) / 2` |
| Memoized recursion | `O(n)` | `O(n)` | Solves each state `1..n` once, storing `O(n)` cache + stack frames |

Caching solved subproblems prunes overlapping branches in the call tree, reducing work from exponential to linear while stack depth remains `O(n)`.

## Common mistakes

- **Missing or unreachable base case:** Calling `solve(n)` without stopping at `n <= 2` (or passing `n` unchanged instead of `n - 1`) triggers infinite recursion and crashes with `RecursionError` / `StackOverflowError`.
- **Calling a helper twice instead of saving its result:** Writing `fast_pow(x, n // 2) * fast_pow(x, n // 2)` branches twice per level and silently ruins `O(log n)` into `O(n)`. Store `half = fast_pow(...)` in a variable.
- **Sharing mutable state without backtracking:** Passing a list `path` down recursive calls and mutating it without `path.pop()` upon return leaks choices across sibling branches.
- **Using default mutable parameters in Python:** Writing `def solve(n, memo={}):` shares one `memo` dictionary across separate function calls; initialize `memo` inside a wrapper or use `memo=None`.
- **Slicing arrays in recursive arguments:** Passing `nums[1:]` at every depth `n` allocates `(n - 1) + (n - 2) + ... + 1 = O(n^2)` total element slots and takes quadratic time; pass an integer `index` instead.

## Go deeper

Understanding how runtimes execute recursion prevents subtle production crashes and unlocks cleaner conversions to iterative code:

- **Call stack frames and overflow limits:** CPython enforces a configurable recursion limit (`sys.getrecursionlimit()`). JVM stack capacity depends on thread stack size and frame size. Always calculate worst-case recursion depth before shipping recursive DFS on user-supplied graphs or skewed trees.
- **Converting recursion to an explicit stack:** Any recursive function can be translated mechanically into a `while` loop with a heap-allocated `stack` pushing `(node, state)` frames. Doing this moves stack memory from the fixed OS call stack onto the much larger process heap.
- **Tail recursion and Tail-Call Optimization (TCO):** When the recursive call is the final expression (e.g., `return helper(n - 1, acc * n)` rather than `return n * fact(n - 1)`), some compilers can reuse a single frame (`O(1)` stack space) when the call is eligible. Neither CPython nor standard HotSpot JVM performs TCO, so iterative loops remain necessary for large `n` in Python and Java.
- **Divide-and-conquer vs. dynamic programming:** Both rely on recursion over smaller subproblems; the difference is whether subproblems overlap. Merge sort splits into disjoint halves (no caching helps), whereas Climbing Stairs revisits `ways(k)` exponentially often unless memoized.
- **Branching factor times depth vs. memoized state count:** A backtracking recursion with `b >= 2` choices at each of `d` levels explores `O(b^d)` tree nodes (requiring `O(d)` stack space, *not* `O(b^d)` space, because sibling branches reuse the same stack frames). Adding memoization bounds runtime instead by `(distinct reachable states) x (work per state)`, provided the state key is small and hashable.

## Interview questions

**Q:** What happens in memory when a recursive function never reaches its base case?
**A:** In ordinary recursion each call adds a frame. CPython raises `RecursionError` at its recursion limit. Java can throw `StackOverflowError` when stack space runs out.

**Q:** Why is naive recursive Fibonacci `O(2^n)` while naive recursive Factorial is `O(n)`?
**A:** Factorial makes only one recursive call per step (a single linear chain of depth `n`), whereas naive Fibonacci makes two recursive calls per step, creating a binary tree of height `n` with `O(2^n)` nodes.

**Q:** What is the space complexity of recursive binary search on an array of `n` items?
**A:** `O(log n)` auxiliary space, because each step halves the interval until reaching size 1, stacking `O(log n)` frames simultaneously (versus `O(1)` for iterative binary search).

**Q:** When should you rewrite a recursive algorithm iteratively in production?
**A:** When recursion depth grows linearly with untrusted or large inputs (`n >= 1,000` in Python or skewed graphs of `10^5` nodes in Java), risking stack overflow, or when tight inner loops require lower frame-allocation overhead.

**Q:** What makes a function "tail-recursive," and does Python optimize it?
**A:** A function is tail-recursive if the recursive call's return value is returned directly without further computation (like `n * ...` afterward). CPython intentionally does not optimize tail calls so stack traces remain complete for debugging.

**Q:** How does memoization change the time complexity of overlapping recursion?
**A:** It ensures each distinct state `(args)` executes the body at most once; total time becomes roughly `(number of reachable distinct states) x (work per state)`.

## Practice

- [Recursion Deep Dive](/dsa/recursion-backtracking/basics) — master recurrence intuition and trust-based design.
- [DP: Memoization vs Tabulation](/dsa/dynamic-programming/memoization-vs-tabulation) — turn memoized recursion into bottom-up loops.
- [Space Complexity](/dsa/fundamentals/space-complexity) — quantify call-stack memory against iterative buffers.
- [Pattern Trainer](/patterns) — distinguish recursion/backtracking cues from DP cues.

## Key takeaways

- Every working recursion requires a reachable base case and recursive steps that strictly shrink toward it.
- Suspended calls occupy `O(depth)` stack frames in memory; deep linear recursion can overflow production thread stacks.
- If subproblems overlap (like `ways(n - 1) + ways(n - 2)`), add memoization or rewrite bottom-up to avoid `O(2^n)` blowup.
- Pass indices rather than array slices so recursive arguments do not silently cost `O(n)` time and space per call.
