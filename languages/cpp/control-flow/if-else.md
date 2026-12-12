---
title: "C++ If-Else & Conditionals"
description: "Trace if and else branches, use short-circuit guards, and keep temporary decisions local with C++17 initializers."
importance: "⭐ Must Know"
emoji: "🔱"
difficulty: beginner
---

An `if` statement chooses whether a piece of code runs. Interviewers use conditionals to check how you handle boundaries, overlapping rules, and operations that are safe only after an earlier test succeeds.

## In plain English

Picture a volunteer checking people into a workshop. The volunteer first rejects invalid age entries, then directs adults to one line and younger visitors to another. Each visitor gets a single instruction because the volunteer stops at the first rule that applies.

Now imagine the volunteer also hands a badge to everyone who registered online. That rule is independent. Someone can qualify for the adult line and receive a badge. The difference between one decision and two decisions determines where you put `else`.

## How it works

A **condition** is an expression used as a yes-or-no test. C++ converts its result to `bool` in this context. For integers, zero means false and every nonzero value means true. For pointers, a null pointer means false. A true pointer test alone cannot establish that its target still exists.

| Form | Runtime behavior |
| --- | --- |
| `if (ready)` | Run the following statement when ready is true |
| `if (ready) ... else ...` | Choose exactly one of two alternatives |
| `if (a) ... else if (b) ...` | Evaluate b only if a failed |
| Two consecutive `if` statements | Reach the second test whenever control continues past the first |
| `ready ? x : y` | Evaluate one alternative to produce a result |

Braces group statements into one block. A local variable declared inside a branch becomes available when execution reaches its declaration. It goes out of scope at the closing brace. A branch that never runs never constructs its local objects.

A **guard clause** handles a special case by returning early. Once it returns, later code can assume that case has been ruled out. For instance, after rejecting negative ages you can reason about the rest of the function using only nonnegative inputs.

> [!TIP]
> Before writing conditions, list inputs immediately below, at, and above each boundary. State which branch should accept each one.

## Worked example

A workshop offers an adult session starting at age 18. Younger visitors need a guardian. Negative ages are invalid. Check the rules in order, with adult admission taking priority over the guardian question.

| Input (age, guardian) | Age below zero? | Age at least 18? | Guardian checked? | Result |
| --- | --- | --- | --- | --- |
| −1, true | Yes | Skipped | No | Invalid |
| 17, false | No | No | Yes | Wait |
| 17, true | No | No | Yes | Accompanied |
| 18, false | No | Yes | No | Adult |
| 19, true | No | Yes | No | Adult |

For the boundary input 18, the negative test fails and `18 >= 18` succeeds. The function returns immediately. The final decision runs only for ages from zero through 18 − 1 = 17. That range follows from the failed earlier tests.

## Code

### Make the decision independent of printing

```cpp
#include <iostream>
#include <string_view>

std::string_view session(int age, bool guardian) {
    if (age < 0) {
        return "invalid";
    } else if (age >= 18) {
        return "adult";
    } else {
        return guardian ? "accompanied" : "wait";
    }
}

int main() {
    std::cout << session(-1, true) << '\n';
    std::cout << session(17, false) << ' ' << session(17, true) << '\n';
    std::cout << session(18, false) << ' ' << session(19, true) << '\n';
    // invalid
    // wait accompanied
    // adult adult
}
```

A `string_view` borrows characters. The returned views are safe because the quoted strings live throughout the program. The conditional operator `?:` chooses a single result in the final branch.

### Look up a registration once

```cpp
#include <iostream>
#include <initializer_list>
#include <map>
#include <string>

int main() {
    const std::map<std::string, int> ages{{"Ada", 18}};
    for (const char* name : {"Ada", "Lin"}) {
        if (auto it = ages.find(name); it != ages.end() && it->second >= 18) {
            std::cout << name << " adult\n";
        } else if (it == ages.end()) {
            std::cout << name << " missing\n";
        } else {
            std::cout << name << " junior\n";
        }
    }
    // Ada adult
    // Lin missing
}
```

The map associates names with ages. Its `find` returns an iterator, a position identifying a matching entry or the end marker. The declaration before the semicolon is an **if initializer**. It runs once per visit to the statement. The name `it` remains available throughout the alternatives and disappears afterward.

Built-in `&&` skips the second operand when the first is false. For Lin the position is the end marker, so execution never attempts to read an age there.

## Gotchas

```cpp
#include <iostream>

int main() {
    int count = 2;
    if (count) std::cout << "nonzero\n";
    if (count == true) std::cout << "one\n";

    bool booked = false, paid = false;
    if (booked) {
        if (paid) std::cout << "ready\n";
    } else {
        std::cout << "no booking\n";
    }
    // nonzero
    // no booking
}
```

| Form | Surprise |
| --- | --- |
| `count == true` | Integer comparison tests equality with 1, missing 2 |
| `if (booked) if (paid) ... else ...` | The else attaches to the nearest unmatched if |
| `if (ready);` | The semicolon supplies an empty statement and a following block runs independently |

## Common mistakes

- Placing a broad rule such as `age >= 0` before the adult rule hides the latter. Test narrower cases first or reject invalid input early.
- Using independent conditions for exclusive categories can print two answers. Chain those decisions or return after choosing one.
- Writing `age = 18` in the test changes the age and succeeds. Use `==` for equality.
- Checking a field before checking that its record exists can access invalid storage. Put the existence test on the left of `&&`.

## Go deeper

The cost of a conditional includes evaluating its condition. Comparing two integers takes constant work. The map lookup above takes logarithmically many key comparisons in the number of registrations, and each string comparison may examine several characters. Reusing the iterator avoids another search.

An ordinary `if` with a constant false condition still requires valid code in the unused branch. In a template, `if constexpr` can discard a branch during instantiation, when the compiler forms a concrete function for a type. This permits type-dependent operations that only work for some choices of type. Both branches still need valid syntax, and errors independent of the type can still be diagnosed.

When ordering tests for speed, first establish whether reordering is legal. Checking that a record exists must precede inspecting its contents. Two independent, read-only checks can often be reordered. For a conjunction, an inexpensive test that frequently fails can save a costly second test. For a disjunction, an inexpensive test that frequently succeeds can do the same. Measure the distribution of real inputs before complicating a clear decision tree.

## Interview questions

**Q:** When should you use separate if statements?

When each condition represents an independent action and several may apply.

**Q:** Does `else if` evaluate every condition?

No. After the first true test its branch runs and the remaining alternatives are skipped.

**Q:** What does short-circuiting protect here?

It prevents reading an entry through the end iterator when lookup failed.

**Q:** Can an if initializer be used in the else branch?

Yes. Its scope covers the whole statement, including the alternatives.

**Q:** Is a conditional expression equivalent to evaluating both arguments of a function?

No. Only the selected alternative of `?:` is evaluated. Ordinary function arguments are evaluated before entering the function.

## Practice

- [Operators](/languages/cpp/basics/operators) explains logical guards.
- [Switch statements](/languages/cpp/control-flow/switch) covers discrete alternatives.
- [Code review](/code-review) gives you practice finding unreachable cases.

## Key takeaways

- Decide which actions are exclusive and which are independent.
- Test both sides of each boundary and the boundary itself.
- Guard access before reading a potentially absent value.
