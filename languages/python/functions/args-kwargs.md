---
title: "Python Functions: *args and **kwargs"
description: "Understand *args and **kwargs packing, positional/keyword parameter order, LEGB scoping, and mutable default traps."
difficulty: intermediate
---

Python functions are first-class objects whose flexible signatures (`*args`, `**kwargs`, positional-only `/`, keyword-only `*`) power decorators, wrapper APIs, and subclass forwarding. Interviewers use Python function questions to catch two notorious pitfalls right away: **mutable default arguments** and **LEGB scope resolution**.

## In plain English

Think of a function call like packing a suitcase for a trip:

- **Fixed parameters** (`user_id`, `role`) are required labeled slots at the top of the bag.
- **`*args`** is an extra zippered pouch that gathers any spare unnamed items (`1, 2, 3`) handed in positionally into an immutable **tuple** `(1, 2, 3)`.
- **`**kwargs`** is a labeled pocket that collects any extra named items (`timeout=5, retries=2`) into a **dictionary** `{"timeout": 5, "retries": 2}`.

And when *calling* a function, putting `*` or `**` in front of an existing list or dict **unpacks** the suitcase back into individual positional or keyword arguments.

## How it works

### 1. Complete Python parameter order

Python enforces a strict left-to-right parameter order in `def`:

```text
def func(pos_only, /, standard, *args, kw_only=default, **kwargs):
         ▲             ▲          ▲      ▲                ▲
   Positional-only   Either   Extra pos Extra MUST      Extra keywords
    (Python 3.8+)             -> tuple  be keyword      -> dict
```

- Everything before `/` must be passed positionally (lets library authors rename parameters safely without breaking callers).
- Everything after `*args`—or after a bare `*` separator—is **keyword-only**, forcing callers to spell out flags (`timeout=5`) for clarity.

### 2. Argument passing & LEGB variable lookup

Python passes arguments by **object reference** (often called *pass-by-assignment*): the parameter name inside the function binds to the caller's object, so mutating a passed `list` or `dict` affects the caller, while reassigning the parameter name only rebinds the local name.

LEGB describes the usual scope order. A name classified as local does not fall back to an outer scope if unbound.
1. **L**ocal (inside current function)
2. **E**nclosing (outer functions for closures; modified with `nonlocal`)
3. **G**lobal (module level; modified with `global`)
4. **B**uilt-in (`len`, `print`, `ValueError`, etc.)

> [!WARNING]
> **Default arguments evaluate ONCE when `def` runs—not on every call!** If you write `def add_item(x, bucket=[]):`, Python creates one list inside `add_item.__defaults__` when the definition executes and shares that exact list across every future call that omits `bucket`.

## Worked example

Trace what CPython stores inside the function object `buggy_collect.__defaults__` when a function uses a mutable default vs the safe `None` sentinel:

```python
def buggy_collect(x, bucket=[]):
    bucket.append(x)
    return bucket

print(buggy_collect(1))      # [1]
print(buggy_collect(2))      # [1, 2]
print(buggy_collect(3, []))  # [3]
```

| Execution step | Event | `buggy_collect.__defaults__` | Return value |
| :--- | :--- | :--- | :--- |
| 1 | `def buggy_collect(...)` runs | Creates **one** list `@0xA0` -> `([],)` | Function object created |
| 2 | `buggy_collect(1)` | Parameter `bucket` binds to `@0xA0`; appends `1` | `[1]` (`@0xA0` now `[1]`) |
| 3 | `buggy_collect(2)` | Parameter `bucket` binds to **same** `@0xA0`; appends `2` | **`[1, 2]`** (leaked state!) |
| 4 | `buggy_collect(3, [])` | Caller passes fresh list `@0xB0`; `@0xA0` untouched | `[3]` (`@0xA0` still `[1, 2]`) |

Using `def safe_collect(x, bucket=None):` stores immutable `None` in `__defaults__`, and `if bucket is None: bucket = []` allocates a fresh list per call at runtime.

## Code

### 1. Packing, unpacking, and keyword-only flags

Combine `*args`, `**kwargs`, and `*` keyword-only separators to build clean, mistake-proof APIs.

