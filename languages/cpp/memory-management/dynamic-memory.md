---
title: "C++ Dynamic Memory"
description: "Mastering heap allocation with new and delete."
importance: "🔥 High Frequency"
emoji: "🏗️"
difficulty: advanced
---

# C++ Dynamic Memory

## 📘 What is it
Dynamic memory allocation allows you to allocate memory at runtime on the **Heap**. Unlike stack memory, heap memory must be manually managed by the programmer using `new` and `delete`.

## ⚡ When to use
Use dynamic memory when the amount of data is not known at compile-time, or when you need data to persist beyond the scope of a single function.

## 🧠 Time complexity
- Allocation (`new`): $O(1)$ average (depends on allocator).
- Deallocation (`delete`): $O(1)$.

## 💻 Code example
```cpp
// Single variable
int *ptr = new int(5);
delete ptr;

// Array on heap
int *arr = new int[10];
delete[] arr; // Use delete[] for arrays!
```

## ❌ Common mistakes
- **Memory Leaks**: Forgetting to call `delete`.
- **Double Free**: Calling `delete` on the same pointer twice (causes crash).
- Using `delete` instead of `delete[]` for arrays.
- Accessing memory after it has been deleted.
