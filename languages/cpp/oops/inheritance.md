---
title: "C++ Inheritance"
description: "Trace base and derived lifetimes, choose inheritance or composition, and explain slicing, virtual destructors, and diamonds."
importance: "🔥 High Frequency"
emoji: "🌳"
difficulty: intermediate
---

Inheritance lets a derived class build on a base class and, with public inheritance, serve as that base in client code. Interviewers want you to justify that relationship and predict exactly which parts of an object get constructed, copied, and destroyed.

## In plain English

A dog is an animal. A shelter worker who knows how to offer food to an animal can offer food to a dog without learning a separate feeding procedure. A dog also has a collar, but asking a collar to eat makes no sense.

The first relationship is a candidate for public inheritance. The second suggests **composition**, where one object contains another. A useful test is to imagine handing the new type to a person who knows only the original instructions. Every promise in those instructions must still hold.

## How it works

The declaration `class Dog : public Animal` means each Dog contains an Animal **base subobject**, the part of the complete Dog that represents its Animal state. A function taking `const Animal&` can refer to this part of a Dog without copying it.

Public inheritance preserves the base's public interface. The base's private data remains part of the object, accessible through the base's own authorized operations. A derived member cannot directly read private base fields merely because it inherits from that base.

| Inheritance mode | Base public members become | Base protected members become |
| --- | --- | --- |
| `public` | Public | Protected |
| `protected` | Protected | Protected |
| `private` | Private | Private |

The default mode is private when the derived type uses `class` and public when it uses `struct`. State the mode explicitly in an interview to make your design visible.

A **virtual function** allows a derived class to supply an implementation selected according to the actual object at runtime. Mark the derived declaration `override` so the compiler checks that it really replaces a virtual function. Ordinary nonvirtual functions are selected using the type visible to the compiler.

> [!TIP]
> Use public inheritance when every supported operation on the base still makes sense for the derived type. If you mainly need a helper's implementation, store the helper as a member.

## Worked example

Construct a Dog with a Collar data member, call the inherited feeding operation, then leave the block. The base, member, and complete object each have a distinct role.

| Runtime step | Parts ready for use | Event |
| --- | --- | --- |
| Enter Dog construction | Base under construction | Animal constructor body runs |
| Initialize collar | Animal complete | Collar constructor body runs |
| Enter Dog constructor body | Animal and Collar complete | Dog finishes initialization |
| Call through Animal reference | Complete Dog | Inherited `eat` runs |
| Leave block | Members and base still available | Dog destructor body runs |
| Destroy member | Animal still available | Collar destructor runs |
| Destroy base | Animal being destroyed | Animal destructor runs |

The order comes from the class definitions. Reordering entries in a constructor's initializer list cannot make a data member initialize before a direct nonvirtual base.

## Code

### Observe construction and destruction

```cpp
#include <iostream>

struct Animal {
    Animal() { std::cout << "animal\n"; }
    void eat() const { std::cout << "eating\n"; }
    virtual ~Animal() { std::cout << "end animal\n"; }
};

struct Collar {
    Collar() { std::cout << "collar\n"; }
    ~Collar() { std::cout << "end collar\n"; }
};

class Dog : public Animal {
    Collar collar_;
public:
    Dog() { std::cout << "dog\n"; }
    void bark() const { std::cout << "barking\n"; }
    ~Dog() override { std::cout << "end dog\n"; }
};

int main() {
    Dog dog;
    const Animal& animal = dog;
    animal.eat();
    dog.bark();
    // animal
    // collar
    // dog
    // eating
    // barking
    // end dog
    // end collar
    // end animal
}
```

The Animal reference exposes `eat`. The Dog expression also exposes `bark`. The reference does not own the dog, so ending the reference's scope creates no additional destruction sequence.

### Own a derived object through the base

