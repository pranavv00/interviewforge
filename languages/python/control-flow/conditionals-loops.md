---
title: Python Control Flow
description: Master Python truthiness, for-else loops, enumerate/zip iteration, comprehensions, and match-case pattern matching.
difficulty: beginner
---

Control flow directs how Python makes decisions (`if/elif/else`, `match/case`) and walks sequences (`for`, `while`, comprehensions). Writing idiomatic Python in interviews means ditching C-style `for i in range(len(arr))` counters for `enumerate`, `zip`, `for-else`, and comprehensions—while steering clear of late-binding closures and mutating a collection while iterating over it.

## In plain English

Think of Python's `for` loop like handing items down an assembly line one by one rather than shouting seat numbers across an auditorium. Instead of maintaining an index `i = 0, 1, 2...` to fetch `items[i]`, Python asks the collection directly for its next item (`for item in items:`).

And Python's unique **`for ... else:`** works like a security guard patrolling all rooms on a floor: `break` means *"Wait, I found an intruder—stop patrolling!"*, while `else:` means *"I finished checking every room without breaking out—all clear!"* Think of `else` on a loop as **`no_break:`**.

## How it works

### 1. Truthiness and short-circuit operators

Python `if` and `while` conditions do not require strict `bool` objects—every value has a truthiness check (`bool(x)` calls `x.__bool__()`, falling back to `x.__len__() != 0` and then to `True` if neither method exists):

- **Falsy**: `False`, `None`, `0`, `0.0`, `0j`, `""`, `[]`, `()`, `{}`, `set()`, `range(0)`.
- **Truthy**: Almost everything else—including `"False"`, `"0"`, `[0]`, and `{"a": 1}`.
- **Value-returning `and` / `or`**: Unlike Java/C++, Python's `and` and `or` return the **last evaluated operand**, not necessarily `True`/`False` (`"" or "default"` returns `"default"`).

### 2. The iterator protocol behind `for` loops

Every `for x in seq:` loop desugars internally to `iter(seq)` + repeated `next()` calls until `StopIteration` is raised:

```text
  for item in collection:
         │
         ▼
    it = iter(collection)
         │
         ├──> item = next(it) ─> body ─(break)─> exit (SKIP else!)
         │        ▲               │
         │        └──(continue)───┘
         │
         └──[StopIteration]──> run else: block ──> exit
```

### 3. Structural pattern matching (`match / case`, Python 3.10+)

`match` goes far beyond C/Java `switch`: it destructures tuples, dicts, lists, and class attributes by shape, supports `|` OR patterns and `if` guards, and binds matched sub-parts into variables without fall-through.

> [!TIP]
> Whenever you write `for i in range(len(nums)):` and also look up `nums[i]`, replace it with `for i, val in enumerate(nums):`—and use `zip(a, b, strict=True)` (Python 3.10+) when walking two parallel sequences so mismatched lengths fail loudly instead of truncating silently!

## Worked example

Trace a `for-else` search for a divisor of `n`, comparing `9` and `7`. For `n >= 2`, testing through the integer square root suffices.

```python
from math import isqrt

def find_divisor(n: int) -> int | None:
    for d in range(2, isqrt(n) + 1):
        if n % d == 0:
            break
    else:
        return None
    return d

print(find_divisor(9), find_divisor(7))  # 3 None
```

| Step | Input `n = 9` | Input `n = 7` | Runtime iterator state |
| :--- | :--- | :--- | :--- |
| 1 | `range(2, 4)` -> yields `d = 2` | `range(2, 3)` -> yields `d = 2` | Lazy `range` object generates ints on demand (`O(1)` memory) |
| 2 | `9 % 2 == 1` (continue) | `7 % 2 == 1` (continue) | Calls `next(it)` |
| 3 | `d = 3`: `9 % 3 == 0` -> **`break`!** | `next(it)` raises `StopIteration`! | For `9`, jumps *past* `else:` to `return d`; for `7`, enters `else:` |
| 4 | Returns `3` | Returns `None` (`7` is prime!) | Clean exit without a `found = False` flag |

Notice what happens if `range(2, 2)` is **empty** (e.g., `n = 2`): `StopIteration` occurs immediately on step 1, `break` never ran, so the `else:` block **still executes** and returns `None` (`2` is prime)!

