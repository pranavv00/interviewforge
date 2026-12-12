---
title: "C++ Memory Pointers"
description: "Reason about pointer bounds, ownership, and invalidation as data moves between stack objects, vectors, and heap allocations."
importance: "🔥 High Frequency"
emoji: "🧠"
difficulty: advanced
---

A pointer can identify an object without owning it. Advanced C++ interviews often ask you to follow an address through a container mutation or an ownership transfer and decide whether reading through it is still legal.

## In plain English

Think of a library catalog recording a shelf and slot number. Moving a book to a different shelf makes the old catalog entry unreliable. Transferring responsibility for the library to another librarian, however, can leave every book exactly where it was.

Pointers behave similarly. A change to an owner might move the object, destroy the object, or leave it in place. To decide whether a saved address still works, follow the object itself.

## How it works

Given `int x = 10;` and `int* p = &x;`, assignment through `*p` reaches x. The expression `*p = 20` changes x to 20 without changing p. The same pointer syntax works for elements of arrays and dynamically allocated objects. The address alone does not say who must destroy them.

Before using a pointer, answer three questions.

| Question | Evidence you need |
| --- | --- |
| Is there an object to access? | A live object of an appropriate type at the designated position |
| Is this position valid? | An element within the allowed range, including checks after mutations |
| Is this operation permitted? | Appropriate read or write access and a clear ownership contract |

A **borrowed pointer** provides access while somebody else keeps the object alive. A `std::unique_ptr<T>` represents exclusive responsibility for cleanup. A `std::shared_ptr<T>` can participate in a group of owners. Both expose raw addresses with `get()`. Calling `get()` never gives the caller another ownership share.

Pointer arithmetic counts elements. For an integer array, `p + 1` advances by one integer, a displacement of `sizeof(int)` bytes. Forming the position just past the last element is legal. Reading through that position is undefined behavior, meaning C++ gives no result guarantee.

> [!TIP]
> In a code review, underline the operation that produced a borrowed pointer. Then check every operation between that point and its last use for deletion, relocation, or replacement.

## Worked example

Store two individually allocated integers in a vector of unique pointers. Borrow both the address of the first pointer object and the address of the integer it owns. Force vector reallocation by requesting capacity greater than its current capacity C, assuming the request fits and succeeds.

| Runtime event | Vector storage | Address of first owner | Address of integer |
| --- | --- | --- | --- |
| Insert 10 and 30 | Buffer A | Owner in A | Integer at X |
| Save both addresses | Buffer A | Valid | Valid |
| Reserve C + 1 slots | New buffer B | Old address invalid | X still valid |
| Assign through the integer pointer | Buffer B | Reacquire from B | X now holds 20 |
| Reset the first owner | Buffer B | Owner still exists, now empty | Integer destroyed |

Reallocation moves the unique pointer objects into new vector storage. Moving a unique pointer transfers its stored address. The integer at X is separately allocated, so its location does not depend on the vector's buffer. Resetting the owner ends the integer's lifetime without removing the vector slot.

## Code

### Distinguish two levels of indirection

```cpp
#include <iostream>
#include <memory>
#include <vector>

int main() {
    std::vector<std::unique_ptr<int>> values;
    values.push_back(std::make_unique<int>(10));
    values.push_back(std::make_unique<int>(30));
    auto* slot = &values[0];
    int* number = slot->get();
    std::cout << *number << '\n';

    if (values.capacity() == values.max_size()) return 1;
    values.reserve(values.capacity() + 1);
    slot = &values[0];
    *number = 20;
    std::cout << **slot << ' ' << (number == slot->get()) << '\n';
    slot->reset();
    std::cout << bool(*slot) << '\n';
    // 10
    // 20 1
    // 0
}
```

The output assumes the larger capacity is available. The first star in `**slot` accesses the smart pointer and the second accesses its integer. Assigning a freshly obtained slot address avoids using the invalidated old one.

