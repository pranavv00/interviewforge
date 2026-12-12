---
title: "Java Classes & Objects"
description: "How classes, constructors, this references, and object initialization work in memory when you call new in Java."
importance: "⭐ Must Know"
emoji: "🏗️"
difficulty: beginner
---

A **class** is a blueprint describing data fields and methods, while an **object** is a live instance of that blueprint allocated on the JVM heap. Interviewers test this foundation to see whether you understand object initialization order, constructor chaining, encapsulation, and why `this` cannot exist in `static` contexts.

## In plain English

Think of a **class** as an architectural blueprint for an apartment unit: it lists that every unit has a `unitNumber`, `squareFeet`, and a `lockDoor()` action, yet nobody can live inside a paper drawing.

An **object** is an actual apartment built from that blueprint. Calling `new Apartment("4B", 750)` constructs one physical apartment in the heap building; calling `new Apartment("5A", 900)` constructs a second apartment with its own independent copy of `unitNumber` and `squareFeet`. A `static` field (like `buildingAddress`) belongs to the whole building itself—not to any single apartment.

## How it works

When you write `Person p = new Person("Alice", 25);`, the JVM separates the **reference variable** on the thread stack from the **object instance** on the shared heap:

```text
Thread Stack (main)         JVM Heap
+-----------------+         +---------------------------------+
| p: [0x00001A40] | ------> | Person @ 0x00001A40             |
+-----------------+         |   header: [Mark | Klass]        |
                            |   name:   [0x1B10] -> "Alice"   |
                            |   age:    [ 25 ]                |
                            +---------------------------------+
```

### Anatomy of a Java class

- **Instance fields**: Variables without `static`. Every `new` object gets its own copy on the heap, initialized to defaults (`0`, `false`, `null`) before constructors run.
- **Static fields**: Variables marked `static`. Stored once per loaded class in class metadata/heap mirrors, shared across every instance.
- **Constructors**: Have the exact class name and *no* return type (not even `void`). If you write **no constructors at all**, `javac` synthesizes a no-arg default constructor with the class's accessibility; the moment you declare any constructor, that free default disappears.
- **`this` reference**: An implicit hidden parameter passed to every instance method and constructor, pointing to the current heap object. Used to disambiguate `this.name = name` or chain constructors via `this(...)`.

> [!NOTE]
> `void Person(String name)` declares an ordinary method. It does not supply a constructor, so `new Person("Ada")` fails unless a compatible constructor is declared separately.

## Worked example

Trace the exact JVM **initialization sequence** when `new User("Ada")` executes on a class with a static field initializer, an instance initializer and two constructors:

```java
public class User {
    static int nextId = 100;
    private int id;
    private String name;

    { id = nextId++; } // Instance initializer block

    User() { this("Guest"); }
    User(String name) { this.name = name; }

    public static void main(String[] args) {
        User u = new User("Ada");
        System.out.println(u.id + " " + u.name + " " + nextId);
    }
}
```

| Step | Trigger | What the JVM does in order | State after step |
| :--- | :--- | :--- | :--- |
| 1 | Before launching `User.main` | JVM initializes `static` fields and `static` blocks once. | `User.nextId = 100` |
| 2 | `new User("Ada")` | Allocates zeroed `User` memory on heap (`id=0`, `name=null`). | Heap object `@0x50` |
| 3 | Super constructor | Implicit `super()` (`Object()`) executes first. | `Object` state ready |
| 4 | Field & `{}` blocks | Instance field initializers and `{ ... }` blocks run in source order. | `id = 100`, `User.nextId = 101` |
| 5 | Constructor body | `User(String name)` body executes: sets `this.name = "Ada"`. | `@0x50 {id:100, name:"Ada"}` |
| 6 | Reference bind | Heap address `@0x50` returns and stores in caller's local variable. | `u -> @0x50` |

Understanding this exact sequence (`static once -> zero heap -> super() -> instance fields/blocks -> constructor body`) eliminates confusion around why fields have values before the constructor finishes.

## Code

### 1. Encapsulation, constructor chaining, and `this`

