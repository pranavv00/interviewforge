---
title: "Python Data Structures"
description: "How Python lists, dicts, tuples, and sets work under the hood, their Big-O trade-offs, and shallow-copy traps."
importance: "⭐ Must Know"
emoji: "📊"
difficulty: beginner
---

Python gives you four workhorse built-in containers: **`list`**, **`tuple`**, **`dict`**, and **`set`**. Almost every coding interview solution relies on combining them—and interviewers test whether you actually know their memory model, Big-O costs (`x in list` vs `x in set`), insertion-order rules, and shallow-copy mutation traps.

## In plain English

Think of Python's four collections as four everyday organizers:

- A **`list`** is a numbered row of adjustable folders (`[10, 20, 30]`): you can add, remove, or swap items anywhere, and jump straight to folder `#5`.
- A **`tuple`** is a sealed, laminated index card (`(40.71, -74.00)`): fixed length and immutable structure, signaling "this record stays together and won't shift."
- A **`dict`** is a fast tabbed address book (`{"ada": 99}`): look up any label in one hop instead of flipping page by page.
- A **`set`** is a bouncer's clipboard of unique badges (`{"py", "sql"}`): instant "are you on the list?" checks with zero duplicates.

## How it works

### 1. Memory layout in CPython

Even though a Python `list` acts like a dynamic array, it does **not** pack raw numbers side by side like C's `int[]`. A `list` (and `tuple`) stores a contiguous array of **object pointers (`PyObject*`)** pointing to objects scattered on the heap—which is why a single Python list can hold `[42, "hi", [1, 2]]`.

```text
  list (PyListObject: contiguous C array of object pointers)
  +-----+-----+-----+
  | ptr | ptr | ptr |   ──>   42, "hi", [1, 2]
  +-----+-----+-----+

  dict (Compact Hash Table, Python 3.7+)
  Indices (sparse hash slots)   Entries (dense, insertion-ordered)
  [ -1 |  1 | -1 |  0 ]  ──>    [0] ("ada", 99), [1] ("bob", 85)
```

### 2. Core Big-O comparison

| Structure | Ordered? | Mutable? | Lookup (`in` / `[k]`) | Append / Insert end | Front / Middle insert or pop |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`list`** | Insertion | Yes | `O(1)` by index; `O(n)` for `x in list` | `O(1)` amortized | `O(n)` (`pop(0)` shifts all items!) |
| **`tuple`** | Insertion | **No** | `O(1)` by index; `O(n)` for `x in tuple` | N/A | N/A |
| **`dict`** | Insertion (3.7+) | Yes | `O(1)` average key lookup | `O(1)` average (`d[k] = v`) | `O(1)` average (`del d[k]` / `pop(k)`) |
| **`set`** | **Unordered** | Yes | `O(1)` average (`x in set`) | `O(1)` average (`add`) | `O(1)` average (`remove` / `discard`) |

> [!TIP]
> Need a FIFO queue with fast `pop(0)`? Never use `list.pop(0)` (`O(n)` shift)! Import `from collections import deque` and use `deque.popleft()` in true `O(1)` time.

## Worked example

Trace what CPython's runtime actually allocates and mutates during **aliasing** and **shallow copying**:

```python
original = [[1, 2], [3, 4]]
alias = original
shallow = original.copy()
shallow[0].append(99)
shallow.append([5, 6])

print(original, shallow)  # Only shallow has the third sublist
```

| Step | Code | `original` object | `shallow` object | Inner `[1, 2]` object | Why |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `original = [[1, 2], [3, 4]]` | `@L1: [@A, @B]` | - | `@A: [1, 2]` | Outer list holds pointers to `@A` and `@B` |
| 2 | `alias = original` | `@L1` | - | `@A: [1, 2]` | `alias` points to **same** `@L1` |
| 3 | `shallow = original.copy()` | `@L1: [@A, @B]` | `@L2: [@A, @B]` | `@A: [1, 2]` | New outer list `@L2`, **same inner pointers** `@A, @B`! |
| 4 | `shallow[0].append(99)` | `[[1, 2, 99], [3, 4]]` | `[[1, 2, 99], [3, 4]]` | `@A: [1, 2, 99]` | Mutated shared `@A`, so **both** `original` and `shallow` see `99`! |
| 5 | `shallow.append([5, 6])` | `[[1, 2, 99], [3, 4]]` | `[[1, 2, 99], [3, 4], [5, 6]]` | `@A: [1, 2, 99]` | Modified `@L2` outer list only; `original` (`@L1`) unchanged |