### Validate an offset before pointer arithmetic

```cpp
#include <cstddef>
#include <iostream>
#include <iterator>

const int* at_offset(const int* data, std::size_t size,
                     std::size_t offset) {
    if (!data || offset >= size) return nullptr;
    return data + offset;
}

int main() {
    int values[]{10, 20, 30};
    auto p = at_offset(values, std::size(values), 1);
    if (p) std::cout << *p << '\n';
    std::cout << (at_offset(values, std::size(values), 3) == nullptr)
              << '\n';
    // 20
    // 1
}
```

This interface assumes a non-null input describes at least size live integers in a contiguous array. The function cannot reconstruct the true length from an address. It rejects an invalid offset before computing the candidate pointer, since even forming an out-of-range pointer can be invalid.

## Gotchas

A pointer to const data and a const pointer give different permissions.

```cpp
#include <iostream>

int main() {
    int a = 10, b = 30;
    const int* reader = &a;
    int* const writer = &a;
    *writer = 20;
    std::cout << *reader << ' ';
    reader = &b;
    std::cout << *reader << '\n';
    // 20 30
}
```

| Declaration | What can change? |
| --- | --- |
| `const int* reader` | The address can change, writes through reader are forbidden |
| `int* const writer` | The address is fixed, writes to the integer are allowed |
| `const int* const fixed` | Neither operation is permitted through fixed |

## Common mistakes

- Testing an uninitialized pointer reads an indeterminate value. Initialize it to a live target or null.
- Clearing one pointer after deletion leaves other aliases dangling. Establish where all borrows end before destroying the owner.
- Subtracting pointers from separate allocations to estimate distance has undefined behavior. Use indices into one array.
- Constructing an owning smart pointer from another owner's `get()` creates conflicting cleanup responsibilities. Move the existing owner or copy a shared owner.
- Treating a saved vector index as a stable identity fails when earlier elements are erased. Store a stable identifier and look it up again.

## Go deeper

A shared pointer can separate the address it stores from the object it keeps alive. Its **aliasing constructor** takes an existing shared owner and another pointer, often the address of a member inside the owned object. The resulting handle shares the original control block, the bookkeeping that tracks ownership and cleanup, while dereferencing the supplied address.

This is useful for lending a field of a long-lived record. It becomes dangerous when the field is a vector and the alias points into its element buffer. Keeping the enclosing record alive does nothing to prevent vector reallocation. Lifetime of the enclosing owner and stability of the selected address require separate proofs.

### Provenance and strict aliasing

A pointer is more than a number. The language tracks which object a pointer value points to, a property usually called its **provenance**. Two pointers can hold the same address and still differ in what they may access. For example, the standard says a pointer one past the end of an object does not point to an unrelated object that happens to sit at that address. Optimizers rely on rules like this to decide which loads and stores can affect each other.

The **strict aliasing rule** limits the types you may use to access an object. Allowed types are its own type (ignoring cv-qualifiers), its signed or unsigned counterpart, and `char`, `unsigned char`, or `std::byte`. Reading a `float` through `*reinterpret_cast<std::uint32_t*>(&f)` breaks the rule and has undefined behavior. The compiler may assume a store through a `float*` cannot change a value read through a `std::uint32_t*`, so it may reorder or cache the read. Such code often appears to work at `-O0` and fails at `-O2`. Reading an inactive union member is also undefined in C++, even though C permits it and some compilers support it as an extension.

There are two well-defined fixes. `std::memcpy` copies the bytes into an object of the target type, and compilers turn a small fixed-size copy into a plain register move. C++20 adds `std::bit_cast<To>(from)`. It requires both types to be trivially copyable and the same size, and it is usable in constant expressions for most types.

```cpp
// C++20
#include <bit>
#include <cstdint>
#include <iostream>

constexpr std::uint32_t one_bits = std::bit_cast<std::uint32_t>(1.0f);
static_assert(one_bits == 0x3f800000u);  // holds where float is IEEE 754 binary32

int main() {
    std::cout << std::hex << one_bits << '\n';
    // 3f800000
}
```

