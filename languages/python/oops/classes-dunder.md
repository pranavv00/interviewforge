---
title: "Python OOPs & Dunder Methods"
description: "Build Python classes using dunder methods, @property, MRO inheritance, and __slots__ for memory efficiency."
importance: "⭐ Must Know"
emoji: "objects"
difficulty: intermediate
---

Python classes combine dynamic object attributes with **dunder** (double-underscore) **methods** like `__init__`, `__repr__`, `__eq__`, and `__len__` that hook directly into built-in operators and functions (`print()`, `==`, `len()`, `in`, indexing). Interviewers test Python OOP to see whether you understand `@property` over Java-style getters, `__eq__` vs `__hash__`, C3 Method Resolution Order (MRO), and `@dataclass`.

## In plain English

Think of dunder methods as standardized electrical sockets built into Python's core engine. Python's built-in functions (`len(obj)`, `a + b`, `obj[k]`, `print(obj)`) don't hardcode special rules for your custom `Playlist` or `Vector` class.

Instead, when you run `len(playlist)`, Python simply plugs into `playlist.__len__()`. When you write `a + b`, Python plugs into `a.__add__(b)`. Implementing those dunder sockets lets your own classes behave just like native lists, numbers, and dictionaries.

## How it works

### 1. Attribute lookup & `__dict__` vs `__slots__`

Every normal Python instance stores its fields inside a per-object dictionary (`self.__dict__`), while methods live on the class (`ClassName.__dict__`):

```text
  obj = Book("Clean Code", 464)
  obj.__dict__ ──> {"title": "Clean Code", "pages": 464}
  obj.__class__ ──> Book ──> methods (__init__, __repr__, __len__)
```

Instances can share dictionary key storage in CPython. Declaring `__slots__ = ("title", "pages")` can reduce memory by using descriptors for fixed slots, provided a base class does not already supply `__dict__`.

### 2. Essential dunder methods

| Dunder method | Triggered by | Purpose & rule |
| :--- | :--- | :--- |
| `__init__(self, ...)` | `MyClass(...)` | Initializes instance attributes; **must return `None`** (allocating happens earlier in `__new__`) |
| `__repr__(self)` | `repr(obj)`, REPL, containers `[obj]` | Unambiguous developer string (ideally valid Python like `Point(x=1, y=2)`) |
| `__str__(self)` | `str(obj)`, `print(obj)`, `f"{obj}"` | Friendly display string; **falls back to `__repr__`** if undefined |
| `__eq__(self, other)` | `a == b` | Value equality; return `NotImplemented` (not `False`) when `other` is an unrelated type! |
| `__hash__(self)` | `hash(obj)`, dict keys, sets | Required if custom `__eq__` objects go into a `set` or `dict` |
| `__len__(self)` | `len(obj)`, truthiness fallback | Returns non-negative `int` size |
| `__getitem__(self, key)` | `obj[k]`, slicing, `for x in obj` | Supports indexing/slicing |

> [!TIP]
> Implement `__repr__` *first* on every class you write. Because `print()` and `str()` automatically fall back to `__repr__`, writing a crisp `__repr__` gives you both clean debugging logs in lists (`[Point(1, 2)]`) and readable `print()` output!

## Worked example

Trace how Python's runtime resolves multiple inheritance **Method Resolution Order (MRO)** and attribute access (`obj.method()`):

```python
class A:
    def tag(self): return ["A"]

class B(A):
    def tag(self): return ["B"] + super().tag()

class C(A):
    def tag(self): return ["C"] + super().tag()

class D(B, C):
    def tag(self): return ["D"] + super().tag()

print(D().tag())  # ['D', 'B', 'C', 'A']
```

Python computes `D.__mro__` once at class creation using **C3 Linearization** (preserving local left-to-right precedence `B` before `C`, and keeping every child before shared ancestor `A`):