```python
def send_request(endpoint: str, *args: str, timeout: int = 10, **headers: str) -> dict:
    # args is a tuple of extra positional segments; headers is a dict of extra kwargs
    return {
        "path": "/".join((endpoint, *args)),
        "timeout": timeout,
        "headers": headers,
    }

# Packing positional & keyword extras
r1 = send_request("/api", "v1", "users", timeout=30, Authorization="Bearer xyz")
print(r1)

# Unpacking a list with * and a dict with ** at the call site
segments = ["v2", "orders"]
extra_headers = {"X-Trace": "abc"}
r2 = send_request("/api", *segments, **extra_headers)
print(r2)
# Output:
# {'path': '/api/v1/users', 'timeout': 30, 'headers': {'Authorization': 'Bearer xyz'}}
# {'path': '/api/v2/orders', 'timeout': 10, 'headers': {'X-Trace': 'abc'}}
```

Because `timeout` follows `*args`, passing `30` positionally would put it in `args` and break the string join. Use `timeout=30`.

### 2. Fixing mutable defaults & forwarding via `super()`

Always initialize optional mutable defaults inside the body, and forward unknown args cleanly in wrapper/subclass hierarchies.

```python
def extract_high_ids(events: list[dict], bucket: list[int] | None = None) -> list[int]:
    if bucket is None:
        bucket = []
    for ev in events:
        if ev.get("severity") == "high":
            bucket.append(ev["id"])
    return bucket

print("Batch 1:", extract_high_ids([{"id": 1, "severity": "high"}]))
print("Batch 2:", extract_high_ids([{"id": 2, "severity": "low"}]))

class BaseClient:
    def __init__(self, host: str, port: int = 443) -> None:
        self.address = f"{host}:{port}"

class RetryClient(BaseClient):
    def __init__(self, *args, retries: int = 3, **kwargs) -> None:
        super().__init__(*args, **kwargs)
        self.retries = retries

client = RetryClient("api.example.com", port=8443, retries=5)
print(f"{client.address} (retries={client.retries})")
# Output:
# Batch 1: [1]
# Batch 2: []
# api.example.com:8443 (retries=5)
```

Notice how `RetryClient` adds `retries` without duplicating `host` and `port` signatures from `BaseClient`.

## Gotchas

| Gotcha | What happens | Fix |
| :--- | :--- | :--- |
| Mutable default `def f(x={}):` or `now=datetime.now()` | Evaluates once at function definition—shared dict across calls, or frozen timestamp from server boot! | Default to `None` and initialize inside body |
| Unpacking dict with non-string keys via `**d` | `func(**{1: "a"})` raises `TypeError: keywords must be strings` | Ensure all unpacked keys are strings |
| Duplicate keyword via `**kwargs` | `func(a=1, **{"a": 2})` raises `TypeError: got multiple values for keyword argument 'a'` | Pop or exclude explicit keys before unpacking |
| Overwriting a closure outer variable without `nonlocal` | `x += 1` inside nested function raises `UnboundLocalError` | Declare `nonlocal x` inside inner function |

```python
def make_counter():
    count = 0
    def step():
        nonlocal count # Without this, count += 1 raises UnboundLocalError!
        count += 1
        return count
    return step

inc = make_counter()
print(inc(), inc(), inc())
# Output:
# 1 2 3
```

> [!TIP]
> Watch out for `def log(msg, ts=datetime.now()):`! Even though `datetime.now()` isn't mutated, it evaluates **once when `def log` executes**—meaning every log line hours later prints the server's startup timestamp!

## Common mistakes

1. **Using `[]`, `{}`, or `set()` as default parameter values**: Shares one mutable container across unrelated calls (`func.__defaults__`). Always use `= None` and initialize inside the function.
2. **Putting `**kwargs` before `*args` or standard arguments after `*args`**: Violates Python's signature order (`SyntaxError`), or accidentally turns later parameters into keyword-only arguments without realizing it.
3. **Thinking `*args` and `**kwargs` names are special keywords**: Only the `*` and `**` operators matter (`*values`, `**options` work identically); `args` and `kwargs` are purely PEP 8 naming conventions.
4. **Assuming `**kwargs` copies the caller's dict deeply if you mutate values**: `kwargs` is a new `dict` holding references to the caller's value objects—mutating a nested list inside `kwargs["items"]` still mutates the caller's list.
5. **Accepting blind `*args, **kwargs` everywhere in public APIs**: Hides valid parameter names from IDE autocomplete, type checkers, and callers—reserve `*args, **kwargs` for decorators, proxies, and subclass forwarding, and use explicit signatures elsewhere.

