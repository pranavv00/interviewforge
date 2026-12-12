---
title: "C++ Strings"
description: "Trace string growth, search results, and the lifetime differences between std::string, string_view, and C strings."
importance: "⭐ Must Know"
emoji: "🔡"
difficulty: beginner
---

A `std::string` owns a sequence of characters and keeps track of its length. Interviewers often ask you to extract or transform part of a string, then ask which characters were copied and how long the result stays usable.

## In plain English

Imagine a notebook with a page count and room for extra pages. You can add text, check how much you have written, or make a photocopy of a paragraph. A photocopy is independent. A bookmark pointing at the paragraph is useful only while the original pages remain in place.

A string is like the notebook. A `std::string_view` is like a bookmark with a length. Remembering that difference helps you choose between owning a result and borrowing it briefly.

## How it works

A `std::string` stores its `char` elements contiguously, one immediately after another. `size()` and `length()` both report the number of elements in constant time. `capacity()` describes how many elements the current storage can accommodate before it needs to grow.

The first character has index zero. For ordinary character access, stay below `size()`. At the end the string supplies a zero character, written `'\0'`, so `c_str()` can give older functions a pointer to a null-terminated sequence. That extra terminator is excluded from the length.

| Operation | What comes back | Who owns the text? |
| --- | --- | --- |
| `s.find(' ')` | Index of the first space or `std::string::npos` | Original string |
| `s.substr(0, 5)` | New string containing up to five elements | Result |
| `std::string_view{s}.substr(0, 5)` | Pointer and length describing a slice | Original string |
| `s += "!"` | A reference to the modified string | Original string |

> [!NOTE]
> A `char` counts one byte in C++. In UTF-8, a way to encode text as bytes, a visible character may occupy multiple bytes. Cutting at an arbitrary byte offset can break the encoding.

## Worked example

Start with `"Hello"`, append `" World"`, and keep the second word twice. Save one copy and one view. Then change a single character without resizing the string.

| Step | Owner's contents | Length | Copy | View |
| --- | --- | --- | --- | --- |
| Construct | `Hello` | 5 | Absent | Absent |
| Append a space and World | `Hello World` | 5 + 1 + 5 = 11 | Absent | Absent |
| Find the space | `Hello World` | 11 | Absent | Absent |
| Slice from position 5 + 1 = 6 | `Hello World` | 11 | `World` | `World` |
| Assign `s[6] = 'w'` | `Hello world` | 11 | `World` | `world` |

Appending can require a new buffer, so both slices are created afterward. The individual character assignment through `operator[]` preserves the view's location. The copy has separate characters and keeps its capital W.

## Code

### Separate a borrowed word from an owned word

```cpp
#include <iostream>
#include <string>
#include <string_view>

int main() {
    std::string s = "Hello";
    s += " World";
    std::cout << s.size() << ' ' << s[0] << '\n';
    const auto space = s.find(' ');
    if (space == std::string::npos || space + 1 == s.size()) return 0;

    const auto start = space + 1;
    std::string copy = s.substr(start);
    std::string_view view = std::string_view{s}.substr(start);
    s[start] = 'w';
    std::cout << copy << ' ' << view << '\n';
    // 11 H
    // World world
}
```

The guard handles both a missing separator and a trailing space. The second test runs only when the search succeeded. This matters because `npos` is a large unsigned value and adding one to it can wrap around.

### Build a result in one destination

```cpp
#include <array>
#include <iostream>
#include <string>
#include <string_view>

int main() {
    std::array<std::string_view, 3> words{"red", "green", "blue"};
    std::string line;
    line.reserve(3 + 5 + 4 + 2);
    bool first = true;
    for (auto word : words) {
        if (!first) line += ',';
        line.append(word);
        first = false;
    }
    std::cout << line << ' ' << line.size() << '\n';
    // red,green,blue 14
}
```

The literals live throughout the program. Copying each view only copies its description. The destination needs 3 + 5 + 4 letters and 2 separators, totaling 14 characters. `reserve` requests space without adding characters. Keeping a separate `first` flag also handles an empty first word correctly.

## Gotchas

A C string ends at the first zero byte. An owning string constructed with an explicit count can include that byte as data.

```cpp
#include <cstring>
#include <iostream>
#include <string>

int main() {
    std::string data("A\0B", 3);
    std::string prefix(data.c_str());
    std::cout << data.size() << ' ' << std::strlen(data.c_str()) << '\n';
    std::cout << prefix << ' ' << data.at(2) << '\n';
    // 3 1
    // A B
}
```

| Expression | Pitfall | Safer approach |
| --- | --- | --- |
| `std::string_view v = s.substr(1);` | The temporary string dies at the statement boundary | Slice a view of a live owner |
| `if (s.find("Hi"))` | A match at zero tests false and failure tests true | Compare against `npos` |
| `s.at(s.size())` | Throws `std::out_of_range` | Check the position first |
| `view.data()` | The view can end before a terminator | Pass a length or create an owning string |

## Common mistakes

- Comparing two `const char*` values with `==` compares addresses. Use string values or views for content comparison.
- Keeping `c_str()` across an append risks a dangling pointer. Obtain it again after changing the string.
- Using the end index as the second argument of `substr` takes too many characters. Pass the desired length, `end - start`.
- Rebuilding `result = result + piece` repeatedly copies old prefixes. Append directly to the existing result.

## Go deeper

Suppose you build a length n string one byte at a time by copying the entire previous prefix. Old characters copied total 0 + 1 + … + (n − 1) = n(n − 1)/2. That quadratic cost explains why even a simple loop deserves a look at its allocations and copies.

Many implementations use **small string optimization**, keeping short text inside the string object. Moving a short string may copy those inline bytes. Moving a longer one may transfer a separately allocated buffer. Neither representation gives callers a portable cutoff or permission to reuse an old view after moving the owner.

Search costs also depend on the question. A scan for one byte needs at most n inspections. A straightforward search for a pattern of length m between 1 and n can compare up to m characters at each of n − m + 1 starts. Avoid promising linear substring search based only on the single-byte case.

There is a second lifetime question when returning a slice. A helper that accepts a view and returns its first word works when the caller supplies a long-lived string. Passing a temporary concatenation instead leaves the returned view dangling after the call statement. If callers commonly build the input on the fly, returning an owned first word can make the interface considerably easier to use.

## Interview questions

**Q:** What is the difference between size and capacity?

Size counts current characters. Capacity describes available storage for characters before growth is needed.

**Q:** Does `substr` allocate?

A string slice produces an owning copy that may allocate. A view slice needs no character allocation.

**Q:** Can you return a view from a function?

Yes, if the underlying characters stay valid through the caller's use. A local string cannot provide that lifetime.

**Q:** Why prefer `at` for an unfamiliar index?

It reports an invalid character index with an exception. Unchecked access beyond the terminator has undefined behavior.

**Q:** How do you preserve embedded zeros?

Use interfaces accepting both an address and a length, or length-aware string types throughout.

## Practice

- [Arrays](/languages/cpp/arrays-strings/arrays) explains contiguous storage.
- [Input and output](/languages/cpp/basics/input-output) covers reading whole lines.
- [Code review](/code-review) helps you spot borrowed text that escapes its owner.

## Key takeaways

- Choose an owning string for independent results.
- Check search failure before doing index arithmetic.
- Build text in one destination and create views after structural changes.
