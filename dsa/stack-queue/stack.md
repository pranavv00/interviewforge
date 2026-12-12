---
title: "Stack"
description: "Master Last-In, First-Out (LIFO) stacks for delimiter matching, expression parsing, DFS, and O(1) push/pop operations."
difficulty: beginner
---

A **stack** is a linear collection obeying the **Last-In, First-Out (LIFO)** rule: elements can only be added to or removed from one end, called the **top**. Because checking or unwinding the most recent unfinished state is fundamental to compilers, call stacks, and backtracking, stacks appear in interviews from beginner bracket checks to hard expression parsers.

## In plain English

Think of a narrow spring-loaded stack of clean dinner trays in a cafeteria. Every time the kitchen finishes washing a tray, they place it right on **top** of the pile (**push**); every time a diner grabs one, they lift the **top** tray off (**pop**).

You cannot pull a tray cleanly out of the middle without disturbing everything above it, so the *last* tray set down is always the *first* tray picked back up.

## How it works

A stack exposes four core `O(1)` operations:

- **`push(x)`**: Place `x` onto the top of the stack (`O(1)` amortized on a dynamic array).
- **`pop()`**: Remove and return the current top item (`O(1)`).
- **`peek()` / `top()`**: Read the top item without removing it (`O(1)`).
- **`is_empty()`**: Check whether zero items remain (`O(1)`).

```text
push('(') -> push('[') -> pop() returns '[' -> top is '('
                              |
   [ '[' ]                    v
   [ '(' ]    -- pop() -->  [ '(' ]
  +-------+                +-------+
```

Notice *why* stacks pair naturally with **nested structures**: whenever you open a bracket, enter a function call, or step into a directory (`cd foo`), that inner scope must finish and close *before* any outer scope underneath it can close. The stack automatically holds every outer scope paused in reverse waiting order.

Choosing the backing implementation in interviews:
- **Python:** Use a built-in `list` (`stack.append(x)`, `stack.pop()`, `stack[-1]`). Both `append` and `pop()` from the *right* end run in `O(1)` amortized time. Avoid `queue.LifoQueue` in single-threaded code because its thread locks add unnecessary overhead.
- **Java:** Prefer `Deque<T> stack = new ArrayDeque<>()` (`push`, `pop`, `peek`) over legacy `java.util.Stack`, which extends `Vector` and synchronizes every single method call.

> [!WARNING]
> Check that the stack is nonempty (`if stack:` in Python, `if (!stack.isEmpty())` in Java) before popping. Python raises `IndexError` on an empty pop. Java’s `ArrayDeque.pop()` throws `NoSuchElementException`, while `peek()` returns `null`.

### How to spot it

Look for stack cues whenever a prompt involves:

- **"Balanced parentheses, brackets, HTML tags, or nested scopes"**: Push expected closers (or openers) and verify LIFO matching on close.
- **"Reverse order, undo/redo, or backtracking history"**: LIFO naturally restores the most recent previous state.
- **"Remove adjacent matching duplicates" or "simplify Unix paths (`..`)"**: Push tokens onto the stack and pop the top whenever a cancellation rule triggers.
- **"Evaluate postfix / Reverse Polish Notation or nested `k[str]` encodings"**: Maintain stacks of operands and operators (or outer prefixes) while stepping inward/outward.

## Worked example

Consider **Valid Parentheses**: given a string `s` containing `'('`, `')'`, `'{'`, `'}'`, `'['`, and `']'`, return `true` if every opener is closed by the matching closer in correct nested LIFO order.

Walk `s` left to right. When an **opener** appears, push its *expected matching closer* onto the stack (`'(' -> ')'`, `'{' -> '}'`, `'[' -> ']'`). When a **closer** appears, the stack must be non-empty and its top must equal that closer. At the end, the stack must be completely empty.

Let's trace `s = "({[]})"`:

| Step (`i`) | Char `ch` | Type | Action | Stack after step (bottom -> top) |
| :--- | :--- | :--- | :--- | :--- |
| `0` | `'('` | Opener | Push expected `')'` | `[')']` |
| `1` | `'{'` | Opener | Push expected `'}'` | `[')', '}']` |
| `2` | `'['` | Opener | Push expected `']'` | `[')', '}', ']']` |
| `3` | `']'` | Closer | `stack.pop() == ']'` matches! | `[')', '}']` |
| `4` | `'}'` | Closer | `stack.pop() == '}'` matches! | `[')']` |
| `5` | `')'` | Closer | `stack.pop() == ')'` matches! | `[]` |
| End | — | — | Stack is empty -> return `True` | `[]` |

