---
title: "Java Inheritance"
description: "Use extends, super, and @Override cleanly, avoid fragile inheritance hierarchies, and understand dynamic dispatch."
importance: "🔥 High Frequency"
emoji: "🌳"
difficulty: beginner
---

Inheritance lets one class (**subclass**) reuse fields and methods from another class (**superclass**) via `extends` and customize behavior via method overriding. Interviewers test inheritance carefully—not just syntax like `super`, but dynamic dispatch, why Java forbids multiple class inheritance, and when **composition** beats inheritance.

## In plain English

Think of inheritance like specialized templates built from a general template. A general `Employee` profile stores `name` and `calculatePay()`. A `SalariedEmployee` *is an* `Employee` with an annual salary rule, while an `HourlyEmployee` *is an* `Employee` with hours times rate.

Instead of copy-pasting `name` and shared HR logic into every file, you put shared parts in `Employee` and let subclasses inherit them, overriding only `calculatePay()`. The danger is stretching "is-a" too far—like making `Stack` extend `Vector` (which Java's standard library actually did in early versions!), exposing random-access `add(0, x)` methods that break stack rules.

## How it works

In Java, an ordinary class other than `Object` implicitly extends `java.lang.Object` unless it explicitly names a single parent via `extends`.

```text
                Object
                  ▲
                  │ (implicit)
               Animal
         # name: String
         + speak(): void
                  ▲
         ┌────────┴────────┐
        Dog               Cat
    + speak()         + speak()
    + fetch()         + purr()
```

### Core mechanics

- **Single class inheritance**: A class can `extends` only **one** superclass, eliminating the C++ "diamond problem" where two parent classes carry conflicting fields or method implementations. (A class can still implement multiple [interfaces](/languages/java/oops/interfaces).)
- **`super` keyword**:
  - `super(...)`: Calls the parent constructor (if neither `this(...)` nor `super(...)` appears, `javac` inserts `super()`).
  - `super.method()`: Invokes the parent's version of an overridden method.
- **Method overriding & `@Override`**: Redefining an inherited instance method with the same signature. Always annotate with `@Override` so the compiler catches typos in the method name or parameter types instead of silently creating a separate overloaded method.
- **Visibility rules**: Overriding methods can widen visibility (e.g., `protected` -> `public`), never narrow it (`public` -> `private` fails to compile), and cannot throw broader checked exceptions than the parent signature.

> [!TIP]
> You cannot override `private`, `static`, or `final` methods. Defining a `static` method with the same signature in a subclass only **hides** the parent method—calling it depends on the variable's compile-time type, not the runtime object!

## Worked example

Trace what happens with **dynamic method dispatch** (runtime polymorphism) when a `Animal` reference holds a `Dog` object on the heap:

```java
class Animal {
    String kind = "Animal";
    void speak() { System.out.println("..."); }
    static void identify() { System.out.println("Static Animal"); }
}

class Dog extends Animal {
    String kind = "Dog";
    @Override void speak() { System.out.println("Woof"); }
    static void identify() { System.out.println("Static Dog"); }
}

public class DispatchTrace {

    public static void main(String[] args) {
        Animal pet = new Dog();
        System.out.println(pet.kind);
        pet.speak();
        pet.identify();
    }
}
```

Execute: `Animal pet = new Dog();` then read `pet.kind`, call `pet.speak()`, and call `pet.identify()`:

| Step | Expression | Resolved by | Why | Output / Value |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `Animal pet = new Dog();` | Compiler + Heap | Variable type is `Animal`; heap object is `Dog`. | Valid upcast |
| 2 | `pet.kind` | **Compile time** (`Animal`) | Fields are **not** polymorphic in Java; `Dog.kind` hides `Animal.kind`. | `"Animal"` |
| 3 | `pet.speak()` | **Runtime** (`Dog` vtable) | `invokevirtual` inspects actual heap object class (`Dog`). | `"Woof"` |
| 4 | `pet.identify()` | **Compile time** (`Animal`) | `static` methods bind via `invokestatic` on declared type `Animal`. | `"Static Animal"` |
| 5 | `pet.fetch()` (if added) | Compile error | Compiler only allows methods declared on static type `Animal` unless cast. | Does not compile |

Notice the rule: **only instance methods are dynamically dispatched at runtime**. Fields and `static` methods resolve strictly from the declared reference type!

## Code

### 1. Constructor chaining with `super`, `@Override`, and `final`

In these Java 21 examples, superclass construction precedes subclass field initializers and the rest of the constructor body.

```java
class Employee {
    private final String name;

    Employee(String name) {
        this.name = name;
    }

    public String getName() { return name; }

    public double monthlyPay() {
        return 0.0;
    }
}

class SalariedEmployee extends Employee {
    private final double annualSalary;

    SalariedEmployee(String name, double annualSalary) {
        super(name); // Must run before subclass statements
        this.annualSalary = annualSalary;
    }

    @Override
    public double monthlyPay() {
        return annualSalary / 12.0;
    }
}

public class InheritanceDemo {
    public static void main(String[] args) {
        Employee emp = new SalariedEmployee("Nora", 120_000);
        System.out.println(emp.getName() + " monthly: " + emp.monthlyPay());
    }
}
// Output:
// Nora monthly: 10000.0
```

Because `Employee` has no zero-argument constructor, omitting `super(name);` causes a compile-time error: `constructor Employee in class Employee cannot be applied to given types`.

### 2. Why composition often beats inheritance

Suppose you want a `CountingSet` that counts every item ever added. Inheriting from `HashSet` breaks when `addAll()` internally calls `add()`—double-counting every item! Wrapping (`composition`) avoids fragile dependence on `HashSet`'s internals.

```java
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

// Fragile inheritance: HashSet.addAll() calls add(), causing double counts!
class BrokenCountingSet<E> extends HashSet<E> {
    int addCount = 0;

    @Override public boolean add(E e) {
        addCount++;
        return super.add(e);
    }

    @Override public boolean addAll(Collection<? extends E> c) {
        addCount += c.size();
        return super.addAll(c); // Super internally calls our overridden add()!
    }
}

// Robust composition: forwards to an internal Set
class SafeCountingSet<E> {
    private final Set<E> delegate = new HashSet<>();
    int addCount = 0;

    public boolean add(E e) {
        addCount++;
        return delegate.add(e);
    }

    public boolean addAll(Collection<? extends E> c) {
        addCount += c.size();
        return delegate.addAll(c); // Calls delegate's own add(), not ours
    }
}

public class CompositionVsInheritance {
    public static void main(String[] args) {
        BrokenCountingSet<String> broken = new BrokenCountingSet<>();
        broken.addAll(List.of("a", "b", "c"));
        System.out.println("Broken count (expected 3): " + broken.addCount);

        SafeCountingSet<String> safe = new SafeCountingSet<>();
        safe.addAll(List.of("a", "b", "c"));
        System.out.println("Safe count (expected 3): " + safe.addCount);
    }
}
// Output:
// Broken count (expected 3): 6
// Safe count (expected 3): 3
```

That classic *Effective Java* example demonstrates the **fragile base class** problem in the example above: `BrokenCountingSet` reports `6` instead of `3` because `super.addAll` self-invokes `this.add()`.

## Gotchas

| Gotcha | What happens | Fix |
| :--- | :--- | :--- |
| Omitting `@Override` on a typo | `boolean equals(Point p)` overloads instead of overriding `equals(Object)` | Always write `@Override` so `javac` verifies the signature |
| Downcasting without checking | `Dog d = (Dog) animal;` throws `ClassCastException` if `animal` is a `Cat` | Use `if (animal instanceof Dog d)` (Java 16+ pattern matching) |
| Overriding `static` methods | Method resolves by variable type (`Animal.f()`), not runtime object (`Dog`) | Never rely on polymorphism for `static` methods |
| Covariant return types surprise | Overriding `Animal copy()` with `Dog copy()` *is* valid in Java | Remember subclasses can return a narrower subtype on override |

```java
class Parent {}
class Child extends Parent {
    void bark() { System.out.println("Child action"); }
}

public class DowncastGotcha {
    public static void main(String[] args) {
        Parent p = new Parent();
        if (p instanceof Child c) { // Pattern matching instanceof: safe!
            c.bark();
        } else {
            System.out.println("Not a Child; avoided ClassCastException");
        }
    }
}
// Output:
// Not a Child; avoided ClassCastException
```

> [!WARNING]
> **Liskov Substitution Principle (LSP) trap**: Making `Square extends Rectangle` fails if callers expect `r.setWidth(5); r.setHeight(4); assert r.area() == 20;`. If changing width silently changes height, `Square` violates `Rectangle`'s contract and breaks polymorphic callers.

## Common mistakes

1. **Relying on an implicit `super()`**. If the parent now requires an argument, each subclass constructor chain must reach a suitable parent constructor, such as `super(id)`.
2. **Omitting `@Override` when overriding `equals` or `hashCode`**: Writing `public boolean equals(User other)` creates a brand-new overload while `HashMap` still calls `Object.equals(Object)`, causing silent lookup failures.
3. **Extending classes just to share utility code**: Pulling unrelated helpers into a `BaseController` creates tight coupling and burns Java's single `extends` slot; inject helper components via **composition** instead.
4. **Assuming `private` methods are overridden**: Declaring a `private` method with the same name in a subclass defines an unrelated method; `@Override` will reject it at compile time.
5. **Breaking Liskov Substitution in overrides**: Throwing `UnsupportedOperationException` or changing observable postconditions in a subclass method breaks callers programmed against the superclass contract.

## Go deeper

How does the JVM actually execute `pet.speak()` in `O(1)` time without scanning class trees on every call? Each loaded class gets a **vtable** (virtual method table)—an array of function pointers indexed by fixed slot numbers. When `Dog extends Animal`, `Dog`'s vtable copies `Animal`'s method slots in the exact same positions, then overwrites the slot for `speak()` with a pointer to `Dog.speak()`. At runtime, `invokevirtual` simply reads the object's `Klass` pointer and jumps to `vtable[slot]`.

And what happens when you call `super.speak()` inside `Dog`? Instead of `invokevirtual` (which would re-dispatch to `Dog.speak()` in an infinite loop!), `javac` emits **`invokespecial`**, bypassing virtual dispatch and jumping statically to `Animal.speak()`. Finally, HotSpot's JIT tracks call sites with inline caches: if most objects reaching `pet.speak()` are `Dog`, the JIT may guard the class pointer and inline `Dog.speak()` directly—meaning clean OOP polymorphism often costs zero virtual-call overhead in steady state!

## Interview questions

**Q:** Why does Java allow single inheritance for classes but multiple inheritance for interfaces?
Classes hold instance fields and constructor initialization state. Allowing a class to extend two superclasses creates ambiguity over duplicated fields, constructor execution order, and conflicting method implementations (the diamond problem). Interfaces carry no instance state, avoiding state ambiguity.

**Q:** What is the difference between `super()` and `this()` in constructors?
`super(...)` invokes a constructor on the immediate parent class; `this(...)` delegates to an overloaded constructor in the same class. Java 21 requires any explicit invocation to come first. Java 25 permits restricted statements before it. In either case, a constructor cannot use both directly.

**Q:** Why should you always use the `@Override` annotation?
`@Override` tells the compiler to verify that a parent class or interface actually declares that exact signature. Without it, a parameter-type mistake (such as `equals(Foo)` instead of `equals(Object)`) compiles silently as an overload rather than overriding.

**Q:** What happens when a subclass defines a field or `static` method with the same name as its superclass?
Neither fields nor `static` methods are overridden; they are **hidden**. Accessing the field or calling the static method resolves at compile time based on the variable's declared type, not the runtime object on the heap.

**Q:** When should you prefer composition over inheritance?
Prefer composition whenever the relationship is "has-a" rather than strict "is-a", when you need behavior from multiple sources, or when extending a class whose internal self-calls (`addAll` calling `add`) are outside your control.

**Q:** What is the Liskov Substitution Principle in one concrete example?
Anywhere a program expects a `Parent`, substituting any `Child` must preserve all contracts callers depend on. For example, a subclass of a mutable container must honor promised insertions. Java's `List.add` is optional, so an unmodifiable list may reject it without violating `List`.

## Practice

- Compare concrete inheritance with partial templates in [Java Abstraction](/languages/java/oops/abstraction).
- Understand multiple type inheritance in [Java Interfaces](/languages/java/oops/interfaces).
- Spot `equals` overload and inheritance bugs in [Debug Drills](/debug) or practice OOP design in [Code Review](/code-review).

## Key takeaways

- A Java class can `extends` one parent class (and implicitly extends `Object`); constructors chain upward via `super(...)`.
- Only non-`private`, non-`static`, non-`final` instance methods use **dynamic dispatch** (`vtable`); fields and `static` methods bind to the declared reference type.
- Always annotate overrides with `@Override` to turn accidental overload typos into compile errors.
- Favor **composition over inheritance** to avoid fragile base classes and rigid hierarchies, and honor the Liskov Substitution Principle in subclasses.