Whenever you clone nested mutable objects (`list[list]`, `dict[str, list]`), use `copy.deepcopy(original)`—not `.copy()` or `[:]`!

## Code

### 1. Safe `dict` operations (`get`, `setdefault`, `|`) and `set` deduplication

Clean dict lookups and set math solve most interview hash-map problems concisely.

```python
counts: dict[str, int] = {}
for word in ["go", "py", "go", "sql"]:
    counts[word] = counts.get(word, 0) + 1

# Grouping with setdefault (or collections.defaultdict(list))
groups: dict[str, list[int]] = {}
for k, v in [("even", 2), ("odd", 1), ("even", 4)]:
    groups.setdefault(k, []).append(v)

# Dict merge operator (Python 3.9+): right side wins on key conflict
merged = {"timeout": 10, "retries": 2} | {"retries": 5, "tls": True}

print("Counts:", counts)
print("Groups:", groups)
print("Merged:", merged)

# Order-preserving deduplication via dict.fromkeys (Python 3.7+)
raw = [3, 1, 3, 2, 1]
print("Deduped ordered:", list(dict.fromkeys(raw)))
# Output:
# Counts: {'go': 2, 'py': 1, 'sql': 1}
# Groups: {'even': [2, 4], 'odd': [1]}
# Merged: {'timeout': 10, 'retries': 5, 'tls': True}
# Deduped ordered: [3, 1, 2]
```

Using `list(dict.fromkeys(raw))` deduplicates hashable items in expected `O(n)` time while preserving first-seen order—unlike `list(set(raw))`, which scrambles order arbitrarily.

### 2. Tuples, unpacking, and `set` algebraic operations

Watch single-element tuple trailing commas and clean `set` operators (`&`, `|`, `-`).

```python
not_a_tuple = (42)     # Just int 42!
real_tuple = (42,)     # Trailing comma makes it a 1-item tuple

head, *middle, tail = [10, 20, 30, 40]
print("Types:", type(not_a_tuple).__name__, type(real_tuple).__name__)
print(f"{head=}, {middle=}, {tail=}")

backend = {"python", "sql", "go"}
data = {"python", "sql", "spark"}
print("Both:", sorted(backend & data))
print("Only backend:", sorted(backend - data))
# Output:
# Types: int tuple
# head=10, middle=[20, 30], tail=40
# Both: ['python', 'sql']
# Only backend: ['go']
```

Notice `set()` creates an empty set—writing `{}` creates an empty **`dict`**, not an empty set!

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| `{}` creates a `dict`, not a `set` | `{}.add(1)` raises `AttributeError: 'dict' object has no attribute 'add'` | Always write `set()` for an empty set |
| `(42)` is an `int`, not a `tuple` | Missing trailing comma `(42,)` causes `TypeError` when unpacking or concatenating | Include trailing comma: `(42,)` |
| Unhashable elements in `set` or `dict` keys | `{[1, 2]}` or `{([1], 2)}` raises `TypeError: unhashable type: 'list'` | Convert inner lists to tuples recursively |
| `set.remove(x)` vs `set.discard(x)` | `remove` raises `KeyError` if `x` is missing; `discard` silently succeeds | Use `discard(x)` when absence isn't an error |

```python
# Tuple containing a mutable list: tuple is immutable, inner list is NOT!
t = ([1, 2], "tag")
t[0].append(3)  # Works! Tuple still points to the same list object
print("Mutated inner list inside tuple:", t)

try:
    s = {t}  # Fails: tuple is only hashable if ALL its elements are hashable!
except TypeError as err:
    print("Hash check failed:", type(err).__name__)
# Output:
# Mutated inner list inside tuple: ([1, 2, 3], 'tag')
# Hash check failed: TypeError
```

> [!WARNING]
> Calling `groups.setdefault(k, []).append(v)` creates a brand-new `[]` object on **every single call** even when `k` is already in `groups`, throwing away the unused list immediately. Inside tight loops, prefer `collections.defaultdict(list)` or `if k not in groups: groups[k] = []`.

## Common mistakes