Now check two quick failure inputs:
- `"([)]"`: After pushing `')'` and `']'`, seeing `')'` pops `']' != ')'` and returns `False` immediately.
- `"(("`: Loop ends with stack `[')', ')']` (non-empty) -> `not stack` is `False`!

## Code

### Brute force (`O(n^2)` time, `O(n)` space)

Repeatedly scan the string and strip adjacent matching pairs `"()"`, `"{}"`, `"[]"` until no pair remains. On deeply nested input like `"(((...)))"`, each pass removes only one innermost pair, forcing `n / 2` full passes.

```python
def is_valid_brute(s: str) -> bool:
    if len(s) % 2 == 1:
        return False

    curr = s
    while True:
        nxt = curr.replace("()", "").replace("{}", "").replace("[]", "")
        if nxt == curr:
            break
        curr = nxt
    return curr == ""


if __name__ == "__main__":
    print(is_valid_brute("({[]})"))  # True
    print(is_valid_brute("([)]"))    # False
```

### Optimal (`O(n)` time, `O(n)` space)

Push expected closing delimiters onto a stack as openers arrive, and match closers in `O(1)` against the top of the stack in one single pass.

```python
def is_valid(s: str) -> bool:
    if len(s) % 2 == 1:
        return False

    pairs = {"(": ")", "{": "}", "[": "]"}
    stack: list[str] = []

    for ch in s:
        if ch in pairs:
            stack.append(pairs[ch])
        elif not stack or stack.pop() != ch:
            return False

    return not stack


if __name__ == "__main__":
    print(is_valid("({[]})"))  # True
    print(is_valid("([)]"))    # False
    print(is_valid("]"))       # False
    print(is_valid("(("))      # False
```

```java
import java.util.ArrayDeque;
import java.util.Deque;

public class Main {
    public static boolean isValid(String s) {
        if (s.length() % 2 == 1) {
            return false;
        }

        Deque<Character> stack = new ArrayDeque<>();
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            if (ch == '(') {
                stack.push(')');
            } else if (ch == '{') {
                stack.push('}');
            } else if (ch == '[') {
                stack.push(']');
            } else if (stack.isEmpty() || stack.pop() != ch) {
                return false;
            }
        }
        return stack.isEmpty();
    }

    public static void main(String[] args) {
        System.out.println(isValid("({[]})")); // true
        System.out.println(isValid("([)]"));   // false
        System.out.println(isValid("]"));      // false
        System.out.println(isValid("(("));     // false
    }
}
```

Pushing the *expected closer* (`')'` when seeing `'('`) streamlines the closer check to a single `stack.pop() != ch` comparison without needing a reverse closer-to-opener lookup on every pop.

### Variations

- **Min Stack (`getMin` in `O(1)`)**: Push `(val, min(val, current_min))` pairs (or maintain an auxiliary stack of running minimums pushed only when `val <= min_stack[-1]`).
- **Evaluate Reverse Polish Notation (Postfix)**: Push numbers; on an operator (`+`, `-`, `*`, `/`), pop the **right** operand first (`b`), then the **left** operand (`a`), evaluate `a op b`, and push the result.
- **Simplify Unix File Path**: Split on `'/'`; skip `""` and `"."`, pop on `".."` if stack non-empty, and push normal directory names.
- **Decode String (`3[a2[c]] -> accaccacc`)**: Push `(previous_string, repeat_count)` onto the stack on `'['`, and pop and concatenate on `']'`.
- **Monotonic Stack (Next Greater Element)**: Maintain sorted stack order by popping violated elements—covered in [Monotonic Stack](/dsa/stack-queue/monotonic-stack).

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (repeated pair stripping) | `O(n^2)` | `O(n)` | Nested `"((...))"` forces `n/2` passes copying up to `O(n)` characters each |
| Optimal (stack) | `O(n)` | `O(n)` | Each character is pushed and popped at most once in `O(1)` per operation |

A stack remembers outer unclosed scopes in LIFO order so closing delimiters match their innermost opener in one single scan.

## Common mistakes

- **Returning `True` at the end without checking `stack.isEmpty()`:** Inputs like `"(("` never trigger a closer mismatch during the loop; omitting `return not stack` falsely accepts unclosed openers.
- **Popping from an empty stack on leading closers (`"]["` or `")("`):** Calling `stack.pop()` before checking `not stack` crashes immediately. Always guard `not stack` first.
- **Reversing operand order on `-` and `/` in RPN calculators:** The *first* popped value is the **second** operand (`b`), and the second popped value is `a`; evaluating `b - a` or `b / a` reverses subtraction and division! For division that truncates toward zero, divide the absolute values with `//` and restore the sign.
- **Using Java's `java.util.Stack` or Python's `list.insert(0)`:** `java.util.Stack` acquires synchronization locks on every push/pop, and inserting/popping at index `0` of a Python `list` shifts `O(n)` items; use `ArrayDeque` in Java and append/pop at the *right* end in Python.
- **Using an `O(n)` array when an `O(1)` balance counter suffices:** If a string has only *one* bracket type (`'('` and `')'`), you only need an integer `open_count` (`O(1)` space) instead of storing characters on a stack (`O(n)` space)—just verify `open_count` never goes negative and ends at `0`.

