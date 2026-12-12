---
title: "String Basics"
description: "Master string immutability, ASCII arithmetic, and O(n) buffer-based assembly to avoid hidden quadratic traps."
difficulty: beginner
---

A **string** is an ordered sequence of characters, behaving much like an array of letters or code points. The critical twist in Python, Java, and JavaScript is **immutability**: once created, a string cannot be edited in place, so naive loops that keep appending characters can copy `O(n^2)` characters under the hood.

## In plain English

Think of an immutable string like a finished beaded necklace whose clasp has been welded shut. You can read the colors of the beads in any order instantly, and you can count how many red beads exist.

If you want to add even one more bead to the necklace, you cannot open the clasp—you have to string a brand-new necklace containing all the old beads plus the new one. Doing that `n` times in a row wastes huge effort compared to laying all the beads on a tray first and stringing them together once at the end.

## How it works

Because Python `str` and Java `String` are **immutable** (cannot be modified after creation), concatenation (`s += ch`) can allocate a brand-new string copying every existing character (`1 + 2 + ... + n = O(n^2)` total work). Collecting pieces in a mutable buffer (`list[str]` + `"".join(parts)` in Python, or `StringBuilder` in Java) drops string assembly back down to `O(n)` time.

```text
Naive loop:   "" -> "a" -> "ab" -> "abc" -> "abcd"  (1+2+3+4 copies)
Buffer build: ['a', 'b', 'c', 'd'] --join()--> "abcd"  (4 writes)
```

Two additional fundamentals show up constantly in interviews:

- **ASCII character arithmetic:** Standard English characters sit in contiguous integer ranges (`'0'..'9'` = `48..57`, `'A'..'Z'` = `65..90`, `'a'..'z'` = `97..122`). In Python, `ord('c') - ord('a') == 2` maps lowercase letters cleanly into indices `0..25`; in Java, `ch - 'a'` does the same directly.
- **Lexicographical (dictionary) comparison:** Comparing two strings `s1` and `s2` scans left-to-right until the first mismatch (`O(min(len1, len2))`), *not* `O(1)`.

| Operation | Python (`str`) / Java (`String`) | Notes |
| :--- | :--- | :--- |
| Index read `s[i]` / `s.charAt(i)` | `O(1)` | Reads code point (Python) or UTF-16 code unit (Java) |
| Substring `s[l:r]` / `substring(l, r)` | `O(r - l)` | Allocates a new string copy |
| Append in loop with `+=` | `O(n^2)` total | May copy the growing prefix on each iteration |
| Append via `list` + `"".join()` / `StringBuilder` | `O(n)` total | Amortized `O(1)` append + single final copy |
| Compare contents with Python `s1 == s2` or Java `s1.equals(s2)` | `O(min(len1, len2))` | Linear scan on matching prefixes |

> [!WARNING]
> Slicing inside a loop or recursion (`s = s[1:]`) allocates a fresh `O(n)` string each step. Pass integer start/end indices `(left, right)` instead of slicing whenever possible.

### How to spot it

Look for these string-manipulation cues in prompts:

- **"Build, transform, or clean a string character by character"**: Accumulate characters in a mutable buffer (`list` / `StringBuilder`) rather than concatenating with `+`.
- **"Reverse words, trim extra spaces, or parse tokens"**: Scan boundaries with indices and join extracted slices once.
- **"Only lowercase English letters `'a'..'z'`"**: Use `ord(ch) - ord('a')` (`ch - 'a'`) to index a 26-slot frequency array.
- **"In-place string modification on `char[]` (C++ `std::string` / Java `char[]`)"**: Use two pointers on the mutable character buffer for `O(1)` extra space.

## Worked example

Consider **Reverse Words in a String**: given a string `s` containing words separated by one or more spaces (possibly with leading or trailing spaces), return a string with the word order reversed and words joined by a single space.

Rather than gluing words onto the front of a string with `+` (`O(n^2)`), scan `s` from **right to left** using index `i`. Skip spaces, mark each word's `[start..end]` slice, append that slice into a `words` buffer, and join once at the end.

Let's trace `s = "  the   sky blue "` (indices `0..16`, `len = 17`):

| Step | `i` after skipping spaces | `end` (`i + 1`) | Walk left until space (`i`) | Extracted word `s[i+1:end]` | `words` buffer |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `15` (`'e'`) | `16` | `11` (`' '`) | `"blue"` | `["blue"]` |
| 2 | `10` (`'y'`) | `11` | `7` (`' '`) | `"sky"` | `["blue", "sky"]` |
| 3 | `4` (`'e'`) | `5` | `1` (`' '`) | `"the"` | `["blue", "sky", "the"]` |
| 4 | `-1` (all spaces skipped) | — | Stop loop | Join with `" "` | `"blue sky the"` |

