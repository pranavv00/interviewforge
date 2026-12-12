---
title: "C++ Bitset"
description: "Trace bit positions, combine fixed-size sets, and solve subset sum with shifts and a single bitset."
importance: "⭐ Must Know"
emoji: "🔢"
difficulty: intermediate
---

A `std::bitset<N>` stores a fixed sequence of N binary digits, each either zero or one. Interviewers often give you a set of small integers and ask how you could answer many yes-or-no questions with a single operation.

## In plain English

Imagine a row of numbered light switches. Switch zero is at the far right. To record which seats are booked, turn on the switch for each booked seat. Checking seat five takes one glance, regardless of how many other seats are booked.

Now lay two such rows side by side. You can mark seats booked on either day, booked on both days, or booked on exactly one day. The meaning comes from the labels you assign to the switches.

## How it works

A **bit** is one switch. The template argument `N` determines the width at compile time, so `bitset<8>` and `bitset<16>` are different types. Default construction clears every bit. Construction from an unsigned integer copies its low bits, filling any unused high positions with zeros.

Decide what a set bit means before choosing an operation. For two equal-width masks (patterns of bits) representing booked seats, each operation makes an independent decision at each position.

| Expression | When is the result bit set? |
| --- | --- |
| `a & b` | Both seats are booked at that position |
| `a \| b` | At least one booking exists |
| `a ^ b` | Exactly one booking exists |
| `a << k` | A booking existed k positions lower, within bounds |

A shift fills the vacated positions with zeros and discards bits that fall off the end. `a << k` produces a new value. `a <<= k` changes `a`. Use `set(i)`, `reset(i)`, and `flip(i)` to turn one bit on, turn it off, or toggle it.

> [!TIP]
> Write position numbers above the digits before tracing a shift. Position zero is the last character printed by `to_string()`.

## Worked example

Take the integer 42. Its decomposition is 32 + 8 + 2, or powers of two at positions 5, 3, and 1. Track an eight-bit local object through the following statements.

| Step | Stored digits | Set positions | Count |
| --- | --- | --- | --- |
| Construct from 42 | `00101010` | 5, 3, 1 | 3 |
| `bits.set(0)` | `00101011` | 5, 3, 1, 0 | 3 + 1 = 4 |
| Copy into `saved` | `00101011` | 5, 3, 1, 0 | 4 |
| `bits <<= 3` | `01011000` | 6, 4, 3 | 4 − 1 = 3 |

The compiler knows the width when choosing the operations. At runtime, the copy has its own value. Shifting the original sends position 5 to 5 + 3 = 8, outside the valid interval from 0 through 7. The saved copy retains that bit.

## Code

### Inspect a snapshot

```cpp
#include <bitset>
#include <iostream>

int main() {
    std::bitset<8> bits(42);
    bits.set(0);
    const auto saved = bits;
    bits <<= 3;
    std::cout << saved.to_string() << ' ' << saved.count() << '\n';
    std::cout << bits << ' ' << bits.test(0) << '\n';
    // 00101011 4
    // 01011000 0
}
```

`count()` returns the number of ones. `test(0)` returns a Boolean, which the stream prints as 0 for false by default.

### Find reachable sums

Suppose each ticket has a value and you may use each ticket once. Can you reach exactly 7 using tickets worth 3, 4, and 6? Give each possible sum through 10 a bit, including zero, for 10 + 1 = 11 positions.

```cpp
#include <array>
#include <bitset>
#include <iostream>

int main() {
    std::bitset<11> reachable;
    reachable.set(0);
    for (unsigned value : std::array<unsigned, 3>{3, 4, 6}) {
        reachable |= reachable << value;
    }
    std::cout << reachable.test(7) << ' ' << reachable.test(8) << '\n';
    // 1 0
}
```

Before each iteration, the set bits describe exactly the sums within range obtainable from earlier tickets. The shift adds the current value to every old sum. The OR assignment retains the choice to skip the ticket. Starting with zero represents choosing nothing.

After 3 and 4, the sums are 0, 3, 4, and 3 + 4 = 7. Adding 6 contributes 6, 9, and 10 within range. The sum 7 + 6 = 13 falls outside. No choice reaches 8.