## Go deeper

Stacks sit at the boundary between language runtimes, compiler design, and hardware architecture:

- **How the CPU and JVM/CPython call stacks actually execute:** Calls can require stack frames containing local variables and return information. Frame layout and limits depend on the runtime. Iterative traversal with an explicit stack avoids deep recursive calls but still needs space for pending work.
- **Shunting-Yard Algorithm (Infix to Postfix parsing):** Real calculators and expression evaluators cannot evaluate `3 + 4 * 2` left-to-right due to operator precedence and parentheses. Dijkstra's **Shunting-Yard** algorithm uses an **operator stack** that pops operators of higher precedence and those of equal precedence when the incoming operator is left-associative. Each operator is pushed and popped at most once for `O(n)` parsing time.
- **Min Stack memory optimization:** Storing `(val, min_so_far)` tuples doubles stack memory even on strictly increasing sequences (`[1, 2, 3, ..., n]`). Pushing onto a second `min_stack` *only* when `val <= current_min` (with equality included so duplicates pop cleanly!) can save space. A delta representation stores one difference per entry and a separate current minimum. Use a wide enough type to avoid overflow.
- **Single-type brackets vs. multi-type brackets:** Why does an integer `balance` counter work for `'('` / `')'` yet fail for `"([)]"`? Because when all delimiters share one type, order among open delimiters doesn't matter—only count matters. With two or more delimiter types, two counts `round=0, square=0` still fail on `"([)]"`, so separate counts lose information about nesting order.

## Interview questions

**Q:** Why can't you validate strings containing both `()` and `[]` using two integer counters instead of a stack?
**A:** Counters track *how many* openers are active, not *which opener was opened most recently*. On `"([)]"`, both counters hit `0` at the end even though `')'` improperly closes while `'['` is still unclosed inside it.

**Q:** When validating only `'('` and `')'`, how can you optimize space from `O(n)` to `O(1)`?
**A:** Replace the stack with a single integer `balance = 0`: increment on `'('`, decrement on `')'`, return `False` immediately if `balance < 0`, and check `balance == 0` at the end.

**Q:** Why does Java recommend `ArrayDeque` instead of `java.util.Stack` for stack operations?
**A:** `java.util.Stack` is a legacy Java 1.0 class extending `Vector`, meaning every `push`, `pop`, and `peek` acquires a mutex lock (`synchronized`), slowing single-threaded execution, and exposes random index access that breaks stack encapsulation. `ArrayDeque` is unsynchronized, resizable via a fast circular array, and significantly faster.

**Q:** In Python's `Evaluate Reverse Polish Notation`, why does `a // b` fail on negative division like `6 // -132`?
**A:** Python's `//` floors toward negative infinity (`6 // -132 == -1`), whereas the interview problem requires truncation toward zero (`0`). Compute `q = abs(a) // abs(b)` for nonzero `b` and negate `q` if signs differ. This avoids floating-point rounding.

**Q:** How do you convert any recursive DFS into an iterative stack loop?
**A:** Push initial state onto an explicit heap stack, loop `while stack:`, pop the top state, process it, and push neighbors/children in **reverse** order if you want the exact same left-to-right visit order as recursion (since LIFO pops the last-pushed item first).

## Practice

- [Queue Foundations](/dsa/stack-queue/queue) — contrast LIFO stacks with FIFO queues and circular buffers.
- [Monotonic Stack](/dsa/stack-queue/monotonic-stack) — maintain sorted order on a stack for `O(n)` range queries.
- [Recursion Basics](/dsa/fundamentals/recursion-basics) — see how the runtime call stack powers recursive functions.
- [Debug Drills](/debug) — hunt down empty-stack pops and operand-ordering bugs.

## Key takeaways

- Stacks enforce LIFO ordering in `O(1)` per `push`, `pop`, and `peek`, making them ideal for nested scopes, reversals, and expression parsing.
- Always check that the stack is nonempty before calling `pop()` and verify the stack is empty after finishing the loop.
- Use Python `list` (`append`/`pop` at the tail) or Java `ArrayDeque`, avoiding slow `insert(0)` shifts and legacy synchronized `Stack`.
- Remember single-delimiter validation optimizes to an `O(1)`-space counter, whereas a stack tracks multiple delimiter types in `O(n)` worst-case space.
