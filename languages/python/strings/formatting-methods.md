---
title: Python String Formatting and Methods
description: Use f-strings, O(n) string building with join, Unicode vs bytes encoding, and string immutability safely.
difficulty: beginner
---

Python strings (`str`) are immutable sequences of Unicode characters, while binary payloads use raw `bytes`. Interviewers test Python string handling both on performance—spotting `O(n^2)` loop concatenation vs `"".join(...)`—and on real-world correctness bugs like Unicode vs UTF-8 `bytes` confusion, formatting specifiers, and subtle `.split()` behavior.

## In plain English

Think of a Python `str` like a carved stone tablet: once created, you can read any letter by position (`s[0]`), slice out a copy (`s[1:4]`), or build a brand-new tablet—yet you can **never** chisel out one letter in place (`s[0] = "A"` fails!).

If you build a 10,000-word report by carving a slightly bigger stone tablet one word at a time (`report += word`), you end up copying millions of old characters repeatedly (`O(n^2)`). Writing each word onto sticky notes in a list first and carving the final stone tablet once at the end (`" ".join(words)`) takes linear time in the total input size.

## How it works

### 1. Immutability, `str` vs `bytes`, and CPython memory

- **`str`**: Immutable sequence of Unicode code points (`"café"`, `"𐐀"`). Indexing `s[i]` is `O(1)`, and `len(s)` counts Unicode code points—not necessarily UTF-8 bytes!
- **`bytes`**: Immutable sequence of integers `0..255` (`b"hello"`), used for files, sockets, and cryptography. Convert with `.encode("utf-8")` (`str -> bytes`) and `.decode("utf-8")` (`bytes -> str`).

```text
  "café" (str: 4 Unicode chars)
      ── .encode("utf-8") ──> b"caf\xc3\xa9" (bytes: 5 bytes!)
      <─ .decode("utf-8") ──  b"caf\xc3\xa9"
```

### 2. Choosing a formatting tool

| Method | Syntax | Speed & readability | Best use case |
| :--- | :--- | :--- | :--- |
| **f-string** (3.6+) | `f"{name}: {val:.2f}"` | Direct expression formatting | Everyday formatting, debugging `f"{x=}"` |
| **`str.format()`** | `"{}: {:.2f}".format(name, val)` | Slower function call | Reusable template strings stored in constants |
| **`%` formatting** | `"%s: %.2f" % (name, val)` | Legacy C-style | Standard `logging` calls (lazy formatting when disabled!) |

> [!TIP]
> Notice that exception: in Python's `logging` module, write `logger.info("User %s failed", uid)` instead of an f-string! With `%` formatting passed as arguments, `logging` skips formatting the string entirely if `INFO` logs are disabled—whereas an f-string formats eagerly every time.

## Worked example

Compare a model that copies the whole result on each concatenation (`s += part`) vs `"".join(parts)` for `parts = ["ab", "cd", "ef"]`:

| Step | Naive `s += part` | Characters copied | `parts.append()` + `"".join()` | `join` characters copied |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `s = "" + "ab"` -> `"ab"` | `2` chars | Store ptr to `"ab"` in list | `0` chars |
| 2 | `s = "ab" + "cd"` -> `"abcd"` (new copy) | `2 + 2 = 4` chars | Store ptr to `"cd"` in list | `0` chars |
| 3 | `s = "abcd" + "ef"` -> `"abcdef"` (new copy) | `4 + 2 = 6` chars | `"".join`: 1 pass measures total len (`6`), allocates once, copies all 3 | `2 + 2 + 2 = 6` chars |
| Total for `n` items of len `k` | `O(k * n^2)` worst case | `k * n * (n + 1) / 2` | `O(k * n)` guaranteed | `k * n` |

For 50,000 two-character chunks, the full-copy model moves 2 × 50,000 × 50,001 / 2 = 2,500,050,000 characters. Joining copies 2 × 50,000 = 100,000 characters into the result. CPython can optimize some concatenations.

## Code

### 1. Modern f-strings, format mini-language, and `join()`

Format alignment, numbers, and debug output cleanly without external helper calls.

