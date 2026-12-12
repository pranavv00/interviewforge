---
title: "C++ STL Set"
description: "Use std::set for sorted unique keys, trace duplicate detection, and find neighboring values without invalidating iterators."
importance: "🔥 High Frequency"
emoji: "💎"
difficulty: intermediate
---

A `std::set` keeps one representative of each distinct key and visits those keys in sorted order. Interviewers ask about sets when a problem combines duplicate detection with queries such as finding the closest larger or smaller value.

## In plain English

Imagine a rack of numbered library cards. Each number gets one slot. If someone brings another card with the same number, the librarian points to the existing card instead of creating a duplicate.

The cards stay ordered, so you can also ask for the first card numbered at least 15. Even if 15 is missing, the librarian can point to the next available number. That second question is where maintaining order pays off.

## How it works

A set is an **ordered associative container**. Its elements are themselves the keys used for lookup. The default ordering for integers is ascending. A **comparator** is a function or callable object that decides whether one key comes before another.

The set defines two keys as **equivalent** when neither compares before the other. If the comparator considers only a student's ID, two records with the same ID belong to one equivalence class even if their names differ. Inserting the second record leaves the existing record in place.

| Operation | Result with ascending integer order |
| --- | --- |
| `s.insert(x)` | A pair containing the matching position and whether insertion succeeded |
| `s.find(x)` | Position of x or the end marker |
| `s.count(x)` | Zero or one |
| `s.lower_bound(x)` | First element greater than or equal to x |
| `s.upper_bound(x)` | First element strictly greater than x |
| `s.erase(x)` | Number of matching elements removed |

A position is represented by an **iterator**, an object you can advance or move backward through the ordered sequence. The `end()` position follows the last element. A valid element iterator gives read-only access to the key because arbitrary edits could break ordering.

> [!TIP]
> Translate “at least” into lower bound and “strictly greater” into upper bound for ascending keys. Check the returned position against end before accessing the element.

## Worked example

Insert 10, 20, and 10 again. Save an iterator to 20. Add 15, then erase 10. Track the sorted sequence independently of insertion order.

| Runtime operation | Keys after the operation | Result | Saved position |
| --- | --- | --- | --- |
| Insert 10 | 10 | Success | Absent |
| Insert 20 | 10, 20 | Success | Points to 20 |
| Insert 10 again | 10, 20 | Existing 10 returned | Still valid |
| Lower bound of 15 | 10, 20 | Points to 20 | Still valid |
| Insert 15 | 10, 15, 20 | Success | Still points to 20 |
| Erase 10 | 15, 20 | One element removed | Still points to 20 |

Three successful insertions minus one removal leave two keys. Notice that the earlier search for 15 produced a position pointing to 20. Inserting 15 keeps that position valid, but repeating the search now produces a different answer. A saved iterator tracks the element it originally found.

## Code

### Detect duplicates during insertion

```cpp
#include <iostream>
#include <set>

int main() {
    std::set<int> keys;
    keys.insert(10);
    auto twenty = keys.insert(20).first;
    auto [where, inserted] = keys.insert(10);
    std::cout << inserted << ' ' << *where << ' ' << keys.size() << '\n';
    auto previous = keys.lower_bound(15);
    keys.insert(15);
    keys.erase(10);
    std::cout << *previous << ' ' << *keys.lower_bound(15) << '\n';
    std::cout << *twenty << '\n';
    // 0 10 2
    // 20 15
    // 20
}
```

The structured binding names the two parts of the result. On a duplicate, the Boolean is false and the iterator identifies the stored equivalent key. The known input guarantees both lower-bound searches find elements.

### Find the neighbors of a missing key

```cpp
#include <iostream>
#include <iterator>
#include <set>

int main() {
    const std::set<int> stops{10, 20, 35};
    int requested = 24;
    auto right = stops.lower_bound(requested);
    if (right != stops.begin()) {
        std::cout << "before " << *std::prev(right) << '\n';
    }
    if (right != stops.end()) {
        std::cout << "at or after " << *right << '\n';
    }
    // before 20
    // at or after 35
}
```

