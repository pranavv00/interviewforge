---
title: "C++ Loops & Iteration"
description: "Mastering for, while, and do-while loops to handle repetitive tasks."
importance: "⭐ Must Know"
emoji: "🔄"
difficulty: beginner
---

# C++ Loops & Iteration

## 📘 What is it
Loops allow you to execute a block of code multiple times. C++ provides `for`, `while`, and `do-while` loops.

## ⚡ When to use
Use loops to traverse arrays, repeat an operation until a condition is met, or run a continuous process.

## 🧠 Time complexity
- Single loop over $N$ items: $O(N)$
- Nested loops: $O(N^2)$ or higher.

## 💻 Code example
```cpp
// For loop - traversing an array
for (int i = 0; i < 5; i++) {
    std::cout << i << " ";
}

// While loop
int count = 0;
while (count < 5) {
    count++;
}
```

## ❌ Common mistakes
- Infinite loops: Condition never becomes false.
- Off-by-one errors: Starting from 1 instead of 0, or using `<=` instead of `<`.
- Forgetting to increment the loop variable inside a `while` loop.