```python
name = "Forge"
score = 98.567
items = ["api", "db", "cache"]

# 1. Alignment, precision, and Python 3.8+ debug '=' syntax
header = f"{name.upper():>8} | {score:06.2f}"
print(header)
print(f"{score=:.1f}")

# 2. Linear O(n) string building
pipeline = " -> ".join(items)
print("Pipeline:", pipeline)

# 3. Clean slicing and prefix/suffix removal (Python 3.9+)
filename = "test_auth_module.py"
stem = filename.removeprefix("test_").removesuffix(".py")
print("Stem:", stem, "| Reversed:", stem[::-1])
# Output:
#    FORGE | 098.57
# score=98.6
# Pipeline: api -> db -> cache
# Stem: auth_module | Reversed: eludom_htua
```

Notice `.removeprefix("test_")` and `.removesuffix(".py")` (Python 3.9+): unlike `.strip("test_")`—which strips *every individual character* `'t'`, `'e'`, `'s'`, `'_'` from the ends!—`removeprefix` strips the exact substring cleanly.

### 2. Encoding/decoding `str` vs `bytes` and `.split()` edge cases

Know the difference between `s.split()` (no arguments) and `s.split(" ")` (explicit space).

```python
text = "café €"
encoded = text.encode("utf-8")
print(f"Chars: {len(text)}, UTF-8 bytes: {len(encoded)}")
print("Decoded:", encoded.decode("utf-8"))

messy = "  alpha   beta \n gamma  "
print("split():", messy.split())       # Collapses ALL whitespace runs, strips ends
print("split(' '):", messy.split(" ")) # Keeps empty strings around extra spaces!
# Output:
# Chars: 6, UTF-8 bytes: 9
# Decoded: café €
# split(): ['alpha', 'beta', 'gamma']
# split(' '): ['', '', 'alpha', '', '', 'beta', '\n', 'gamma', '', '']
```

Calling `.split()` with no arguments skips leading/trailing whitespace and collapses consecutive spaces/newlines into clean tokens; calling `.split(" ")` on CSV/log fields splits literally on every single `' '` character.

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| Using `.strip("xyz")` like `removeprefix` | `.lstrip("https://")` strips individual chars `'h'`, `'t'`, `'p'`, `'s'`, `':'`, `'/'`—corrupting `"https://twitter.com"` into `"witter.com"`! | Use `.removeprefix("https://")` (Python 3.9+) |
| `str(b"abc")` instead of `.decode()` | `str(b"abc")` produces the literal string `"b'abc'"` (6 characters!) instead of `"abc"` | Always decode explicitly: `b"abc".decode("utf-8")` |
| Adjacent string literals missing a comma | `["a" "b", "c"]` silently concatenates into `["ab", "c"]`! | Watch trailing commas in multi-line lists |
| Immutable item assignment | `s[0] = "X"` raises `TypeError` | Convert to `list(s)` for heavy character edits, then `"".join(chars)` |

```python
url = "https://twitter.com"
print("Broken strip:", url.lstrip("https:/"))     # Eats 't' from twitter!
print("Safe removeprefix:", url.removeprefix("https://"))

raw_bytes = b"token123"
print("Wrong str():", str(raw_bytes))             # Literally "b'token123'"
print("Right decode():", raw_bytes.decode("utf-8"))
# Output:
# Broken strip: witter.com
# Safe removeprefix: twitter.com
# Wrong str(): b'token123'
# Right decode(): token123
```

> [!WARNING]
> `.strip(chars)` treats its argument as a set of characters. `"data_session.json".rstrip(".json")` also strips the final `on` from `session`, leaving `"data_sessi"`. Use `.removesuffix(".json")` to get `"data_session"`.

## Common mistakes

1. **Concatenating strings with `+=` inside a loop**: Relies on fragile CPython refcount heuristics and can degrade to `O(n^2)` time; accumulate chunks in a `list` and call `"".join(parts)`.
2. **Using `s.strip(".py")` instead of `s.removesuffix(".py")`**: Silently strips trailing `'p'` or `'y'` characters from the filename stem (e.g., `"my_happy.py"` becomes `"my_ha"`).
3. **Splitting with `s.split(" ")` when parsing human whitespace**: Produces empty `""` entries on double spaces and leaves `\t`/`\n` attached; call `.split()` with no argument for whitespace tokenization.
4. **Assuming `len(s)` equals UTF-8 byte size**: Individual non-ASCII code points (such as `"é"`) count as 1 code point in `len(s)` while occupying 2–4 bytes in `len(s.encode("utf-8"))`—critical when checking HTTP `Content-Length` or database `VARCHAR` byte limits.
5. **Evaluating untrusted f-strings or `.format(user_input)` templates**: Passing user-controlled format templates to `.format()` lets attackers inspect Python attributes (`{0.__class__.__init__.__globals__}`)! Never pass untrusted strings as the template itself.

