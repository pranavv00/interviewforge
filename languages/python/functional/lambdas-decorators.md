---
title: "Python Functional Features"
description: "Master first-class functions, closures, decorators with functools.wraps, generators, and when to skip lambdas."
importance: "⭐ Must Know"
emoji: "functional"
difficulty: intermediate
---

In Python, functions are **first-class objects**: you can assign them to variables, pass them as arguments, return them from other functions, and wrap them dynamically with **decorators**. Interviewers test functional Python via closures, custom decorators (especially `@functools.wraps`), lazy `yield` generators, and `functools.lru_cache` memoization pitfalls.

## In plain English

Think of a **decorator** like a protective phone case with extra features (say, a stopwatch or security badge reader) snapped around your smartphone:

- Your original function (`charge_card`) is the phone—it still handles payments cleanly on its own.
- Writing `@log_timing` right above `def charge_card` snaps a wrapper function around `charge_card` automatically at definition time, logging every call before and after the original function runs without editing `charge_card`'s code at all.

And a **generator (`yield`)** works like a streaming audiobook rather than downloading an entire 2 GB audiobook before playing second `0:01`: it pauses after yielding each item, keeps its place and local state in memory, and picks right back up when the caller asks for `next()`.

## How it works

### 1. First-class functions & `@decorator` desugaring

The `@decorator` syntax is runtime definition-time shorthand for function reassignment:

```text
  @timer                is identical to:       def work(): ...
  def work(): ...                              work = timer(work)
```

When a decorator takes arguments (`@retry(times=3)`), Python executes one extra outer layer (**decorator factory**):
`work = retry(times=3)(work)`.

### 2. Generators (`yield`) vs returning a `list`

A function containing `yield` does **not** run its body when called—instead, calling it returns a stateful **generator object** implementing `__iter__` and `__next__`:

- Each `next(gen)` resumes execution right after the previous `yield` until hitting the next `yield`.
- Returning or reaching the end raises `StopIteration` automatically.
- A generator with bounded state can stream in `O(1)` extra memory. Retained data and recursive frames still count.

### 3. `lambda` vs `def` vs Comprehensions

| Tool | Best for | Avoid when |
| :--- | :--- | :--- |
| **`lambda x: expr`** | Tiny one-off sort keys (`key=lambda u: u.score`) | Assigning `f = lambda ...` to a variable or multi-step logic (use `def`) |
| **Comprehensions** | Transforming/filtering sequences (`[f(x) for x in xs]`) | Prefer readable comprehensions over nested `map(fn, filter(pred, xs))` |
| **Decorators** | Cross-cutting concerns (timing, auth, caching, retries) | Wrapping without `@functools.wraps` (destroys `__name__` and signature!) |
| **Generators (`yield`)** | Streaming huge files, pipelines, lazy DP/tree iterators | Need random indexing `gen[5]` or multiple passes over the data |

> [!TIP]
> In Python interviews, prefer `[x * 2 for x in nums if x > 0]` over `list(map(lambda x: x * 2, filter(lambda x: x > 0, nums)))`—list comprehensions run faster in CPython and read far more cleanly.

## Worked example

Trace exactly what happens at **definition time** vs **call time** when Python loads and executes a `@log_calls` decorator:

```python
import functools

def log_calls(func):
    print(f"Decorating {func.__name__}")
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        print(f"-> calling {func.__name__}")
        return func(*args, **kwargs)
    return wrapper

@log_calls
def add(a, b):
    return a + b

print("Result:", add(2, 3))
```

| Step | Phase | What CPython executes | Binding / State |
| :--- | :--- | :--- | :--- |
| 1 | Definition time | Defines original `add` function object (`@fn_add`). | Original `add` created |
| 2 | Definition time | Calls `log_calls(@fn_add)` immediately—prints `"Decorating add"` **before `add(2, 3)` is ever called!** | Creates `wrapper` with `__closure__` holding `@fn_add`; copies metadata via `@wraps` |
| 3 | Definition time | Rebinds name `add = wrapper`. | Module name `add` now points to `wrapper`! |
| 4 | Call time (`add(2, 3)`) | Invokes `wrapper(2, 3)` -> prints `"-> calling add"` -> invokes `@fn_add(2, 3)`. | Returns `5`; prints `"Result: 5"` |

Notice step 2: decorator setup runs **once at import/definition time**, whereas `wrapper` runs on every call!