The scan moves left at most `n` times. The words have total length at most `n`, so copying and joining them also take `O(n)` time.

## Code

### Brute force (`O(n^2)` time, `O(n)` space)

Scanning forward and prepending each extracted word onto an immutable result string (`res = word + " " + res`) repeatedly allocates and copies the entire growing string on every word.

```python
def reverse_words_brute(s: str) -> str:
    res = ""
    i = 0
    n = len(s)

    while i < n:
        while i < n and s[i] == " ":
            i += 1
        if i >= n:
            break
        start = i
        while i < n and s[i] != " ":
            i += 1
        word = s[start:i]
        res = word if not res else word + " " + res

    return res


if __name__ == "__main__":
    print(repr(reverse_words_brute("  the   sky blue ")))  # 'blue sky the'
    print(repr(reverse_words_brute("hello")))              # 'hello'
```

### Optimal (`O(n)` time, `O(n)` space)

Scanning backward and collecting words in a list (`parts`) or `StringBuilder` keeps total copying linear, including buffer growth.

```python
def reverse_words(s: str) -> str:
    parts: list[str] = []
    i = len(s) - 1

    while i >= 0:
        while i >= 0 and s[i] == " ":
            i -= 1
        if i < 0:
            break
        end = i + 1
        while i >= 0 and s[i] != " ":
            i -= 1
        parts.append(s[i + 1 : end])

    return " ".join(parts)


if __name__ == "__main__":
    print(repr(reverse_words("  the   sky blue ")))  # 'blue sky the'
    print(repr(reverse_words("hello")))              # 'hello'
    print(repr(reverse_words("   ")))                # ''
```

```java
public class Main {
    public static String reverseWords(String s) {
        StringBuilder sb = new StringBuilder();
        int i = s.length() - 1;

        while (i >= 0) {
            while (i >= 0 && s.charAt(i) == ' ') {
                i--;
            }
            if (i < 0) {
                break;
            }
            int end = i + 1;
            while (i >= 0 && s.charAt(i) != ' ') {
                i--;
            }
            if (sb.length() > 0) {
                sb.append(' ');
            }
            sb.append(s, i + 1, end);
        }
        return sb.toString();
    }

    public static void main(String[] args) {
        System.out.println("'" + reverseWords("  the   sky blue ") + "'"); // 'blue sky the'
        System.out.println("'" + reverseWords("hello") + "'");             // 'hello'
        System.out.println("'" + reverseWords("   ") + "'");               // ''
    }
}
```

In Java, `sb.append(s, i + 1, end)` writes characters directly from `s` into `StringBuilder` without allocating a temporary substring per word.

### Variations

- **Reverse Words in a Mutable `char[]` (`O(1)` extra space)**: Compact spaces in place with a write pointer, reverse only the compacted prefix, then reverse each individual word.
- **Valid Anagram**: For lowercase English input, count character deltas in a 26-int array using `ord(ch) - ord('a')` (`O(n)` time, `O(1)` space).
- **Run-Length String Compression**: Read contiguous runs of identical chars and append `(char, count)` into a `list` / `StringBuilder` (`O(n)` time).
- **Valid Parentheses / Adjacent Duplicate Removal**: Treat a list or `StringBuilder` as a stack pushing/popping characters in `O(1)` amortized time.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (`word + " " + res`) | `O(n^2)` | `O(n)` | Each word prepend reallocates and copies the entire growing prefix string |
| Optimal (`list` + `join` / `StringBuilder`) | `O(n)` | `O(n)` | Scan, buffer growth, and final output copying take linear total time |

Accumulating substrings in a mutable buffer avoids quadratic re-copying while handling arbitrary spacing in a single linear pass.

## Common mistakes

- **Concatenating strings with `+=` inside a loop:** Creates `O(n)` intermediate copies totaling `O(n^2)` work (CPython tries an in-place refcount optimization for pure `s += x` in simple cases, yet `word + " " + res` or Java `String` `+=` in loops stays `O(n^2)`). Always use `list` + `"".join()` or `StringBuilder`.
- **Using `s.split(" ")` instead of `s.split()`:** In Python, `s.split(" ")` splits on every single space, producing empty `""` tokens for consecutive or leading spaces (`"  a  b ".split(" ") -> ['', '', 'a', '', 'b', '']`), whereas `s.split()` or manual two-pointer scanning collapses whitespace cleanly.
- **Assuming `"a" + b` vs `char` math in ASCII conversions:** Writing `'a' + 2` in Java returns the `int` `99` unless cast to `(char) ('a' + 2)`, and `ord(ch) - ord(\x27a\x27)` is only valid for lowercase English letters. Other inputs can raise an error or silently index from the end in Python.
- **Confusing `O(1)` string equality with `O(n)` string equality:** Python `s1 == s2` or Java `s1.equals(s2)` on strings of length `L` takes up to `O(L)` comparisons—relevant when sorting `n` strings of length `L` (`O(n * L log n)`).
- **Ignoring whitespace-only or empty strings:** Inputs like `""` or `"   "` must return `""` without throwing index errors or leaving a trailing space.