## Gotchas

A writable subscript can return a **proxy**, a small object that acts like a reference to one packed bit. See what happens when you save it.

```cpp
#include <bitset>
#include <iostream>
#include <stdexcept>

int main() {
    std::bitset<4> flags(1);
    auto live = flags[0];
    bool snapshot = flags[0];
    flags.reset();
    std::cout << bool(live) << ' ' << snapshot << '\n';
    try {
        std::cout << flags.test(4) << '\n';
    } catch (const std::out_of_range&) {
        std::cout << "outside\n";
    }
    // 0 1
    // outside
}
```

| Expression | Surprise | Safer choice |
| --- | --- | --- |
| `auto live = flags[0]` | Still depends on the original object | Store a `bool` for an independent value |
| `flags[4]` | Out of bounds gives undefined behavior, so C++ promises no result | Use `test(4)` to get an exception |
| `flags << 4` | All four positions become zero in the result | Check the width before shifting away useful data |

## Common mistakes

- Starting with every sum clear leaves nothing to shift. Seed the empty subset with `set(0)`.
- Updating sums in ascending order one bit at a time can reuse a ticket. Shift the whole previous state or visit destinations in descending order.
- Choosing the width from the number of tickets loses large sums. Size it from the largest sum you must represent.
- Converting a wide mask with `to_ulong()` can throw `std::overflow_error` if the value cannot fit. Print the digits directly.
- Putting a huge local bitset on a limited call stack can exhaust storage. Consider dynamically allocated storage when the bound is large.

## Go deeper

Common implementations pack bits into machine words, integers the processor can manipulate together. With W bits per word, a dense pass over N bits touches about `ceil(N / W)` words. For example, 130 bits in 64-bit groups need two complete groups and one partial group because 130 = 2 × 64 + 2. This is an implementation model. C++17 does not prescribe a word layout or that running time for bitset operations.

A shift by a nonmultiple of W can combine pieces from adjacent words. Unused bits in the last group must never inflate `count()`. Those details matter when replacing a fixed bitset with a runtime-sized vector of unsigned words. For sparse sums spread across a huge interval, compare that full scan with storing only reached values.

### Choosing a representation

| | `std::bitset<N>` | `std::vector<bool>` | `std::uint64_t` mask |
|---|---|---|---|
| Size | Fixed at compile time | Chosen and resized at run time | Exactly 64 bits |
| Storage | Inside the object in mainstream implementations, no heap allocation | Heap buffer, usually one bit per element | One integer, often a register |
| Bulk operations | `&`, `\|`, `^`, `~`, shifts, `count()`, `any()` | None built in | Native integer operators |
| Element access | `operator[]` unchecked, `test()` and `set(pos)` throw `std::out_of_range` | `operator[]` returns a proxy object | Shifts and masks |

`std::vector<bool>` is a specialization that the standard allows, and mainstream libraries implement, as packed bits. Its `operator[]` returns `std::vector<bool>::reference`, a proxy object, not a `bool&`. So `bool* p = &v[0]` does not compile, there is no `data()`, and `auto x = v[i]` copies the proxy rather than the value. Choose it when the size is only known at run time and you need nothing beyond get and set. Otherwise use a `std::vector<std::uint64_t>` that you manage yourself or a library dynamic bitset.

A raw mask is the fastest choice when 64 bits are enough. Masks are plain values, so they work as DP array indices and hash keys. Two traps: shifting by 64 or more is undefined behavior, and `1 << 40` shifts a 32-bit `int`. Write `std::uint64_t{1} << 40`.

### Population count

In C++17, `std::bitset<64>(x).count()` is a portable popcount, and GCC and Clang also offer `__builtin_popcountll` as an extension. C++20 adds `<bit>` with `std::popcount`, `std::countr_zero`, `std::countl_zero`, and `std::has_single_bit`. These accept only unsigned integer types, so passing an `int` does not compile. Whether they become one instruction depends on the target. On x86-64, GCC and Clang emit `POPCNT` only when it is enabled, for example with `-mpopcnt` or a suitable `-march`.

