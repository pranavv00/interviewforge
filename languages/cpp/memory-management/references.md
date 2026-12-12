---
title: "C++ Memory References"
description: "Trace C++ reference binding, assignment, temporary lifetime extension, and invalidation after container changes."
importance: "⭐ Must Know"
emoji: "🔗"
difficulty: intermediate
---

A C++ reference gives another name to an object. Interviewers ask about references because a line that appears to change a binding can actually overwrite a value, and a reference that once worked can become unsafe without changing its spelling.

## In plain English

Imagine a person named Alexandra who also answers to Alex. Handing Alex a parcel means Alexandra receives it. If you give Alex the same book that another person owns, you have changed what Alex holds. You have not changed who Alex is.

A reference behaves like that nickname. You choose the object when you create the reference. Every later use addresses the same object for as long as that binding remains valid.

## How it works

In `int& ref = x;`, the ampersand is part of the declared type. It creates an **lvalue reference**, a reference that can bind here to a named integer. The initializer determines the binding. Later, `ref = y;` assigns y's value to x.

| Declaration | Meaning |
| --- | --- |
| `int& r = x;` | Read or modify the existing integer |
| `const int& r = x;` | Read through this name without permitting writes through it |
| `const int& r = 42;` | Bind to a temporary integer whose lifetime is extended here |
| `int&& r = 42;` | Bind a writable rvalue reference to a temporary integer |

An **rvalue** can be a fresh temporary value or an expression offering an existing object for moving. Binding a reference creates no independent copy of an already compatible object. A type conversion can create another object, however. Binding `const double&` to an integer creates a temporary double holding the converted value.

A reference has no supported empty state like `nullptr`. That makes it a useful parameter for a required object. It does not keep an arbitrary target alive. A **dangling reference** is one whose target is no longer available for access.

> [!TIP]
> For every returned reference, identify the exact owner, the operation that could destroy the target, and the last point where the caller will use it.

## Worked example

Start with `x = 10` and `y = 7`. Bind a reference to x, then compare a copy inferred with `auto` against another reference inferred with `auto&`.

| Statement | x | y | What ref names | Snapshot |
| --- | --- | --- | --- | --- |
| `int& ref = x;` | 10 | 7 | x | Absent |
| `ref = 20;` | 20 | 7 | x | Absent |
| `auto saved = ref;` | 20 | 7 | x | 20 |
| `ref = y;` | 7 | 7 | x | 20 |
| `auto& alias = ref;` | 7 | 7 | x | 20 |
| `++alias;` | 7 + 1 = 8 | 7 | x | 20 |

The compiler deduces `int` for saved and `int&` for alias. Assigning y copies the integer stored there. Incrementing alias proves the target stayed x because y still holds 7.

## Code

### Check identity with addresses

```cpp
#include <iostream>

int main() {
    int x = 10, y = 7;
    int& ref = x;
    ref = 20;
    auto saved = ref;
    ref = y;
    auto& alias = ref;
    ++alias;
    std::cout << x << ' ' << y << ' ' << saved << '\n';
    std::cout << (&ref == &x) << ' ' << (&ref == &y) << '\n';
    // 8 7 20
    // 1 0
}
```

The expression `&ref` takes the address of the referenced integer. Comparing addresses distinguishes identity from equality of values. The objects had equal values just after assignment even though their addresses were different.

### Borrow a subobject from a caller

```cpp
#include <iostream>
#include <string>
#include <vector>

std::string& first(std::vector<std::string>& names) {
    return names.at(0);
}

int main() {
    std::vector<std::string> names{"Ada", "Lin"};
    std::string& current = first(names);
    std::string snapshot = current;
    current += " Lovelace";
    std::cout << names.front() << '\n' << snapshot << '\n';
    // Ada Lovelace
    // Ada
}
```

The function returns the first string object owned by the caller's vector. `at(0)` throws an exception if there is no element. Appending characters may relocate the string's internal character buffer, but current names the string object itself. A reference to one of its old characters would need a separate validity check.

## Gotchas

A compatible binding can observe changes, while a binding requiring conversion can silently capture an earlier value.

```cpp
#include <iostream>
#include <string>

int main() {
    int n = 3;
    const int& direct = n;
    const double& converted = n;
    const std::string& label = std::string{"ready"};
    n = 9;
    std::cout << direct << ' ' << converted << ' ' << label << '\n';
    // 9 3 ready
}
```

| Binding | Lifetime consequence |
| --- | --- |
| `const int& direct = n` | Depends on n, observes later writes |
| `const double& converted = n` | Extends the local converted temporary, which retains 3 |
| `const std::string& label = std::string{"ready"}` | Direct local binding extends this temporary's lifetime |
| `const auto& item = names.front()` | Depends on the vector element remaining valid |

## Common mistakes

- Declaring a standalone local reference without an initializer leaves no target. Bind it at declaration.
- Returning a reference to an ordinary local object leaves it dangling when the function exits. Return a value.
- Keeping an element reference across vector reallocation risks undefined behavior on access. Obtain a fresh reference after the change.
- Assuming `const` freezes the underlying object ignores writable aliases. Make an independent snapshot when you need an unchanging value.
- Expecting assignment to redirect a reference overwrites its target. Use a pointer or `std::reference_wrapper` when redirection is required.

## Go deeper

Lifetime extension depends on how the expression reaches the temporary. A temporary bound to a reference parameter normally lives until the end of the full expression containing the call, often the semicolon. If a helper returns that same reference, binding another local reference to the function result does not extend the original temporary again.

For example, `std::max(3, 7)` with its two-argument overload returns a const reference to one input. Initializing `int best` from the call reads the winning value while both inputs still exist. Initializing `const int& best` leaves a dangling reference after the statement. The comparison is correct in either case. The difference lies entirely in how the result is retained.

A named rvalue reference introduces another distinction. The declared type may be `T&&`, but the expression naming it is an lvalue. A consuming function usually needs `std::move` at the point of transfer.

One consequence for API design is that an accessor returning a member reference can be restricted to lvalue receivers. A separate overload for temporary receivers can return an owning value instead. These member function qualifiers let the compiler reject or safely handle a request to borrow from an object that is about to disappear.

## Interview questions

**Q:** Can a reference be null?

A valid reference must designate a suitable object or function. Use a pointer for optional access.

**Q:** Does binding a reference copy a large vector?

Direct binding to a compatible vector does not copy its elements.

**Q:** Why can a const reference see a changed value?

It restricts access through that name. Another writable alias can still change the object.

**Q:** Is returning a reference always unsafe?

No. Returning a caller-owned element works when it stays alive and valid throughout the borrow.

**Q:** Does `auto` preserve a returned reference?

Plain `auto` normally deduces a value in this situation. Use `auto&` for an lvalue reference or `decltype(auto)` when exact expression-based deduction is intended.

## Practice

- [Parameter passing](/languages/cpp/functions/pass-by-value-reference) applies binding rules to APIs.
- [Vector](/languages/cpp/stl/vector) explains invalidating operations.
- [Debugging practice](/debug) helps you trace dangling aliases.

## Key takeaways

- Initialization binds a reference and assignment changes its target's value.
- Distinguish a direct binding from a conversion temporary.
- Check ownership and invalidation before retaining a reference.
