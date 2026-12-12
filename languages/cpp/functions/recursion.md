---
title: "C++ Recursion"
description: "How functions call themselves to solve complex problems with elegant code."
importance: "🔥 High Frequency"
emoji: "🧩"
difficulty: beginner
---

# C++ Recursion

## 📘 What is it
Recursion occurs when a function calls itself, directly or indirectly. It breaks a large problem into smaller sub-problems of the same nature. Every recursive function must have a **Base Case** to prevent infinite recursion.

## ⚡ When to use
Ideal for problems with tree-like structures, sorting algorithms (Merge Sort, Quick Sort), and backtracking (N-Queens, Sudoku).

## 🧠 Time complexity
- Depends on the recurrence relation.
- Simple factorial: $O(N)$
- Fibonacci (unoptimized): $O(2^N)$

## 💻 Code example
```cpp
// Factorial using recursion
int factorial(int n) {
    if (n == 0) return 1; // Base case
    return n * factorial(n - 1); // Recursive step
}
```

## ❌ Common mistakes
- **Stack Overflow**: Too many recursive calls without hitting a base case.
- Forgetting the base case entirely.
- Redundant calculations: Solving the same sub-problem multiple times (unoptimized).