## Code

### 1. Idiomatic iteration: `enumerate`, `zip`, `for-else`, and `match`

Using built-in iteration helpers eliminates off-by-one index bugs and flag variables.

```python
def parse_command(parts: list[str]) -> str:
    match parts:
        case ["quit"]:
            return "Shutting down"
        case ["move", ("north" | "south" | "east" | "west") as direction]:
            return f"Moving {direction}"
        case ["repeat", count_str, *words] if count_str.isdigit():
            return " ".join(words) * int(count_str)
        case _:
            return "Unknown command"

names = ["Ada", "Grace"]
scores = [98, 95]
for idx, (name, score) in enumerate(zip(names, scores, strict=True), start=1):
    print(f"#{idx}: {name} -> {score}")

print(parse_command(["move", "north"]))
print(parse_command(["repeat", "2", "hi", "there"]))
# Output:
# #1: Ada -> 98
# #2: Grace -> 95
# Moving north
# hi therehi there
```

Notice `zip(..., strict=True)` detects unequal lengths during iteration with `ValueError`, whereas plain `zip` silently stops at the shorter list.

### 2. List comprehensions vs generator expressions (lazy `O(1)` memory)

A list comprehension builds the entire list in RAM upfront; a generator expression yields items lazily one at a time inside `sum()`, `any()`, or `all()`.

```python
nums = [1, 2, 3, 4, 5, 6]

# List comprehension: builds [4, 16, 36] in memory
even_squares = [x * x for x in nums if x % 2 == 0]
print("Even squares:", even_squares)

# Generator expression: O(1) memory, stops early on short-circuit!
has_big_square = any(x * x > 20 for x in nums)
total_even_squares = sum(x * x for x in nums if x % 2 == 0)
print("Has > 20:", has_big_square, "| Sum:", total_even_squares)
# Output:
# Even squares: [4, 16, 36]
# Has > 20: True | Sum: 56
```

Calling `any(...)` on the generator stops immediately at `x = 5` (`25 > 20`) without even computing `6 * 6`.

## Gotchas

| Gotcha | Why it surprises people | Safe fix |
| :--- | :--- | :--- |
| Deleting from a list or dict inside `for` | Removing from a `list` skips the next index; changing the size of a `dict`/`set` can raise `RuntimeError` | Build a comprehension or iterate over a copy `list(d.items())` |
| Late-binding closures in loops | Calling the functions from `[lambda: i for i in range(3)]` after construction returns `[2, 2, 2]` because all lambdas look up final `i` at call time! | Bind current value as default arg: `lambda i=i: i` |
| Using `x or default` when `0` is valid | `0 or 10` returns `10` because `0` is falsy! | Write `10 if x is None else x` |
| `match case BLUE:` captures into variable! | Bare name `case BLUE:` is a wildcard capture variable unless written with a dot (`Color.BLUE`)! | Always qualify enum/constant names (`case Status.OK:`) |

```python
# Classic late-binding loop closure trap
buggy_fns = [lambda: i for i in range(3)]
fixed_fns = [lambda i=i: i for i in range(3)]

print("Buggy:", [f() for f in buggy_fns])
print("Fixed:", [f() for f in fixed_fns])
# Output:
# Buggy: [2, 2, 2]
# Fixed: [0, 1, 2]
```

> [!WARNING]
> Changing the size of a dict or set while iterating can raise `RuntimeError` on a later iteration. Removing the current list element can silently skip its successor.

## Common mistakes

1. **Thinking `for ... else` runs when the loop breaks or fails**: `else` runs *only when the loop finishes naturally without executing `break`*. Think of it as `nobreak`.
2. **Checking `if count:` instead of `if count is not None:` when `0` or `""` is meaningful**: `0`, `0.0`, `""`, and `[]` are all falsy—a classic pagination or score bug when `page = 0`.
3. **Mutating a `list` while looping over it (`for x in nums: if bad(x): nums.remove(x)`)**: Shifts indices under the iterator and skips adjacent matches. Replace with `[x for x in nums if not bad(x)]` or slice assignment `nums[:] = [...]`.
4. **Calling `sum([x * x for x in big_range])` with inner square brackets**: Allocates an entire intermediate list in RAM just to discard it after summing; drop the brackets so Python streams via a generator expression `sum(x * x for x in big_range)`.
5. **Evaluating an expensive check before a cheap check in `and` / `or`**: Because Python short-circuits left-to-right, put fast/cheap checks (`is_valid_user and slow_db_lookup()`) on the left.

