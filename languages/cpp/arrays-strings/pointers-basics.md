---
title: "C++ Pointers Basics"
description: "Read pointer declarations, trace changes through aliases, and walk an array safely using a one-past-the-end pointer."
importance: "🔥 High Frequency"
emoji: "📍"
difficulty: intermediate
---

A pointer is a value that can designate an object by its address. Interviewers ask you to trace pointers because two lines that look almost identical can change completely different objects.

## In plain English

Imagine a sticky note with a locker number written on it. You can replace the number on the note, or you can open the locker and replace its contents. Copying the note gives another person directions to the same locker.

There are limits to that model. A blank note gives no directions. An old note might still have a number even after the locker has been removed. You need to know both where to go and whether the locker still exists.

## How it works

In `int value = 20;`, the name `value` identifies an integer object. The expression `&value` takes its address. In `int* p = &value;`, the star in the declaration says that `p` holds a pointer to an integer.

Inside an expression, `*p` means “the object that p points to.” This operation is called **dereferencing**. It lets you read or write that object. The pointer itself is also an object with its own address.

| Expression | Type here | Meaning |
| --- | --- | --- |
| `value` | `int` | The original number |
| `&value` | `int*` | Address of the number |
| `p` | `int*` | A stored address |
| `*p` | `int` | Another way to access the number |
| `&p` | `int**` | Address of the pointer variable |

An **alias** is another way to reach the same object. If `p` and `q` both point to `value`, a write through one is visible through the other. A pointer can also hold `nullptr`, a special value indicating no target.

> [!TIP]
> Draw each pointer as a separate box with an arrow. For assignment to `p`, redraw the arrow. For assignment to `*p`, follow the arrow and change the destination box.

## Worked example

Start with two local integers, `a = 20` and `b = 7`. Label their addresses A and B so the trace works regardless of where the compiler places them.

| Statement | p points to | q points to | a | b |
| --- | --- | --- | --- | --- |
| `int* p = &a;` | A | Undeclared | 20 | 7 |
| `int* q = p;` | A | A | 20 | 7 |
| `*q += 3;` | A | A | 20 + 3 = 23 | 7 |
| `p = &b;` | B | A | 23 | 7 |
| `*p = *q;` | B | A | 23 | 23 |
| `++*p;` | B | A | 23 | 23 + 1 = 24 |

Copying `p` copies the address stored at that moment. Redirecting `p` later leaves `q` alone. At the end of the block the local pointers and integers all reach the ends of their lifetimes. Taking an address required no separate allocation.

## Code

### Distinguish an address copy from a value copy

```cpp
#include <iostream>

int main() {
    int a = 20, b = 7;
    int* p = &a;
    int* q = p;
    std::cout << *p << ' ' << (p == q) << '\n';
    *q += 3;
    p = &b;
    *p = *q;
    ++*p;
    std::cout << a << ' ' << b << ' ' << (p == q) << '\n';
    // 20 1
    // 23 24 0
}
```

Comparing the pointers asks whether they identify the same integer here. Printing the comparison gives a reproducible result even when the actual addresses change between executions.

### Search a range without copying it

```cpp
#include <iostream>
#include <iterator>

const int* first_negative(const int* current, const int* end) {
    while (current != end) {
        if (*current < 0) return current;
        ++current;
    }
    return nullptr;
}

int main() {
    int data[]{8, 0, -4, 3};
    const int* hit = first_negative(data, std::end(data));
    if (hit) std::cout << *hit << ' ' << hit - data << '\n';
    std::cout << (first_negative(data, data + 2) == nullptr) << '\n';
    // -4 2
    // 1
}
```

The function expects pointers delimiting a valid range in one array. It reads the first position and excludes the end. Advancing the local pointer steps by one integer. The first search skips 8 and 0, so subtracting the start gives an offset of 2. The second search excludes the negative element.

`const int*` prevents writes to the integer through this pointer. The pointer can still move. The returned address remains useful because the caller's array is alive.

## Gotchas

Parentheses can decide whether an increment changes the address or the integer.

```cpp
#include <iostream>

int main() {
    int a[]{4, 9};
    int* p = a;
    int old = *p++;
    std::cout << old << ' ' << *p << '\n';
    (*p)++;
    std::cout << a[0] << ' ' << a[1] << '\n';
    // 4 9
    // 4 10
}
```

| Expression | What happens |
| --- | --- |
| `*p++` | Read through the old pointer here, then use the advanced pointer in subsequent statements |
| `(*p)++` | Increment the selected integer |
| `int* const fixed = a;` | The pointer cannot be redirected, but the integer can change |
| `int* x, y;` | Only x is a pointer, so declare them separately for clarity |

> [!WARNING]
> A non-null pointer can still dangle, meaning its target's lifetime has ended. Reading that object through the pointer has undefined behavior. A null check alone cannot prove lifetime.

## Common mistakes

- Declaring a local `int* p;` and testing it reads an uninitialized value. Initialize it to a valid address or `nullptr`.
- Returning the address of a local integer loses the object when the function returns. Return its value instead.
- Checking `*current` before comparing with `end` can read past the array. Check the range first.
- Calling `delete` on the address of an ordinary local object causes undefined behavior. Leave cleanup to the scope that owns it.

## Go deeper

Pointer arithmetic is defined in terms of array elements. Forming a pointer one position beyond the array is allowed, which makes the same loop work for empty ranges. Advancing past that boundary is already invalid even without a read. Subtract pointers within the same array, including its end, only when the difference fits `std::ptrdiff_t`, the signed type for pointer differences.

This matters in code review. Computing an unchecked candidate pointer and then asking whether it passed the end can be too late. Validate a numeric offset against the available length before forming the pointer. Use a strict bound for an element and allow equality only for a boundary.

The same distinction explains a common debugging surprise with character pointers. Inserting a `const char*` into an output stream normally asks it to print a null-terminated string. If you intended to inspect the pointer value, cast a valid object pointer to `const void*` before printing. The printed address format depends on the implementation. Never treat an unterminated character buffer as a string.

## Interview questions

**Q:** Does copying a pointer duplicate the object?

No. Both pointers can access the same object until redirected or invalidated.

**Q:** Why pass a pointer instead of a reference?

A pointer can explicitly represent an absent argument. A reference suits a required live object.

**Q:** Can a function redirect the caller's pointer?

A pointer passed by value is a local copy. Return the new address or accept a reference to the pointer.

**Q:** Is dereferencing expensive?

Accessing one integer takes constant work in the usual algorithm model. Actual memory latency depends on where the data resides.

**Q:** Who owns the result of `first_negative`?

The caller owns the array. The result borrows an element and must never independently release it.

## Practice

- [Arrays](/languages/cpp/arrays-strings/arrays) explains bounds and layout.
- [Pointers and ownership](/languages/cpp/memory-management/pointers) explores lifetime decisions.
- [Debugging practice](/debug) helps you trace aliasing bugs.

## Key takeaways

- Keep the pointer and its target in separate mental boxes.
- Check both lifetime and range before dereferencing.
- Use one-past pointers only as boundaries.
