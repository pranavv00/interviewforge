---
title: "Python Syntax & Indentation"
description: "How Python scopes blocks by indentation, binds names to objects, and structures readable code following PEP 8."
importance: "⭐ Must Know"
emoji: "🐍"
difficulty: beginner
---

Python replaces curly braces `{}` and semicolons with meaningful **whitespace indentation** and uses dynamic **name-to-object binding** instead of fixed-type variable boxes. Interviewers test these basics right away because misunderstanding indentation scoping, name binding, or `UnboundLocalError` breaks even simple whiteboard functions.

## In plain English

In languages like Java or C++, variables are labeled boxes storing values (`int x = 10;`), and `{ ... }` curly braces mark where a block starts and ends. Python flips both habits:

- **Blocks are visual outlines**: Just like bulleted indentation in a clean outline (`4 spaces` per level), everything indented to the same column belongs together—no `{}` noise needed, and you can never misread a dangling `else`.
- **Variables are sticky tags, not boxes**: Writing `x = [1, 2]` sticks the tag `"x"` onto a list object sitting in memory. Writing `y = x` sticks a *second* tag `"y"` onto that **same** list—it does not copy the list into a new box.

## How it works

### 1. How CPython tokenizes indentation

Before executing a single line, Python's lexer tracks an internal **indentation stack** starting at column `0`. Whenever a line indents deeper (e.g., `0 -> 4` spaces after `def` or `if:`), the lexer emits an invisible **`INDENT`** token; when indentation steps back out (`4 -> 0`), it emits a **`DEDENT`** token. Ambiguous mixtures of tabs and spaces raise `TabError` at parse time. Four spaces per level is a style convention.

```text
  def check(x):             # Stack: [0]
      if x > 0:             # 4 spaces -> emit INDENT, Stack: [0, 4]
          return "pos"      # 8 spaces -> emit INDENT, Stack: [0, 4, 8]
      return "non-pos"      # 4 spaces -> emit DEDENT, Stack: [0, 4]
  print(check(5))           # 0 spaces -> emit DEDENT, Stack: [0]
```

### 2. Names, objects, and dynamic typing

Python is **dynamically typed** (types live on runtime objects, not on variable names) and **strongly typed** (it refuses silent mismatches like `"5" + 2`, raising `TypeError`). In CPython, every value—integers, strings, functions, modules—is a heap `PyObject` carrying a type pointer, a reference count, and its payload.

### 3. PEP 8 conventions interviewers expect

| Item | PEP 8 convention | Example |
| :--- | :--- | :--- |
| Indentation | 4 spaces per level (never tabs) | `    return total` |
| Variables & functions | `snake_case` | `user_count`, `find_peak()` |
| Classes | `PascalCase` | `RateLimiter` |
| Constants | `UPPER_SNAKE_CASE` | `MAX_RETRIES = 3` |
| Line length | 79 chars (or 88–100 in modern teams) | Wrap inside `(...)` |

> [!TIP]
> Wrap multi-line expressions inside parentheses `(...)`, brackets `[...]`, or braces `{...}` instead of trailing backslashes `\`: Python ignores indentation inside open delimiters cleanly and avoids fragile whitespace bugs after `\`.

## Worked example

Trace what CPython actually binds in memory—and why `UnboundLocalError` surprises engineers—when running two short snippets:

```python
a = [1, 2]
b = a
b.append(3)
a = [99]