| Step | Active call | MRO chain `[D, B, C, A, object]` | What `super()` resolves next | Return accumulation |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `D().tag()` | Index `0` (`D`) | `super()` in `D` -> index `1` (**`B`**) | `["D"] + B.tag()` |
| 2 | `B.tag(self)` | Index `1` (`B`) | `super()` in `B` -> index `2` (**`C`**, *not* `A`!) | `["B"] + C.tag()` |
| 3 | `C.tag(self)` | Index `2` (`C`) | `super()` in `C` -> index `3` (**`A`**) | `["C"] + A.tag()` |
| 4 | `A.tag(self)` | Index `3` (`A`) | Base call (doesn't call `super()`) | `["A"]` |
| 5 | Unwind | - | - | `["D", "B", "C", "A"]` |

`super()` searches after the current class in the MRO. Here each override delegates once, so the shared ancestor runs once.

## Code

### 1. Clean Pythonic class with `@property`, `__repr__`, and `__eq__`

Use `@property` instead of `get_balance()`/`set_balance()` boilerplate so callers read `acc.balance` naturally while keeping invariant validation intact.

```python
class BankAccount:
    def __init__(self, owner: str, balance: float = 0.0) -> None:
        self.owner = owner
        self.balance = balance # Routes through @balance.setter validation!

    @property
    def balance(self) -> float:
        return self._balance

    @balance.setter
    def balance(self, value: float) -> None:
        if value < 0:
            raise ValueError("Balance cannot be negative")
        self._balance = float(value)

    def __repr__(self) -> str:
        return f"BankAccount(owner={self.owner!r}, balance={self._balance:.2f})"

    def __eq__(self, other: object) -> bool:
        if not isinstance(other, BankAccount):
            return NotImplemented
        return (self.owner, self._balance) == (other.owner, other._balance)

acc = BankAccount("Maya", 50)
print(acc)
print("Equal check:", acc == BankAccount("Maya", 50.0))
# Output:
# BankAccount(owner='Maya', balance=50.00)
# Equal check: True
```

Notice `self.balance = balance` inside `__init__` automatically triggers the `@balance.setter` check, preventing invalid negative initialization in one single place.

### 2. `@dataclass(frozen=True, slots=True)` vs hand-written boilerplate

For immutable value objects used as `dict` keys or `set` items, `@dataclass(frozen=True)` auto-generates `__init__`, `__repr__`, `__eq__`, and `__hash__` safely.

```python
from dataclasses import dataclass

@dataclass(frozen=True, slots=True)
class Point:
    x: int
    y: int

    def __add__(self, other: "Point") -> "Point":
        if not isinstance(other, Point):
            return NotImplemented
        return Point(self.x + other.x, self.y + other.y)

p1 = Point(2, 3)
p2 = Point(4, 1)
visited = {p1, p1 + p2}
print("Sum:", p1 + p2)
print("Set size:", len(visited))
# Output:
# Sum: Point(x=6, y=4)
# Set size: 2
```

`slots=True` (Python 3.10+) saves per-instance dictionary storage here. `frozen=True` blocks ordinary reassignment but is shallow. Hash safety depends on stable, hashable fields like these integers.

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| Mutable class attribute shared across instances | `class Team: members = []` shares **one** list across every `Team()` object! | Initialize `self.members = []` inside `__init__` (or `field(default_factory=list)` in `@dataclass`) |
| Defining `__eq__` without `__hash__` sets `__hash__ = None` | Instances without a matching hash implementation raise `TypeError: unhashable type` when put in a `set` or `dict`! | Implement matching `__hash__` on immutable fields (or use `@dataclass(frozen=True)`) |
| Expecting `__private` to enforce Java-style `private` | `__secret` is merely name-mangled to `_ClassName__secret` | Use single underscore `_internal` by convention |
| Returning `False` instead of `NotImplemented` in `__eq__` | Can prevent the other operand's equality method from being tried | Return `NotImplemented` on type mismatch |

```python
class BrokenTeam:
    members: list[str] = [] # TRAP: Shared class attribute on BrokenTeam, NOT per-instance!

t1, t2 = BrokenTeam(), BrokenTeam()
t1.members.append("Alice")
print("t2.members leaked:", t2.members)

class UnhashablePoint:
    def __init__(self, x): self.x = x
    def __eq__(self, other): return isinstance(other, UnhashablePoint) and self.x == other.x

try:
    s = {UnhashablePoint(1)} # __eq__ without __hash__ sets __hash__ = None!
except TypeError as err:
    print("Caught:", type(err).__name__)
# Output:
# t2.members leaked: ['Alice']
# Caught: TypeError
```

> [!WARNING]
> Putting a mutable list or dict directly as a **class attribute** (`class Cache: items = {}`) is one of Python's top OOP bugs—every instance shares that single dictionary unless shadowed in `__init__`!

## Common mistakes

1. **Declaring mutable attributes (`[]`, `{}`) at class scope instead of inside `__init__`**: Causes every instance of the class to share and corrupt the same list or dictionary.
2. **Defining `__eq__` without `__hash__` and putting instances in a `set`/`dict`**: Python disables hashing (`__hash__ = None`) automatically whenever you define `__eq__` to preserve the hash invariant (`a == b` implies `hash(a) == hash(b)`).
3. **Writing `get_x()` / `set_x()` methods instead of `@property`**: Forces callers into verbose Java-style access when Python lets you start with plain `self.x` and convert to `@property` later without breaking any callers!
4. **Forgetting `self` on instance methods or confusing `@classmethod` vs `@staticmethod`**: `@classmethod` receives `cls` (respects subclassing for alternate constructors like `User.from_json(...)`); `@staticmethod` receives neither `self` nor `cls` (just a namespaced utility function).
5. **Omitting `super().__init__()` in subclass `__init__`**: Unlike Java, Python does **not** call the parent constructor automatically—forgetting `super().__init__(...)` leaves parent attributes completely uninitialized.

## Go deeper

Look at the full **attribute lookup chain** (`obj.attr`) and **descriptors**—the hidden machinery behind methods, `@property`, `@classmethod`, and `@staticmethod`:

When Python evaluates `obj.x`, it does *not* simply check `obj.__dict__["x"]`. It walks a strict **data-descriptor priority order**:
1. Look up the first class attribute named `x` along the MRO. If it is a data descriptor with `__get__` and either `__set__` or `__delete__`, invoke it first. A `property` is an example.
2. **`obj.__dict__`** (instance attributes).
3. **Non-data descriptors** and class attributes on `type(obj)`'s MRO (objects defining only `__get__`—which is literally how regular **functions** bind `self` into bound methods, and how `@staticmethod`/`@classmethod` work!).
4. **`__getattr__(self, name)`** fallback if nothing matched (unlike `__getattribute__`, which intercepts *every* lookup from step 1!).

And what about **`__new__` vs `__init__`**? `__new__(cls, *args, **kwargs)` is a static method invoked *first* to allocate and return the new object instance (needed when subclassing immutable built-ins like `int`, `str`, or `tuple`, whose value must exist before `__init__` runs); if the result is an instance of `cls`, `__init__(self, ...)` receives that already-created `self` to populate attributes.

## Interview questions

**Q:** What is the difference between `__str__` and `__repr__`?
`__repr__` targets developers and debugging: it should be unambiguous (ideally valid Python to recreate the object) and is used by `repr()`, debuggers, and when printing items inside containers like `[obj]`. `__str__` targets end-user display via `str()` and `print()`, falling back to `__repr__` if `__str__` is omitted.

**Q:** Why does Python raise `TypeError: unhashable type` after you add `__eq__` to a class?
Python enforces the hash contract: if `a == b`, then `hash(a) == hash(b)` must hold. Because the inherited `object.__hash__` hashes memory address (`id`), defining custom value-based `__eq__` would break dictionaries and sets—so Python automatically sets `__hash__ = None` until you implement a matching `__hash__`.

**Q:** How does Python resolve multiple inheritance conflicts (`D(B, C)`)?
Python builds a deterministic linear search path (`Class.__mro__`) using **C3 linearization**, respecting left-to-right base order (`B` before `C`) and ensuring subclasses precede shared ancestors (`A`). `super()` searches the remaining MRO. Consistent delegation prevents duplicate calls in a diamond.

**Q:** What is the difference between `@classmethod` and `@staticmethod`?
A `@classmethod` receives the class (`cls`) as its first argument, making it ideal for factory constructors (`Date.from_string(...)`) that instantiate the actual subclass if inherited. A `@staticmethod` receives no implicit `self` or `cls` argument and behaves like a plain function grouped inside the class namespace.

**Q:** What does `__slots__` do, and what is the trade-off?
Declaring `__slots__ = ("x", "y")` can avoid a per-instance `__dict__` if no base provides one and stores attributes in fixed C slots, cutting memory usage substantially and speeding up attribute access. The trade-off is that instances cannot dynamically add arbitrary new attributes at runtime (and subclasses must also declare `__slots__`).

**Q:** Why is `@property` preferred over explicit `get_age()`/`set_age()` methods in Python?
`@property` lets a class expose clean public attribute syntax (`user.age`) initially and add validation, lazy computation, or read-only enforcement later without breaking any caller code.

## Practice

- Review reference sharing and class vs instance scope in [Python Syntax & Indentation](/languages/python/basics/syntax-indentation).
- See how decorators like `@property` and `@dataclass` work under the hood in [Python Functional Features](/languages/python/functional/lambdas-decorators).
- Catch mutable class-attribute and `__hash__` bugs in [Debug Drills](/debug) or test recall in [Arena](/arena).

## Key takeaways

- Dunder methods (`__repr__`, `__eq__`, `__len__`, `__getitem__`) let custom objects integrate natively with Python's operators and built-ins.
- Always implement `__repr__`; return `NotImplemented` in `__eq__` on mismatched types; implement `__hash__` (or use `@dataclass(frozen=True)`) if instances belong in sets/dicts.
- Never place mutable containers (`[]`, `{}`) as class attributes—initialize per-instance state inside `__init__`, and always call `super().__init__()` when subclassing.
- Use `@property` for validated/computed attributes, `__slots__` when memory footprint matters, and C3 MRO `super()` for clean cooperative inheritance.
