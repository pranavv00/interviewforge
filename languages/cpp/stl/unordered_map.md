---
title: "C++ STL Unordered Map"
description: "Trace hash lookups, count frequencies, and understand collisions, load factor, rehashing, and iterator invalidation."
importance: "🔥 High Frequency"
emoji: "⚡"
difficulty: intermediate
---

A `std::unordered_map` associates unique keys with values using a hash table. Interviewers often ask you to count frequencies or find a previously seen value, then ask when the expected constant-time lookup can become linear.

## In plain English

Imagine sorting incoming mail into labeled bins using the last digit of each street number. Letters for 12 and 32 land in the same bin. To collect mail for 12, you go to the correct bin and check the full address on each envelope you encounter.

This works well when addresses spread evenly across the bins. If every street number ends in 2, one bin gets all the mail. Adding empty bins elsewhere does little unless the sorting rule also spreads the letters out.

## How it works

A **hash function** turns a key into an unsigned number. The container uses that number to select a **bucket**, a group of possible matches. An equality test decides whether a candidate key matches the query. Different keys reaching the same bucket produce a **collision**. A collision alone never establishes equality.

Equivalent keys must produce equal hashes. For instance, if you treat uppercase and lowercase letters as equivalent, your hash must apply a consistent rule as well. Keys are stored as const inside the entries so ordinary code cannot silently change their placement.

| Operation | Behavior for a missing key | Cost in n entries for ordinary fixed-cost keys |
| --- | --- | --- |
| `m.find(k)` | Returns the end position | Average O(1), worst O(n) |
| `m.at(k)` | Throws `std::out_of_range` | Average O(1), worst O(n) |
| `m[k]` | Inserts a value-initialized mapped value | Average O(1), worst O(n) |
| `m.erase(k)` | Returns zero | Average O(1), worst O(n) |

The **load factor** is the number of stored entries divided by the bucket count. A table holding six distinct keys across eight buckets has a load factor of 6 / 8 = 0.75. This average says nothing about the busiest bucket. **Rehashing** reorganizes the table's buckets, often to accommodate more entries.

> [!TIP]
> Use subscript when creating a missing entry is part of the algorithm. For a query that must leave the table unchanged, use `find` or `at`.

## Worked example

Count the integers `12, 32, 12, 5`. To make collisions visible, imagine a teaching table with ten fixed buckets and a rule of key modulo ten. The standard library chooses its own bucket count and mapping.

| Input | Teaching bucket | Lookup and update | Stored counts | Distinct keys |
| --- | --- | --- | --- | --- |
| 12 | 12 % 10 = 2 | Insert zero, increment | 12 → 1 | 1 |
| 32 | 32 % 10 = 2 | 12 differs, insert 32 | 12 → 1, 32 → 1 | 2 |
| 12 | 2 | Find existing key and increment | 12 → 2, 32 → 1 | 2 |
| 5 | 5 % 10 = 5 | Insert zero, increment | 12 → 2, 32 → 1, 5 → 1 | 3 |

The final counts sum to 2 + 1 + 1 = 4 observations. The final load factor in this model is 3 / 10 = 0.3. Repeated observations update the existing integer without adding another key.

## Code

### Count without relying on iteration order

```cpp
#include <cstddef>
#include <initializer_list>
#include <iostream>
#include <unordered_map>

int main() {
    std::unordered_map<int, std::size_t> counts;
    counts.reserve(3);
    for (int key : {12, 32, 12, 5}) ++counts[key];
    for (int key : {12, 32, 5}) {
        std::cout << key << ' ' << counts.at(key) << '\n';
    }
    std::cout << (counts.find(9) == counts.end()) << ' '
              << counts.size() << '\n';
    // 12 2
    // 32 1
    // 5 1
    // 1 3
}
```

The mapped count starts at zero on first insertion. `reserve(3)` requests room for three distinct entries under the current maximum load factor. The output loop chooses an explicit order because the table provides no sorted iteration guarantee.