`std::prev` returns a position one step earlier by default. A predecessor exists only when the boundary differs from the beginning. When the request exceeds every stop, the boundary equals end and stepping back is still valid for a nonempty set. Both tests fail for an empty set.

## Gotchas

A comparator that ignores a field also ignores that field when deciding uniqueness.

```cpp
#include <iostream>
#include <set>
#include <string>

struct Student {
    int id;
    std::string name;
};

struct ById {
    bool operator()(const Student& a, const Student& b) const {
        return a.id < b.id;
    }
};

int main() {
    std::set<Student, ById> roster;
    roster.insert(Student{7, "Ada"});
    auto [it, added] = roster.insert(Student{7, "Lin"});
    std::cout << added << ' ' << it->name << '\n';
    // 0 Ada
}
```

| Expression | Problem or meaning |
| --- | --- |
| `a.id <= b.id` | Violates strict ordering because an ID precedes itself |
| `it->name = "Lin"` | Cannot modify a set element through its iterator |
| `roster.erase(it)` | Removes the object and invalidates this iterator |

## Common mistakes

- Checking membership before every insertion repeats the search. Use the Boolean returned by ordinary single-element insertion.
- Expecting duplicate values to accumulate loses multiplicity. Use `std::multiset` or a map of counts.
- Calling a generic binary search on set iterators can require linear traversal. Use the set's member functions.
- Decrementing `begin()` to get a predecessor has undefined behavior. Test the boundary first.
- Assuming a set is always faster than a sorted vector overlooks allocation and memory access. Compare the actual update and lookup workload.

## Go deeper

Implementations commonly use a balanced binary search tree. Ordinary single insertion, lookup, and erasure by key have logarithmic complexity in the number of elements. Erasing a known iterator takes amortized constant time across a sequence of such erasures. Traversing k entries after a member lower-bound search takes O(log n + k) work with constant-cost comparisons.

A C++17 **node handle** lets you extract a key, edit it while detached, and reinsert it in the correct position. Check that extraction succeeded before calling `value()`. If the edited key collides with an existing one, the returned insertion result contains the rejected node. Decide whether to restore the old key or discard the record deliberately.

For a large batch of initial values, sorting and deduplicating a vector can provide fast subsequent scans. A set becomes particularly useful when insertions and neighbor queries alternate and you need stable references to unaffected elements.

The comparator's answers must remain consistent while entries are stored. A comparator that reads a changeable external ranking can invalidate the order even when the keys themselves are const. Store the rank as part of an immutable key, then remove and reinsert an entry when its rank changes.

## Interview questions

**Q:** Does set require `operator==`?

Its lookup and uniqueness rules use comparator equivalence. A suitable comparator is sufficient for those operations.

**Q:** Can insertion invalidate an iterator to an existing element?

No. Existing set iterators and references remain valid across insertion.

**Q:** How do you find the largest key at most x?

Use `upper_bound(x)` and move back once if the result differs from begin.

**Q:** Why is the kth smallest element awkward to retrieve?

Set iterators lack random access. Advancing from the beginning to the kth position takes k − 1 increments.

**Q:** When is an unordered set preferable?

When only membership matters and average constant-time lookup with suitable hashing suits the workload. Ordered neighbors require a different structure.

## Practice

- [Map](/languages/cpp/stl/map) attaches values to ordered keys.
- [Algorithms](/languages/cpp/stl/algorithms) explains bound searches.
- [Patterns](/patterns) helps you recognize ordered lookup problems.

## Key takeaways

- Comparator equivalence determines uniqueness.
- Choose bounds according to the exact inequality.
- An iterator can stay valid while a fresh query changes its answer.
- Remove or extract keys before modifying them.
