---
title: "C++ Classes & Objects"
description: "The blocks of Object-Oriented Programming in C++."
importance: "⭐ Must Know"
emoji: "🏗️"
difficulty: beginner
---

# C++ Classes & Objects

## 📘 What is it
A **Class** is a blueprint for creating objects. It contains data members (variables) and member functions (methods). An **Object** is an instance of a class.

## ⚡ When to use
Use classes to model real-world entities, encapsulate data, and implement complex systems in a modular way.

## 🧠 Time complexity
- Object Creation: $O(1)$ (depends on constructor logic).
- Member Access: $O(1)$.

## 💻 Code example
```cpp
class Car {
public:
    string brand;
    void drive() {
        std::cout << "Driving " << brand << endl;
    }
};

int main() {
    Car myCar;
    myCar.brand = "Tesla";
    myCar.drive();
}
```

## ❌ Common mistakes
- Forgetting the `;` at the end of a class definition.
- Accessing `private` members directly from outside the class.
- Not defining a constructor, leading to uninitialized data members.
