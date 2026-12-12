---
title: "Big-O for Beginners"
description: "Build real intuition for Big-O notation from code you can see, compare common growth rates, and avoid the mistakes beginners make most often."
difficulty: beginner
---

When you write two different solutions to the same problem, how do you know which one is faster? You could time them with a stopwatch, but a stopwatch depends on your laptop, what else is open in the background, and which programming language you chose.

**Big-O notation** solves that problem by measuring how the amount of work grows as the **input size** (usually written as `n`) gets larger. Instead of asking *"How many milliseconds does this take?"*, Big-O asks *"If my input grows 10 times bigger, how many times more steps does my code take?"*

## Intuition from loops

The easiest way to understand Big-O is to look at loops in real Python code and count how many times the lines inside run.

### Constant work: O(1)

An operation is **O(1)** (pronounced "O of 1" or **constant time**) when it takes the same tiny number of steps whether your list has 5 items or 5 million items.

```python
def get_first_and_last(items: list[int]) -> tuple[int, int] | None:
    if not items:
        return None
    return (items[0], items[-1])
```

Reading `items[0]` and `items[-1]` jumps directly to those memory slots. No loop, no scanning—doubling `items` does not add extra steps.

### Linear work: O(n)

An operation is **O(n)** (**linear time**) when the work grows in direct proportion to `n`. One pass over a list of `n` items takes roughly `n` steps.

```python
def find_largest(nums: list[int]) -> int | None:
    if not nums:
        return None
    best = nums[0]
    for num in nums:
        if num > best:
            best = num
    return best
```

If `nums` has 1,000 items, the loop runs 1,000 times. If `nums` grows to 1,000,000 items, the loop runs 1,000,000 times.

### Logarithmic work: O(log n)

An operation is **O(log n)** (**logarithmic time**) when every step cuts the remaining work in half. A **logarithm** (`log` base 2) simply asks: *"How many times can you divide `n` by 2 before reaching 1?"*

```python
def count_halvings(n: int) -> int:
    steps = 0
    while n > 1:
        n = n // 2
        steps += 1
    return steps
```

Try plugging in numbers:
- `n = 16` takes only 4 halvings (`16 -> 8 -> 4 -> 2 -> 1`).
- `n = 1,000` takes about 10 halvings.
- `n = 1,000,000` takes only about 20 halvings!

That is why algorithms like **binary search** (searching a sorted list by checking the middle and throwing away half each time) stay blazingly fast even on massive data.

### Quadratic work: O(n^2)

An operation is **O(n^2)** (**quadratic time**) when each of `n` items is paired with every other item—most commonly a loop inside another loop over the same list.

```python
def count_matching_pairs(nums: list[int]) -> int:
    matches = 0
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            if nums[i] == nums[j]:
                matches += 1
    return matches
```

Even though the inner loop only starts at `i + 1`, it runs `n - 1` times on the first pass, `n - 2` on the second, and so on—about `n * n / 2` checks total. If `n` grows 10 times larger, the work grows **100 times** larger. At `n = 100,000`, `n^2` is 10 billion steps, which usually times out in coding challenges.

## Common Big-O classes compared

Here are the growth rates you will meet in almost every interview, ordered from fastest-scaling to slowest-scaling:

| Big-O | Name | Mental model | Steps at n = 1,000 | Typical example |
| :--- | :--- | :--- | :--- | :--- |
| `O(1)` | Constant | Direct lookup by index or key | ~1 | Reading `arr[i]` or `my_dict[k]` |
| `O(log n)` | Logarithmic | Cut the problem in half each step | ~10 | Binary search in a sorted list |
| `O(n)` | Linear | Touch each item a fixed number of times | ~1,000 | Finding the max or building a frequency map |
| `O(n log n)` | Linearithmic | Split repeatedly and scan each level | ~10,000 | `sorted(nums)` or Merge Sort |
| `O(n^2)` | Quadratic | Compare every item with every other item | ~1,000,000 | Nested loops checking all pairs |
| `O(2^n)` | Exponential | Work doubles with each single new item | Larger than atoms in the universe | Trying every subset recursively |

