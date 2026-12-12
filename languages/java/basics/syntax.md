---
title: "Java Syntax & Basics"
description: "Core structure of a Java program, main method, and class definitions."
importance: "⭐ Must Know"
emoji: "☕"
difficulty: beginner
---

# Java Syntax & Basics

## 📘 What is it
Java is a class-based, object-oriented programming language designed to have as few implementation dependencies as possible. The basic unit of code in Java is a **Class**, and every application must have a `main` method as an entry point.

## ⚡ When to use
Use Java for enterprise-level applications, Android development, and large-scale backend systems where "Write Once, Run Anywhere" (WORA) is essential.

## 🧠 Key Concepts
- **JVM (Java Virtual Machine)**: Executes Java bytecode.
- **JRE (Java Runtime Environment)**: Provides the libraries and JVM to run Java apps.
- **JDK (Java Development Kit)**: Tools needed to develop Java apps (includes JRE + Compiler).

## 💻 Code example
```java
public class HelloWorld {
    // Entry point of the program
    public static void main(String[] args) {
        System.out.println("Hello, Interview Forge!");
    }
}
```

## ❌ Common mistakes
- **Case Sensitivity**: Forgetting that `main` is different from `Main`.
- **File Naming**: The file name must exactly match the `public class` name (e.g., `HelloWorld.java`).
- **Static Context**: Trying to access non-static variables directly from the `static main` method.