print(a, b)  # [99] [1, 2, 3]
```

| Step | Statement | Name table (`locals`) | Heap objects (symbolic ID / number of names shown) | Observable state |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `a = [1, 2]` | `a -> @obj1` | `@obj1: [1, 2]` (`names=1`) | - |
| 2 | `b = a` | `a -> @obj1`, `b -> @obj1` | `@obj1: [1, 2]` (`names=2`) | `a is b` is `True` |
| 3 | `b.append(3)` | `a -> @obj1`, `b -> @obj1` | `@obj1: [1, 2, 3]` (`names=2`) | `a` is now `[1, 2, 3]`! |
| 4 | `a = [99]` | `a -> @obj2`, `b -> @obj1` | `@obj1: [1, 2, 3]` (`names=1`), `@obj2: [99]` (`names=1`) | `a=[99]`, `b=[1, 2, 3]` |

Notice the crucial rule: **mutating** `@obj1` (`b.append(3)`) changes what `a` sees because both tags point to `@obj1`. **Reassigning** `a = [99]` moves only tag `a` to a brand-new object `@obj2` without touching `b`!

## Code

### 1. Name binding, `is` vs `==`, and type hints

Even though Python checks types at runtime, PEP 484 type annotations make interview code cleaner and self-documenting.

```python
def normalize_tags(tags: list[str]) -> list[str]:
    cleaned: list[str] = []
    for tag in tags:
        stripped = tag.strip().lower()
        if stripped:
            cleaned.append(stripped)
    return cleaned

raw = ["  Python ", "", " SQL"]
result = normalize_tags(raw)
print("Cleaned:", result)
print("Value equal:", result == ["python", "sql"])
print("Same object:", result is ["python", "sql"])
# Output:
# Cleaned: ['python', 'sql']
# Value equal: True
# Same object: False
```

Type hints (`tags: list[str] -> list[str]`) do not reject wrong types at runtime by default; tools like `mypy` or `pyright` check them statically before execution.

### 2. Guarding module execution with `if __name__ == "__main__":`

When another file imports your module, Python executes all top-level code in that file—unless test/demo code sits inside the `__main__` guard.

```python
def greet(name: str) -> str:
    if not name:
        return "Hello, Anonymous!"
    return f"Hello, {name}!"

if __name__ == "__main__":
    print(greet("Developer"))
    print(greet(""))
# Output:
# Hello, Developer!
# Hello, Anonymous!
```

When run directly (`python script.py`), `__name__` is `"__main__"`. When imported (`import script`), `__name__` is `"script"`, preventing demo code from executing on import.

## Gotchas

| Gotcha | What happens | Fix |
| :--- | :--- | :--- |
| `UnboundLocalError` on `count += 1` | Assigning to `count` anywhere in a function marks `count` as local across the *entire* function body—even on lines before the assignment! | Pass `count` in and return it, or declare `nonlocal`/`global` if truly needed |
| Using `is` to compare ints/strings | CPython caches small ints (`-5..256`) and interns some strings, making `a is b` pass in small tests and potentially fail at `257`! | Use `==` for values; reserve `is` strictly for `None`, `True`, `False`, or object identity |
| Ambiguous mixed indentation | Raises `TabError: inconsistent use of tabs and spaces in indentation` | Configure editor to insert 4 spaces |
| Expecting `x = y = []` to make two lists | Chained assignment binds both `x` and `y` to the **single** same list object! | Write `x, y = [], []` |

```python
total = 10

def buggy_increment():
    # Python compiles 'total' as local because of 'total += 1' below,
    # so reading 'total' here fails BEFORE line 2 runs!
    total += 1
    return total

try:
    buggy_increment()
except UnboundLocalError as err:
    print("Caught:", err)
