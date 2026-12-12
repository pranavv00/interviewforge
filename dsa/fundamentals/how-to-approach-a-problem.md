---
title: "How to Approach Any Coding Problem"
description: "A calm, repeatable six-step workflow for tackling unfamiliar coding questions, communicating clearly, and getting unstuck without panicking."
difficulty: beginner
---

Staring at a blank code editor when you see an unfamiliar problem is one of the most stressful parts of learning algorithms. Many beginners assume strong engineers spot the trick right away. In reality, experienced engineers rely on a steady, repeatable process that turns a vague prompt into small, manageable steps.

Whether you are practicing at home or sitting in a live interview, following the same six-step loop keeps you moving forward even when the optimal solution is not obvious at first glance.

## The six-step problem-solving loop

A reliable way to remember this loop is the **UMPIRE** flow: **U**nderstand the problem, **M**ake examples, **P**lan (brute force first, then optimize), **I**mplement the code, **R**eview by testing line by line, and **E**valuate speed and memory.

```
1. Understand   ──> Restate the goal and check constraints
2. Examples     ──> Test small normal cases and edge cases by hand
3. Brute force  ──> Find any working solution, even a slow one
4. Optimize     ──> Ask what work is repeated and cut it out
5. Code         ──> Translate your clear plan into Python
6. Test         ──> Trace every line on real inputs before finishing
```

Skipping straight to step 5 is the most common reason people freeze or rewrite their code halfway through. Spending five calm minutes on steps 1 through 4 saves twenty minutes of debugging later.

### 1. Understand the problem before writing code

Read the prompt twice and restate what it asks in plain English. Make sure you know exactly what **inputs** (the data your function receives) and **outputs** (the value your function returns) look like.

In an interview—or before coding on your own—check the **constraints** (the limits on the input):

- Can the input list be empty, or contain only one item?
- Can numbers be negative, zero, or duplicated?
- How large can the input get? Ten items behaves very differently from ten million items.
- If no valid answer exists, should the function return `-1`, `None`, `False`, or an empty list?

Asking two or three focused questions takes thirty seconds and prevents you from solving the wrong problem.

### 2. Make small examples (including edge cases)

Before thinking about algorithms, invent two or three tiny inputs you can trace in your head. Pick one ordinary input and at least two **edge cases** (unusual or extreme inputs at the boundaries, such as an empty list, all identical numbers, or negative values).

Suppose the prompt is: *"Given a list of integers and a target number, return `True` if any two distinct items in the list add up to the target, and `False` otherwise."*

Good small examples look like this:

- Normal case: `nums = [2, 7, 11, 15], target = 9` -> `True` (`2 + 7 = 9`)
- Edge case (duplicates): `nums = [3, 3], target = 6` -> `True` (two separate items at index 0 and 1)
- Edge case (cannot reuse the same item): `nums = [3, 4], target = 6` -> `False` (`3 + 3` is invalid because `3` only appears once)
- Edge case (empty or tiny input): `nums = [5], target = 5` -> `False`

Writing these down forces you to notice tricky details—like not reusing the same element twice—before you write a single line of logic.

### 3. Propose a brute-force solution first

A **brute-force solution** is the most straightforward, obvious way to solve a problem, even if it is slow. Beginners sometimes skip sharing it because they worry it looks unsophisticated. In reality, stating a working brute-force solution proves you understand the problem and gives you a baseline you can improve.

For the pair-sum question, the simplest idea is to check every pair of items one by one:

```python
def has_pair_sum_brute(nums: list[int], target: int) -> bool:
    n = len(nums)
    for i in range(n):
        for j in range(i + 1, n):
            if nums[i] + nums[j] == target:
                return True
    return False
```

Notice `j` starts at `i + 1` so we never pair an element with itself. This checks roughly `n * n / 2` pairs, so if `nums` has 100,000 numbers, it could do billions of additions. Still, it is 100% correct and easy to explain in twenty seconds.

### 4. Optimize by spotting repeated work

Once you have a brute-force plan, ask yourself: *"What am I scanning or calculating over and over again?"*

In the nested loop above, for every number `x = nums[i]`, the inner loop scans the rest of the list asking: *"Does `target - x` exist anywhere else?"* That missing partner (`target - x`) is called the **complement**.

