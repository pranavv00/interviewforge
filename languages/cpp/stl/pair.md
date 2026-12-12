---
title: "C++ STL Pair"
description: "A simple container to store two heterogeneous objects of arbitrary types."
importance: "🔥 High Frequency"
emoji: "👫"
difficulty: beginner
---

# C++ STL Pair

## 📘 What is it
`std::pair` is a structural template that provides a way to store two objects as a single unit. The objects can be of different types.

## ⚡ When to use
Extremely useful in competitive programming and interview problems for returning multiple values from a function, or storing associated data in maps and sets.

## 🧠 Time complexity
- Access: $O(1)$ (via `first` and `second` members).
- Comparison: $O(1)$ (lexicographical).

## 💻 Code example
```cpp
#include <utility>
#include <iostream>

std::pair<int, string> p = {1, "Forge"};
std::cout << p.first << " " << p.second; // 1 Forge
```

## ❌ Common mistakes
- Confusing `first` and `second`.
- Forgetting that pairs are compared lexicographically (first is compared, then second if first is equal).
