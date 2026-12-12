---
title: Python Standard Library Favorites
description: Use collections (deque, Counter, defaultdict), heapq, itertools, pathlib, and json safely in interviews and production.
difficulty: intermediate
---

Python's "batteries included" standard library ships battle-tested data structures and utilities—`collections`, `heapq`, `bisect`, `itertools`, `pathlib`, and `json`—that turn 30-line interview boilerplate into 4 bug-free lines. Interviewers look closely at whether you know which standard tools save time and which subtle traps (`heapq` ordering, `defaultdict` auto-insertion, `pickle` RCE) bite engineers in production.

## In plain English

Think of Python's standard library as the pre-stocked tool chest built right into your workbench. You could hand-forge a circular queue (`deque`), write your own binary search (`bisect`), or manually count frequencies in a `dict` (`Counter`)—yet doing so under a 35-minute interview clock wastes precious time and invites off-by-one errors.

Knowing the core modules lets you reach straight for the right tool (`deque` for BFS queues, `heapq` for Top-K, `pathlib` for file paths) while focusing your brainpower on the actual problem constraints.

## How it works

### High-ROI standard library modules for interviews & backend work

| Module | Key primitives | Big-O / Benefit | Top use case |
| :--- | :--- | :--- | :--- |
| **`collections`** | `deque`, `Counter`, `defaultdict` | `O(1)` ends on `deque` | BFS queues, sliding windows, frequency counts, graph adjacency maps |
| **`heapq`** | `heappush`, `heappop`, `heapify` | `O(log n)` push/pop; `O(n)` heapify | Top-K, Dijkstra shortest path, merge `k` sorted streams |
| **`bisect`** | `bisect_left`, `bisect_right` | `O(log n)` search | Lower/upper bounds in sorted arrays |
| **`itertools`** | `accumulate`, `chain`, `groupby`, `islice` | `O(1)` memory lazy iterators | Prefix sums, lazy pipelines, combinatorics |
| **`pathlib`** | `Path`, `/` join, `.read_text()` | Cross-platform OO paths | File I/O without fragile string `+ "/"` bugs |
| **`json`** | `loads`, `dumps`, `load`, `dump` | Safe text serialization | Configs, HTTP payloads (prefer over `pickle`!) |

> [!TIP]
> In coding interviews, `heapq.heapify(arr)` builds a valid min-heap in-place in **`O(n)` time** (not `O(n log n)`!). And `collections.deque(maxlen=k)` gives you a fixed-size sliding ring buffer in 1 line.

## Worked example

Trace how two favorite `collections` tools—`deque` and `defaultdict`—actually work in CPython memory so you don't hit their hidden surprises:

- **`deque` internal layout**: Unlike `list` (one contiguous array of pointers), CPython's `deque` is a **doubly linked list of fixed 64-pointer blocks**. Appending or popping at either end (`append`, `appendleft`, `pop`, `popleft`) touches only the outer block in **`O(1)`** time! (Random indexing near the middle `dq[n // 2]` walks blocks in `O(n)`—so don't index the middle of a large `deque`.)
- **`defaultdict` read-mutation side effect**: Accessing a missing key via `d[missing]` calls the configured factory and inserts its result. A `None` factory raises `KeyError`.

| Step | Code | `graph` state (`defaultdict(list)`) | Warning / Nuance |
| :--- | :--- | :--- | :--- |
| 1 | `graph = defaultdict(list)` | `{}` | Factory `list` is stored (pass `list`, *not* `list()`!) |
| 2 | `graph["A"].append("B")` | `{"A": ["B"]}` | Missing `"A"` triggers `list()` -> inserts `"A": []`, then appends `"B"` |
| 3 | `print(graph["Z"])` | `{"A": ["B"], "Z": []}` | **Side effect**: just *reading* `"Z"` created key `"Z": []` in `graph`! |
| 4 | `print(graph.get("W"))` | `{"A": ["B"], "Z": []}` | `.get()` bypasses `__missing__` -> returns `None` without mutating `graph` |

Notice step 3: always check `if key in graph:` or `graph.get(key)` when inspecting a `defaultdict` read-only so you don't pollute your keys (especially dangerous when iterating `graph.items()` afterward!).

## Code

### 1. `collections` (`deque`, `Counter`, `defaultdict`) in action

Build a clean BFS queue, frequency counter, and grouped adjacency map with zero boilerplate.

```python
from collections import Counter, defaultdict, deque

# 1. Counter: O(n) frequencies + clean top-k
words = "forge your path with the interview forge".split()
counts = Counter(words)
print("Top 2:", counts.most_common(2))

# 2. deque: O(1) pops from both ends & bounded ring buffer
q = deque(["task1", "task2"])
q.append("task3")
first = q.popleft()
print("Popped:", first, "| Remaining:", list(q))

# 3. defaultdict(list): graph adjacency list without KeyError checks
adj: defaultdict[str, list[str]] = defaultdict(list)
for u, v in [("A", "B"), ("A", "C"), ("B", "C")]:
    adj[u].append(v)
print("Neighbors of A:", adj.get("A"))
# Output:
# Top 2: [('forge', 2), ('your', 1)]
# Popped: task1 | Remaining: ['task2', 'task3']
# Neighbors of A: ['B', 'C']
```

