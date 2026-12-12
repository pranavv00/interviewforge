---
title: "Recursion Deep Dive"
description: "Follow a recursive call down and back up, prove it stops, and replace repeated multiplication with exponentiation by squaring."
difficulty: intermediate
---

A recursive function calls itself to solve a smaller instance of a problem. Interviewers ask about recursion to see whether you can define what a call returns, prove that it stops, and explain how much work remains while another call runs.

## In plain English

Imagine opening a set of nesting dolls to find a prize. Each doll contains a smaller one until the smallest opens onto the prize. Put every opened shell on a stack. On the way back, close the most recently opened shell first.

Two things make this easy. You recognize the prize when you see it, and each doll you open leaves fewer dolls inside. A rule like “keep opening dolls” would be useless if you could find yourself holding the original doll again.

Each shell also reminds you of a task you postponed. A function can leave a multiplication waiting while another function calculates one of the factors. That waiting work matters as much as the trip inward.

## How it works

Give a recursive function a **contract**, a short statement of which inputs it accepts and what result it promises. For example, factorial of a nonnegative integer n is the product of the integers from one through n. The product of no factors is one.

- The **base case** answers directly. For factorial, `0! = 1`.
- The **recursive step** uses a smaller result. For positive n, `n! = n * (n - 1)!`.
- A **decreasing measure** proves progress. Here n drops by one and cannot fall below zero before the base case.

The runtime keeps a **call stack**, a sequence of active calls. Each call gets a **frame**, a place to remember its arguments, local variables, and where to resume. A return removes the newest frame. Resuming callers in reverse order is called unwinding.

```text
factorial(3) waits for 3 * ...
  factorial(2) waits for 2 * ...
    factorial(1) waits for 1 * ...
      factorial(0) returns 1
    returns 1 * 1 = 1
  returns 2 * 1 = 2
returns 3 * 2 = 6
```

When designing a solution, trust the smaller call's contract temporarily. Ask whether your remaining work turns its answer into the promised larger answer. This is **induction**, reasoning from a correct starting case and a step that preserves correctness. You still owe a proof that the smaller call actually gets closer to that starting case.

### How to spot it

- “The contents of a folder can themselves be folders.” Each child obeys the same rules as its parent.
- “Split the input in half and combine the answers.” Specify exactly what a half returns.
- “Explore every legal next move.” Each choice leaves a smaller search if some resource decreases.
- “Compute a repeated operation.” Look for identical subproblems whose result you could reuse.

## Worked example

Compute `3^5`, meaning five copies of 3 multiplied together. A direct solution removes one factor at a time. Can we remove more work per call?

Write the exponent as `2q` or `2q + 1`, where q is the whole-number quotient after division by two. If `half = x^q`, the even answer is `half * half`. The odd answer needs one extra x. The base case is `x^0 = 1`. For this programming problem we define the empty product as one even when x is zero.

| Event | Active exponents, oldest first before return | Calculation |
| --- | --- | --- |
| Enter 5 | 5 | Ask for exponent 2 |
| Enter 2 | 5, 2 | Ask for exponent 1 |
| Enter 1 | 5, 2, 1 | Ask for exponent 0 |
| Return 0 case | 5, 2, 1, 0 | Return 1 |
| Resume 1 | 5, 2, 1 | 1 × 1 × 3 = 3 |
| Resume 2 | 5, 2 | 3 × 3 = 9 |
| Resume 5 | 5 | 9 × 9 × 3 = 243 |

This example takes `2 + 1 + 2 = 5` multiplications in the recursive version, the same as the straightforward loop. The savings become clear for exponent 16. Its positive calls visit 16, 8, 4, 2, and 1, using `1 + 1 + 1 + 1 + 2 = 6` multiplications instead of 16.

> [!TIP]
> Draw a line between entering and returning. If a local variable depends on a child's answer, fill it in only on the return trip.

## Code

For an integer base and a nonnegative exponent, the brute-force loop takes O(n) multiplications and constant working storage under fixed-width arithmetic. The improved solution uses **exponentiation by squaring**, reusing a single smaller power. Assume all intermediate and final products fit in a signed Java long and the exponent fits in a nonnegative Java int.

### Python

```python
def brute(x, n):
    if n < 0:
        raise ValueError("negative exponent")
    result = 1
    for _ in range(n):
        result *= x
    return result


def power(x, n):
    if n < 0:
        raise ValueError("negative exponent")
    if n == 0:
        return 1
    half = power(x, n // 2)
    square = half * half
    return square if n % 2 == 0 else square * x


if __name__ == "__main__":
    print(brute(3, 5))  # 243
    print(power(3, 5))  # 243
```

### Java