# Output:
# Caught: cannot access local variable 'total' where it is not associated with a value
```

> [!WARNING]
> Python decides variable scope **at compile time** for the whole function, not line by line! A single `x = ...` anywhere at the bottom of a function makes `x` local from line 1 onward.

## Common mistakes

1. **Comparing values with `is` instead of `==`**: Relying on `x is 100` works by accident due to CPython's `-5..256` integer cache, but may fail for `1000`. Always use `==` for numbers and strings, and `is None` for `None`.
2. **Chained initialization of mutable objects (`grid = [[]] * 3`)**: Multiplies references to the **same** inner list three times, so `grid[0].append(1)` mutates all three rows! Use `grid = [[] for _ in range(3)]`.
3. **Writing `print x` without parentheses or forgetting colons**: Python requires `:` after `def`, `class`, `if`, `elif`, `else`, `for`, `while`, `try`, `except`, and `with`, and `print()` is a function.
4. **Shadowing built-ins (`list = [1, 2]`, `id = 5`, `str = "hi"`)**: Overwrites Python's built-in names in your scope, breaking subsequent calls like `list(range(3))` with `TypeError: 'list' object is not callable`.
5. **Overusing `global` instead of parameters and return values**: Mutating module-level globals makes functions non-reentrant and painful to test; pass state explicitly.

## Go deeper

CPython compiles `app.py` to bytecode before executing it. Imported modules can have bytecode cached in `__pycache__`. Running the main script directly normally does not cache that script. During compilation, an assignment in a function makes that name local unless declared `global` or `nonlocal`. Reading the uninitialized local raises `UnboundLocalError` instead of searching the globals.

One more subtle CPython optimization tricks candidates: **peephole constant folding** inside a single line or module means `a = 1000; b = 1000` inside the same compiled code block can sometimes share the same `co_consts` tuple slot (`a is b` evaluates `True` in a script while `False` line-by-line in the REPL!). Never let `is` leak into value comparisons.

## Interview questions

**Q:** Why does Python use indentation instead of curly braces for code blocks?
Indentation forces visual structure and actual execution scope to stay synchronized, eliminating "dangling else" mismatches and reducing boilerplate punctuation. CPython's tokenizer converts indentation changes into `INDENT` and `DEDENT` tokens during parsing.

**Q:** What is the difference between `==` and `is` in Python?
`==` checks **value equality** by invoking `__eq__()`. `is` checks **object identity** (`id(a) == id(b)`—whether two names point to the exact same object in memory). Always use `is` only for singletons like `None` (`if x is None:`) and `==` for values.

**Q:** What happens when you run `grid = [[0] * 3] * 3` and set `grid[0][1] = 9`?
All three rows show `[0, 9, 0]`, because `* 3` on a list duplicates three references to the **exact same** inner list object rather than copying it. Always create nested lists with a comprehension: `[[0] * 3 for _ in range(3)]`.

**Q:** Why does `x = 10` at the module level combined with `print(x); x = 20` inside a function raise `UnboundLocalError`?
Python determines variable scopes at compile time across the entire function body. Because `x = 20` assigns to `x` inside the function, `x` is compiled as a local variable for the whole function, so `print(x)` attempts to read an unassigned local slot instead of the global `x`.

**Q:** Is Python dynamically typed or weakly typed?
Python is **dynamically typed** and **strongly typed**. Variable names do not have fixed types (names can be rebound to any object at runtime), yet objects retain strict types and operations like `"3" + 4` raise `TypeError` rather than silently coercing.

**Q:** What is the purpose of `if __name__ == "__main__":`?
When a Python file runs directly, its module `__name__` is set to `"__main__"`. When imported by another module, `__name__` is the module's import name, such as `pkg.script`. Guarding scripts or tests inside `if __name__ == "__main__":` ensures importing helper functions does not accidentally execute CLI or test code.

## Practice

- Continue to branching and loops in [Python Control Flow](/languages/python/control-flow/conditionals-loops).
- Learn why `list` vs `tuple` behaves differently under binding in [Python Data Structures](/languages/python/data-structures/lists-dicts).
- Catch aliasing and scope bugs in [Debug Drills](/debug) or test recall in [Arena](/arena).

## Key takeaways

- Python defines blocks via consistent indentation (`INDENT`/`DEDENT` tokens). PEP 8 recommends four spaces.
- Variables are names bound to heap objects: mutation affects every alias pointing to that object, while assignment rebinds only the assigned name.
- Use `==` for value equality and `is` only for `None` or identity checks; never rely on small-int or string interning.
- Python determines local vs global scope at compile time across each entire function (`UnboundLocalError`), and nested mutable structures should always be built via comprehensions (`[[] for _ in range(n)]`).
