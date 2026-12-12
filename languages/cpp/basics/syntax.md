---
title: "C++ Syntax & Basics"
description: "Read a complete C++ program, follow control through main, and distinguish compiler errors from linker and runtime errors."
importance: "⭐ Must Know"
emoji: "🏗️"
difficulty: beginner
---

C++ syntax is the set of rules for turning names, punctuation, and expressions into a program. Interviewers often start with a few lines of code and ask what they print, whether they compile, or when a local object disappears.

## In plain English

Think of a recipe book. Some pages list equipment, others explain a technique, and one page gives the steps for tonight's dinner. Reading the book from front to back is different from cooking the meal. You follow the main instructions and visit other pages when a step calls for them.

A C++ source file also mixes descriptions with actions. Writing a function tells the compiler what it does. Calling it makes its instructions run.

## How it works

A typical hosted program, one that runs under an operating system with the usual C++ runtime, defines a function named `main`. The runtime arranges startup and calls it. Some initialization can run before that call, including construction of certain objects defined outside functions.

| Piece | How to read it |
| --- | --- |
| `#include <iostream>` | Make the standard stream declarations available |
| `int main()` | Define the entry function with an integer result and no parameters |
| `{` and `}` | Group statements into a block |
| `std::cout` | Use the standard output stream in the namespace named `std` |
| `<<` | Send a value to the stream in this context |
| `return 0;` | Finish main with a success status |

A **namespace** groups names to avoid collisions. The `::` symbol selects a name inside a scope. A **scope** is the region where a declaration can be used by name. A semicolon finishes many declarations and expression statements. The closing brace of a function definition already marks its end.

A typical toolchain preprocesses header inclusions, compiles source into object files containing machine code and related information, and links those files with needed libraries. **Linking** connects uses of functions or objects to their definitions. These stages explain why a program can pass syntax checking and still fail to produce an executable.

> [!NOTE]
> Reaching the closing brace of `main` has the same effect as returning zero. This special rule does not generally apply to other functions that promise a result.

## Worked example

Suppose `main` starts with a score of 4 and calls a helper that adds 3. Trace which names belong to each function and where the result goes.

| Stage | Active code | Local state | Visible output |
| --- | --- | --- | --- |
| Compile | Check the helper call | Argument and return types are `int` | None |
| Enter main | Initialize `score` | Main has 4 | None |
| Call `bonus(score)` | Initialize the parameter | Helper gets its own 4 | None |
| Update parameter | Add 3 | Helper has 4 + 3 = 7, main still has 4 | None |
| Return | Initialize `updated` | Main has 4 and 7 | None |
| Print | Insert both values | Main still has both | `4 7` |
| Finish | Leave main | Local lifetimes end | No additional text |

The helper's parameter exists for this call. Its name can even match a caller's local name. The parameter receives a value and the caller receives a result.

## Code

### Start with the smallest useful output

```cpp
#include <iostream>

int main() {
    std::cout << "Welcome to Interview Forge!" << '\n';
    return 0;
    // Welcome to Interview Forge!
}
```

Double quotes enclose a string literal, a sequence of characters written directly in source. Single quotes enclose a character literal here. `'\n'` represents a newline. A double slash starts a comment that the compiler ignores through the end of the line. The integer returned by main goes to the host environment separately from the printed text.

### Declare a helper before calling it

```cpp
#include <iostream>

int bonus(int points);

int main() {
    int score{4};
    int updated = bonus(score);
    std::cout << score << ' ' << updated << '\n';
    // 4 7
}

int bonus(int points) {
    points += 3;
    return points;
}
```

The first line mentioning `bonus` is a declaration. It tells the compiler enough to check the call. The definition below main supplies the body. Brace initialization gives `score` a known starting value and rejects certain conversions that lose information.

## Gotchas

A new block can introduce a second variable with the same spelling. This is called **shadowing**.

```cpp
#include <iostream>

int main() {
    int score{4};
    {
        int score{7};
        std::cout << score << '\n';
    }
    std::cout << score << '\n';
    // 7
    // 4
}
```

| Form | What to watch |
| --- | --- |
| `int score{7};` inside the block | Creates a separate local that hides the outer name |
| `score = 7;` without an inner declaration | Updates the existing outer variable |
| `int score;` as an ordinary local | Reading before assignment can cause undefined behavior, where C++ promises no result |
| `int score{};` | Initializes the integer to zero |

## Common mistakes

- Omitting a semicolon after a declaration can make the compiler complain about the next line. Inspect the preceding statement first.
- Writing `void main()` violates the standard hosted entry signature. Use `int main()`.
- Assuming a header indirectly includes everything makes builds fragile. Include the header that declares each library facility you use.
- Declaring a helper with one parameter type and defining it with another may leave the called function undefined. Match the declarations precisely.
- Treating output as a return value leaves callers without usable data. Return the computed result and let the caller decide how to display it.

## Go deeper

A source file after preprocessing forms a **translation unit**, the body of code a compiler processes together. Including a header copies its declarations into each unit that needs them. A header guard prevents repeated inclusion in one unit. It cannot prevent multiple units from defining the same ordinary external function.

The **one definition rule** governs which definitions may appear across a program. For an ordinary non-inline function used by multiple source files, put the declaration in a shared header and the definition in one source file. A suitable `inline` function may instead have matching definitions in multiple translation units under the rule's requirements. The keyword does not force the optimizer to replace every call with its body.

The runtime trace describes observable behavior. A compiler can compute the score in advance and remove a physical helper call as long as the required results remain the same.

## Interview questions

**Q:** What does `#include` do?

It makes a header's contents available during preprocessing. Including a declaration alone does not supply every required library definition.

**Q:** Why do we write `std::`?

It selects a name from the standard library namespace explicitly, reducing ambiguity.

**Q:** What is the difference between declaring and defining a function?

A declaration supplies its interface. A definition supplies its implementation and also declares it.

**Q:** Can a program compile but fail to link?

Yes. A call can match a declaration even when the linker cannot find a required definition.

**Q:** When does an ordinary local object get destroyed?

When execution leaves its block after construction, including through an early return. Objects in the same block are destroyed in reverse order of completed construction.

## Practice

- [Data types](/languages/cpp/basics/data-types) explains what declarations promise.
- [Functions](/languages/cpp/functions/functions-basics) follows arguments and results.
- [Debugging practice](/debug) helps you distinguish failure stages.

## Key takeaways

- Read declarations separately from the statements that run.
- Follow control from main into each called function and back.
- Track scope and lifetime when names repeat.
- Diagnose compilation, linking, and runtime behavior separately.
