---
title: "C++ Operators"
description: "Predict expression types, grouping, short-circuit behavior, and bitwise results without guessing evaluation order."
importance: "⭐ Must Know"
emoji: "➗"
difficulty: beginner
---

Operators tell C++ how to combine values, compare them, or change an object. Interviewers use compact expressions to test three separate skills, choosing the right arithmetic type, reading the grouping, and knowing which parts actually run.

## In plain English

Imagine a cashier applying a discount. “Add the shipping charge and then cut the total in half” gives a different bill from “add half the shipping charge.” Parentheses make the intended calculation visible.

Some instructions also decide whether another step should happen. A cashier who checks that a coupon exists before reading its expiration date can safely serve someone with no coupon. C++ has operators that express that same guard.

## How it works

The inputs to an operator are its **operands**. **Precedence** tells the compiler which operators bind more tightly. **Associativity** settles grouping at the same precedence level. For example, `12 - 5 - 2` groups as `(12 - 5) - 2`, yielding 7 − 2 = 5.

| Family | Example | Meaning for built-in types |
| --- | --- | --- |
| Arithmetic | `5 / 2`, `5 % 2` | Integer quotient 2 and remainder 1 |
| Relational and equality | `a < b`, `a == b` | A Boolean result, true or false |
| Logical | `ready && valid`, `!ready` | Combine truth values or reverse one |
| Bitwise | `a & b`, `a ^ b` | Combine corresponding binary digits |
| Shift | `a << 1` | Move binary digits one place left |
| Assignment | `a = b`, `a += b` | Change the destination |

Grouping alone does not determine execution order. In `f() + g()`, either function can run first. Built-in logical AND has a stronger rule. It evaluates the left operand first and skips the right when the left is false. Logical OR skips its right operand when the left is true. This is **short-circuit evaluation**.

> [!WARNING]
> Bitwise AND evaluates both operands. Replacing `&&` with `&` can turn a guarded array access into an out-of-bounds read, even when the left side is false.

## Worked example

Given `a = 10` and `b = 20`, evaluate `(a < b) && (b > 15)`, then examine `a << 1`. The compiler determines the types and grouping before runtime.

| Step | Expression | Result | State afterward |
| --- | --- | --- | --- |
| Compare | `10 < 20` | True | Right comparison required |
| Compare | `20 > 15` | True | Both operands true |
| Combine | `true && true` | True | Boolean result stored |
| Shift | `10u << 1` | Binary `1010` becomes `10100` | Result 16 + 4 = 20 |
| Inspect originals | `a`, `b` | 10, 20 | Neither changed |

The suffix `u` makes the shift input unsigned. If a were 30, the first comparison would fail and the second comparison would be skipped. An ordinary shift computes a value. Use shift assignment when the original should change.

## Code

### Protect a division

```cpp
#include <iostream>

bool fits(int items, int groups, int limit) {
    return groups > 0 && items / groups <= limit;
}

int main() {
    std::cout << std::boolalpha << fits(10, 2, 5) << ' '
              << fits(10, 0, 5) << '\n';
    std::cout << 5 / 2 << ' ' << 5 % 2 << ' ' << 5.0 / 2 << '\n';
    // true false
    // 2 1 2.5
}
```

Here the requirement compares the whole-number quotient with the limit. For ten items in two groups, 10 / 2 = 5 meets the limit. Zero groups fails before division. With five items, 5 = 2 × 2 + 1 explains the quotient and remainder. A floating operand changes the last division to 5.0 / 2 = 2.5.

### Combine independent switches

```cpp
#include <iostream>

int main() {
    constexpr unsigned read = 1u << 0;
    constexpr unsigned write = 1u << 1;
    unsigned flags = read | write;
    std::cout << flags << ' ' << ((flags & write) != 0) << '\n';
    flags ^= write;
    std::cout << flags << ' ' << ((flags & write) != 0) << '\n';
    // 3 1
    // 1 0
}
```

A **mask** selects particular bits. The read mask is 1 and the write mask is 2. Bitwise OR combines their distinct bits to produce 1 + 2 = 3. Exclusive OR toggles the selected write bit, leaving only 1. Parentheses ensure the mask operation happens before comparison with zero.

## Gotchas

```cpp
#include <iostream>

int main() {
    int n = 4;
    int before = n++;
    int after = ++n;
    std::cout << before << ' ' << after << ' ' << n << '\n';
    unsigned flags = 2, mask = 2;
    std::cout << (flags & (mask != 0)) << ' '
              << ((flags & mask) != 0) << '\n';
    // 4 6 6
    // 0 1
}
```

| Expression | Effect |
| --- | --- |
| `n++` | Produces the old value and increments n to 5 |
| `++n` | Increments 5 to 6 and yields the updated object |
| `flags & mask != 0` | Groups as `flags & (mask != 0)`, giving 2 AND 1 = 0 |
| `0 < n < 5` | Groups as `(0 < n) < 5`; the Boolean (0 or 1) is always less than 5, so the test always passes |

## Common mistakes

- Using `if (x = 3)` assigns 3 and takes the branch. Compare with `==` when testing equality.
- Casting `5 / 2` to double loses the fraction first. Convert an operand before division.
- Using `^` for exponentiation computes exclusive OR. Multiply directly for a square when the result fits.
- Writing `i++ + i++` makes unsequenced changes to one integer, causing undefined behavior. Put each update in a separate statement.
- Shifting by a negative count or by the promoted operand width or more has undefined behavior. Validate the count before shifting.

## Go deeper

**Sequencing** describes which evaluations must finish before others start. In C++17, initializations of distinct function parameters are indeterminately sequenced. One finishes before the other, but either may come first. With a small integer initially zero, a call like `f(i++, i++)` can pass either (0, 1) or (1, 0). After both increments, i is 0 + 2 = 2. This differs from the unsequenced addition case above.

Operator overloading lets classes define behavior for familiar symbols. An overloaded logical AND calls a function with both argument values available, so it cannot provide the built-in skip behavior. Check operand types before relying on a guard in generic code.

There is another useful reason to prefer a compound assignment when the left side is complicated. Built-in `a[i] += amount` evaluates the left operand once. A handwritten expansion that repeats an expression with side effects, such as a call that advances a cursor, might select different elements for the read and the write. Compute the index in its own statement when that movement matters.

Bitwise complement can surprise you for a different reason. An unsigned byte often promotes to an integer before its bits are inverted. If you need a fixed-width mask, explicitly convert the result back to the intended unsigned type after the operation.

## Interview questions

**Q:** Why is `5 / 2` equal to 2?

Both operands are integers. Division truncates the quotient toward zero.

**Q:** What is the remainder of −5 divided by 2?

The quotient is −2, so −5 − (−2 × 2) = −1.

**Q:** How do you check that every requested flag is present?

Use `(flags & mask) == mask`. Comparing against zero only tests whether any selected bit is present.

**Q:** Do parentheses around two function calls force the left call first?

Grouping each operand of addition separately gives no such guarantee. Use separate statements for dependent work.

**Q:** Is a left shift always safe multiplication?

No. Check the count and type. Even an unsigned shift can discard high bits when the mathematical result exceeds the range.

## Practice

- [Data types](/languages/cpp/basics/data-types) explains arithmetic conversions.
- [Bitset](/languages/cpp/advanced/bitset) expands masking to fixed sequences.
- [Debugging practice](/debug) helps you isolate expression errors.

## Key takeaways

- Determine operand types before calculating the result.
- Separate expression grouping from execution order.
- Use short-circuit guards for operations with preconditions.
- Parenthesize masks before comparing them.