Notice `counts.most_common(2)` uses `heapq.nlargest` internally when `k` is small, avoiding a full `O(n log n)` sort when `k << n`.

### 2. `heapq` (min & max heap), `bisect`, and `itertools.accumulate`

Master Python's `heapq` min-heap pattern and negated max-heap trick for interviews.

```python
import bisect
import heapq
from itertools import accumulate

# 1. Min-heap & Max-heap (negation also works before Python 3.14)
nums = [5, 1, 8, 3]
heapq.heapify(nums) # O(n) in-place!
print("Smallest:", heapq.heappop(nums))

max_heap: list[int] = []
for v in [5, 1, 8, 3]:
    heapq.heappush(max_heap, -v)
print("Largest via negated heap:", -heapq.heappop(max_heap))

# 2. bisect_left / bisect_right for O(log n) binary search bounds
sorted_vals = [10, 20, 20, 20, 30]
left = bisect.bisect_left(sorted_vals, 20)
right = bisect.bisect_right(sorted_vals, 20)
print("Count of 20s:", right - left)

# 3. Prefix sums in 1 line
prefix = list(accumulate([2, 4, 1, 5]))
print("Prefix sums:", prefix)
# Output:
# Smallest: 1
# Largest via negated heap: 8
# Count of 20s: 3
# Prefix sums: [2, 6, 7, 12]
```

Notice how `bisect_right(arr, x) - bisect_left(arr, x)` counts occurrences of `x` in a sorted array in `O(log n)` time!

### 3. Safe file paths (`pathlib`) and JSON vs `pickle`

Use `pathlib.Path` for readable, OS-independent paths, and `json` for untrusted data.

```python
import json
from pathlib import Path

config_path = Path("logs") / "app.json"
print("Name:", config_path.name, "| Suffix:", config_path.suffix)

payload = {"service": "auth", "healthy": True, "latency_ms": 12.4}
serialized = json.dumps(payload, sort_keys=True)
restored = json.loads(serialized)
print("JSON:", serialized)
print("Restored service:", restored["service"])
# Output:
# Name: app.json | Suffix: .json
# JSON: {"healthy": true, "latency_ms": 12.4, "service": "auth"}
# Restored service: auth
```

Using `json.dumps(..., sort_keys=True)` produces stable key order for these string keys—ideal for snapshot tests and cache keys.

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| `itertools.groupby` on unsorted data | Only groups **consecutive** identical keys! `[1, 2, 1]` yields *three* groups (`1`, `2`, `1`), not two | Sort by the same key first (`groupby(sorted(xs, key=k), key=k)`) |
| `pickle.loads(untrusted_bytes)` | Arbitrary code execution (`RCE`)! `pickle` runs `__reduce__` callables embedded in input bytes | Never unpickle untrusted data; use `json` |
| `heapq` tuple comparison tie-break crash | Pushing `(priority, task_obj)` crashes with `TypeError: '<' not supported between instances of 'Task'` when priorities tie! | Push `(priority, seq_id, task_obj)` using an incrementing `seq_id` |
| Naive `datetime.now()` without timezone | Ordering naive and aware datetimes raises `TypeError`; local naive timestamps drift across DST | Use `datetime.now(timezone.utc)` |

```python
import heapq
from itertools import groupby

# 1. Heap tie-breaker trap fix: include monotonic counter!
class Job:
    def __init__(self, name): self.name = name

pq = []
heapq.heappush(pq, (1, 0, Job("email")))
heapq.heappush(pq, (1, 1, Job("sms"))) # Equal priority 1: compares int 0 < 1, never Job!
_, _, first_job = heapq.heappop(pq)
print("Next job:", first_job.name)

# 2. itertools.groupby only groups adjacent runs!
unsorted_groups = [(k, list(g)) for k, g in groupby(["a", "b", "a"])]
print("Unsorted groupby:", unsorted_groups)
# Output:
# Next job: email
# Unsorted groupby: [('a', ['a']), ('b', ['b']), ('a', ['a'])]
```

> [!WARNING]
> **Never unpickle untrusted input (`pickle.loads`)**—unpickling can execute arbitrary constructors embedded in `__reduce__`. Stick to `json` (or validated schemas) for network, cache, or user payloads, and pass `subprocess.run(["cmd", arg], check=True)` as an argument list rather than `shell=True` or `os.system()` to prevent shell injection.

## Common mistakes

