---
title: "C++ Loops & Iteration"
description: "Trace for, while, do-while, and range loops, prove termination, and avoid unsigned countdown and iterator errors."
importance: "⭐ Must Know"
emoji: "🔄"
difficulty: beginner
---

A loop repeats a statement while a rule allows it to continue. Interviewers want to hear which work is already complete, why the next access is safe, and what guarantees that the loop eventually stops.

## In plain English

Imagine checking a stack of submitted forms. Before each step you ask whether any remain. You take the next form, mark it accepted or rejected, and place it in a finished pile. Even a rejected form must leave the original stack.

A loop needs the same discipline. If a rejected form goes straight back on top, you can spend all afternoon looking at it. Following the path for a skipped item is often the quickest way to find a loop that never ends.

## How it works

Choose a loop based on where the decision to continue belongs.

| Form | First test | Good fit |
| --- | --- | --- |
| `for (int i = 0; i < 5; ++i)` | Before the body | Visit a known sequence of positions |
| `while (in >> value)` | Before the body | Process each successfully read value |
| `do { ... } while (more);` | After the body | Perform one attempt before deciding whether to repeat |
| `for (const auto& x : items)` | Before accessing each element | Read every item without an explicit index |

A traditional `for` initializes once, tests the condition, executes the body, runs the update, and repeats from the test. `continue` skips the remaining body and proceeds to the update. In a `while` loop it returns directly to the test. `break` exits the nearest enclosing loop or switch.

Two ideas help you prove correctness. A **loop invariant** is a statement that remains true at each visit to the loop test. A **progress measure** tracks how much work remains. If that measure is a nonnegative integer that strictly decreases on every continuing step, the loop cannot continue forever.

> [!TIP]
> Trace an empty input and a single element before tracing a longer example. Those cases expose whether the first read is guarded and whether the final element gets processed.

## Worked example

Count positive values in `{3, 0, -2, 5}`. Before the test at index i, the count must equal the number of positive entries among the first i elements. The remaining work is 4 − i.

| Index at test | Value | Body action | Count afterward | Next index |
| --- | --- | --- | --- | --- |
| 0 | 3 | Increment | 0 + 1 = 1 | 1 |
| 1 | 0 | Continue | 1 | 2 |
| 2 | −2 | Continue | 1 | 3 |
| 3 | 5 | Increment | 1 + 1 = 2 | 4 |
| 4 | No read | Test fails | 2 | Exit |

Both skipped entries still trigger the update. Each iteration creates its own local `value` and ends its lifetime when control leaves the body. At the final test all four positions have contributed and the remaining work is 4 − 4 = 0.

## Code

### Compare indexed and range loops

```cpp
#include <array>
#include <cstddef>
#include <iostream>

int main() {
    std::array<int, 4> items{3, 0, -2, 5};
    std::size_t positives = 0;
    for (std::size_t i = 0; i < items.size(); ++i) {
        int value = items[i];
        if (value <= 0) continue;
        ++positives;
    }
    for (int& item : items) {
        if (item < 0) item = 0;
    }
    std::cout << positives << ' ' << items[2] << '\n';
    // 2 0
}
```

The first loop copies each integer. The second binds a reference to the actual element. Replacing `int&` with `int` would change only a temporary local copy and leave −2 in the array.

### Read until a stopping value

```cpp
#include <iostream>
#include <sstream>

int main() {
    std::istringstream in("4 7 0 9");
    int value;
    while (in >> value) {
        if (value == 0) break;
        std::cout << value << '\n';
    }

    unsigned number = 0;
    unsigned digits = 0;
    do {
        ++digits;
        number /= 10;
    } while (number != 0);
    std::cout << "digits " << digits << '\n';
    // 4
    // 7
    // digits 1
}
```

The input stream supplies 4 and 7, then the zero ends the loop and leaves 9 unread. The second loop counts decimal digits by removing the last digit each time. Zero itself has one digit, so the first iteration must happen even with zero as input.

## Gotchas

A container size is typically unsigned. A countdown that waits for an unsigned index to become negative never sees that condition.

```cpp
#include <cstddef>
#include <iostream>
#include <vector>

int main() {
    std::vector<int> values{2, 4, 6};
    for (std::size_t i = values.size(); i > 0; ) {
        --i;
        std::cout << values[i] << '\n';
    }
    // 6
    // 4
    // 2
}
```

| Pattern | Risk | Repair |
| --- | --- | --- |
| `size() - 1` before testing an empty vector | Unsigned subtraction wraps to a large value | Start at size and decrement inside |
| `while (i < n)` with a skipped update | Repeats one position indefinitely | Put the update in a for header |
| `for (auto x : values)` | Integer changes affect only x | Bind a reference for intentional edits |

## Common mistakes

- Using `<=` with a length visits the past-the-end position. Use a strict upper bound for zero-based indexing.
- Testing the input stream before reading can process stale data after failure. Put extraction in the condition.
- Assuming `break` leaves all nested loops lets outer iterations continue unexpectedly. Return from a helper when the whole search is done.
- Appending to a vector during a range loop invalidates its saved end position. Collect additions separately and append afterward.

## Go deeper

A range loop obtains a beginning iterator and an end marker before iteration. An iterator is a position that can advance and provide access to an element. Reserving enough vector storage can prevent relocation, but appending still invalidates the old end. When processing only the original entries, save the original count and use fresh indexed accesses. Copy any value you need before a possible relocation.

Count actual visits when estimating cost. Two nested loops each covering n positions perform n × n body visits. If an inner pointer starts once outside the outer loop and only advances toward n, all its increments together total at most n. With constant work per step, n outer steps plus at most n inner advances yield linear work. The indentation alone cannot tell you the cost.

A C++17 range loop can also hide a lifetime issue. Iterating directly over a temporary vector returned by value keeps that vector alive for the loop. Iterating over a reference returned by a method of a temporary owner can leave the reference dangling before the first iteration. Give the owner a named local variable before asking it for a borrowed range.

## Interview questions

**Q:** Can a while loop run zero times?

Yes. It checks the condition before entering the body.

**Q:** Which loop guarantees one attempt?

A do-while loop reaches the body before its first condition check.

**Q:** What happens to a local object on continue?

Leaving its block destroys the constructed local before control proceeds to the update or test.

**Q:** Why use a const reference in a range loop?

It avoids copying ordinary large elements and prevents modification through that name.

**Q:** How would you prove a search terminates?

Identify a bounded measure such as unvisited elements and show that every path either exits or reduces it.

## Practice

- [Arrays](/languages/cpp/arrays-strings/arrays) reinforces valid indices.
- [Vector](/languages/cpp/stl/vector) explains invalidated positions.
- [Debugging practice](/debug) helps you track missed updates.

## Key takeaways

- State what has already been processed at each test.
- Check progress on every path, including skipped entries.
- Choose copies for independent values and references for edits.
- Count operations across the whole traversal.