Good classes validate invariants inside constructors and keep fields `private`, using `this(...)` to avoid duplicating validation logic across overloaded constructors.

```java
public class BankAccount {
    private final String owner;
    private long balanceCents;

    public BankAccount(String owner) {
        this(owner, 0L); // Delegates to primary constructor; first statement in Java 21
    }

    public BankAccount(String owner, long initialCents) {
        if (owner == null || owner.isBlank()) {
            throw new IllegalArgumentException("Owner required");
        }
        if (initialCents < 0) {
            throw new IllegalArgumentException("Negative balance");
        }
        this.owner = owner;
        this.balanceCents = initialCents;
    }

    public void deposit(long cents) {
        if (cents > 0) this.balanceCents = Math.addExact(this.balanceCents, cents);
    }

    public String summary() {
        return owner + ": $" + (balanceCents / 100.0);
    }

    public static void main(String[] args) {
        BankAccount a1 = new BankAccount("Maya");
        BankAccount a2 = new BankAccount("Liam", 2500);
        a1.deposit(1500);
        System.out.println(a1.summary());
        System.out.println(a2.summary());
    }
}
// Output:
// Maya: $15.0
// Liam: $25.0
```

With Java 21, `this(owner, 0L);` must be the very first statement inside the constructor, and you cannot call both `this(...)` and `super(...)` in the same constructor.

### 2. Java `record` for immutable data carriers (Java 16+)

When a class is purely immutable data (like a DTO or coordinate pair), a `record` automatically generates `private final` fields, a canonical constructor, accessors, `equals()`, `hashCode()`, and `toString()`. Records are shallowly immutable. Mutable components still need defensive copying.

```java
record Point(int x, int y) {
    // Compact constructor for validation without repeating field assignments
    Point {
        if (x < 0 || y < 0) {
            throw new IllegalArgumentException("Coordinates must be non-negative");
        }
    }
}

public class RecordDemo {
    public static void main(String[] args) {
        Point p1 = new Point(3, 4);
        Point p2 = new Point(3, 4);
        System.out.println(p1);
        System.out.println("x=" + p1.x() + ", equal=" + p1.equals(p2));
    }
}
// Output:
// Point[x=3, y=4]
// x=3, equal=true
```

A `record` replaces 40+ lines of boilerplate getter/equals/hashCode code while guaranteeing value-based equality out of the box.

## Gotchas

| Gotcha | Why it happens | Fix |
| :--- | :--- | :--- |
| Losing the default constructor | Adding `Person(String name)` removes Java's implicit `Person()` no-arg constructor | Add `Person() {}` explicitly if frameworks or tests expect it |
| Copy-reference vs copy-object | `Person b = a;` copies the pointer, so `b.age = 30` mutates `a.age` too | Add a copy constructor `new Person(a)` or make the class immutable |
| Mutable field leaked via getter | Returning `private Date createdAt` or `private List<String> tags` lets callers mutate internals | Return `List.copyOf(tags)` or defensive copies |
| Default `equals()` checks `==` | `Object.equals` compares object identity unless overridden | Override both `equals` and `hashCode` (or use a `record`) |

```java
import java.util.ArrayList;
import java.util.List;

public class DefensiveCopyGotcha {
    private final List<String> roles;

    public DefensiveCopyGotcha(List<String> roles) {
        this.roles = new ArrayList<>(roles); // Defensive copy on input
    }

    public List<String> getRoles() {
        return List.copyOf(roles); // Unmodifiable view on output
    }

    public static void main(String[] args) {
        List<String> input = new ArrayList<>(List.of("USER"));
        DefensiveCopyGotcha account = new DefensiveCopyGotcha(input);
        input.add("ADMIN"); // Caller mutates original list
        System.out.println("Account roles: " + account.getRoles());
    }
}
// Output:
// Account roles: [USER]
```

> [!WARNING]
> Writing `this.roles = roles;` without copying lets external code silently bypass your constructor validation by calling `input.add("ADMIN")` after the object was already constructed.

## Common mistakes

