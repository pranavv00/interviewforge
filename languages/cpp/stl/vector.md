---
title: "C++ STL Vector"
description: "Trace vector size and capacity, see when storage moves, and erase elements without using invalidated iterators."
importance: "⭐ Must Know"
emoji: "📈"
difficulty: beginner
---

A `std::vector<T>` is a resizable sequence that stores ordinary elements next to one another in memory. Interviewers often start with a simple append and ask what happens to the old elements, a saved reference, and the cost of the next insertion.

## In plain English

Imagine a group sitting in a reserved row of theater seats. The people already seated correspond to the vector's size. The seats available to the group, including occupied ones, correspond to its capacity.

When another person arrives, you can seat them immediately if a place remains. Otherwise the whole group needs a larger row. Their order can stay the same even though every old seat number has become useless. A saved address in a growing vector has the same problem.

## How it works

The vector object manages a buffer of element storage. An ordinary local vector typically lives on the call stack, while its element buffer is obtained dynamically. The vector owns the elements and handles their destruction and storage release automatically.

**Size** counts live elements. **Capacity** counts how many elements the current allocation can accommodate without reallocation. **Reallocation** means obtaining replacement storage and relocating the elements. The key invariant is that size never exceeds capacity.

| Operation | Effect on live elements | Cost for ordinary fixed-cost elements |
| --- | --- | --- |
| `v[i]` | Access one existing element | Constant |
| `v.push_back(x)` | Add one at the end | Amortized constant, linear on reallocation |
| `v.reserve(n)` | Request capacity of at least n without changing size | At most linear in current size |
| `v.resize(n)` | Construct or destroy elements to reach size n | Depends on number changed and any relocation |
| `v.erase(it)` | Remove one and shift following elements left | Linear in the remaining suffix |

An **iterator** identifies a position in the sequence. `begin()` points to the first element when present and `end()` marks the boundary after the last. An operation **invalidates** a position when it can no longer be used as the original iterator, pointer, or reference.

> [!WARNING]
> Calling `reserve(10)` on an empty vector creates no integers. Its size remains zero, so writing `v[0]` has undefined behavior. Append an element or resize before indexing.

## Worked example

Start with `{1, 2, 3}`. Reserve room for at least four elements. Call the resulting capacity C because C++ allows more space than requested. Assume the following allocations succeed and C + 1 is supported.

| Runtime step | Live values | Size | What happens to positions? |
| --- | --- | --- | --- |
| Construct vector | 1, 2, 3 | 3 | Elements initialized |
| Reserve 4 | 1, 2, 3 | 3 | Possible relocation, capacity C ≥ 4 |
| Save first reference and end | 1, 2, 3 | 3 | Both valid |
| Append 4 | 1, 2, 3, 4 | 3 + 1 = 4 | First reference valid, old end invalid |
| Reserve C + 1 | 1, 2, 3, 4 | 4 | All old element positions invalid |
| Erase index 1 using a fresh iterator | 1, 3, 4 | 4 − 1 = 3 | Positions at or after index 1 invalid |

The first append fits, so it constructs one integer in spare storage. The larger reserve request forces replacement storage. The erase then shifts two values, 3 and 4, into earlier positions and destroys the trailing element.

## Code

### Keep an index across growth

```cpp
#include <iostream>
#include <vector>

int main() {
    std::vector<int> v{1, 2, 3};
    v.reserve(4);
    auto capacity = v.capacity();
    const int& first = v.front();
    v.push_back(4);
    std::cout << first << ' ' << v.size() << '\n';

    if (capacity == v.max_size()) return 1;
    v.reserve(capacity + 1);
    auto next = v.erase(v.begin() + 1);
    std::cout << v.at(0) << ' ' << *next << ' ' << v.size() << '\n';
    // 1 4
    // 1 3 3
}
```