Instead of scanning the whole remaining list each time, we can store numbers we have already walked past in a **set** (a collection in Python that checks membership like `"is 2 in seen?"` in constant time, without looping through every item):

```python
def has_pair_sum(nums: list[int], target: int) -> bool:
    seen = set()
    for num in nums:
        needed = target - num
        if needed in seen:
            return True
        seen.add(num)
    return False
```

Check our edge cases against this plan mentally before coding:
- On `[3, 4], target = 6`: at `num = 3`, `needed = 3` is not in `seen` yet, so we add `3`. At `num = 4`, `needed = 2` is not in `seen`. Result: `False`.
- On `[3, 3], target = 6`: at the first `3`, `seen` is empty so we add `3`. At the second `3`, `needed = 3` is already in `seen`. Result: `True`.

Checking `needed in seen` *before* calling `seen.add(num)` guarantees we never reuse the current element with itself.

> [!TIP]
> Never jump into coding until you can state your plan in two or three plain sentences and verify it on your small examples.

### 5. Write clean code step by step

When you start typing, keep your code calm and readable:

- Use clear names (`seen`, `needed`, `left`, `right`) instead of single-letter names everywhere (`a`, `b`, `x`, `tmp`).
- Handle empty or impossible inputs near the top when helpful so the main loop stays shallow and easy to follow.
- Speak briefly about what each block is doing rather than reading syntax characters aloud.

### 6. Test by hand with a dry run

When you finish writing your function, do not say "I'm done" immediately. Run a **dry run**—walking through your code line by line by hand with actual values, tracking every variable as it changes.

```python
# Dry run: nums = [4, 1, 5], target = 6
# start: seen = set()
# num = 4 -> needed = 2 -> 2 in {} is False -> seen = {4}
# num = 1 -> needed = 5 -> 5 in {4} is False -> seen = {4, 1}
# num = 5 -> needed = 1 -> 1 in {4, 1} is True -> return True
```

Test at least one case that returns `True`, one that returns `False`, and one edge case (such as `[]`). Catching a small off-by-one bug yourself turns a mistake into a positive signal.

## What to say out loud in an interview

Silence makes interviewers guess whether you are thinking or completely lost. You do not need to narrate every comma—just share your checkpoints:

1. **After reading**: *"To make sure I have it right, we're given a list of integers that may include negatives or duplicates, and we want to check whether two different indices sum to `target`. Does that sound right?"*
2. **With examples**: *"Let me try a quick example like `[3, 3]` with target `6`—that should be `True` since there are two separate 3s."*
3. **Before optimizing**: *"The straightforward way is checking every pair with two loops, which takes quadratic time. Can I see if we can beat that?"*
4. **Before coding**: *"If I keep a set of numbers I've seen so far, I only need one pass because I can look up `target - num` directly. Does that approach look good to implement?"*

## What to do when you get stuck

Getting stuck is normal. When your mind goes blank, try these five concrete resets:

- **Shrink the input**: Solve the problem by hand for just 2 or 3 items. Watch what your own eyes and hands do.
- **Solve a simpler version**: Drop one rule temporarily (for example, pretend all numbers are positive or there are no duplicates), solve that, then re-add the rule.
- **Ask what data structure removes a loop**: Need fast lookup by key or value? Try a dictionary or set. Need sorted order? Try sorting first. Need the smallest or largest item repeatedly? Try a heap.
- **Check if order helps**: Ask yourself, *"Would this be much easier if the list were sorted?"*
- **Share where you are**: In an interview, say *"I know the brute-force check takes two loops, and I want to avoid re-scanning for `target - num`, so I'm looking for a faster way to check membership."* A good interviewer can only nudge you if they know what you already tried.

## Key takeaways

- Follow the same six-step loop every time: understand, examples, brute force, optimize, code, and test.
- Always invent small normal and edge-case examples before writing code; they expose hidden rules like duplicates or empty inputs.
- A clear brute-force solution is a strength, not a failure—it anchors your thinking and reveals what repeated work to remove.
- Use a manual dry run to trace variables line by line before declaring your code complete.
- When stuck, shrink the input to two or three items, ask what work is repeated, and say your current thought out loud.
