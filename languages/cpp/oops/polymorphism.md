---
title: "C++ Polymorphism"
description: "Predict C++ virtual calls by separating static type from dynamic type, then trace slicing, default arguments, and cleanup."
importance: "🔥 High Frequency"
emoji: "🎭"
difficulty: intermediate
---

Polymorphism lets one piece of code work with objects that implement an operation in different ways. Interviewers use virtual calls to test whether you can separate what the compiler selects from what depends on the actual object at runtime.

## In plain English

Imagine a drawing instructor telling every student to draw the shape on their card. One student has a circle and another has a square. The instruction is identical, but each student follows a different drawing procedure.

The instructor needs a promise that every card supports drawing. A C++ interface makes that promise. The object carrying out the request supplies the particular behavior.

## How it works

The **static type** comes from the expression the compiler sees. In a function taking `const Shape& shape`, the expression `shape` has static type `const Shape`. The **dynamic type** identifies the actual most-derived object, which might be a Circle or Square.

A virtual member function permits **dynamic dispatch**, selecting an implementation according to that actual object. A derived declaration marked `override` asks the compiler to verify that it overrides a base virtual function. A declaration ending in `= 0` can make a virtual function **pure virtual**, requiring a concrete derived class to provide a non-pure final implementation.

| Decision | When it is made |
| --- | --- |
| Is the member name available through Shape? | Compile time |
| Which parameter list matches the arguments? | Compile time |
| Which default argument fills a missing input? | Compile time |
| Which override runs for an ordinary virtual call? | According to the dynamic type |
| Which ordinary nonvirtual member runs? | According to static lookup and overload selection |

A class that declares or inherits at least one pure virtual function without a final overrider is **abstract**. You can declare references and pointers to it, but cannot create a standalone instance. This makes it useful for specifying a common interface.

> [!TIP]
> For each call, write down the type of the expression before the dot or arrow, then identify the complete object behind it. Only after that check whether the selected member is virtual.

## Worked example

A renderer accepts a reference to Shape. The caller supplies first a Circle and then a Square. Both objects have automatic storage duration, so their lifetimes follow the enclosing block.

| Step | Compiler view | Actual object | Action |
| --- | --- | --- | --- |
| Construct locals | Circle and Square declarations | Circle, then Square | Initialize each base before its derived part |
| Call `render(circle)` | Bind a Shape reference | Circle | No Shape copy |
| Execute `shape.draw()` | Select virtual Shape function | Circle | Run Circle override |
| Call `render(square)` | Bind another Shape reference | Square | No Shape copy |
| Execute same expression | Same virtual function | Square | Run Square override |
| Leave block | Destroy locals | Square, then Circle | Each derived part precedes its base in cleanup |

Both calls reach the same source line. The different output follows from the identity of the object bound to the parameter.

## Code

### Render through an abstract interface

```cpp
#include <iostream>

struct Shape {
    virtual void draw() const = 0;
    virtual ~Shape() = default;
};

struct Circle : Shape {
    void draw() const override { std::cout << "circle\n"; }
};

struct Square : Shape {
    void draw() const override { std::cout << "square\n"; }
};

void render(const Shape& shape) {
    shape.draw();
}

int main() {
    Circle circle;
    Square square;
    render(circle);
    render(square);
    // circle
    // square
}
```

The trailing `const` is part of the override requirements. Removing it from Circle's method makes the declaration fail the override check. The base destructor supports safe deletion through a Shape pointer even though this example needs no dynamic allocation.

### Store different objects in one collection

```cpp
#include <iostream>
#include <memory>
#include <vector>

struct Shape {
    virtual void draw() const { std::cout << "shape\n"; }
    virtual ~Shape() = default;
};

struct Circle : Shape {
    void draw() const override { std::cout << "circle\n"; }
};

int main() {
    std::vector<std::unique_ptr<Shape>> gallery;
    gallery.push_back(std::make_unique<Circle>());
    gallery.push_back(std::make_unique<Shape>());
    for (const auto& item : gallery) item->draw();
    Shape copy = *gallery.front();
    copy.draw();
    // circle
    // shape
    // shape
}
```

Here Shape is concrete so we can demonstrate **slicing**. The vector stores owning pointers. Dereferencing the first reaches the original Circle. Creating a separate Shape value copies only the base portion, so the last call uses Shape behavior. Automatic destruction of the vector releases its owned objects.

## Gotchas

A default argument and a virtual function body can come from different classes.

```cpp
#include <iostream>

struct Base {
    virtual void print(int n = 1) const { std::cout << "base " << n << '\n'; }
    virtual ~Base() = default;
};

struct Derived : Base {
    void print(int n = 2) const override {
        std::cout << "derived " << n << '\n';
    }
};

int main() {
    Derived d;
    const Base& b = d;
    b.print();
    d.print();
    b.Base::print();
    // derived 1
    // derived 2
    // base 1
}
```

| Call | Why it prints that line |
| --- | --- |
| `b.print()` | Base supplies 1 and Derived supplies the body |
| `d.print()` | Derived supplies both 2 and the body |
| `b.Base::print()` | Explicit qualification suppresses virtual dispatch |

## Common mistakes

- Defining a same-named derived method without a virtual base operation leaves base calls statically bound. Declare the intended operation virtual.
- Missing a parameter or const qualifier can create a different function. Mark overrides explicitly to catch mismatches.
- Storing concrete derived values in a vector of base objects slices them. Store owning pointers when runtime identity matters.
- Deleting a derived object through a base pointer with a nonvirtual destructor causes undefined behavior in C++17. Use a virtual destructor for that ownership model.
- Giving different default arguments to overrides makes results depend on the caller's static view. Put the default in one nonvirtual wrapper.

## Go deeper

A common implementation stores a hidden pointer in a polymorphic object that leads to a table of virtual function addresses, often called a **vtable**. An indirect call can load the relevant entry and invoke it. Multiple inheritance can require adjusting the receiver address when a base subobject starts at a different offset. C++ specifies behavior without requiring this layout.

If the compiler proves the dynamic type, it can replace a virtual call with a direct call, a process called **devirtualization**. That may enable inlining. When comparing designs, include object placement and memory access. Traversing separately allocated objects via pointers can have different costs from traversing contiguous values even before dispatch matters.

During a base constructor or destructor, virtual calls on the object under construction or destruction resolve within the active class hierarchy up to that class. A base constructor cannot safely rely on an override in a derived part that has yet to initialize.

## Interview questions

**Q:** What is the difference between overloading and overriding?

Overloading offers different parameter lists under one name. Overriding supplies a new implementation of an inherited virtual operation.

**Q:** Does runtime polymorphism require heap allocation?

No. A base reference to a local derived object supports virtual calls.

**Q:** Can a virtual destructor be pure virtual?

Yes. It still needs a definition because derived object destruction must run the base destructor.

**Q:** Can a constructor be virtual?

No. Use a factory function returning an owning base pointer when the concrete type depends on runtime input.

**Q:** When might templates replace virtual dispatch?

When concrete types are known at compile time and the same algorithm works for each, a function template can generate type-specific calls without a shared base.

## Practice

- [Inheritance](/languages/cpp/oops/inheritance) traces base subobjects.
- [Templates](/languages/cpp/advanced/templates) covers compile-time alternatives.
- [Code review](/code-review) lets you look for slicing and lifetime errors.

## Key takeaways

- Separate compile-time member selection from runtime implementation choice.
- Preserve dynamic identity through references and pointers.
- Use override checks and a destructor suited to the ownership model.
- Keep default arguments and constructor behavior predictable.