## Go deeper

Under the hood in CPython (PEP 393, **Flexible String Representation**), Python stores each `str` in the narrowest fixed-width array that fits its largest code point:
- **1 byte/char** (ASCII or Latin-1) if all chars `<= U+00FF`
- **2 bytes/char** (`UCS-2`) if the maximum is between `U+0100` and `U+FFFF`
- **4 bytes/char** (`UCS-4`) if any char `> U+FFFF` (like emojis)

That compact layout keeps `s[i]` indexing strictly `O(1)`—unlike UTF-8 variable-width strings (like Rust `String` or Go `string`), where finding the `i`-th character takes `O(i)` linear scanning!

Two more details senior engineers watch:
1. **CPython concatenation**. When the left string is uniquely referenced and other implementation conditions hold, CPython may resize its buffer. Retaining every prefix in a history list prevents this optimization and can cause quadratic copying.
2. **PEP 701 (Python 3.12+)**: Modern f-strings allow reusing the same quote type inside expressions (`f"{user["name"]}"` inside double quotes), nested f-strings, and comments inside multi-line f-string expressions—and parse directly in CPython's PEG parser without slower legacy string-scanning passes.

## Interview questions

**Q:** Why is `"".join(parts)` preferred over `s += part` in a loop?
Strings are immutable in Python, so appending creates a new string object and copies prior characters—costing `O(n^2)` total time across `n` appends in the general case. `"".join(parts)` computes the total required length in one pass, allocates the final string buffer once, and copies each part once in `O(n)` total time.

**Q:** What is the difference between `str` and `bytes` in Python 3?
`str` is an immutable sequence of abstract Unicode code points (text); `bytes` is an immutable sequence of raw 8-bit integers `0..255` (binary data). You convert `str -> bytes` using `.encode("utf-8")` and `bytes -> str` using `.decode("utf-8")`.

**Q:** Why is `s.rstrip(".py")` dangerous compared to `s.removesuffix(".py")`?
`.strip()`, `.lstrip()`, and `.rstrip()` treat their argument as an unordered set of individual characters to strip repeatedly from the ends (`"happy.py".rstrip(".py")` returns `"ha"`!). `.removesuffix(".py")` (Python 3.9+) removes only the exact matching suffix string at most once.

**Q:** What is the difference between `text.split()` and `text.split(" ")`?
`text.split()` with no separator splits on arbitrary runs of any whitespace (spaces, tabs, newlines) and trims leading/trailing whitespace. `text.split(" ")` splits strictly on every single space character, preserving empty strings for consecutive or edge spaces.

**Q:** Why can `s[i]` index a Python `str` in `O(1)` time even though it supports full Unicode?
Under PEP 393, CPython inspects the maximum code point of a string at creation and stores characters in a uniform fixed-width array of 1, 2, or 4 bytes per character—making `i * width` direct `O(1)` pointer math, unlike UTF-8 variable-length byte arrays.

**Q:** When should you *avoid* f-strings and prefer `%` placeholders?
In `logging` calls (`logger.debug("Item %s failed: %s", id, err)`), passing `%` placeholders lets the logger defer string formatting until it confirms that log level is actually enabled—and in SQL queries, *never* use f-strings or `%` formatting (always use parameterized queries to prevent SQL injection!).

## Practice

- Apply string manipulation to algorithm patterns in [String Basics](/dsa/strings/basics) and [String Hashing](/dsa/strings/hashing).
- Review how `list` and `str` sit in memory in [Python Data Structures](/languages/python/data-structures/lists-dicts).
- Catch `.split()` and encoding bugs in [Debug Drills](/debug) or test recall in [Arena](/arena).

## Key takeaways

- Python `str` is an immutable Unicode code-point sequence (`O(1)` indexing via PEP 393 compact storage); `bytes` holds raw octets (`0..255`).
- Build strings from loops in `O(n)` with `"".join(parts)` rather than `+=`.
- Use f-strings for readable formatting (`f"{x=:.2f}"`), `.removeprefix()` / `.removesuffix()` instead of `.strip()` for substrings, and parameterized logging/SQL instead of eager interpolation.
- Remember `.split()` collapses all whitespace while `.split(" ")` preserves empty tokens on repeated spaces.
