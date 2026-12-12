---
title: "C++ Templates"
description: "Mastering generic programming to write code that works with any data type."
importance: "⭐ Must Know"
emoji: "🧩"
difficulty: advanced
---

# C++ Templates

## 📘 What is it
Templates are a powerful feature in C++ that allow you to write generic code. They are the foundation of the Standard Template Library (STL). You can define functions or classes that work with any data type specified as a template parameter.

## ⚡ When to use
Use templates when you need to perform the same operations on different data types (e.g., a `swap` function or a `Stack` class).

## 🧠 Time complexity
- Compilation: Increased (templates are instantiated at compile-time).
- Runtime: $O(1)$ overhead (same as hand-written code for a specific type).

## 💻 Code example
```cpp
template <typename T>
T myMax(T x, T y) {
    return (x > y) ? x : y;
}

int main() {
    std::cout << myMax<int>(3, 7);    // 7
    std::cout << myMax<double>(3.0, 7.0); // 7.0
}
```

## ❌ Common mistakes
- **Bloat**: Large templates can significantly increase binary size (Code Bloat).
- Compiler Errors: Template errors can be notoriously difficult to read and debug.
- Not putting template definitions in header files (they must be visible to the compiler at instantiation).
