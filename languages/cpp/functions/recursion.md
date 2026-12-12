---
title: "C++ Recursion"
description: "Trace recursive calls and returns, prove progress toward a base case, and separate total work from call stack depth."
importance: "🔥 High Frequency"
emoji: "🧩"
difficulty: beginner
---

Recursion solves a problem by calling the same function on a smaller problem. Interviewers ask you to explain why those calls stop, how their answers combine, and how much unfinished work can accumulate before the first return.

## In plain English

Imagine a line of people who want to know how many are waiting. The person at the front asks the person behind them for the size of the remaining line. Everyone asks the same question until the last person sees nobody behind them.

The last person answers one. Each earlier person adds one to the answer they hear and passes it forward. The question travels toward the back, then the answers travel toward the front. Each person only needs to remember their own unfinished addition.

## How it works

A **base case** returns an answer without another recursive call. A **recursive step** reduces the problem, makes one or more calls, and uses their results. A useful correctness argument identifies a quantity that strictly decreases toward a stopping point on every path.

For a nonnegative integer n, its factorial, written n!, is the product of the integers from 1 through n. The empty product is 1, so 0! = 1. For positive n, separate the largest factor to get n! = n × (n − 1)!.

| Question | Factorial answer |
| --- | --- |
| What does one call promise? | Return the product through n within the supported range |
| What is immediately known? | The product through zero is 1 |
| What gets smaller? | The argument decreases from n to n − 1 |
| What remains after the child returns? | Multiply its answer by the current n |

Each call has its own parameters and local variables. A typical implementation records unfinished calls on the **call stack**, a last-in, first-out sequence of active calls. A **frame** is the information kept for one call, such as saved values and where execution should resume.

> [!TIP]
> Trace descent and return separately. On the way down, write the operation still waiting. On the way back, replace each pending call with its result.

## Worked example

Evaluate `factorial(4)`. The active arguments below run from the earliest unfinished call to the newest. The table describes logical calls even if a compiler optimizes the physical implementation.

| Event | Active arguments before the next step | Pending work or returned value |
| --- | --- | --- |
| Enter 4 | 4 | Wait for 4 × factorial(3) |
| Enter 3 | 4, 3 | Wait for 3 × factorial(2) |
| Enter 2 | 4, 3, 2 | Wait for 2 × factorial(1) |
| Enter 1 | 4, 3, 2, 1 | Wait for 1 × factorial(0) |
| Return from 0 | 4, 3, 2, 1, 0 | Return 1 |
| Resume 1 | 4, 3, 2, 1 | 1 × 1 = 1 |
| Resume 2 | 4, 3, 2 | 2 × 1 = 2 |
| Resume 3 | 4, 3 | 3 × 2 = 6 |
| Resume 4 | 4 | 4 × 6 = 24 |

There are four positive arguments plus one base call, giving five calls and four multiplications. The deepest call returns first. Its parent still has its own n available for multiplication.

## Code

### Bound the input before descending

```cpp
#include <iostream>
#include <stdexcept>

unsigned long long factorial(int n) {
    if (n < 0 || n > 10) throw std::out_of_range("expected 0 through 10");
    if (n == 0) return 1;
    return static_cast<unsigned long long>(n) * factorial(n - 1);
}

int main() {
    std::cout << factorial(0) << ' ' << factorial(4) << '\n';
    // 1 24
}
```

The limit is a deliberately small teaching contract. Its largest result is 24 × 5 × 6 × 7 × 8 × 9 × 10 = 3,628,800, well within the result type. Rejecting negatives matters because repeatedly subtracting one from a negative input moves away from zero.

### Split an array into independent halves

```cpp
#include <cstddef>
#include <iostream>
#include <vector>

std::size_t count_even(const std::vector<int>& a,
                       std::size_t first, std::size_t last) {
    if (first == last) return 0;
    if (last - first == 1) return a[first] % 2 == 0;
    auto mid = first + (last - first) / 2;
    auto left = count_even(a, first, mid);
    auto right = count_even(a, mid, last);
    return left + right;
}

int main() {
    std::vector<int> a{2, 5, 6, 8};
    std::cout << count_even(a, 0, a.size()) << '\n';
    // 3
}
```

The range includes first and excludes last. It requires `first <= last` and `last <= a.size()`. An empty range contributes zero. A singleton contributes one for an even value or zero otherwise. The left half contributes 1 and the right contributes 2, making 1 + 2 = 3. Every call borrows the same vector.

## Gotchas

A loop can keep the same mathematical progress without a chain of unfinished calls.

```cpp
#include <iostream>

int main() {
    unsigned long long product = 1;
    for (unsigned n = 4; n > 0; --n) product *= n;
    std::cout << product << '\n';
    // 24
}
```

| Pattern | Failure | Fix |
| --- | --- | --- |
| `factorial(n--)` | Passes the old argument, so child size never shrinks | Pass `n - 1` |
| Splitting a singleton again | One child can repeat the parent range | Handle length one directly |
| Recursing once per input element | A long chain can exhaust the call stack | Use a loop or an explicit work stack |

## Common mistakes

- Returning zero for the empty product makes every positive factorial zero. Return the multiplicative identity, 1.
- Copying a full vector into every call repeats allocation and element copies. Pass a const reference and bounds.
- Assuming two recursive calls always mean exponential work ignores their sizes. Count the subproblems at each depth.
- Visiting graph neighbors without recording visited nodes can follow cycles forever. Mark each discovered node before exploring its neighbors.

## Go deeper

For the split example with n positive elements, there are n singleton leaves. Every internal call has two children, so there are n − 1 internal calls and n + (n − 1) = 2n − 1 total calls. Each does constant local work. Peak active depth grows logarithmically because each level roughly halves the remaining range. Only one child runs at a time.

Naive Fibonacci recursion instead recomputes overlapping subproblems. **Memoization** stores completed answers by input. For indices zero through n there are n + 1 distinct answers. With constant-time lookups and fixed-cost arithmetic within range, filling each once takes linear work. A bottom-up loop can keep just the previous two values when only the final answer matters.

## Interview questions

**Q:** Is a base case sufficient for termination?

No. Every reachable recursive path must progress toward a base case.

**Q:** What is factorial's usual auxiliary space cost?

The recursive formulation has n + 1 logical calls at peak depth. With constant storage per frame and no call elimination, auxiliary space is linear.

**Q:** Why can a tree traversal visit many nodes with few active calls?

Completed sibling calls have already returned. Active depth follows a current root-to-node path.

**Q:** Does C++17 guarantee tail call optimization?

No. Even when a recursive call is the final action, use iteration if bounded stack usage is essential.

**Q:** When is recursion especially useful?

Tree traversal, divide-and-conquer sorting, and backtracking naturally split into smaller instances with similar rules.

## Practice

- [Functions](/languages/cpp/functions/functions-basics) reviews call boundaries.
- [Stack](/languages/cpp/stl/stack) shows how to represent pending work explicitly.
- [Mock interviews](/mock) gives you a place to practice a termination proof.

## Key takeaways

- Define the answer for the smallest input.
- Prove every child makes progress.
- Count total calls and peak active depth separately.
- Cache repeated subproblems only when their answers can be reused.