1. **Checking `if x in my_list:` inside a loop**: Linearly scans `my_list` (`O(n)` per check), turning an `O(n)` algorithm into `O(n^2)`. Convert `my_list` to a `set` first (`seen = set(my_list)`) for `O(1)` average checks.
2. **Using `list.pop(0)` or `list.insert(0, x)` for queues**: Shifts every remaining pointer in C memory (`O(n)`). Switch to `collections.deque` (`popleft`, `appendleft`).
3. **Writing `alias = original` or `original.copy()` on nested lists/dicts**: Both create aliases or shallow copies; mutating nested dicts/lists corrupts `original`. Use `copy.deepcopy(original)`.
4. **Assuming `tuple` makes nested contents immutable or hashable**: A tuple only freezes *which objects its slots point to*, not the objects themselves.
5. **Assuming `set` preserves insertion order like `dict` does**: While `dict` guarantees insertion order in Python 3.7+, `set` does **not**—set iteration order still depends on hash table slot probing and resizing.

## Go deeper

Older CPython combined dictionaries used sparse hash tables with space for a full entry in each slot, even when empty.

CPython 3.6 introduced compact dictionaries. Python 3.7 guaranteed insertion order at the language level. A typical combined dictionary uses two arrays.
1. A compact **`dk_indices`** integer array (1, 2, 4, or 8 bytes per slot depending on table size) mapping hash probes to indices.
2. A dense **`dk_entries`** array storing `(hash, key, value)` entries packed tightly in **insertion order**.

The compact layout saves space and lets iteration scan the entries, skipping holes left by deletions. Two `OrderedDict` instances compare by order as well as contents. Comparisons with an ordinary `dict` ignore order. `OrderedDict.move_to_end()` supports efficient LRU updates.

For repeated single appends, CPython grows large lists by roughly one eighth of their size plus a small constant, rounding capacity for alignment. This gives `O(1)` amortized append. Bulk extensions can use a different growth rule.

## Interview questions

**Q:** Why is checking `x in my_set` `O(1)` on average while `x in my_list` is `O(n)`?
A `list` stores elements sequentially without hashing, so membership testing compares `x` against every item from index `0` onward (`O(n)`). A `set` hashes `x` and probes directly into its hash table slot in `O(1)` average time.

**Q:** Why does `dict` preserve insertion order in Python 3.7+, while `set` does not?
CPython redesigned `dict` around a compact two-array layout: a dense `entries` array appended sequentially in insertion order, indexed by a sparse integer `indices` hash table. `set` still uses a single sparse open-addressed hash table, so its iteration order depends on hash collisions and resizes.

**Q:** What happens when you use `.copy()` or slicing `a[:]` on `[[1, 2], [3, 4]]`?
Both create a **shallow copy**: a new outer list holding references to the *exact same* inner lists. Appending to `copied[0]` mutates `original[0]` too. You need `copy.deepcopy` for independent nested copies.

**Q:** Can a `tuple` ever fail to be usable as a `dict` key or `set` element?
Yes. A tuple is hashable only if **every** element inside it is recursively hashable. A tuple containing a `list`, `dict`, or `set` (like `([1, 2], 3)`) raises `TypeError: unhashable type` when hashed.

**Q:** What is the difference between `dict.get(k)` and `dict[k]`, and between `set.remove(x)` and `set.discard(x)`?
`dict[k]` raises `KeyError` if `k` is missing; `dict.get(k, default)` returns `default` (`None` if omitted). Similarly, `set.remove(x)` raises `KeyError` when `x` is absent, while `set.discard(x)` succeeds silently without raising an error.

**Q:** Why does `list.pop()` run in `O(1)` amortized time while `list.pop(0)` takes `O(n)`?
`list.pop()` removes from the tail of the C pointer array (only decrementing length and occasionally shrinking). `list.pop(0)` removes slot `0`, forcing CPython to shift all `n - 1` remaining pointers one slot left. Use `collections.deque.popleft()` for `O(1)` front removal.

## Practice

- Apply hash maps and sets in [HashMaps & Dictionaries](/dsa/hashing/hashmap) and [Sets & Uniqueness](/dsa/hashing/set-usage).
- Explore `deque`, `Counter`, and `defaultdict` in [Python Standard Library Favorites](/languages/python/libraries/standard-library).
- Spot quadratic `pop(0)` and dict-mutation bugs in [Debug Drills](/debug).

## Key takeaways

- `list` is an over-allocated C pointer array (`O(1)` indexing and amortized `O(1)` end append/pop, `O(n)` front/middle edits and `in` membership).
- `dict` (3.7+) and `set` use open-addressed hash tables (`O(1)` average lookup); `dict` preserves insertion order while `set` does not.
- Use `set()` for empty sets (`{}` is an empty `dict`), `(x,)` with trailing comma for 1-tuples, and `copy.deepcopy` for nested structures.
- Replace `list.pop(0)` with `collections.deque.popleft()` and `list` membership checks inside loops with `set` lookups.