1. **Treating `heapq` as a max-heap or passing unorderable objects without a tie-breaker**: `heappush` and `heappop` maintain a min-heap; pushing `(prio, node)` crashes if two nodes tie on `prio` and `Node` lacks `__lt__`.
2. **Checking `if k in my_defaultdict:` via `my_defaultdict[k]`**: Reading a missing key via `[]` inserts a default empty value as a side effect—use `in` or `.get()`.
3. **Using `Counter` subtraction `-` when zero/negative counts matter**: `Counter("ab") - Counter("b")` drops zero and negative entries silently (`Counter({'a': 1})`), whereas `.subtract(...)` keeps zero and negative counts!
4. **Calling `itertools.groupby` without sorting first**: Produces fragmented groups whenever equal keys aren't adjacent; use `defaultdict(list)` if you just want unordered grouping in `O(n)` without `O(n log n)` sorting!
5. **Passing strings into `subprocess.run(..., shell=True)` or `os.system()`**: Opens command-injection vulnerabilities when arguments contain spaces or user input; always pass a list of string args (`subprocess.run(["ls", path])`).

## Go deeper

Understanding the hidden mechanics of `heapq`, `Counter`, and `itertools` pays off in senior interviews:
- **Why `heapq.heapify` is `O(n)` while `n` `heappush` calls cost `O(n log n)`**: Floyd's bottom-up heapify sifts nodes down starting from index `n // 2 - 1` back to `0`. Half the nodes are leaves (`0` work), a quarter sift at most 1 level, an eighth sift at most 2 levels—summing to `sum(k / 2^(k+1)) * n <= n`, giving strict linear `O(n)` construction!
- **`itertools` as lazy C iterators**: Functions like `islice`, `chain.from_iterable`, and `groupby` can stream with bounded state. `product` first stores its input pools. Note one subtle `groupby` lifetime trap: `groupby` shares the underlying iterator across groups—so if you don't consume `list(group)` immediately on each iteration before advancing the outer loop, advancing to the next group skips the previous group's remaining items!
- **`contextlib.ExitStack` and `functools.partial`**: When managing a dynamic number of open files or locks in Python, `ExitStack` lets you register resources dynamically inside a single `with` block cleanly without nested indentation.

## Interview questions

**Q:** Why should you use `collections.deque` instead of `list` for a BFS queue?
`list.pop(0)` shifts every remaining element left, costing `O(n)` per dequeue (`O(n^2)` across a wide graph). `deque` uses a doubly linked list of fixed blocks, providing `O(1)` `append` and `popleft` operations.

**Q:** How do you implement a max-heap in Python using `heapq`, and how do you avoid tuple comparison errors?
Negate numeric priorities (`-priority`) when pushing and popping to simulate a max-heap on any supported version. Python 3.14 added `heapify_max`, `heappush_max` and `heappop_max`. When pushing `(priority, obj)` tuples where `obj` isn't comparable, include a monotonic tie-breaker index `(priority, idx, obj)` so Python never compares two `obj` instances on priority ties.

**Q:** What subtle side effect occurs when reading a missing key from `collections.defaultdict` using `d[key]`?
Accessing `d[missing_key]` via `[]` triggers `__missing__`, calls `default_factory()`, and inserts `missing_key` into the dictionary—inflating `len(d)` and affecting future iteration. Use `d.get(key)` or `key in d` for read-only checks.

**Q:** Why does `itertools.groupby([1, 2, 1])` produce three groups instead of two?
`groupby` processes an iterator lazily in one pass (`O(1)` memory) and only merges **consecutive** elements sharing the same key—just like Unix `uniq`. To group non-adjacent matches, either sort by the key first or accumulate into a `defaultdict(list)`.

**Q:** Why is `pickle` dangerous for untrusted data compared to `json`?
The `pickle` format can encode arbitrary Python object constructors (`__reduce__`) that execute arbitrary code during `pickle.loads()`. `json` only parses inert primitives (`dict`, `list`, `str`, `int`, `float`, `bool`, `None`) with zero code execution.

**Q:** What is the time complexity of `heapq.heapify(arr)` vs building a heap with `n` `heappush` calls?
`heapq.heapify(arr)` runs bottom-up in **`O(n)`** linear time because most nodes sit near the leaves and sift down very few levels. Inserting `n` items one by one via `heappush` takes **`O(n log n)`** worst-case time.

## Practice

- Review `list`, `dict`, and `set` memory models in [Python Data Structures](/languages/python/data-structures/lists-dicts).
- Apply `deque` and `heapq` to DSA patterns in [Graph BFS & DFS](/dsa/graphs/bfs-dfs) and [Priority Queue Problems](/dsa/heaps/priority-queue-problems).
- Catch quadratic `pop(0)` and `open()` resource-leak bugs in [Debug Drills](/debug).

## Key takeaways

- Use `collections.deque` for `O(1)` queues/sliding windows, `Counter` for frequency maps, and `defaultdict` carefully (`get` for read-only lookups).
- `heapq` defaults to min-heap operations (`O(n)` `heapify`, `O(log n)` push/pop); negate values for max-heaps and add a tie-breaker counter for custom objects.
- `bisect_left`/`bisect_right` give `O(log n)` bounds on sorted sequences, and `itertools` chains work lazily in `O(1)` memory (`groupby` requires sorted/consecutive keys).
- Prefer `pathlib.Path` over string paths, `json` over `pickle` for external data, and `subprocess.run([...])` over `os.system` / `shell=True`.