## Code

### 1. Parameterized decorator factory with `@functools.wraps`

A three-layer decorator factory lets callers configure retry counts cleanly while preserving original function metadata.

```python
import functools

def retry(times: int = 2):
    if times < 1:
        raise ValueError("times must be positive")
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            last_err = None
            for attempt in range(1, times + 1):
                try:
                    return func(*args, **kwargs)
                except ValueError as err:
                    last_err = err
                    print(f"Attempt {attempt} failed: {err}")
            raise last_err
        return wrapper
    return decorator

attempts = 0

@retry(times=3)
def flaky_fetch(item: str) -> str:
    """Fetches item after transient failures."""
    global attempts
    attempts += 1
    if attempts < 3:
        raise ValueError("temporary glitch")
    return f"ok:{item}"

print(flaky_fetch("profile"))
print("Preserved name:", flaky_fetch.__name__)
# Output:
# Attempt 1 failed: temporary glitch
# Attempt 2 failed: temporary glitch
# ok:profile
# Preserved name: flaky_fetch
```

Without `@functools.wraps(func)`, `flaky_fetch.__name__` would print `"wrapper"`, breaking logging, FastAPI/Flask routing, and `pytest` discovery!

### 2. Lazy generators, `yield from`, and `functools.lru_cache`

Stream nested lists in `O(depth)` auxiliary space and memoize a pure recursive function using `O(n)` cached results.

```python
import functools

def flatten(nested):
    for item in nested:
        if isinstance(item, list):
            yield from flatten(item) # Delegates directly to sub-generator
        else:
            yield item

@functools.lru_cache(maxsize=None) # Same as @functools.cache (Python 3.9+)
def climb_stairs(n: int) -> int:
    if n <= 2:
        return n
    return climb_stairs(n - 1) + climb_stairs(n - 2)

print("Flattened:", list(flatten([1, [2, [3, 4]], 5])))
print("Ways for n=10:", climb_stairs(10))
# Output:
# Flattened: [1, 2, 3, 4, 5]
# Ways for n=10: 89
```

`yield from` replaces a manual `for val in subgen: yield val` loop and forwards generator protocol methods cleanly while keeping space `O(depth)`.

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| Exhausting a single-pass generator | Second `for x in gen:` or `list(gen)` silently returns empty `[]` | Re-create the generator or materialize to `list` if reused |
| `@lru_cache` on an instance method | Stores `(self, arg)` in a cache attached to the *class*, retaining `self` until eviction or cache clearing | Cache pure standalone functions or use `functools.cached_property` |
| Missing parentheses on parameterized decorator | Writing `@retry` instead of `@retry()` passes `func` as `times`, failing subtly at call time | Use optional `func=None` pattern or always invoke `@retry()` |
| Side effects before first `next(gen)` | Calling `g = gen()` executes **zero** lines until the first `next(g)` runs | Trigger first step if setup must run eagerly |

```python
def stream_squares(n):
    for i in range(n):
        yield i * i

gen = stream_squares(4)
print("First pass:", list(gen))
print("Second pass (exhausted!):", list(gen)) # Always empty!
# Output:
# First pass: [0, 1, 4, 9]
# Second pass (exhausted!): []
```

> [!WARNING]
> Putting `@functools.lru_cache` on an instance method (`def compute(self, x):`) can keep instances alive while their calls remain cached. For per-instance caching, cache on `self` explicitly or use `@functools.cached_property` for zero-argument properties.

## Common mistakes

1. **Omitting `@functools.wraps(func)` inside decorators**: Destroys `__name__`, docstrings, type annotations, and `__wrapped__`, breaking debuggers, serializers, and duplicate-route checks.
2. **Expecting a generator to reset automatically on a second loop**: Generators are one-shot iterators; once `StopIteration` fires, looping again yields zero items.
3. **Writing `sum(map(...))` or `filter(...)` with awkward `lambda`s**: Readability suffers and calling a Python `lambda` adds function-call overhead compared to native comprehension expressions.
4. **Trying to pass unhashable arguments (`list`, `dict`) into `@lru_cache`**: Raises `TypeError: unhashable type` because `lru_cache` hashes the argument tuple. Convert inputs to `tuple` first.
5. **Forgetting `return` inside the `wrapper` function of a decorator**: Silently swallows the wrapped function's return value and returns `None` to callers!