> [!NOTE]
> Big-O normally describes the **worst-case** behavior unless someone specifies average case. For instance, looking up a key in a Python `dict` is `O(1)` on average, which is what interviewers expect when you use a hash map.

## How to compute Big-O from code

You do not need heavy math to read Big-O from Python code. Apply these four habits in order.

### Rule 1: Add sequential blocks, multiply nested blocks

When one loop runs *after* another finishes, add their work. When one loop runs *inside* another, multiply their work.

```python
def summarize(nums: list[int]) -> int:
    total = 0
    for x in nums:        # O(n)
        total += x

    for x in nums:        # O(n) again, NOT nested
        if x > 0:
            total += 1
    return total          # O(n) + O(n) = O(2n) -> O(n)
```

Notice why `O(2n)` simplifies to `O(n)`: Big-O drops constant multipliers (`2`, `10`, `0.5`). Both `2n` and `n` double when `n` doubles—they grow at the exact same linear shape.

### Rule 2: Keep only the biggest term

If a function does one `O(n^2)` nested pass and one `O(n)` single pass, the total work is `n^2 + n`. When `n = 10,000`, `n^2` is `100,000,000` while `n` is just `10,000`. Because the smaller term barely registers at large scale, we drop it and write **`O(n^2)`**.

### Rule 3: Use separate letters for separate inputs

If your function takes two different lists of different lengths, do not blindly call nested loops `O(n^2)`.

```python
def count_common(users: list[str], banned: list[str]) -> int:
    hits = 0
    for u in users:         # runs len(users) = U times
        for b in banned:    # runs len(banned) = B times
            if u == b:
                hits += 1
    return hits             # O(U * B), not O(U^2)
```

If `users` has 1,000,000 entries and `banned` only ever has 5 entries, `O(U * B)` is tiny compared to `O(U^2)`. Naming each input clearly shows sharp thinking in interviews.

### Rule 4: Watch hidden work inside built-in helpers

One line of Python can still do `O(n)` or `O(n log n)` work behind the scenes:

- `target in my_list`: scans one by one from the front -> **`O(n)`** (whereas `target in my_set` is **`O(1)`** on average).
- `my_list.pop(0)` or `my_list.insert(0, val)`: shifts every remaining item left or right -> **`O(n)`**.
- `sorted(my_list)` or `my_list.sort()`: sorts the elements -> **`O(n log n)`**.
- `s += ch` inside a loop over characters: strings cannot be modified in place in Python, so copying into a longer string every step turns a loop into **`O(n^2)`**. Collect pieces in a list and use `"".join(parts)` at the end instead.

> [!TIP]
> Whenever you call a built-in method inside a `for` loop, ask: *"Does this helper scan or copy the whole collection?"* Multiplying a loop (`O(n)`) by a hidden scan (`O(n)`) silently produces `O(n^2)`.

## Common mistakes beginners make

1. **Calling any code with two loops `O(n^2)`**: Check whether the second loop is *inside* the first (multiply -> `O(n^2)`) or *after* the first (add -> `O(n)`).
2. **Forgetting space complexity**: Big-O also measures **auxiliary space**—how much extra memory your function allocates beyond the input itself. Storing a copy of the list or a `set` of seen items takes `O(n)` space; keeping only two counter variables takes `O(1)` space.
3. **Confusing `O(n log n)` with slow**: Sorting (`O(n log n)`) is dramatically closer to `O(n)` than to `O(n^2)`. At `n = 1,000,000`, `n log n` is roughly 20 million steps, while `n^2` is one trillion.
4. **Hiding loops inside one-liners**: List comprehensions like `[x for x in items if x not in seen_list]` look short, yet if `seen_list` is a `list` instead of a `set`, that single line still runs in `O(n^2)` time.

## Key takeaways

- Big-O measures how steps and memory **grow** as input size `n` increases, not exact runtime in milliseconds.
- Drop constant multipliers (`O(2n) -> O(n)`) and smaller terms (`O(n^2 + n) -> O(n^2)`).
- Sequential loops add; nested loops multiply; separate inputs get separate variables such as `O(U * B)`.
- Always account for hidden work in built-in operations like `in` on a list, `pop(0)`, `sorted()`, and repeated string `+`.
- State both time complexity and extra space complexity together whenever you finish analyzing a function.
