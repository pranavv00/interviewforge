---
title: "C++ Arrays"
description: "Trace array indexing, preserve bounds across function calls, and choose between built-in arrays, std::array, and vector."
importance: "⭐ Must Know"
emoji: "📊"
difficulty: beginner
---

An array stores a fixed number of elements of the same type next to each other in memory. Interviewers use arrays to test whether you can explain why indexing is fast and where the information about the last valid element goes when you call a function.

## In plain English

Picture a row of identical lockers. You stand at the first locker and count how many doors to move along. The first takes zero steps, the second takes one, and the fifth takes four.

A locker number tells you exactly where to look. Finding the locker containing a red scarf is different. Without a list of contents, you might have to open every door. This difference explains why reading by position and searching by value have different costs.

## How it works

The declaration `int scores[5]{10, 20, 30, 40, 50};` creates five integer objects. Their storage is **contiguous**, meaning each element begins immediately after the previous one. The number of elements is the **bound**. For this ordinary local declaration the bound must be a compile-time constant.

The expression `scores[i]` identifies the element at offset `i`. For a built-in array it behaves like `*(scores + i)`. The pointer addition advances in units of whole elements and the star accesses the designated object. If an integer occupies B bytes, index 2 starts 2 × B bytes from the beginning.

| Representation | Where is the length? | What happens on an ordinary copy? |
| --- | --- | --- |
| `int a[5]` | Part of the array type | Direct whole-array assignment is unavailable |
| `std::array<int, 5>` | Part of the type, available as `size()` | Each element is copied |
| `std::vector<int>` | Stored at runtime, available as `size()` | The copy owns its own elements |

Use `std::array` for a fixed collection you want to pass or return as a value. Choose a vector when the number of elements depends on input or changes over time.

> [!NOTE]
> Fixed size describes the number of elements. A local array usually occupies stack space, the storage used for active function calls. An array can also live inside a dynamically allocated object.

## Worked example

Suppose the five scores arrive in order and we need the first score at least 30. Keep an index `i`. At the start of each test, every element before `i` has already failed.

| Runtime step | Index | Value read | What is known afterward? |
| --- | --- | --- | --- |
| Initialize array | 0 | None | All five elements are alive |
| Check first element | 0 | 10 | 10 < 30, advance to 1 |
| Check second | 1 | 20 | 20 < 30, advance to 2 |
| Check third | 2 | 30 | 30 qualifies, stop |
| Leave scope | 2 | None | The local array's lifetime ends |

This input needs 2 failed tests + 1 successful test = 3 value comparisons. With a threshold of 60 the index reaches 5. The loop must test the bound before reading another score.

## Code

### Preserve the length in a function

```cpp
#include <cstddef>
#include <iostream>
#include <iterator>

template<std::size_t N>
std::size_t first_at_least(const int (&a)[N], int target) {
    std::size_t i = 0;
    while (i < N && a[i] < target) ++i;
    return i;
}

int main() {
    int scores[5]{10, 20, 30, 40, 50};
    auto i = first_at_least(scores, 30);
    if (i < std::size(scores)) {
        std::cout << i << ' ' << scores[i] << '\n';
    }
    std::cout << first_at_least(scores, 60) << '\n';
    // 2 30
    // 5
}
```

`(&a)[N]` declares a reference to an entire array. The compiler infers N from the argument. The left operand of `&&` runs first. If it is false, the right operand never runs, protecting the read at the end.

### Remove a logical element

An array cannot shrink. Keep a separate count of useful elements when you need to edit a partially full buffer.

```cpp
#include <array>
#include <cstddef>
#include <iostream>

int main() {
    std::array<int, 5> a{10, 20, 30, 40, 50};
    auto original = a;
    std::size_t used = a.size();
    for (std::size_t i = 1; i + 1 < used; ++i) {
        a[i] = a[i + 1];
    }
    --used;
    std::cout << original[1] << ' ' << a[1] << '\n';
    std::cout << used << ' ' << a.size() << '\n';
    // 20 30
    // 4 5
}
```

Removing index 1 shifts 30, 40, and 50 left. The last physical slot still holds 50. Only the first 5 − 1 = 4 slots belong to the logical sequence. With resource-owning elements that unused slot could still own a resource.

## Gotchas

```cpp
#include <array>
#include <iostream>
#include <stdexcept>

int main() {
    std::array<int, 3> a{9};
    std::cout << a[1] << '\n';
    try {
        std::cout << a.at(a.size());
    } catch (const std::out_of_range&) {
        std::cout << "past end\n";
    }
    // 0
    // past end
}
```

| Form | Consequence |
| --- | --- |
| `int a[3];` as an ordinary local | Reading an uninitialized integer has undefined behavior |
| `int a[3]{9};` | Remaining elements are initialized to zero |
| `a[a.size()]` on `std::array` | A read goes beyond the last element and has undefined behavior |
| `a.at(a.size())` | The checked operation throws an exception |

## Common mistakes

- Writing `i <= n` visits an extra slot. Use `i < n` for a sequence of length n.
- Declaring a parameter `int a[5]` still gives a pointer parameter. Use an array reference to enforce the bound.
- Calculating the length from `sizeof` on a pointer measures the pointer. Use `std::size` while you still have the array.
- Returning a pointer into a local array leaves a dangling pointer. Return a `std::array` by value.

## Go deeper

Indexing takes constant time because one offset locates the element. Searching an unsorted array takes linear time in the worst case because a missing value forces n checks. Preserving order when deleting position i requires moving n − i − 1 following elements. If order is irrelevant, overwrite the removed entry with the last useful element and decrement the count. This takes constant work for integers.

A built-in rectangular array `int grid[R][C]` is an array of row arrays. Advancing `grid + 1` skips one complete row of C integers. Each row has its own bounds. Even when storage is adjacent, walking an integer pointer beyond its row to read the next row violates those bounds. Use nested loops or represent the grid as one flat array from the start.

When choosing the function signature, decide whether the exact width belongs to the algorithm. A function that rotates a three-dimensional point benefits from requiring exactly three coordinates. A routine that sums arbitrary samples should accept different lengths. In C++17 a pair of iterators can describe that second input without requiring the function to know the original array type.

## Interview questions

**Q:** Why does indexing start at zero?

The index is the displacement from the first element. Its own displacement is zero.

**Q:** Can you form a pointer one past the end?

Yes. You can use it as a stopping point. You cannot read an element there.

**Q:** Does passing a built-in array normally copy all elements?

An ordinary array parameter adjusts to a pointer. A reference parameter can preserve the complete type without copying.

**Q:** Can a fixed array have zero elements?

`std::array<T, 0>` is supported. Standard built-in array declarations require a positive bound.

**Q:** When would you prefer a vector even if the length never changes?

When you only learn the length at runtime or need to keep a large buffer out of local stack storage.

## Practice

- [Pointer basics](/languages/cpp/arrays-strings/pointers-basics) explains address arithmetic.
- [Vector](/languages/cpp/stl/vector) covers growing storage and invalidation.
- [Debugging practice](/debug) lets you rehearse boundary checks.

## Key takeaways

- Valid indices run from zero through length minus one for nonempty arrays.
- Preserve the length whenever you pass a range.
- Distinguish the physical bound from the number of useful entries.