The output assumes the larger request succeeds. The first reference is used only before forced reallocation. Reading index zero again obtains the current element. The returned iterator identifies the successor of the erased element, now 3. An index survives relocation as a number but can identify a different record after an insertion or removal before it.

### Remove matching entries while walking

```cpp
#include <iostream>
#include <vector>

int main() {
    std::vector<int> v{2, 4, 5, 6, 7};
    for (auto it = v.begin(); it != v.end(); ) {
        if (*it % 2 == 0) it = v.erase(it);
        else ++it;
    }
    for (int n : v) std::cout << n << '\n';
    // 5
    // 7
}
```

After removing 2, the next value to examine is 4 at the same index. Incrementing again would skip it. The loop uses the returned iterator directly and compares against the current end each time.

## Gotchas

Parentheses and braces select different constructors for integers.

```cpp
#include <iostream>
#include <vector>

int main() {
    std::vector<int> repeated(3, 9);
    std::vector<int> listed{3, 9};
    std::cout << repeated.size() << ' ' << repeated.front() << '\n';
    std::cout << listed.size() << ' ' << listed.front() << '\n';
    listed.resize(3);
    std::cout << listed.back() << '\n';
    // 3 9
    // 2 3
    // 0
}
```

| Form | Result |
| --- | --- |
| `vector<int>(3, 9)` | Three copies of 9 |
| `vector<int>{3, 9}` | Two elements, 3 and 9 |
| `listed.resize(3)` | Adds one zero-initialized integer here |
| `listed.at(3)` | Throws because the last valid index is 3 − 1 = 2 |

## Common mistakes

- Assuming capacity doubles relies on an implementation choice. Read capacity or reason from guaranteed minimums.
- Caching `end()` across an append is invalid even without relocation. Obtain a fresh boundary.
- Reserving exactly one extra slot before each push can force repeated relocations. Reserve once for a known estimate or let the vector grow naturally.
- Erasing many elements individually can shift the same survivors repeatedly. Use `std::remove_if` followed by one tail erase for linear filtering.
- Calling `front()` or `back()` on an empty vector has undefined behavior. Check emptiness first.

## Go deeper

**Amortized constant time** spreads occasional expensive growth over a sequence of appends. In an illustrative doubling strategy, building eight elements from empty relocates 1 + 2 + 4 = 7 existing elements after the initial allocation. Together with eight new constructions, that gives 7 + 8 = 15 element constructions. The geometric sum stays proportional to the final size. The standard guarantees amortized append complexity without fixing that growth factor.

Relocation matters for class types. If moving might throw and copying is available, `push_back` copies the existing elements instead (the `std::move_if_noexcept` rule) so the old state survives a failure. A genuinely nonthrowing move constructor marked `noexcept` makes transfer more attractive. When copying is unavailable and a throwing move fails, the usual strong guarantee can be waived. `emplace_back` constructs the new element from arguments but still may relocate all previous elements.

## Interview questions

**Q:** Why is indexing constant time?

Contiguous storage lets the implementation locate an element by adding its index to the starting pointer.

**Q:** Does clear release capacity?

It destroys all elements and sets size to zero while retaining capacity.

**Q:** Can shrink_to_fit guarantee memory is returned?

No. It is a nonbinding request to reduce excess capacity.

**Q:** When does insertion without reallocation invalidate references?

References before the insertion point survive. Those at or after it are invalidated.

**Q:** Why is vector of bool unusual?

Its specialization may pack bits and return proxy objects for writable access. Avoid assuming a normal contiguous array of Boolean objects.

## Practice

- [Arrays](/languages/cpp/arrays-strings/arrays) explains fixed storage.
- [Algorithms](/languages/cpp/stl/algorithms) covers efficient filtering.
- [Debugging practice](/debug) helps you trace invalid positions.

## Key takeaways

- Index only live elements below size.
- Track old positions whenever capacity or element order changes.
- Use erase's returned iterator to continue safely.
- Distinguish one expensive append from the average cost across a sequence.
