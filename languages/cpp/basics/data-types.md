---
title: "C++ Data Types"
description: "Choose C++ types by range and precision, trace conversions, and prevent overflow before an expression is evaluated."
importance: "⭐ Must Know"
emoji: "🔢"
difficulty: beginner
---

A C++ type tells the compiler which values an object can represent and which operations apply to it. Interviewers use short arithmetic puzzles to see whether you can predict the type of an intermediate result before it reaches its destination.

## In plain English

Picture a form with a checkbox for attendance, a box for a letter grade, and a field for a temperature. You could put everything in a text field, but then you would have to decide what it means to average a checkbox or add two grades.

Types give those decisions to the compiler. They also set limits. A form with room for only two digits cannot represent a count of one hundred. Choosing a wider space after a calculation has already lost information comes too late.

## How it works

A **literal** is a value written directly in source code. Its spelling helps determine its type. For example, `98.6f` is a `float`, while `98.6` is a `double`. A variable's declared type determines what gets stored after any conversion.

| Declaration | Intended meaning | Important limit |
| --- | --- | --- |
| `int age = 25;` | Signed whole number | Check range for large calculations |
| `unsigned count = 4;` | Nonnegative integer | Arithmetic can wrap at the boundary |
| `float temp = 98.6f;` | Approximate real number | Many decimal fractions require rounding |
| `double pi = 3.14159;` | Floating-point number with at least float precision | Still finite precision |
| `char grade = 'A';` | One character code unit | Plain `char` may be signed or unsigned |
| `bool passed = true;` | A yes-or-no answer | Converts to 1 or 0 in arithmetic |

`sizeof(T)` measures storage in C++ bytes. A `char` occupies one such byte by definition. To learn the number of bits in a byte, use `CHAR_BIT` from `<climits>`. To learn the range of a type, use `std::numeric_limits<T>` from `<limits>`. These queries let code adapt to the implementation.

> [!TIP]
> Write the range you need before choosing a type. Include temporary results such as the product of two counts, even if the final result is an average.

## Worked example

Five students are split into two groups. We want the average number of students per group. Compare `double a = students / groups;` with an expression that converts one operand first.

| Step | Compiler's chosen type | Runtime value |
| --- | --- | --- |
| Initialize `students` and `groups` | Both `int` | 5 and 2 |
| Evaluate `students / groups` | `int` | 5 divided by 2 gives 2 with remainder 1 |
| Initialize `a` | `double` | 2 becomes 2.0 |
| Convert `students` explicitly | `double` | 5.0 |
| Divide by `groups` | `double` after converting 2 to 2.0 | 5.0 / 2.0 = 2.5 |

Integer division drops the fractional part toward zero. Assigning the result to a floating-point variable cannot recover it. The original integers remain unchanged throughout.

## Code

### Check inferred types

```cpp
#include <iostream>
#include <type_traits>

int main() {
    int students = 5, groups = 2;
    auto whole = students / groups;
    double late = whole;
    auto average = static_cast<double>(students) / groups;
    static_assert(std::is_same_v<decltype(whole), int>);
    static_assert(std::is_same_v<decltype(average), double>);
    std::cout << late << ' ' << average << '\n';
    // 2 2.5
}
```

`auto` asks the compiler to infer a type from the initializer. `decltype` queries a declared type here. `static_assert` rejects the program at compile time if its condition is false. The default output formatting omits a trailing decimal point for 2.0.

### Check before adding

```cpp
#include <iostream>
#include <limits>

bool add_count(int& total, int amount) {
    if (total < 0 || amount < 0) return false;
    if (amount > std::numeric_limits<int>::max() - total) return false;
    total += amount;
    return true;
}

int main() {
    int total = 9;
    std::cout << add_count(total, 4) << ' ' << total << '\n';
    std::cout << add_count(total, std::numeric_limits<int>::max())
              << ' ' << total << '\n';
    // 1 13
    // 0 13
}
```

The reference `int&` lets the function update the caller's total. Both inputs must be nonnegative, so subtracting total from the maximum is safe. The first request reaches 9 + 4 = 13. The second asks for the maximum when only maximum minus 13 remains. It fails without changing the total.

## Gotchas

```cpp
#include <iostream>
#include <limits>

int main() {
    unsigned count = 0;
    --count;
    std::cout << std::boolalpha;
    std::cout << (count == std::numeric_limits<unsigned>::max()) << '\n';
    int index = -1;
    unsigned length = 3;
    std::cout << (static_cast<unsigned>(index) < length) << '\n';
    // true
    // false
}
```

Unsigned arithmetic wraps modulo one more than the maximum. Converting −1 to `unsigned` yields that maximum. The explicit conversion above shows what also happens implicitly in a comparison between `int` and `unsigned int`.

| Expression | Risk | Better approach |
| --- | --- | --- |
| `int n = 3.9;` | Fraction discarded | Use braces to reject this narrowing conversion |
| `int product = x * y;` | Signed overflow has undefined behavior | Check bounds or widen an operand sufficiently |
| `float x = 0.1f;` | Binary floating point cannot represent a tenth exactly | Choose a tolerance appropriate to the calculation |

## Common mistakes

- Assuming `long` always holds a wider range than `int` makes code platform-dependent. Check the actual limits.
- Using an unsigned countdown with `i >= 0` never detects the end. Count down while positive and decrement before indexing.
- Comparing a negative signed index with an unsigned length can change its meaning. Check negativity before conversion.
- Using `numeric_limits<double>::min()` as the most negative value gives the smallest positive normal value. Use `lowest()` for the lower finite bound.

## Go deeper

Small integer operands undergo **integral promotion** before many arithmetic operations. An `unsigned short` promotes to `int` if all its values fit, otherwise to `unsigned int`. On a system with 16-bit unsigned shorts and 32-bit signed integers, multiplying two unsigned shorts holding 60,000 uses signed int arithmetic. The product 60,000 × 60,000 = 3,600,000,000 exceeds 2³¹ − 1 = 2,147,483,647. That signed overflow is undefined even if the destination is `unsigned long long`.

Multiplying by `1ULL` first forces a wide unsigned intermediate for this example. In a general interface, prove that the widest possible product fits that choice too.

A useful second check concerns conversion to floating point. On a binary implementation with 24 significant binary digits in a float, consecutive integers are representable through 2²⁴ = 16,777,216. In the next interval the spacing is 2, so 16,777,216 + 1 = 16,777,217 cannot be represented exactly. Converting identifiers to this floating type can make distinct IDs indistinguishable. Inspect `std::numeric_limits<float>::digits` and `radix` for the actual precision and base of your implementation.

## Interview questions

**Q:** Does `auto` let a variable change type later?

No. Its type is determined at compile time. Later assignments must work with that type.

**Q:** What does signed overflow produce?

C++ gives no result guarantee for overflowing signed integer arithmetic. Check before evaluating it.

**Q:** When would you use `std::size_t`?

For object sizes and many container indices. Handle negative input separately before converting.

**Q:** Is a wider floating type always exact?

No. More precision reduces some rounding errors but cannot represent every real value.

**Q:** Why does converting the result of multiplication sometimes fail to fix overflow?

The operands determine the multiplication type. A later conversion happens after the problematic operation.

## Practice

- [Operators](/languages/cpp/basics/operators) traces arithmetic and comparisons.
- [Loops](/languages/cpp/control-flow/loops) applies safe countdown patterns.
- [Debugging practice](/debug) helps you inspect boundary cases.

## Key takeaways

- Choose types for both stored values and intermediate results.
- Convert before the operation that needs a different type.
- Use numeric limits and explicit range checks at boundaries.
