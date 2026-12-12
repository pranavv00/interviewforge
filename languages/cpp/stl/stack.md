---
title: "C++ STL Stack"
description: "Trace LIFO operations, check nested brackets with a stack, and preserve object lifetimes when removing elements."
importance: "⭐ Must Know"
emoji: "📚"
difficulty: beginner
---

A `std::stack` keeps the most recently added item available for removal. Interviewers use stacks to test whether you can recognize unfinished work that must be completed in reverse order, from matching brackets to resuming a paused search.

## In plain English

Imagine a pile of plates. You put the newest plate on top, and that plate is the easiest one to take away. Reaching a plate farther down means removing the plates above it first.

Now imagine opening a box and finding a smaller box inside it. Before you close the outer box, you have to finish with the inner one. A stack records which box needs your attention next, even when there are many layers.

## How it works

**LIFO** means last in, first out. A stack is a **container adaptor**, a wrapper around a storage container that restricts how you can access it. By default `std::stack<T>` stores elements in a `std::deque<T>`, a sequence designed for efficient operations at both ends. The stack uses its back end as the top.

| Operation | Meaning | Cost with the default container |
| --- | --- | --- |
| `s.push(x)` | Add an element at the top | Constant container work plus element construction |
| `s.emplace(args...)` | Construct the top element from arguments | Constant container work plus construction |
| `s.top()` | Access the most recent element by reference | Constant time |
| `s.pop()` | Destroy and remove the top element | Constant container work plus destruction |
| `s.empty()` | Test whether any elements remain | Constant time |

A **reference** gives another name to a live object. The reference returned by `top()` refers to the actual stored element. If you need its contents after removal, first copy or move them to an independent object.

> [!WARNING]
> Calling `top()` or `pop()` on an empty stack has undefined behavior in C++17. Establish that an item exists before either operation.

## Worked example

Validate the string `([()])`. Whenever you encounter an opening bracket, push it. At a closing bracket, check whether the latest unmatched opening bracket has the right type. A match removes that opening bracket.

The **invariant**, a fact that stays true after every successful step, is that the stack contains exactly the opening brackets still waiting for a match. The rightmost entry below is the top.

| Input position | Character | Runtime action | Stack afterward |
| --- | --- | --- | --- |
| Start | None | Construct empty stack | Empty |
| 0 | `(` | Push | `(` |
| 1 | `[` | Push | `([` |
| 2 | `(` | Push | `([(` |
| 3 | `)` | Match and pop | `([` |
| 4 | `]` | Match and pop | `(` |
| 5 | `)` | Match and pop | Empty |

Three pushes minus three removals leave zero pending brackets. For `([)]`, the third character is a closing parenthesis while the top is a square bracket. Equal counts of opening and closing symbols would miss this ordering error.

## Code

### Save a value before removal

```cpp
#include <iostream>
#include <stack>

int main() {
    std::stack<int> s;
    s.push(1);
    s.push(2);
    int saved = s.top();
    s.pop();
    std::cout << saved << ' ' << s.top() << '\n';
    // 2 1
}
```

The integer named saved receives a copy of 2. Removing the stored 2 ends that element's lifetime while saved remains usable. The first pushed value, 1, is now visible again.

### Check two bracket types

```cpp
#include <iostream>
#include <stack>
#include <string_view>

bool balanced(std::string_view input) {
    std::stack<char> pending;
    for (char ch : input) {
        if (ch == '(' || ch == '[') {
            pending.push(ch);
            continue;
        }
        if (ch != ')' && ch != ']') return false;
        if (pending.empty()) return false;
        char expected = ch == ')' ? '(' : '[';
        if (pending.top() != expected) return false;
        pending.pop();
    }
    return pending.empty();
}

int main() {
    std::cout << std::boolalpha;
    std::cout << balanced("([()])") << ' ' << balanced("([)]") << '\n';
    std::cout << balanced("(") << ' ' << balanced("") << '\n';
    // true false
    // false true
}
```

The function accepts only the four bracket characters. The first guard after the opening case rejects unrelated input. The next guard prevents accessing an empty stack. The final emptiness test catches unfinished openings, including a single left parenthesis. Empty input is valid because there is nothing left to match.

## Gotchas

A stack may hold objects that cannot be copied. For an exclusively owned integer, transfer the owner before removing the entry.

```cpp
#include <iostream>
#include <memory>
#include <stack>
#include <utility>

int main() {
    std::stack<std::unique_ptr<int>> work;
    work.push(std::make_unique<int>(9));
    auto saved = std::move(work.top());
    work.pop();
    std::cout << *saved << ' ' << work.empty() << '\n';
    // 9 1
}
```

| Form | What happens |
| --- | --- |
| `auto& saved = work.top()` | The reference would dangle after pop |
| `auto saved = work.top()` | Copying this unique pointer fails to compile |
| `auto saved = std::move(work.top())` | The new owner receives the allocation before the old entry is destroyed |
| `auto saved = work.pop()` | Invalid because pop returns void |

## Common mistakes

- Checking only final stack size accepts mismatched nesting. Compare each closing symbol with the current top.
- Popping before checking the requested type loses the evidence needed to validate it. Inspect the top first.
- Treating every other character as a closing bracket silently accepts unexpected input in some implementations. Define the input alphabet explicitly.
- Looking for an index operator on a stack overlooks its restricted interface. Choose a vector when direct access below the top is part of the algorithm.
- Assuming all pushes are worst-case constant time ignores the chosen backing container. A vector-backed stack may relocate its elements during growth.

## Go deeper

For an input of length n, bracket validation inspects at most n characters. Each opening causes one push and each matching closing causes one pop. Total work is linear. The maximum stack size equals the deepest unmatched nesting reached before termination. A string of n opening brackets needs n stored entries even though the final answer is false.

A stack also lets you replace recursive depth-first search with explicit state. If you only need to discover reachable vertices, storing pending vertex IDs may suffice. If you need an action after all children finish, as in a postorder traversal, each suspended call needs more information. Store the current vertex and the index of its next unexplored neighbor. Advance that index before pushing the child. When all neighbors have been examined, perform the completion action and pop the frame. This preserves the point where recursive execution would resume.

## Interview questions

**Q:** How does a stack differ from a queue?

A stack removes the newest pending element first. A queue removes the oldest.

**Q:** Why does pop return void?

It separates removal from retrieval. Callers can inspect, copy, move, or discard according to their needs.

**Q:** Is `std::stack` the program's call stack?

No. It is a library object backed by a container. The call stack is a typical runtime mechanism for tracking active calls.

**Q:** How can you support constant-time minimum queries?

Store the minimum so far alongside each pushed value. Popping reveals the preceding minimum automatically, at the cost of one additional stored minimum per entry.

**Q:** Can an integer counter replace the bracket stack?

For one bracket type, a counter works if it never becomes negative and finishes at zero. Multiple bracket types require remembering their nesting order.

## Practice

- [Recursion](/languages/cpp/functions/recursion) traces suspended calls.
- [Queue](/languages/cpp/stl/queue) compares FIFO traversal.
- [Patterns](/patterns) helps you spot last-in, first-out dependencies.

## Key takeaways

- State precisely what each pending entry represents.
- Guard top access and save needed values before popping.
- Track peak nesting depth separately from total operations.
- Store enough information to resume unfinished work.