## Go deeper

What actually happens inside CPython when a function captures an enclosing variable (`nonlocal`) vs passes `*args`/`**kwargs`?
- **Closures & `Cell` objects**: When `make_counter` defines `count` and an inner function `step` references it, CPython does *not* store `count` as a plain local slot. Instead, `count` lives inside a heap **`cell` object** (`inc.__closure__[0]` after `inc = make_counter()`), shared between `make_counter` and `step` so `count` survives long after `make_counter` returns!
- **Forwarding signature metadata (`functools.wraps`)**: When writing a generic wrapper `def wrapper(*args, **kwargs):`, tools like `inspect.signature(decorated_fn)` only see `(*args, **kwargs)` unless you attach `@functools.wraps(fn)`—which sets `wrapper.__wrapped__ = fn` so debuggers, FastAPI/Click frameworks, and `help()` still inspect the original function's true parameters.
- **Unpacking arbitrary iterables in assignments**: The same `*` star operator works in sequence unpacking (`first, *middle, last = [10, 20, 30, 40]`), cleanly extracting head/tail without slicing—and notice `middle` is always a `list`, whereas `*args` in a signature is always a `tuple`.

## Interview questions

**Q:** What types are `args` and `kwargs` inside `def fn(*args, **kwargs):`, and why?
`args` is a **`tuple`** (immutable ordered sequence of extra positional arguments) and `kwargs` is a **`dict`** (mapping extra keyword names to values, preserving insertion order since Python 3.7). Using a tuple for `args` prevents replacing tuple entries but still allows mutation of their contents and uses less memory than a list.

**Q:** Why are mutable default arguments like `def f(items=[]):` dangerous in Python?
Default expressions are evaluated **once** when `def` executes, not on each function call, and stored in `f.__defaults__` for positional parameters or `f.__kwdefaults__` for keyword-only parameters. Every call that omits `items` receives a reference to that exact same list object, leaking mutations from prior calls. Fix it with `items=None` and `if items is None: items = []`.

**Q:** What is the valid parameter order in a Python function definition, and what do `/` and `*` mean?
Order is: `(pos_only, /, normal, *args, kw_only, **kwargs)`. Parameters before `/` can only be passed positionally; parameters after `*args` (or a bare `*`) can only be passed by keyword name.

**Q:** Explain Python's LEGB scope resolution rule.
Python resolves unqualified names in four scopes from innermost to outermost: **L**ocal (current function), **E**nclosing (outer enclosing functions), **G**lobal (module level), and **B**uilt-in (`len`, `int`, etc.). Rebinding enclosing or global names inside a function requires `nonlocal` or `global`.

**Q:** What is the difference between `def f(*args)` and calling `f(*my_list)`?
In a function *definition* (`def`), `*` **packs** extra positional arguments into a tuple. In a function *call*, `*` **unpacks** an iterable so each item becomes a separate positional argument (and `**` unpacks a mapping into keyword arguments).

**Q:** How can you inspect or preserve a decorated function's original parameter signature when the wrapper uses `(*args, **kwargs)`?
Apply `@functools.wraps(func)` on the wrapper function; it copies `__name__`, `__doc__`, `__annotations__`, and sets `__wrapped__` so `inspect.signature` resolves the wrapped signature.

## Practice

- Apply `*args` and `**kwargs` inside decorators in [Python Functional Features](/languages/python/functional/lambdas-decorators).
- Review name-binding vs mutation in [Python Syntax & Indentation](/languages/python/basics/syntax-indentation).
- Spot mutable default argument bugs in [Debug Drills](/debug) or test recall in [Arena](/arena).

## Key takeaways

- `*args` packs extra positional arguments into a `tuple`; `**kwargs` packs extra keyword arguments into a `dict`.
- Enforce strict signature order: `(pos_only, /, standard, *args, kw_only, **kwargs)`.
- Never use mutable objects (`[]`, `{}`) or time-sensitive calls (`datetime.now()`) as default arguments—they evaluate once at `def` time.
- Remember LEGB scoping (`nonlocal` for closures, `global` for module globals) and use `@functools.wraps` whenever wrapping functions with `(*args, **kwargs)`.