```cpp
#include <iostream>
#include <memory>

struct Animal {
    virtual ~Animal() { std::cout << "animal cleanup\n"; }
};

struct Dog : Animal {
    ~Dog() override { std::cout << "dog cleanup\n"; }
};

int main() {
    std::unique_ptr<Animal> pet = std::make_unique<Dog>();
    pet.reset();
    // dog cleanup
    // animal cleanup
}
```

The smart pointer owns a Dog through an Animal pointer. Its default deletion operation uses the base pointer type. The virtual destructor makes deletion start with the actual Dog. Removing virtual destruction from the base and deleting this way would cause undefined behavior.

## Gotchas

**Slicing** happens when a new base value is constructed from a derived object and only the base part is copied.

```cpp
#include <iostream>

struct Animal {
    virtual const char* sound() const { return "unknown"; }
    virtual ~Animal() = default;
};

struct Dog : Animal {
    const char* sound() const override { return "woof"; }
};

int main() {
    Dog dog;
    Animal copy = dog;
    const Animal& view = dog;
    std::cout << copy.sound() << ' ' << view.sound() << '\n';
    // unknown woof
}
```

| Operation | Consequence |
| --- | --- |
| `Animal copy = dog` | Creates an independent Animal, losing Dog behavior |
| `const Animal& view = dog` | Preserves the complete object's identity |
| `class Dog : Animal` | Private inheritance prevents ordinary outside conversion to the base |
| `struct Dog : Animal` | Public inheritance permits that conversion when unambiguous |

## Common mistakes

- Using inheritance solely to share a utility creates an unnecessary public relationship. Prefer a member or a free function.
- Expecting direct access to a private base field causes a compile error. Provide a controlled base operation.
- Omitting `override` can hide a signature mismatch such as a missing trailing const. Let the compiler check the intended override.
- Passing a derived instance to a base value parameter slices it. Borrow a base reference when preserving behavior matters.
- Assuming `std::unique_ptr<Base>` repairs an unsafe base deletion ignores its deleter, which deletes through `Base*`. (A `std::shared_ptr` created directly from a `Derived*` happens to capture the right deleter, but do not rely on that.) Provide a virtual destructor for ordinary polymorphic deletion.

## Go deeper

In a **diamond**, two intermediate classes inherit from a common base and a final class inherits from both. Ordinary inheritance gives the final object two common-base subobjects, one through each path. An unqualified conversion to that common base is ambiguous. Sometimes two independent states are intended. Select a specific path in that case.

When the design needs one shared base, both intermediate paths can use virtual inheritance. The most-derived class then initializes the shared virtual base before its direct nonvirtual bases. This matters if the shared base requires an argument. Initializers in intermediate constructors do not choose that argument when constructing the final object.

Virtual inheritance solves shared base identity. Virtual member functions solve runtime behavior selection. Neither automatically resolves two competing final overrides of the same shared virtual function. The final class may need to provide its own override.

## Interview questions

**Q:** What makes a public inheritance relationship valid?

A derived object should satisfy the observable requirements promised by the base wherever a client uses it.

**Q:** Are base constructors called automatically?

The base must be initialized. If the derived constructor supplies no initializer, an appropriate default constructor must be available.

**Q:** Can an inherited function use private base data?

Yes. A base member retains its access rights when invoked on a derived object.

**Q:** Why might a base destructor be protected and nonvirtual?

That design can forbid ordinary external deletion through the base while permitting derived object destruction. Use it when clients should never own objects through base pointers.

**Q:** What if a member constructor throws?

Already constructed members and bases are destroyed in reverse completion order. The unfinished derived object's destructor body does not run.

## Practice

- [Polymorphism](/languages/cpp/oops/polymorphism) explores virtual calls.
- [Classes and objects](/languages/cpp/oops/classes-objects) explains member initialization.
- [Mock interviews](/mock) helps you defend a class design.

## Key takeaways

- Use public inheritance for genuine substitution.
- Construct bases before members and destroy them afterward.
- Preserve identity through references or pointers.
- Match the base destructor to the ownership contract.