### Pointer arithmetic limits

For an array of n elements, arithmetic may produce pointers to elements 0 through n. A single object counts as an array of one. Position n is **one past the end**. You may form it, compare it, and subtract it, but dereferencing it is undefined behavior. Computing `a - 1` or `a + n + 1` is undefined even if you never dereference the result. So a reverse loop written `for (p = end - 1; p >= begin; --p)` breaks on its final decrement. Use a half-open range or reverse iterators. Comparing unrelated pointers with `<` gives an unspecified result, while `std::less<T*>` guarantees a consistent total order.

### Observer pointers and references

A reference cannot be null and cannot be reseated. A reference data member also deletes the class's implicit copy assignment. A raw `T*` can be null and can be reseated, but its type says nothing about ownership. The C++ Core Guidelines therefore adopt a convention: a raw `T*` never owns. `std::experimental::observer_ptr` from the Library Fundamentals TS v2 spells this out in the type, but it is not part of standard C++.

Raw pointers are still the right tool for non-owning, nullable roles. Examples include an optional parameter, a "maybe found" result that points into storage someone else owns, a parent back-pointer in a tree whose children are owned by `std::unique_ptr`, and C APIs. Use a reference when null is never valid.

```cpp
#include <cstdint>
#include <cstring>
#include <iostream>

std::uint32_t bits_of(float f) {
    static_assert(sizeof(float) == sizeof(std::uint32_t));
    std::uint32_t u;
    std::memcpy(&u, &f, sizeof u);  // defined, unlike *reinterpret_cast<std::uint32_t*>(&f)
    return u;
}

// Non-owning and nullable: nullptr means "not found".
const int* find_value(const int* first, const int* last, int target) {
    for (const int* p = first; p != last; ++p) {
        if (*p == target) return p;
    }
    return nullptr;
}

struct Node {
    int value;
    const Node* parent;  // observes its parent and never deletes it
};

int main() {
    std::cout << std::hex << bits_of(1.0f) << std::dec << '\n';

    int a[] = {4, 8, 15};
    const int* end = a + 3;  // one past the end: fine to form and compare
    if (const int* hit = find_value(a, end, 8)) std::cout << "index " << (hit - a) << '\n';
    std::cout << (find_value(a, end, 16) == nullptr) << '\n';

    Node root{1, nullptr};
    Node child{2, &root};
    std::cout << (child.parent ? child.parent->value : -1) << ' '
              << (root.parent ? root.parent->value : -1) << '\n';
    // 3f800000  (on IEEE 754 platforms)
    // index 1
    // 1
    // 1 -1
}
```

## Interview questions

**Q:** Does moving a unique pointer invalidate a borrowed pointer to its integer?

Transferring that owner leaves the managed integer in place. The borrow survives as long as the integer does.

**Q:** Why can a null check miss a bug?

A dangling address can remain non-null after destruction. Establish lifetime independently.

**Q:** Is one-past arithmetic allowed on a single object?

For this arithmetic a single object behaves like an array of length one. Its one-past pointer cannot be dereferenced.

**Q:** Can a vector reallocation invalidate references as well?

Yes. Pointers, references, and iterators into the old element buffer all lose validity.

**Q:** When is a raw pointer a reasonable return type?

For an optional borrowed result whose owner and invalidating operations are clear to the caller.

## Practice

- [Pointer basics](/languages/cpp/arrays-strings/pointers-basics) traces simple aliases.
- [Dynamic memory](/languages/cpp/memory-management/dynamic-memory) explains ownership.
- [Code review](/code-review) helps you inspect invalidation paths.

## Key takeaways

- Track the object behind each address.
- Check offsets before forming pointers.
- Separate owner lifetime from the stability of nested storage.
