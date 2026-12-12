---
title: "C++ Function Basics"
description: "Follow a C++ function from declaration through argument passing and return, then diagnose overload and lifetime mistakes."
importance: "⭐ Must Know"
emoji: "⚙️"
difficulty: beginner
---

A function gives a name to an operation, specifies the inputs it accepts, and describes what it returns. Interviewers look at your function boundaries to see whether a caller can use your solution correctly without reading every line of its implementation.

## In plain English

Imagine a service counter that accepts two numbers and hands back their sum. The sign above the counter tells you what to bring and what you will receive. The instructions behind the counter tell the clerk how to do the work.

A function declaration is the sign. A function definition supplies the instructions. Each trip to the counter is a separate call with its own inputs, even when the clerk follows the same instructions each time.

## How it works

Read `int add(int a, int b);` from left to right. The first `int` is the return type. The name is `add`. The two declarations in parentheses are **parameters**, names and types used by the function. In `add(5, 10)`, the supplied expressions 5 and 10 are **arguments**.

| Part | What the compiler learns |
| --- | --- |
| `int` before the name | A normal return must deliver an integer result |
| `add` | The name to look up at a call site |
| `(int a, int b)` | Two integer parameters initialized from arguments |
| Final semicolon | This declaration supplies no body |
| A block following the parameter list instead | This definition supplies the body |

A declaration must be visible when the compiler checks a call. You can place the entire definition first or put a declaration, often called a **prototype**, before the caller. A separate linking step connects compiled calls with the required definitions.

A function returning `void` supplies no result value. It can still have **side effects**, observable changes such as printing a line or changing an object through a reference. Keeping calculations separate from printing makes results easier to reuse.

> [!TIP]
> Describe a helper in one sentence before writing it. Include what inputs are allowed and what happens when the usual answer does not exist.

## Worked example

Evaluate `int sum = add(5, 10);`. Assume the helper computes a local `result` before returning it. The following trace describes the language behavior even if an optimizer calculates the answer ahead of time.

| Stage | Caller state | Helper state | Action |
| --- | --- | --- | --- |
| Compile call | Expected result is `int` | Declaration visible | Check argument types |
| Begin initialization | Waiting for `sum` | `a = 5`, `b = 10` | Initialize parameters |
| Execute body | Still waiting | `result = 15` | Add 5 + 10 |
| Return | Receive 15 | Local result reaches end of scope | Deliver the value |
| Resume caller | `sum = 15` | Call complete | Print the result |

A typical implementation tracks active calls on a **call stack**, storage organized so the most recent call finishes first. The language permits an optimizer to remove a physical call when doing so preserves required behavior. The returned integer remains usable regardless of where the helper's local was stored.

## Code

### Define the helper after its caller

```cpp
#include <iostream>

int add(int a, int b);

int main() {
    int sum = add(5, 10);
    std::cout << "Sum: " << sum << '\n';
    // Sum: 15
}

int add(int a, int b) {
    int result = a + b;
    return result;
}
```

Both the declaration and definition promise the same parameter and return types. The calculation assumes the sum fits an `int`. For arbitrary input, document that requirement or check the range before adding. Overflow of signed integer arithmetic has undefined behavior, so a later test of the computed sum is too late.

### Return an explicit missing result

```cpp
#include <iostream>
#include <optional>
#include <vector>

std::optional<int> first_even(const std::vector<int>& values) {
    for (int n : values) {
        if (n % 2 == 0) return n;
    }
    return std::nullopt;
}

int main() {
    if (auto found = first_even({3, 0, 4})) {
        std::cout << *found << '\n';
    }
    if (!first_even({3, 5})) std::cout << "none\n";
    // 0
    // none
}
```

An `optional<int>` holds either an integer or an explicit absence. The input reference borrows a vector for the call. Each returned integer is independent of that vector. The first input demonstrates why zero would be a poor missing-value signal. Zero divided by two has remainder zero, so it is a valid answer.

Testing `found` checks for the presence of a value. After that test, `*found` reads the contained integer safely.

## Gotchas

C++ supports **overloading**, declaring several functions with the same name and different parameter lists. The compiler selects a function using the arguments.

```cpp
#include <iostream>

void show(int) { std::cout << "integer\n"; }
void show(double) { std::cout << "floating\n"; }

int main() {
    show(5 / 2);
    show(5.0 / 2);
    // integer
    // floating
}
```

| Call or declaration | Result |
| --- | --- |
| `show(5 / 2)` | Integer division produces 2, selecting the integer overload |
| `show(5.0 / 2)` | Floating division produces 2.5, selecting the double overload |
| `int calculate();` inside a function | Declares a function, even if you intended a local integer |
| `int calculate{};` | Defines a local integer initialized to zero |

## Common mistakes

- Defining an ordinary named function inside main is invalid in standard C++. Move it outside or use a local lambda, a callable object defined in place.
- Providing a declaration after the first call leaves the name unknown at that point. Declare the helper before its use.
- Falling off the end of an ordinary value-returning helper causes undefined behavior. Cover every reachable path with a return or an exception.
- Returning a reference to an ordinary local leaves a dangling reference after the call. Return an independent value.
- Printing inside a calculation hardwires an output destination. Return the result so callers can print, test, or combine it.

## Go deeper

A function boundary can hide work. Passing a vector of n integers by value from an existing vector copies n elements before the first statement. The `first_even` reference avoids that copy, allowing an immediate answer when the first element qualifies. A missing match still requires n remainder tests.

Returning a class by value can be cheaper than copying an existing object. In C++17, returning a prvalue (a fresh temporary-style value) of the exact result type, as in `return Record{};`, is guaranteed to construct the result directly in the caller's destination. No copy or move happens, so the type does not even need a copy or move constructor. Returning a named local instead can use **named return value optimization**, an optional optimization that constructs the local directly as the result. Avoid forcing a move from that local since it can block this optimization.

## Interview questions

**Q:** Are argument names required in a prototype?

No. The types suffice. Names help readers understand the purpose of each input.

**Q:** Can return type alone distinguish overloads?

No. Two ordinary functions with identical parameter lists cannot differ only in return type.

**Q:** What is an early return?

It finishes the current call immediately when the answer is known or a special case applies.

**Q:** Why use optional instead of −1?

An explicit missing state leaves every integer available as a legitimate result.

**Q:** Does calling a function always allocate a stack frame?

No. The compiler may inline a call or keep values in registers while preserving the required behavior.

## Practice

- [Pass by value and reference](/languages/cpp/functions/pass-by-value-reference) compares parameter choices.
- [Recursion](/languages/cpp/functions/recursion) traces nested calls.
- [Mock interviews](/mock) lets you explain a helper's contract aloud.

## Key takeaways

- Declare a function before calling it.
- Distinguish actual arguments from local parameters.
- Return answers in a form that represents failure unambiguously.
- Include parameter construction in performance reasoning.
