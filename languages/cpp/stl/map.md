---
title: "C++ STL Map"
description: "Use std::map for ordered lookups and range queries, avoid unintended insertion, and trace iterator lifetime during edits."
importance: "🔥 High Frequency"
emoji: "🗺️"
difficulty: intermediate
---

A `std::map<Key, Value>` associates each unique key with a value and keeps its entries ordered by key. Interviewers often start with a lookup problem, then ask for the next larger key or all entries in an interval to see whether you chose a suitable container.

## In plain English

Imagine a filing cabinet sorted by customer number. You can ask for a particular record, or you can start at the first record numbered at least 40 and keep reading until you reach 60. Gaps in the numbering cause no trouble.

There is also a difference between asking whether a folder exists and requesting a folder to write in. The second request may create a blank folder. C++ gives you different operations for those two intentions.

## How it works

A map is an **associative container**, meaning you retrieve an entry by a key instead of a numbered position. An entry has type `std::pair<const Key, Value>`. Its `first` member is the key. Its `second` member is the associated value. Keys cannot be edited in place because that could break the ordering.

By default, keys use `std::less<Key>`, which puts ordinary integers in ascending order. Two keys are **equivalent** if neither compares before the other. Only one entry per equivalence class can exist.

| Operation | Missing key | Existing key |
| --- | --- | --- |
| `m.find(k)` | Returns the end iterator | Returns a position pointing at the entry |
| `m.at(k)` | Throws `std::out_of_range` | Returns a reference to the value |
| `m[k]` | Inserts a value-initialized mapped object | Returns a reference to the value |
| `m.try_emplace(k, args...)` | Constructs the value from supplied arguments | Leaves the entry alone |
| `m.insert_or_assign(k, v)` | Inserts an entry | Assigns the new value |

An **iterator** is a position you can advance to reach another entry. `end()` marks the boundary past the final entry. Check for it before reading a search result.

> [!TIP]
> If a lookup should leave the map unchanged, try writing it against a const reference. The compiler will reject accidental use of the inserting subscript operator.

## Worked example

Track product IDs and names. Save the iterator returned for key 2 and follow it through later operations.

| Operation | Entries in iteration order | Saved iterator | Result |
| --- | --- | --- | --- |
| Insert 2, Banana | 2 Banana | Points to 2 | Inserted |
| Insert 1, Apple | 1 Apple, 2 Banana | Still points to 2 | Inserted before 2 |
| Try 2, Pear | 1 Apple, 2 Banana | Still points to 2 | Duplicate rejected |
| Find 3 | 1 Apple, 2 Banana | Still points to 2 | End returned |
| Read subscript 3 | 1 Apple, 2 Banana, 3 empty | Still points to 2 | Empty string constructed |
| Erase key 1 | 2 Banana, 3 empty | Still points to 2 | One entry destroyed |

The successful insertions add three entries. Erasing one leaves 3 − 1 = 2. Insertion preserves existing iterators and references. Erasure invalidates only those to the removed entry.

## Code

### Choose an insertion policy

```cpp
#include <iostream>
#include <map>
#include <string>

int main() {
    std::map<int, std::string> products;
    auto saved = products.try_emplace(2, "Banana").first;
    products.try_emplace(1, "Apple");
    auto [position, added] = products.try_emplace(2, "Pear");
    std::cout << added << ' ' << position->second << '\n';
    std::cout << (products.find(3) == products.end()) << ' '
              << products.size() << '\n';
    std::cout << products[3].empty() << '\n';
    products.erase(1);
    std::cout << saved->second << ' ' << products.size() << '\n';
    // 0 Banana
    // 1 2
    // 1
    // Banana 2
}
```

The structured binding names both parts of the insertion result. Even when insertion fails, the returned position identifies the existing entry. The subscript expression creates a string with zero characters for the absent key.

### Read an interval of keys

