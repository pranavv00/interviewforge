---
title: "C++ STL Pair"
description: "Use std::pair for two-part results, predict its sorting order, and trace copies and references in structured bindings."
importance: "🔥 High Frequency"
emoji: "👫"
difficulty: beginner
---

A `std::pair` groups two values into one object, even when their types differ. Interviewers often use pairs to return a result with a status, sort records by two fields, or test whether a loop modifies a collection or just a copy.

## In plain English

Picture a luggage tag with a flight number on the first line and a passenger name on the second. You can move the tag as a unit or read either line separately. If you sort the tags by flight number, the name can break ties for passengers on the same flight.

Now imagine correcting a spelling mistake. Editing a photocopy of a tag leaves the original unchanged. Editing the attached tag changes what the traveler sees. In C++, the way you unpack a pair determines which version you edit.

## How it works

The header `<utility>` defines the class template `std::pair<T, U>`. The two type arguments determine the types of its public members `first` and `second`. In `std::pair<int, std::string>`, the first field stores an integer and the second owns text.

A **structured binding** gives separate names to parts of one object. In C++17 the declaration introduces a hidden object or reference, then binds names to its components.

| Declaration for an ordinary value pair p | Where do the names lead? |
| --- | --- |
| `auto [id, name] = p;` | Members of a new copy |
| `auto& [id, name] = p;` | Members of p itself |
| `const auto& [id, name] = p;` | Original members viewed through read-only names |
| `auto copy = p;` | A new pair accessed with first and second |

Pair ordering is **lexicographical**, like alphabetical order applied one field at a time. Compare the first fields. If neither comes before the other, compare the second fields. For integer pairs, (2, 1) precedes (2, 9), and both follow (1, 100) because the first field takes priority.

> [!TIP]
> Give the components names immediately when their roles matter. Reading `[distance, node]` is easier than repeatedly remembering which field is the distance.

## Worked example

Begin with a pair containing the ID 1 and the string Forge. Make one structured binding by value and a second by reference. Then change the name and ID through different bindings.

| Step | Original pair | Hidden copy | What happened? |
| --- | --- | --- | --- |
| Construct entry | (1, Forge) | Absent | Create integer and string |
| Bind by value | (1, Forge) | (1, Forge) | Copy both fields |
| Append to copied name | (1, Forge) | (1, Forge Lab) | Only copied text changes |
| Bind by reference | (1, Forge) | (1, Forge Lab) | Reuse original fields |
| Increment referenced ID | (2, Forge) | (1, Forge Lab) | 1 + 1 = 2 in original |
| Leave block | Destroyed | Destroyed | Each owning string cleans up its contents |

The compiler creates one hidden pair for the value binding. It does not independently copy each field again into another set of local variables. The reference binding requires no new string object.

## Code

### Observe a copy and an alias

```cpp
#include <iostream>
#include <string>
#include <utility>

int main() {
    std::pair<int, std::string> entry{1, "Forge"};
    std::cout << entry.first << ' ' << entry.second << '\n';
    auto [saved_id, saved_name] = entry;
    saved_name += " Lab";
    auto& [id, name] = entry;
    ++id;
    std::cout << saved_id << ' ' << saved_name << '\n';
    std::cout << id << ' ' << name << '\n';
    // 1 Forge
    // 1 Forge Lab
    // 2 Forge
}
```

The initializer `entry` is an existing object, so the first binding copies it. If a function instead returns a fresh pair by value, C++17 can initialize the hidden result object directly.

### Sort jobs by deadline and ID

```cpp
#include <algorithm>
#include <iostream>
#include <utility>
#include <vector>

int main() {
    std::vector<std::pair<int, int>> jobs{{3, 7}, {1, 8}, {3, 2}};
    std::sort(jobs.begin(), jobs.end());
    for (const auto& [deadline, id] : jobs) {
        std::cout << deadline << ' ' << id << '\n';
    }
    // 1 8
    // 3 2
    // 3 7
}
```

Deadline 1 precedes deadline 3. For the two remaining jobs the IDs decide the order because 2 is less than 7. The loop borrows each pair for the current iteration. If ties must preserve arrival order, use a stable sort with a comparison examining only the deadline.

## Gotchas

A pair can store references. Copying such a pair copies the bindings, so even a new pair object can modify an earlier target.

```cpp
#include <iostream>
#include <utility>

int main() {
    int a = 4, b = 9;
    std::pair<int&, int&> links{a, b};
    auto copy = links;
    copy.first = 6;
    std::cout << a << ' ' << b << '\n';
    auto values = std::make_pair(a, b);
    values.second = 3;
    std::cout << b << ' ' << values.second << '\n';
    // 6 9
    // 9 3
}
```

| Form | Surprise |
| --- | --- |
| `std::pair<int&, int&>` | The referenced integers must outlive every use through the pair |
| `std::make_pair(1, "Forge")` | The second field is a character pointer, so comparisons lack string content ordering |
| `std::pair<const int, int>` | The first field cannot be assigned a new value |

## Common mistakes

- Reversing the field order changes the primary sorting criterion. Choose the primary key first or provide a custom comparator.
- Using `auto [key, value]` to update a map modifies a copy. Use `auto&` to update the mapped value.
- Returning a pair of references to local variables leaves both dangling. Return owning values instead.
- Treating pair comparison as constant work ignores expensive member operations. Include the cost of comparing strings or collections.
- Nesting many pairs makes identical field types easy to confuse. Introduce a named struct for a record with distinct domain roles.

## Go deeper

Comparing integer pairs takes constant work. Comparing two pairs of strings can require examining the entire common prefix of each component. If the first fields have length up to a and the second up to b, a worst-case comparison can take O(a + b) character work for nonempty lengths. Sorting n such pairs uses O(n log n) pair comparisons, so include that per-comparison cost when estimating the total.

Container interfaces often use pairs to preserve two related facts. A unique-key map's insertion result combines an iterator, a position identifying the entry, with a Boolean indicating whether insertion happened. The map entry itself is another pair with a const key. A binding to that entry by reference permits updating the mapped value while preserving the ordering key.

## Interview questions

**Q:** Can the members have the same type?

Yes. A pair of integers can represent coordinates, bounds, or two sorting keys.

**Q:** How do you return two values from a function?

Declare the return type as a pair and return the two components in braces. Unpack the result with a structured binding.

**Q:** Does the second member always participate in ordering?

Only when the first fields are equivalent under the ordering.

**Q:** Why can a pair be movable but impossible to copy?

A member such as `std::unique_ptr` supports ownership transfer but prohibits copying. The pair inherits that constraint.

**Q:** When would you replace a pair with a struct?

When names, validation, or domain-specific comparison rules are needed to use the result correctly.

## Practice

- [Map](/languages/cpp/stl/map) uses pairs for entries and insertion results.
- [Priority queue](/languages/cpp/stl/priority_queue) applies pair order to tie breaking.
- [Code review](/code-review) helps you identify accidental copies.

## Key takeaways

- Choose field order deliberately.
- Use structured bindings to make each role clear.
- Follow both the binding declaration and the pair's member types when predicting copies.