```cpp
// C++20
#include <bit>
#include <cstdint>
#include <iostream>

int main() {
    std::uint64_t x = 0b1011000;
    std::cout << std::popcount(x) << ' ' << std::countr_zero(x) << ' '
              << std::has_single_bit(x) << '\n';
    // 3 3 0
}
```

### Bit-parallel patterns

- **Submask enumeration.** `sub = (sub - 1) & mask` visits every submask of `mask` in decreasing order. Over all masks of n bits this costs 3^n steps in total, since each element is outside the mask, inside the mask only, or inside the submask. Partition DPs use it.
- **Sum over subsets.** For each bit i, add `f[mask ^ (1 << i)]` into `f[mask]` whenever bit i is set. After n passes, each entry holds the total over all its submasks in O(n × 2^n) time instead of O(3^n).
- **Bloom filters.** An m-bit array with k hash functions. Insertion sets k bits. A query answers "definitely absent" if any of its bits is clear, and "maybe present" otherwise. False positives are possible, but false negatives are not, provided nothing is ever deleted. With n keys inserted, the false positive rate is about (1 − e^(−kn/m))^k. It is lowest when k ≈ (m/n) ln 2. LSM-tree storage engines such as LevelDB and RocksDB keep a filter per table file so lookups can skip files that cannot contain a key.

```cpp
#include <bitset>
#include <cstdint>
#include <iostream>
#include <string>

// FNV-1a: a small deterministic hash. The seed gives a second, different hash.
std::uint64_t fnv1a(const std::string& s, std::uint64_t seed) {
    std::uint64_t h = 14695981039346656037ull ^ seed;
    for (unsigned char c : s) {
        h ^= c;
        h *= 1099511628211ull;
    }
    return h;
}

struct Bloom {
    std::bitset<64> bits;
    void add(const std::string& s) {
        bits.set(fnv1a(s, 1) % 64);
        bits.set(fnv1a(s, 2) % 64);
    }
    bool maybe_contains(const std::string& s) const {
        return bits.test(fnv1a(s, 1) % 64) && bits.test(fnv1a(s, 2) % 64);
    }
};

int main() {
    const std::uint32_t mask = 0b1011;
    for (std::uint32_t sub = mask;; sub = (sub - 1) & mask) {
        std::cout << std::bitset<4>(sub) << ' ';
        if (sub == 0) break;  // 0 is a submask too; stop after printing it
    }
    std::cout << '\n';

    std::uint64_t word = 0xF0F0;
    std::cout << std::bitset<64>(word).count() << '\n';  // C++17 popcount

    Bloom seen;
    seen.add("alice");
    seen.add("bob");
    std::cout << seen.maybe_contains("alice") << seen.maybe_contains("bob") << ' '
              << seen.maybe_contains("carol") << ' ' << seen.bits.count() << '\n';
    // 1011 1010 1001 1000 0011 0010 0001 0000
    // 8
    // 11 0 4
}
```

## Interview questions

**Q:** Why does the subset update use OR?

It merges sums achievable by skipping the ticket with sums achievable by taking it once.

**Q:** Can the width come from standard input?

Only if you dispatch to a precompiled width. For arbitrary input sizes, use a dynamically sized representation.

**Q:** How do you test whether two sets overlap?

Use `(a & b).any()`. A shared member leaves a one in the intersection.

**Q:** Why is trimming high sums safe here?

All later values are nonnegative. A discarded sum can never decrease back into range.

**Q:** Can two threads independently write different bits without coordination?

Do not assume so. Bit proxies may access shared underlying storage. Synchronize writes or give each thread a separate mask and combine the results.

## Practice

- [Operators](/languages/cpp/basics/operators) explains how shifts and bitwise expressions group.
- [Vector](/languages/cpp/stl/vector) explores storage that grows at runtime.
- [Mock interviews](/mock) gives you a place to explain the subset invariant aloud.

## Key takeaways

- Assign a precise meaning to each position, including position zero.
- Use a Boolean to save a bit independently of its owner.
- Shift a snapshot to represent taking an item exactly once.
- Distinguish the portable operation from its likely machine implementation.