```cpp
#include <iostream>
#include <map>
#include <string>

int main() {
    const std::map<int, std::string> appointments{
        {10, "A"}, {40, "B"}, {53, "C"}, {60, "D"}
    };
    auto first = appointments.lower_bound(35);
    auto last = appointments.lower_bound(60);
    for (auto it = first; it != last; ++it) {
        std::cout << it->first << ' ' << it->second << '\n';
    }
    // 40 B
    // 53 C
}
```

`lower_bound` finds the first key at least as large as the query under ascending order. Starting from 35 therefore reaches 40. Stopping just before 60 excludes D. For an inclusive upper limit use `upper_bound(60)`, which skips the equal key too when choosing the stopping position.

## Gotchas

Erasing the current entry destroys it. Use the returned successor to continue safely.

```cpp
#include <iostream>
#include <map>

int main() {
    std::map<int, int> counts{{1, 0}, {2, 4}, {3, 0}};
    for (auto it = counts.begin(); it != counts.end(); ) {
        if (it->second == 0) it = counts.erase(it);
        else ++it;
    }
    std::cout << counts.size() << ' ' << counts.at(2) << '\n';
    // 1 4
}
```

| Expression | Problem | Alternative |
| --- | --- | --- |
| `++it` after erasing it | Uses an invalid position | Assign the returned iterator |
| `m[k]` with a mapped type lacking a default constructor | Missing-key construction may be ill-formed | Supply constructor arguments to `try_emplace` |
| `it->first = k` | The stored key is const | Extract the node before changing its key |

## Common mistakes

- Looking up a key with `count` and then searching again repeats work. Keep the iterator from `find`.
- Expecting `insert` to replace an existing value leaves stale data. Choose `insert_or_assign` when replacement is intended.
- Using `std::lower_bound` over map iterators can require linear stepping. Use the member operation for logarithmic lookup.
- Constructing an interval with its lower endpoint above its upper endpoint may make the stop unreachable. Validate the order first.

## Go deeper

A common implementation uses a balanced search tree, often a red-black tree. Its height stays logarithmic as keys arrive. The standard promises logarithmic lookup, ordinary single insertion, and erasure by key. Erasing a known iterator takes amortized constant time, meaning the bound holds on average across a sequence of these operations. Two boundary searches and k iterator steps cost O(log n + k) for constant-cost comparisons and visits.

A C++17 **node handle** lets you detach an entry using `extract`, change its key, and reinsert it without rebuilding the mapped value. Reinsertion into a unique-key map can fail if the new key already exists. Inspect the returned insertion result. Its node member retains ownership of an uninserted node, allowing recovery instead of silently losing the entry.

There is also a way to avoid building a temporary key merely to search. A map with string keys and the transparent comparator `std::less<>` can compare a string literal directly with its stored strings. This is called heterogeneous lookup because the query type differs from the key type. The comparator must order both types consistently for the lookup to work.

## Interview questions

**Q:** When would you pick map over unordered_map?

When sorted traversal, predecessor queries, range searches, or logarithmic worst-case lookup matter.

**Q:** Does a custom key need equality comparison for lookup?

Map uses the ordering comparator to determine equivalence. Supply a consistent strict weak ordering.

**Q:** How do you find the greatest key no larger than x?

Take `upper_bound(x)`. If it differs from `begin()`, decrement it once.

**Q:** Does try_emplace prevent every expensive computation on duplicates?

No. Argument expressions run before the call. It avoids constructing the stored mapped object when the key exists.

**Q:** How do you store several values for one key?

Use a multimap for distinct entries or map each key to a collection such as a vector.

## Practice

- [Pair](/languages/cpp/stl/pair) explains entry structure.
- [Unordered map](/languages/cpp/stl/unordered_map) compares hashing.
- [Code review](/code-review) helps you spot accidental insertion.

## Key takeaways

- Choose a lookup operation according to its missing-key behavior.
- Use member bounds to walk ordered intervals.
- Preserve valid positions and replace erased iterators immediately.