## Go deeper

Why are list comprehensions (`[x * 2 for x in seq]`) noticeably faster in CPython than appending inside a `for` loop (`out = []; for x in seq: out.append(x * 2)`)? Look at the bytecode (`dis.dis`):
- The manual loop looks up and calls `append` on each iteration. Specific bytecode instructions and optimizations vary by CPython release.
- Inside a list comprehension, CPython emits a specialized **`LIST_APPEND`** bytecode opcode directly inside the C evaluation loop—skipping Python-level `.append` attribute lookups and method-call frames completely! (Note: in Python 3.12, PEP 709 **inlined comprehensions** into the enclosing function frame, removing even the hidden function-call overhead that Python 3.0–3.11 comprehensions previously incurred!)

Also understand **structural pattern matching pitfalls**: in `match x:`, a bare identifier other than `_` (excluding the literal patterns `True`, `False` and `None`) (like `case OK:`) acts as a **capture pattern** (assigning `x` into a local variable named `OK`, matching anything—and failing compilation if unguarded and placed before later cases!). Use dotted names for named constants (`case HTTPStatus.OK:`).

## Interview questions

**Q:** When does the `else` block of a `for ... else` or `while ... else` loop execute?
It executes if and only if the loop completes normally without encountering a `break` statement (including when the iterable is empty or the `while` condition is initially false). If `break` runs, `else` is skipped.

**Q:** What happens if you modify a `dict` or `list` while iterating over it in a `for` loop?
Adding or deleting keys in a `dict` or `set` during iteration can raise `RuntimeError` on a subsequent step. Removing elements from a `list` during forward iteration skips the element right after each removal because the list shifts left while the internal index counter keeps incrementing. Build a new comprehension or iterate over a copy (`list(d)`).

**Q:** Why does `[lambda: i for i in range(3)]` create three functions that all return `2`?
Python closures capture variables by **name/cell reference** (late binding), not by value at the moment the lambda is defined. When the lambdas are eventually called after the loop finishes, `i` holds its final value `2`. Fix it by capturing `i` via a default argument (`lambda i=i: i`).

**Q:** What is the difference between `[f(x) for x in data]` and `(f(x) for x in data)`?
The first is a **list comprehension** that eagerly evaluates all items and stores the full list in `O(n)` memory. The second is a **generator expression** that computes values lazily one by one on demand in `O(1)` extra memory, enabling short-circuiting with `any()`, `all()`, or `next()`.

**Q:** Which values are falsy in Python, and how can a custom class control truthiness?
Falsy built-ins are `False`, `None`, numeric zeros (`0`, `0.0`, `0j`), and empty sequences/collections (`""`, `[]`, `()`, `{}`, `set()`, `range(0)`). A custom class controls truthiness by implementing `__bool__(self)` (checked first) or `__len__(self)` (`0` means falsy).

**Q:** What does `a and b` or `a or b` actually return in Python?
They short-circuit and return the **determining operand itself**, not strictly a `bool`. `a or b` returns `a` if `a` is truthy, else `b`. `a and b` returns `a` if `a` is falsy, else `b`.

## Practice

- Review name-binding and indentation rules in [Python Syntax & Indentation](/languages/python/basics/syntax-indentation).
- See how generator functions (`yield`) complement generator expressions in [Python Functional Features](/languages/python/functional/lambdas-decorators).
- Catch `dict`-mutation-during-iteration bugs in [Debug Drills](/debug) or test recall in [Arena](/arena).

## Key takeaways

- Replace manual `range(len(...))` loops with `enumerate()`, `zip(..., strict=True)`, and comprehensions.
- `for-else` runs `else` only when the loop terminates without `break`—great for search loops without boolean flags.
- Beware late-binding loop closures (`lambda i=i: ...`), falsy-zero guards (`is not None`), and mutating collections mid-iteration.
- Use generator expressions `(x for x in ...)` inside `sum()`, `any()`, and `all()` for `O(1)` memory and early short-circuiting.