### Make collisions observable without changing equality

```cpp
#include <cstddef>
#include <iostream>
#include <unordered_map>

struct ConstantHash {
    std::size_t operator()(int) const noexcept { return 0; }
};

int main() {
    std::unordered_map<int, int, ConstantHash> values;
    values.emplace(12, 4);
    values.emplace(32, 7);
    std::cout << (values.bucket(12) == values.bucket(32)) << '\n';
    std::cout << values.at(12) << ' ' << values.at(32) << '\n';
    // 1
    // 4 7
}
```

This intentionally poor hash sends every key to the same bucket. The default equality comparison still distinguishes 12 from 32. An unsuccessful search in such a bucket can require checking every stored key.

## Gotchas

An **iterator** tracks a position for traversal. A reference names the object stored there. Rehashing affects them differently.

```cpp
#include <iostream>
#include <unordered_map>

int main() {
    std::unordered_map<int, int> counts{{12, 2}};
    auto it = counts.find(12);
    int& saved = it->second;
    counts.reserve(100);
    ++saved;
    auto fresh = counts.find(12);
    std::cout << fresh->second << ' ' << (&saved == &fresh->second) << '\n';
    // 3 1
}
```

| Operation | What can still be used? |
| --- | --- |
| Rehash | References and pointers to surviving elements remain valid, old iterators are invalid |
| Insertion without rehash | Existing iterators and references remain valid |
| Erasing key 12 | References and iterators to that entry become invalid |

## Common mistakes

- Checking `counts[key]` for existence inserts missing entries and confuses absence with zero. Compare `find` against end.
- Printing the table directly and expecting sorted output makes tests brittle. Sort keys separately or use an ordered map.
- Saving an iterator across arbitrary insertions can lead to invalid access after rehash. Reacquire the iterator when needed.
- Combining custom equality with an incompatible hash breaks the lookup requirements. Design and test them together.
- Assuming more buckets fix identical hashes overlooks distribution. Inspect the hash and representative keys before tuning capacity.

## Go deeper

For a frequency table over n observations with fixed-cost keys, average constant-time updates give O(n) expected work under good distribution. With n distinct keys colliding, insertion may need to inspect 0 + 1 + … + (n − 1) = n(n − 1)/2 prior entries. That yields a quadratic worst case. Hashing a string may additionally scan its characters, so constant-time language about table size does not imply constant work for arbitrarily long keys.

`reserve` takes an expected element count. `rehash` takes a requested minimum bucket count and must also accommodate current size and load policy. Set a desired maximum load factor before reserving. An explicit rehash has average linear and worst-case quadratic complexity in the number of elements. Schedule growth before taking iterators or entering a latency-sensitive batch.

A cache raises an extra lifetime question. A saved reference may survive table growth, but an eviction destroys the entry it names. If clients must retain an object after eviction, give them an independent copy or a share of ownership. Document whether eviction removes only the lookup entry or also ends the lifetime of the cached object.

## Interview questions

**Q:** Why do two equal hashes still require a key comparison?

Distinct keys may collide. Equality determines whether the candidate is actually the requested entry.

**Q:** Does iteration follow insertion order?

No. The order is unspecified and can change after rehashing.

**Q:** When would you prefer a map?

For ordered intervals, neighboring keys, or logarithmic worst-case lookup with an appropriate comparator.

**Q:** What does a missing string value become through subscript?

A new empty string is constructed for that key.

**Q:** Is a low load factor proof of fast lookup?

No. It describes an average. One bucket may still contain most entries.

## Practice

- [Map](/languages/cpp/stl/map) compares ordered lookup guarantees.
- [Pair](/languages/cpp/stl/pair) explains key-value entries.
- [Patterns](/patterns) helps you recognize frequency-counting tasks.

## Key takeaways

- Hashing selects candidates and equality confirms the key.
- Distinguish average lookup work from worst-case collisions.
- Reserve for distinct entries and reacquire iterators after rehash.
- Make output order explicit when it matters.
