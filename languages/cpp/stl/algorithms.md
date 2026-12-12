---
title: "C++ STL Algorithms"
description: "Choose standard algorithms by range, iterator strength, and ordering, then trace binary search and safe element removal."
importance: "🔥 High Frequency"
emoji: "⚙️"
difficulty: intermediate
---

C++ standard algorithms perform operations such as sorting, searching, and filtering on ranges of elements. Interviewers often ask which algorithm fits an input, what it guarantees, and whether your choice stays efficient when the container changes.

## In plain English

Imagine sorting a row of folders by number. You mark the first folder and place a divider just after the last one. A helper can now work on exactly that section without knowing how the whole filing cabinet is organized.

A second helper can find a number by repeatedly jumping to the middle, provided the folders are ordered. If the folders are connected in a chain and the helper must walk from one to the next, reaching the middle is a different kind of work from comparing numbers.

## How it works

An **iterator** represents a position in a sequence. Most C++17 algorithms take a **half-open range** written `[first, last)`. It includes first and stops just before last. Equal endpoints describe an empty range. A container's `end()` is the position just past its final element.

Iterator capabilities determine which algorithms are available. A forward iterator supports repeated forward traversal. A random-access iterator can jump by a specified offset in constant time. Vectors provide random access. A linked list supports stepping forward and backward but cannot jump directly to its middle.

| Algorithm | Result | Requirement and cost for n elements |
| --- | --- | --- |
| `std::find` | First equal position or end | At most n equality checks |
| `std::sort` | Reordered range | Random access and O(n log n) comparisons |
| `std::lower_bound` | First position not ordered before the key | Properly partitioned range, logarithmic comparisons |
| `std::upper_bound` | First position ordered after the key | Corresponding partition, logarithmic comparisons |
| `std::binary_search` | Whether an equivalent element exists | Matching ordering conditions, logarithmic comparisons |

A **partition** for a test puts all elements satisfying that test before those that fail it. Sorting by the same comparison used in the search establishes the needed partitions for every compatible key.

> [!TIP]
> For a single equality query on unsorted data, a linear scan often does less work than sorting first. Sorting becomes attractive when later operations can reuse the order.

## Worked example

Sort `{4, 2, 5, 1, 3}` to obtain `{1, 2, 3, 4, 5}`. Find the first element at least 3. A typical binary search maintains a range of elements still to inspect and allows the answer to be its right boundary.

| Step | Candidate range | Middle index and value | Decision |
| --- | --- | --- | --- |
| Begin | `[0, 5)` | 0 + 5 / 2 = 2, value 3 | 3 qualifies, retain 2 as upper boundary |
| Narrow | `[0, 2)` | 0 + 2 / 2 = 1, value 2 | 2 is too small, discard through 1 |
| Finish | `[2, 2)` | No read | Return position 2 |

Integer division discards the fractional part when computing the middle. The returned iterator identifies 3. For a key of 6 the answer would be position 5, the end marker. The standard specifies the result and complexity, leaving this exact probe sequence to the implementation.

## Code

### Find a whole run of equal values

```cpp
#include <algorithm>
#include <iostream>
#include <vector>

int main() {
    std::vector<int> v{4, 2, 5, 1, 3, 3};
    std::sort(v.begin(), v.end());
    auto lo = std::lower_bound(v.begin(), v.end(), 3);
    auto hi = std::upper_bound(v.begin(), v.end(), 3);
    if (lo != v.end() && *lo == 3) {
        std::cout << lo - v.begin() << ' ' << hi - lo << '\n';
    }
    std::cout << std::binary_search(v.begin(), v.end(), 6) << '\n';
    // 2 2
    // 0
}
```

The extra 3 creates a run at indices 2 and 3. Its end is index 4, so 4 − 2 = 2 copies match. The end check precedes dereferencing. A lower bound alone can also point to a larger value when the key is missing.

### Filter and shrink a vector

```cpp
#include <algorithm>
#include <iostream>
#include <vector>

int main() {
    std::vector<int> v{4, -2, 5, -1, 3};
    auto kept = std::remove_if(v.begin(), v.end(),
                               [](int n) { return n < 0; });
    std::cout << v.size() << ' ' << kept - v.begin() << '\n';
    v.erase(kept, v.end());
    for (int n : v) std::cout << n << '\n';
    // 5 3
    // 4
    // 5
    // 3
}
```

The predicate is a function returning true for values to remove. The algorithm compacts survivors toward the front in their original order. The vector still has five elements, with 5 − 2 = 3 useful ones. Erasing the remaining tail destroys those extra elements and updates the size.

## Gotchas

Descending order requires a matching comparison during search.

```cpp
#include <algorithm>
#include <functional>
#include <iostream>
#include <vector>

int main() {
    std::vector<int> v{9, 7, 4};
    auto it = std::lower_bound(v.begin(), v.end(), 6, std::greater<int>{});
    if (it != v.end()) std::cout << *it << '\n';
    // 4
}
```

| Pattern | Risk | Repair |
| --- | --- | --- |
| `std::sort` on list iterators | Required random access is absent | Use the list's `sort()` |
| `*v.end()` | No element exists there | Compare iterators before reading |
| Searching descending data with ascending comparison | Required partition may fail, causing undefined behavior | Supply the same ordering |

## Common mistakes

- Using `<=` as a sorting comparison makes an element precede itself. Use a strict ordering.
- Expecting `std::sort` to preserve ties can reorder equal-ranked records. Choose `std::stable_sort` when tie order matters.
- Treating the tail after removal as the rejected values relies on unspecified contents. Erase the tail or explicitly partition the input.
- Writing results into an empty vector through `begin()` has no valid destination elements. Resize it first or use `std::back_inserter`.

## Go deeper

Binary search halves the number of remaining candidates at each comparison. On a forward range, reaching the first midpoint alone may require about n / 2 increments. Across successively smaller ranges the walk can total linear increments even with logarithmic comparisons. For an ordered set, use the member `lower_bound` so the implementation can navigate its internal search structure directly.

A comparator must establish a **strict weak ordering**. It must be irreflexive and transitive, and equivalence defined by neither element preceding the other must also be transitive. Sorting records by score alone treats equal scores as equivalent even if their IDs differ. A binary search by that ordering finds a score class. Search inside the class or include the ID in the ordering when identity matters.

For an interview about sorting records, make the tie policy explicit. A stable sort preserves the original relative order of equivalent records. If the input arrived in timestamp order, a stable sort by priority therefore retains arrival order within each priority. Sorting by a pair of priority and ID instead chooses the ID as the tie breaker, which can produce a different schedule.

## Interview questions

**Q:** Can lower bound return end?

Yes. Every element may precede the key, or the range may be empty.

**Q:** How can you count duplicates efficiently in a sorted vector?

Use `std::equal_range` and subtract its two returned iterators. The searches use logarithmic comparisons and vector iterator subtraction takes constant time.

**Q:** Does sorting invalidate vector iterators?

Sorting values in place preserves vector positions, but a position may now hold a different logical record.

**Q:** Why does remove need erase?

The algorithm operates on a range and cannot change container size. The container removes the leftover tail.

**Q:** Is full sorting required for one lower-bound query?

No. The range needs to be partitioned for that specific comparison against the query.

## Practice

- [Vector](/languages/cpp/stl/vector) covers storage and iterator lifetime.
- [Set](/languages/cpp/stl/set) explains member searches.
- [Patterns](/patterns) helps you select search strategies.

## Key takeaways

- Establish valid range endpoints and ordering before searching.
- Count comparisons separately from iterator movement.
- Distinguish logical compaction from physical erasure.