1. **Using `this` inside a `static` method**: `static` methods belong to the class rather than any object instance, so `this` does not exist and fails to compile.
2. **Expecting `new Person()` to still compile after adding a parameterized constructor**: Once you write any constructor, Java stops generating the automatic zero-argument constructor.
3. **Leaving fields `public` instead of encapsulating invariants**: Public mutable fields like `account.balance = -500;` allow any caller to put the object into an illegal state.
4. **Comparing custom objects with `==` or relying on inherited `equals()`**: Without overriding `equals()` and `hashCode()`, two distinct instances of an ordinary class compare unequal because `Object.equals` falls back to `==`.
5. **Forgetting to check `null` references**: Accessing `p.name` when `p` is `null` throws `NullPointerException`—and modern JVMs print which variable was `null` in the message (`HelpfulNullPointerExceptions`).

## Go deeper

In low-level design and concurrency interviews, **immutability** is one of the strongest properties you can give a class. An immutable class (no setters, `final` class or non-overridable factories, `private final` fields, defensive copies of mutable arguments like arrays or `Date`) is automatically **thread-safe** without locks! Under the Java Memory Model (JMM), `final` fields also carry special **safe publication** guarantees: once a constructor finishes without letting `this` escape prematurely ("leaking `this` during construction", e.g., registering `this` in a listener list inside the constructor), any thread reading a reference to that object is guaranteed to see the initialized values of its `final` fields—even without `volatile` or `synchronized`.

Also consider **memory layout**: fields inside a Java object are *not* necessarily laid out in source order in RAM. HotSpot can reorder fields to reduce alignment padding. The precise layout and alignment depend on JVM settings.

## Interview questions

**Q:** What is the difference between a class and an object?
A class is a compile-time blueprint declaring fields, constructors, and methods. An object is a runtime instance of that class allocated on the heap, holding its own copy of instance fields and a class pointer to its metadata.

**Q:** When does Java generate a default no-argument constructor, and when does it stop?
`javac` generates a default no-arg constructor (calling `super()`) **only** when you declare zero constructors in the class. Defining any constructor—even private or parameterized—suppresses the automatic default constructor.

**Q:** Why can't you use `this` or access instance fields without an object inside a `static` method?
Instance fields belong to a specific object on the heap, and `this` is an implicit reference passed into instance methods. A `static` method is bound to the class itself and can be called when zero instances exist, so there is no `this` reference on its stack frame.

**Q:** What are the rules for `this(...)` and `super(...)` in constructors?
In Java 21, if you write a constructor invocation it must come first. Java 25 permits a restricted prologue before it. In both versions, a constructor can call either `this(...)` (to chain to another constructor in the same class) or `super(...)` (explicitly or implicitly, to initialize the parent class), never both.

**Q:** How do you design a truly immutable class in Java?
Make the class `final` (or constructors private with static factories), mark all fields `private final`, omit setters, defensively copy mutable inputs in the constructor, and return copies or unmodifiable views from getters.

**Q:** What happens if you register `this` in an event listener inside a constructor before the constructor finishes?
That is **escaping `this` during construction**: another thread can observe a partially constructed object whose `final` field visibility guarantees have not yet taken effect. Use a private constructor plus a static factory method that constructs first and registers second.

## Practice

- See how objects interact with stack variables in [Java Methods and Parameter Passing](/languages/java/methods/parameter-passing).
- Learn how objects share behavior in [Java Inheritance](/languages/java/oops/inheritance).
- Practice designing clean classes in [Code Review](/code-review) and spotting reference bugs in [Debug Drills](/debug).

## Key takeaways

- A class is a reusable blueprint; each `new` object lives on the heap with its own instance fields, while `static` fields belong to the class once.
- Initialization runs in a fixed order: `static` (once on class initialization) -> zeroed heap allocation -> `super()` -> instance field/initializer blocks -> constructor body.
- Java generates a default no-arg constructor only if you define no constructors at all.
- Protect invariants with `private` fields, constructor validation, defensive copying, and immutable `record` classes where appropriate.