## Go deeper

Understanding how languages actually store strings in memory reveals several non-obvious interview traps:

- **UTF-8, UTF-16, and Code Points vs. Bytes:**
  - **Java `String` and JavaScript** expose UTF-16 code units. A single supplementary character such as the musical symbol U+1D11E uses two units. Java’s `StringBuilder.reverse()` preserves valid surrogate pairs but may separate combining marks from their base characters.
  - **Python 3 `str`** uses a flexible representation (1, 2, or 4 bytes per character depending on the largest code point in that string) so `s[i]` always indexes a full **Unicode code point** in `O(1)`, even for emoji.
  - **Go `string` and Rust `String`** both expose byte lengths (`len(s)` and `s.len()` respectively). Go strings can hold arbitrary bytes. Rust strings require valid UTF-8. Locating the k-th code point in UTF-8 can take `O(k)` time.
- **Java String Interning & `String` Pool (`O(1)` vs `O(n)`):** String literals share references in the JVM String Pool, and Java caches a string's `hashCode()` lazily on first calculation so repeated `HashMap<String, V>` lookups skip re-hashing the characters (`O(1)` hash step, still `O(L)` `equals` check on match/collision).
- **Why immutability exists:** Immutable strings are automatically thread-safe without locks, safe to cache `hashCode()`, and safe as `dict`/`HashMap` keys or security tokens (file paths, DB URLs cannot be altered after validation checks).

## Interview questions

**Q:** Why is building a string with `res += ch` inside a loop slow in Java and Python?
**A:** Strings are immutable, so each concatenation typically allocates a new string buffer of size `k + 1` and copies all `k` previous characters. Summing `1 + 2 + ... + n` produces `O(n^2)` total character copies. Use `StringBuilder` in Java or `"".join(parts)` in Python to stay `O(n)`.

**Q:** What happens if you call `s.charAt(0)` or `s.length()` on an emoji in Java?
**A:** Emoji outside Unicode's Basic Multilingual Plane take two UTF-16 `char` code units (a surrogate pair). `s.length()` returns `2`, and `s.charAt(0)` reads only the high surrogate half rather than the full character; use `s.codePointCount` or `s.codePoints()` when handling full Unicode.

**Q:** How would you reverse words in place with `O(1)` auxiliary space if given a mutable `char[]`?
**A:** First strip extra spaces with a `read`/`write` two-pointer pass, reverse the entire compacted `char[]`, and finally reverse each space-delimited word individually (`O(n)` time, `O(1)` space).

**Q:** What is the true time complexity of sorting an array of `n` strings, each of maximum length `L`?
**A:** `O(n * L log n)` (not `O(n log n)`), because each of the `O(n log n)` comparisons between two strings can inspect up to `L` characters.

**Q:** How can you check if string `B` is a rotation of string `A` (e.g., `"erbottlewat"` from `"waterbottle"`) in `O(n)` time?
**A:** Verify `len(A) == len(B)` and check whether `B` is a substring of `A + A` using a linear [Pattern Matching](/dsa/strings/pattern-matching) algorithm like KMP (`O(n)` time).

## Practice

- [Palindrome Mastery](/dsa/strings/palindrome) — apply inward pointers and center expansion to string symmetry.
- [Frequency Counting](/dsa/hashing/frequency-count) — track character distributions in `O(n)` time.
- [Pattern Matching](/dsa/strings/pattern-matching) — search substrings linearly with KMP.
- [Debug Drills](/debug) — spot subtle string indexing, immutability, and whitespace edge cases.

## Key takeaways

- Strings are immutable in Python and Java: build outputs with `list` + `"".join()` or `StringBuilder` to keep assembly `O(n)`.
- Use ASCII math (`ord(ch) - ord('a')` or `ch - 'a'`) for constant-space frequency counting on lowercase English strings.
- Pass start/end indices rather than slicing substrings inside loops or recursion.
- Account for string length `L` in comparisons and hashes (`O(L)`), and remember UTF-16 surrogate pairs in Java vs. code points in Python.
