---
title: "C++ Input & Output"
description: "Trace stream input character by character, recover from failed reads, and format output without unexpected flushing."
importance: "⭐ Must Know"
emoji: "📥"
difficulty: beginner
---

C++ streams let a program read and write sequences of characters. Interviewers often combine a number, a full name, and a malformed line in one input to test whether you know exactly what each read consumes.

## In plain English

Imagine reading a printed form with a finger marking your place. Someone asks for the next number. You skip blank space, read the digits, and stop with your finger on the first character that does not belong to the number.

Then someone asks for the rest of the line. If your finger is already on the line break, there is nothing left to say. That empty answer explains one of the most common surprises in C++ input.

## How it works

`std::cin` reads standard input. `std::cout` writes standard output. Both are declared in `<iostream>`. The extraction operator `>>` reads a formatted value according to the destination type. The insertion operator `<<` formats a value for output.

A stream maintains a position in its input and a set of **state flags**, indicators of events such as reaching the end or failing to parse a value. A successful operation usually leaves the stream ready for the next one.

| Operation | What it consumes by default |
| --- | --- |
| `in >> number` for an integer | Leading whitespace and a numeric field |
| `in >> word` for a string | Leading whitespace and one whitespace-delimited word |
| `std::getline(in, line)` | Characters through the next newline, discarding that newline |
| `in >> std::ws` | All leading whitespace, potentially across multiple lines |

Whitespace includes spaces, tabs, and line breaks. `getline` preserves spaces inside the line and can successfully return an empty string. A **delimiter** is the character that ends a field, such as the newline here.

> [!TIP]
> Put the read itself in the condition. In `while (in >> value)`, the body runs only after a successful extraction, even if the input ends immediately after the final digit.

## Worked example

Use the exact input `42\nAda Lovelace\n`, where each `\n` represents one newline. First trace the surprising version that switches directly from formatted input to a line read.

| Step | Result stored | Unread characters | Stream condition |
| --- | --- | --- | --- |
| Construct input stream | None | `42\nAda Lovelace\n` | Ready |
| `in >> id` | 4 × 10 + 2 = 42 | `\nAda Lovelace\n` | Ready |
| First `getline` | Empty string | `Ada Lovelace\n` | Ready |
| Second `getline` | `Ada Lovelace` | None | Ready |
| Attempt another line | No line extracted | None | End and failure flags set |

The second line read consumed the newline after Lovelace. The stream discovers the end when another operation tries to read. This is why checking for the end before attempting a read is unreliable.

## Code

### Respect a line-based input format

```cpp
#include <iomanip>
#include <iostream>
#include <limits>
#include <sstream>
#include <string>

int main() {
    std::istringstream in("42\nAda Lovelace\n");
    int id;
    std::string name;
    if (!(in >> id)) return 1;
    in.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
    if (!std::getline(in, name)) return 1;
    std::cout << '[' << std::setw(5) << id << "] " << name << '\n';
    // [   42] Ada Lovelace
}
```

An `istringstream` reads from a string so you can reproduce the input without typing. The same operations work on `std::cin`. The `ignore` call discards the remainder of the ID line through the newline. This is appropriate because the name starts on a new line. A field width of 5 minus 2 digits leaves 3 spaces before 42.

### Recover from a malformed record

```cpp
#include <iostream>
#include <limits>
#include <sstream>

int main() {
    std::istringstream in("7\nbad data\n12\n");
    int value;
    for (;;) {
        if (in >> value) {
            std::cout << value << '\n';
        } else if (in.bad() || in.eof()) {
            break;
        } else {
            in.clear();
            in.ignore(std::numeric_limits<std::streamsize>::max(), '\n');
            std::cout << "skipped\n";
        }
    }
    // 7
    // skipped
    // 12
}
```

A failed integer conversion sets `failbit`, which prevents ordinary further extraction. `clear()` resets the flags. `ignore` then removes the offending input. The order matters because an already failed stream cannot perform the intended discard. The loop stops on an underlying stream error or exhausted input.

## Gotchas

Output also remembers state. Compare field width with precision.

```cpp
#include <iomanip>
#include <iostream>

int main() {
    std::cout << std::setfill('0') << std::setw(4) << 7 << ' ' << 8 << '\n';
    std::cout << std::fixed << std::setprecision(2)
              << 3.5 << ' ' << 4.0 << '\n';
    // 0007 8
    // 3.50 4.00
}
```

| Expression | Behavior to remember |
| --- | --- |
| `std::setw(4)` | Only the next formatted output field uses the width, then it resets to 0 |
| `std::setfill('0')` | The padding character remains changed |
| `std::fixed << std::setprecision(2)` | Later floating values keep two fractional digits until settings change |
| `std::endl` | Writes a newline and requests a flush, sending pending output onward |

## Common mistakes

- Reading a full name with `>>` loses words after a space. Use `getline` for the entire field.
- Calling `ignore()` without arguments discards just one character. Discard through the delimiter when trailing spaces are possible.
- Using `std::ws` before every line silently removes meaningful indentation and blank lines. Choose it only when such whitespace is insignificant.
- Treating `'\n'` as a guaranteed flush can hide an interactive prompt. Request `std::flush` when visibility is required immediately.
- Accepting `12abc` as a complete number overlooks trailing junk. Parse a separate line and reject any remaining non-whitespace characters.

## Go deeper

Two independent settings affect throughput. `std::ios::sync_with_stdio(false)` allows the standard C++ streams to buffer independently of C streams such as `stdout`. Set it before any standard stream input or output, since changing it afterward has implementation-defined effects. Avoid mixing the two families once synchronization is disabled.

By default `std::cin` is tied to `std::cout`, so input operations can flush pending output first. `std::cin.tie(nullptr)` removes that automatic link. It can help batch processing that alternates reads and writes, but an interactive program may now require explicit flushing. Measure the actual workload. Formatting numbers, allocating strings, and the destination device can dominate the cost even when flushing is infrequent.

For structured records, isolate failures by reading a complete line first. Construct a separate `std::istringstream` for each line and parse its fields there. A failed field then affects only the temporary parser. The outer stream is already positioned at the next record, so you can report the original line and continue without guessing how many characters the failed extraction consumed.

## Interview questions

**Q:** Why does `getline` appear to skip a name?

The previous numeric extraction left a newline. Consume the remainder of that line if the format calls for it.

**Q:** Is an empty line a failed read?

No. Consuming its delimiter is enough for a successful line extraction.

**Q:** What does `clear()` do to unread text?

Nothing. It resets stream state. A separate read or discard must consume the text.

**Q:** Can a stream have its end flag set after a successful read?

Yes. A numeric extraction can finish exactly at the end and still deliver a valid number.

**Q:** When should you choose `std::endl`?

When both a newline and an immediate flush are wanted. Ordinary batch output usually needs only a newline.

## Practice

- [Strings](/languages/cpp/arrays-strings/strings) explains handling the extracted text.
- [Loops](/languages/cpp/control-flow/loops) covers input-driven termination.
- [Debugging practice](/debug) helps you trace stream state.

## Key takeaways

- Track the next unread character after each operation.
- Test extraction success before using a value.
- Clear failure flags and consume bad input before retrying.
- Choose flushing and formatting deliberately.
