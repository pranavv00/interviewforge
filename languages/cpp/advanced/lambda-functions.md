---
title: "C++ Lambda Functions"
description: "Learn how C++ lambdas store captures, copy state, and keep callbacks safe when they outlive their creators."
importance: "🔥 High Frequency"
emoji: "λ"
difficulty: intermediate
---

A lambda is an expression that creates an object you can call like a function. Interviewers use small lambdas to test whether you can predict what gets copied, what stays shared, and which objects must still exist when the call happens.

## In plain English

Imagine writing a shopping instruction on a card. You could write “buy if under $10” or “buy if under the limit on my whiteboard.” The first card works anywhere. The second follows changes to the limit, provided the shopper can still reach the whiteboard.

A lambda combines instructions with whatever information they need. You choose whether the card carries its own information or refers back to something else.

## How it works

Read `[limit](int price) { return price < limit; }` from left to right. The square brackets describe **captures**, the surrounding variables the lambda brings along. Parentheses declare inputs for each call. The body computes the result.

The compiler gives each lambda expression a unique unnamed class type. An instance of it is a **closure**. Its call operator, a member function named `operator()`, runs the body. Use `auto` to let the compiler name the type for you.

| Capture | What a later call uses |
| --- | --- |
| `[]` | No captured local state |
| `[limit]` | A copy initialized when the expression runs |
| `[&limit]` | The original variable, including subsequent changes |
| `[limit, &count]` | A private limit and an external counter |
| `[budget = limit + 2]` | A new stored value computed during creation |

`[=]` and `[&]` provide defaults for variables the body implicitly captures. Explicit names make lifetime review easier. By default the call operator is `const`, so ordinary captured copies cannot be reassigned in the body. Adding `mutable` allows those copies to change. A referenced external variable can already be changed if its type permits writing.

> [!WARNING]
> Copying a closure that refers to a local variable preserves that dependency. Returning the copy from the function does nothing to keep the local alive.

## Worked example

A cashier counts purchases under a limit. The counter should be private to each card. Start with a limit of 10 and a count of zero.

| Statement or call | Outside limit | First card (limit, count) | Second card | Result |
| --- | --- | --- | --- | --- |
| Construct `first` | 10 | (10, 0) | Absent | Stored copies initialized |
| Set outside limit to 5 | 5 | (10, 0) | Absent | Private limit unchanged |
| `first(8)` | 5 | (10, 1) | Absent | 8 < 10, so 0 + 1 = 1 |
| `auto second = first` | 5 | (10, 1) | (10, 1) | Current state copied |
| `first(7)` | 5 | (10, 2) | (10, 1) | 1 + 1 = 2 |
| `second(12)` | 5 | (10, 2) | (10, 1) | 12 fails the test |

The compiler generates the copying behavior from the stored members. No call to the body occurs during the copy. Each local closure is destroyed when its scope ends.

## Code

### Reproduce the independent counters

```cpp
#include <iostream>

int main() {
    int limit = 10;
    auto first = [limit, count = 0](int price) mutable {
        if (price < limit) ++count;
        return count;
    };
    limit = 5;
    std::cout << first(8) << '\n';
    auto second = first;
    std::cout << first(7) << ' ' << second(12) << '\n';
    // 1
    // 2 1
}
```

`count = 0` creates state once per closure creation. Moving that declaration inside the body would reset the counter on every call.

### Sort and search with local rules

A **predicate** answers a yes-or-no question. A sorting predicate tells the algorithm whether its first argument belongs before its second.

```cpp
#include <algorithm>
#include <iostream>
#include <vector>

int main() {
    std::vector<int> values{3, 1, 2};
    std::sort(values.begin(), values.end(),
              [](int a, int b) { return a > b; });
    int limit = 3;
    auto it = std::find_if(values.begin(), values.end(),
                           [limit](int n) { return n < limit; });
    if (it != values.end()) std::cout << *it << '\n';
    // 2
}
```

Sorting produces 3, 2, 1. The search skips 3 and stops at 2. The result is an iterator, an object identifying a position. The end position indicates a failed search and has no value to read.

## Gotchas

A copied pointer still points to the same object. When a callback (a function supplied for later invocation) must own a resource, transfer ownership into the closure.

```cpp
#include <iostream>
#include <memory>
#include <type_traits>
#include <utility>

int main() {
    auto value = std::make_unique<int>(7);
    auto read = [p = std::move(value)] { return *p; };
    static_assert(!std::is_copy_constructible_v<decltype(read)>);
    std::cout << bool(value) << ' ' << read() << '\n';
    // 0 7
}
```

`unique_ptr` has one owner. Its move constructor transfers the allocation and empties the source. The compile-time assertion confirms the closure cannot be copied.

| Capture | Hidden risk | Remedy |
| --- | --- | --- |
| `[&local]` | A later read after destruction has undefined behavior | Capture an owned value |
| `[this]` | Only the pointer to the current object is copied | Capture needed fields by value |
| `[p = std::move(value)]` | C++17 `std::function` requires a copyable target | Keep the concrete closure or move it into compatible storage |

## Common mistakes

- Expecting `mutable` to update the outside variable changes only a copy. Use an explicit reference for a short-lived shared update.
- Using `>=` in a sort predicate claims an element comes before itself, which breaks the strict weak ordering `std::sort` requires and makes the call undefined behavior. Use a strict comparison such as `>`.
- Saving a view of temporary text leaves a borrowed range with no owner. Capture a `std::string` that owns the characters.
- Reading a private counter after passing the closure to an algorithm can miss changes made in internal copies. Use `std::count_if` for counting.

## Go deeper

An algorithm taking a callable as a template parameter can know its exact type. This lets an optimizer substitute the body directly at a call site, called **inlining**. It remains an optimization choice. A generic lambda with `auto` parameters has a templated call operator, so calls with different argument types can instantiate different functions.

By contrast, `std::function<int(int)>` hides the concrete type behind a common signature. This technique, called **type erasure**, lets one collection store unrelated callbacks. It can involve indirect calls and dynamic allocation. Measure construction separately from invocation. Copying a captured vector of n integers takes linear work even when the body merely returns its size.

One subtle capture appears in a member function. In C++17 a lambda using `[=]` to read a member can capture the current object's `this` pointer. If a scheduler retains that lambda, destroying the original object can leave the callback dangling. Capturing a specific field with `[name = this->name]` instead stores its value. For a field of type `std::string`, that gives the callback independent text.

## Interview questions

**Q:** When is a value capture initialized?

When execution evaluates the lambda expression. Later invocations reuse the stored member.

**Q:** Can two identical-looking lambdas have different types?

Yes. Separate lambda expressions introduce distinct closure types.

**Q:** Why might a returned lambda crash?

A referenced local may already be destroyed. Return a closure that owns the needed data or document and enforce a longer external lifetime.

**Q:** Can a lambda become a function pointer?

A captureless lambda with `[]` can convert to a compatible function pointer. Captured per-instance state prevents that conversion.

**Q:** Does a const call operator guarantee thread safety?

No. It can still change referenced objects. Concurrent conflicting accesses need synchronization.

## Practice

- [Templates](/languages/cpp/advanced/templates) explains generic call operators.
- [Algorithms](/languages/cpp/stl/algorithms) gives predicates a practical setting.
- [Code review](/code-review) is a place to check escaping captures.

## Key takeaways

- Read captures as a list of lifetime dependencies.
- Copying a closure copies its current stored state.
- Choose a callable wrapper that supports the ownership your captures require.
