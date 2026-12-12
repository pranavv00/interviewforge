---
title: "C++ Switch Statement"
description: "Follow control through case labels, fallthrough, break, and default, and see how local object lifetimes constrain a switch."
importance: "⭐ Must Know"
emoji: "🔀"
difficulty: beginner
---

A `switch` evaluates one expression and transfers control to a matching label. Interviewers use it to check whether you can distinguish where execution starts from where it stops, especially when several cases share code.

## In plain English

Picture a train route with numbered stations. Your ticket tells you where to board. Once aboard, you travel through later stations until you get off. The sign naming the next station does nothing to stop the train.

A case label works like a boarding point. A `break` is an instruction to get off. Sometimes several passengers should travel the same final stretch, which is why different labels can deliberately lead to the same action.

## How it works

The **selector** is the expression inside `switch (...)`. Its value selects the starting point. C++ accepts integer types, character types, enumerations (types with named values), and suitable class types convertible to an integral or enumeration type. A floating-point value or a `std::string` cannot directly select a case.

| Construct | Role |
| --- | --- |
| `case 4:` | Start here when the adjusted selector equals 4 |
| Two adjacent labels | Give different inputs a shared body |
| `default:` | Start here if no case matches |
| `break;` | Leave the nearest enclosing switch or loop |
| `return result;` | Leave the entire function |
| `[[fallthrough]];` | Mark deliberate continuation to a following case or default label |

Each case needs a constant expression, a value the compiler can determine under the language's compile-time rules. The converted case values must be distinct. The selector itself can come from runtime input.

Execution continues in source order after the chosen label. Reaching another label does not cause a second comparison. Without a matching case or default, control skips the switch body entirely.

> [!TIP]
> Trace a switch in two passes. First circle the label chosen by the input. Then read downward as ordinary code until you encounter an exit.

## Worked example

A calendar uses 1 for Monday through 7 for Sunday. A report prints Monday and Thursday by name, groups weekends together, and describes other weekdays with one shared message.

| Stage for input 4 | Selector state | What executes | Output so far |
| --- | --- | --- | --- |
| Enter switch | Evaluate day once, obtaining 4 | Select label 4 | Empty |
| Transfer control | 4 | Skip the body for Monday | Empty |
| Run the case | 4 | Insert the day name | Thursday |
| Reach break | 4 | Leave the switch | Thursday |
| Resume afterward | Day still equals 4 | Write a newline | One complete line |

Remove the break after Thursday in the program below and the next statement prints “Weekend” as well. The value remains 4 throughout. No comparison with 6 or 7 occurs after the first transfer.

## Code

### Group labels that share work

```cpp
#include <iostream>

void report(int day) {
    switch (day) {
        case 1:
            std::cout << "Monday";
            break;
        case 4:
            std::cout << "Thursday";
            break;
        case 6:
        case 7:
            std::cout << "Weekend";
            break;
        case 2:
        case 3:
        case 5:
            std::cout << "Other weekday";
            break;
        default:
            std::cout << "Invalid day";
    }
    std::cout << '\n';
}

int main() {
    report(4);
    report(6);
    report(0);
    // Thursday
    // Weekend
    // Invalid day
}
```

Cases 6 and 7 have no intervening action. Both enter the same output statement. The default handles inputs outside the calendar convention. Its final statement already reaches the end of the switch.

### Express an intentional extra step

```cpp
#include <iostream>

enum class Service { basic, gift };

int packing_minutes(Service service) {
    int minutes = 0;
    switch (service) {
        case Service::gift:
            minutes += 3;
            [[fallthrough]];
        case Service::basic:
            minutes += 2;
            break;
    }
    return minutes;
}

int main() {
    std::cout << packing_minutes(Service::basic) << ' '
              << packing_minutes(Service::gift) << '\n';
    // 2 5
}
```

An `enum class` groups named alternatives under a type. Basic packing takes 2 minutes in this example. A gift takes 3 extra minutes plus the same 2 minutes, so 3 + 2 = 5. The attribute `[[fallthrough]]` communicates intent to readers and compilers. Normal control flow already provides the continuation.

## Gotchas

Case labels share the enclosing block. Use a nested block when a case needs its own initialized variable.

```cpp
#include <iostream>
#include <string>

int main() {
    int mode = 1;
    switch (mode) {
        case 1: {
            std::string label = "ready";
            std::cout << label << '\n';
            break;
        }
        case 2:
            std::cout << "waiting\n";
            break;
    }
    std::cout << "done\n";
    // ready
    // done
}
```

The string is constructed only on entry through case 1. Leaving its block via `break` destroys it before the final output. Without the inner braces, jumping to case 2 would bypass its initialization while entering its scope, which the compiler rejects.

| Pattern | Consequence |
| --- | --- |
| `case 1 + 1:` alongside `case 2:` | Both equal 2, so compilation fails |
| `default:` before another case | Its statements can fall through into that case |
| `break` inside a switch nested in a loop | Exits the switch while the loop continues |

An initializer can keep a temporary local to the entire decision. In C++17, `switch (int code = read_code(); code)` calls the reader once, then makes code available in every case, including default. Its scope ends after the switch. This is useful for reporting an unexpected input without repeating the read.

## Common mistakes

- Using `case 1 || 2:` computes true, which converts to 1 for an integer selector. Write two separate labels.
- Using a runtime variable as a label fails the constant-expression requirement. Use an if chain for dynamic comparisons.
- Adding a case after an old final branch can introduce accidental fallthrough. Give each completed branch an explicit exit.
- Using a switch for intervals such as ages below 18 obscures the actual condition. Use comparisons in an if statement.

## Go deeper

A compiler can implement dense cases with a **jump table**, an array of destinations indexed by a normalized selector. Suppose labels run from 10 through 14. The inclusive span is 14 − 10 + 1 = 5 entries. After checking the range, subtracting 10 maps label 12 to entry 2.

If the only labels are 10 and 10,000, that same approach would require 10,000 − 10 + 1 = 9,991 slots for two destinations. Comparisons or a decision tree may use much less space. A compiler can also turn simple returned constants into a table of values. C++ makes no constant-time dispatch promise.

For an internal enumeration, omitting default can help compiler warnings reveal newly added alternatives. For unchecked external values, design an explicit error path. Some teams combine an exhaustive enum switch with an error return after it to cover unnamed values.

## Interview questions

**Q:** Does default have to appear last?

No. Its position affects subsequent fallthrough, so putting it last is often clearer.

**Q:** Can a case return instead of breaking?

Yes. Returning leaves the enclosing function, including the switch.

**Q:** Why are braces sometimes required inside cases?

They prevent other labels from jumping into the scope of an object while bypassing required initialization.

**Q:** What does continue do inside a switch within a loop?

It continues the enclosing loop, proceeding to that loop's update or condition as appropriate.

**Q:** Is switch faster than an if chain?

There is no general guarantee. Case density, optimization, and the distribution of inputs all matter.

## Practice

- [If-else](/languages/cpp/control-flow/if-else) covers overlapping predicates.
- [Loops](/languages/cpp/control-flow/loops) explains the enclosing control flow.
- [Code review](/code-review) helps you spot unintended fallthrough.

## Key takeaways

- A matching case chooses an entry point.
- Use explicit exits and mark intentional fallthrough.
- Scope local objects inside their case.
- Choose switch for clear discrete choices without assuming a particular machine implementation.