```java
public class Main {
    static long brute(long x, int n) {
        if (n < 0) throw new IllegalArgumentException();
        long result = 1;
        for (int i = 0; i < n; i++) result *= x;
        return result;
    }

    static long power(long x, int n) {
        if (n < 0) throw new IllegalArgumentException();
        if (n == 0) return 1;
        long half = power(x, n / 2);
        long square = half * half;
        return n % 2 == 0 ? square : square * x;
    }

    public static void main(String[] args) {
        System.out.println(brute(3, 5)); // 243
        System.out.println(power(3, 5)); // 243
    }
}
```

Integer division rounds toward zero for these nonnegative exponents. Both programs check for a negative exponent first because the requested integer result would otherwise be undefined for many bases. Storing `half` is essential. Writing the recursive call twice would ask the runtime to do the same work twice.

## Complexity

| Method | Multiplications for positive n | Extra space |
| --- | --- | --- |
| Brute-force loop | O(n) | O(1) |
| Recursive removal of one factor | O(n) | O(n) |
| Recursive squaring | O(log n) | O(log n) |
| Iterative squaring | O(log n) | O(1) |

The first method takes n steps. Halving n until it reaches zero takes `floor(log2 n) + 1` steps for positive n. Each positive frame performs one square and at most one extra multiplication. Time follows the number of calls here because each call does bounded work. Space follows the largest number of simultaneously active frames.

Python can represent much larger integers. If you lift the fixed-width assumption, the number of multiplications still holds, but their time and memory costs depend on the number of digits in their operands.

## Common mistakes

- Checking only for one misses zero and can make halving repeat forever. Include zero in the contract.
- Calling the same half twice creates two branches per level. Store the first result.
- Forgetting to return a child's result can lose the answer during unwinding. Trace the caller's next expression.
- Assuming every recursive function takes exponential time ignores the number and sizes of its children. Count actual calls.
- Ignoring pending frames hides a possible stack overflow, where active calls exceed available stack capacity. Use a loop for long chains.

## Go deeper

### One call tree, several cost measures

Suppose you calculate both halves independently for an exponent that is a power of two. The **recurrence**, an equation describing work on smaller inputs, becomes `T(n) = 2T(n/2) + O(1)` down to size one. The levels have one, two, four, and eventually n calls. Through the size-one level their sum is `2n - 1`. The zero cases contribute another linear number. Total time is linear even though maximum stack depth stays logarithmic because the two children run one after another.

Naive Fibonacci illustrates a different kind of repetition. Computing `F(5)` needs `F(4)` and `F(3)`, and computing `F(4)` asks for `F(3)` again. Saving answers by argument, called memoization, lets both callers reuse that value. Squaring needs only a local variable because both requests come from the same parent.

### Replacing frames

A **tail call** is a call whose result can be returned immediately without further work. Squaring above has work pending. An iterative version keeps a running product r, current base b, and remaining exponent e. Maintain `r * b^e = x^n`. When e is odd, multiply r by b. Then halve e with integer division and square b if another iteration remains. Skipping the unused final square avoids unnecessary overflow. At zero the invariant gives the answer in r. This loop needs no assumption about compiler support for eliminating tail calls.

### Variations

- **Binary search** recurses into just the half that might still contain the target.
- **Tree height** combines two different child answers by taking their maximum and adding one.
- **Modular power** reduces products by a modulus, using multiplication that cannot overflow before reduction.
- **Backtracking** records a choice before the call and reverses it afterward.

## Interview questions

**Q: What makes a base case sufficient?**

Every allowed path must eventually reach a case that can answer directly.

**Q: Why does factorial need pending frames?**

The caller remembers its factor until the smaller factorial returns. A running product can move that work into a loop.

**Q: Why is the exponent a good measure?**

For every positive n its integer half is smaller and remains nonnegative.

**Q: Does making two recursive calls double stack depth?**

Sequential child calls reuse space once the earlier one returns. The longest active path determines depth.

**Q: How would you simulate recursion explicitly?**

Store arguments, intermediate results, and a marker for the next operation in each entry of your own stack.

**Q: Can caching solve a cycle of unfinished calls?**

Ordinary caching stores completed answers. A cycle may revisit a call before any result exists, so detect active states or reformulate the problem.

## Practice

- [Subsets and permutations](/dsa/recursion-backtracking/subsets-permutations) adds a choice to each frame.
- [Memoization versus tabulation](/dsa/dynamic-programming/memoization-vs-tabulation) explains when smaller answers recur.
- [Practice tracing calls](/debug) with exponents zero, one, and six.

## Key takeaways

- Write the promise of one call before tracing many.
- Prove a measure decreases toward a reachable base case.
- Count total calls for work and simultaneous calls for stack space.
- Compute identical smaller powers once and reuse them.
