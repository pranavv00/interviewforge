---
title: "C++ Pass by Value vs Reference"
description: "Choose value, const reference, mutable reference, or ownership transfer by tracing exactly which objects a call creates."
importance: "🔥 High Frequency"
emoji: "🔗"
difficulty: intermediate
---

A C++ parameter can be a separate object initialized from an argument or a reference bound to an existing object. Interviewers ask you to choose between them because that choice affects mutation, lifetime, copying cost, and ownership.

## In plain English

Suppose you give an editor a manuscript. You can send a photocopy, share a read-only link, or grant editing access to the original. You could also hand over your only working copy because the editor will manage it from now on.

Each arrangement makes a different promise. A function signature should tell callers which promise they are making before they open the implementation.

## How it works

For a type named `T`, a **value parameter** is its own object. A **reference** is another name for an object. A reference can be implemented with an address, but its language rules describe a binding to an object. You cannot redirect an existing reference to another target.

| Parameter | What the function receives | Typical use |
| --- | --- | --- |
| `T x` | A separate value initialized from the argument | Small inputs or an owned working value |
| `const T& x` | Read access through a reference | Inspect a large existing object |
| `T& x` | A reference allowing changes | Update the caller's object |
| `T&& x` for a concrete T | An rvalue reference that can bind to a temporary or a value offered for moving | Explicitly consume or forward resources |

A named variable is ordinarily an **lvalue**, an expression identifying an object you can keep using. A temporary such as `std::string{"hi"}` is an example of an **rvalue**. Initializing a value parameter from an existing string normally copies its contents. An rvalue can instead initialize the parameter by moving resources or by constructing the parameter directly.

`std::move` casts an expression to a form that allows a move operation to be selected. The actual transfer happens in a constructor, assignment, or another consuming operation.

> [!TIP]
> Ask whether the function must keep something after returning. A read-only reference often works for immediate inspection. Retained data needs its own ownership or a clearly enforced external lifetime.

## Worked example

Start with two integers, both 5. Call `modifyValue(a)` and then `modifyRef(b)`. Each helper assigns 100 to its parameter.

| Step | Parameter state | a | b |
| --- | --- | --- | --- |
| Enter main | No parameter yet | 5 | 5 |
| Call by value | Separate integer x initialized to 5 | 5 | 5 |
| Assign to x | Local x becomes 100 | 5 | 5 |
| Finish first call | Separate integer is gone after the call statement | 5 | 5 |
| Call by reference | x names b | 5 | 5 |
| Assign to x | Write directly to b | 5 | 100 |
| Finish second call | Binding ends, b remains alive | 5 | 100 |

The assignment syntax is identical. The parameter declaration determines which object the assignment reaches. For the reference call, no second integer is created for x.

## Code

### Observe the two assignments

```cpp
#include <iostream>

int modifyValue(int x) {
    x = 100;
    return x;
}

void modifyRef(int& x) {
    x = 100;
}

int main() {
    int a = 5, b = 5;
    int result = modifyValue(a);
    modifyRef(b);
    std::cout << a << ' ' << b << ' ' << result << '\n';
    // 5 100 100
}
```

Returning the local value lets the caller observe the calculation while keeping a unchanged. For an update that naturally produces a new value, this can be easier to reason about than a hidden modification.

### Give a function exclusive ownership

```cpp
#include <iostream>
#include <memory>
#include <utility>

int inspect(const int& n) {
    return n;
}

int consume(std::unique_ptr<int> owned) {
    return owned ? *owned : -1;
}

int main() {
    auto item = std::make_unique<int>(42);
    std::cout << inspect(*item) << ' ' << bool(item) << '\n';
    int result = consume(std::move(item));
    std::cout << result << ' ' << bool(item) << '\n';
    // 42 1
    // 42 0
}
```

The smart pointer owns a dynamically allocated integer and releases it automatically. The first call borrows that integer. The second initializes a value parameter using the pointer's move constructor. This transfer empties the source pointer. The integer result is copied out before the parameter destroys the owned integer. The example reserves −1 for an absent pointer.

## Gotchas

Two references can name the same object. Even a const reference can observe changes made through another name.

```cpp
#include <iostream>

void compare(int& destination, const int& source) {
    int snapshot = source;
    destination = 9;
    std::cout << snapshot << ' ' << source << '\n';
}

int main() {
    int n = 4;
    compare(n, n);
    // 4 9
}
```

| Form | Hidden dependency |
| --- | --- |
| `compare(n, n)` | Both parameters name n, so a write changes subsequent reads |
| `void f(int* p)` | The address is copied, but writing through it can change the original integer |
| `void f(const std::string& s)` called with a literal | Conversion can create a temporary string even with a reference parameter |
| `void f(Widget&& w)` | The expression `w` is an lvalue inside the function because it has a name |

## Common mistakes

- Passing every large input by value can copy an entire collection for a single lookup. Borrow it when no copy is needed.
- Using a mutable reference for inspection permits accidental writes and excludes const inputs. Express read-only intent with `const T&`.
- Storing a reference to a temporary argument can leave it dangling after the statement. Store an owning value instead.
- Expecting `std::move` to empty every source assumes a guarantee many types lack. Check the specific type's contract before inspecting its moved-from value.

## Go deeper

Consider a setter that always stores a string. A value parameter followed by move assignment into the member offers a simple interface. A named string argument incurs a copy into the parameter, then a move assignment. A fresh temporary can initialize the parameter directly. The member still needs assignment.

A pair of overloads accepting `const std::string&` and `std::string&&` can sometimes perform better. Copy assignment into an existing member may reuse its capacity, whereas copying into a fresh parameter may allocate. If the setter rejects many inputs before storing anything, borrowing also avoids unnecessary copies on rejected calls. Compare both designs with representative lengths and acceptance rates.

A separate issue is **slicing**. Passing a derived object to a base-class value parameter constructs only the base portion. Use a base reference when calls to virtual functions must preserve the actual derived behavior.

## Interview questions

**Q:** Is passing by value always a copy?

No. The parameter can be copied, moved, or initialized directly from a fresh value.

**Q:** Why usually pass an integer by value?

It is cheap to copy, and the function has an independent value unaffected by aliases.

**Q:** Can a const reference bind to a temporary?

Yes. A temporary bound to a function parameter normally survives through the full expression containing the call.

**Q:** Does an rvalue reference automatically consume its argument?

No. Binding the reference alone transfers nothing. The body must actually perform a consuming operation.

**Q:** What signature indicates shared ownership?

Taking a `std::shared_ptr<T>` by value lets the callee retain a share. Borrow `const T&` if only the object is needed during the call.

## Practice

- [References](/languages/cpp/memory-management/references) explores lifetime and binding.
- [Dynamic memory](/languages/cpp/memory-management/dynamic-memory) covers ownership.
- [Code review](/code-review) gives you practice assessing parameter choices.

## Key takeaways

- Read the parameter declaration before tracing writes.
- Separate the cost of binding from any conversions or copies.
- Express ownership transfer explicitly.
- Consider aliases when a function reads and writes through different parameters.