## Go deeper

Look at two subtle internals behind Python functional programming:
1. **How `@functools.wraps` actually works**: Under the hood, `wraps(wrapped)` invokes `partial(update_wrapper, wrapped=wrapped)`, copying `__module__`, `__name__`, `__qualname__`, `__doc__`, `__annotations__`, and setting `wrapper.__wrapped__ = wrapped`. Even better, `inspect.signature(wrapper)` follows `__wrapped__` automatically—so frameworks like `pytest` and FastAPI inspect the *original* function's parameter names even though `wrapper` accepts `(*args, **kwargs)`.
2. **Decorator expressions evaluate top-down and apply bottom-up. Forwarding wrappers run outermost first**:
   ```python
   def trace(label):
       def decorate(fn):
           def wrapper():
               print(label)
               return fn()
           return wrapper
       return decorate

   auth_required = trace("auth")
   log_timing = trace("log")

   @auth_required
   @log_timing
   def endpoint(): print("endpoint")

   endpoint()  # Prints auth, log, endpoint on separate lines
   ```
   At definition time, Python computes `endpoint = auth_required(log_timing(endpoint))`—meaning `log_timing` runs first to wrap `endpoint`, then `auth_required` wraps that result. At request time, calling `endpoint()` enters the *outermost* wrapper (`auth_required`) first, then `log_timing`, then the original `endpoint`!
3. **Generator frames**. A suspended generator retains its local variables and execution position. Calling `close()` on it injects `GeneratorExit` so pending `finally` blocks can run. A loop's `break` alone does not guarantee prompt cleanup.

## Interview questions

**Q:** What does `@functools.wraps` do inside a decorator, and what breaks without it?
`@functools.wraps(func)` copies metadata (`__name__`, `__doc__`, `__annotations__`, `__module__`) onto the wrapper function and sets `__wrapped__ = func`. Without it, `decorated.__name__` becomes `"wrapper"`, docstrings vanish, and tools using `inspect.signature` cannot see the wrapped function's parameters.

**Q:** When does a decorator function actually execute?
The outer decorator function runs **once at definition/import time** when Python evaluates the `@decorator` block and rebinds `func = decorator(func)`. The inner `wrapper` runs later each time the decorated function is called.

**Q:** How does a generator (`yield`) differ from a function returning a `list`?
A function returning a `list` computes every item upfront and holds all items in `O(n)` memory. Calling a generator function returns a lazy iterator immediately without running its body; each `next()` computes one item and pauses its heap-allocated frame, using `O(1)` extra memory for bounded state—ideal for infinite streams or huge files, though usable for only one pass.

**Q:** In what order do stacked decorators `@A` above `@B` apply?
At definition time they apply **bottom-up** (`f = A(B(f))`), so `B` wraps `f` first and `A` wraps `B`'s wrapper. At call time execution runs **top-down**: `A`'s wrapper runs first, calls `B`'s wrapper, which finally calls `f`.

**Q:** Why should you be cautious placing `@functools.lru_cache` on a class instance method?
A cached method holds references to the arguments of cached calls, including `self`. They can keep an instance alive until eviction or cache clearing. An unbounded cache has no automatic eviction.

**Q:** What is `yield from` used for?
`yield from sub_iterable` delegates yielding directly to an inner generator or iterable without an explicit `for` loop, cleanly propagating `.send()`, `.throw()`, and `.close()` across nested generators (e.g., recursive tree traversal).

## Practice

- Review `*args`, `**kwargs`, and LEGB closure rules in [Python Functions: *args and **kwargs](/languages/python/functions/args-kwargs).
- Connect memoization to algorithms in [DP: Memoization vs Tabulation](/dsa/dynamic-programming/memoization-vs-tabulation).
- Catch closure and decorator bugs in [Debug Drills](/debug) or practice live in [Code Review](/code-review).

## Key takeaways

- `@dec` is definition-time syntax sugar for `fn = dec(fn)`; always decorate inner wrappers with `@functools.wraps(func)` and return `func(*args, **kwargs)`.
- Stacked decorators wrap bottom-up at definition time and execute outer-to-inner at call time.
- Generators (`yield`) preserve frame state on the heap for lazy streaming—remember they exhaust after one pass.
- Keep `lambda`s for short inline callbacks, prefer comprehensions over `map`/`filter`, and avoid `@lru_cache` directly on instance methods.
