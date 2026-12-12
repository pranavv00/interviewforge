---
title: "Java Abstraction"
description: "Hide implementation details with abstract classes and interfaces, and know when to choose shared base state over pure contracts."
importance: "⭐ Must Know"
emoji: "🌫️"
difficulty: beginner
---

Abstraction hides *how* a component works internally so callers only depend on *what* operations it promises to perform. In Java OOP and low-level design interviews, you will constantly be asked to design an abstract base class or interface—and defend why you chose one over the other.

## In plain English

Think of a car's dashboard. You interact with a steering wheel, gas pedal, and brake pedal. You do not need to know whether the engine burns gasoline, runs on a lithium-ion battery, or combines both as a hybrid.

Those pedals are an **abstraction** (a contract). A gas engine and an electric motor implement that contract differently under the hood, yet the driver uses the exact same interface. If a class gives different models shared hardware (like a standard chassis and seatbelts) *plus* leaves "accelerate" for each model to fill in, that is an **abstract class**. If it only lists the pedals with no shared engine parts, that is an **interface**.

## How it works

Java implements abstraction through two constructs: **`abstract` classes** (partial abstraction with shared state) and **[interfaces](/languages/java/oops/interfaces)** (behavioral contracts).

```text
                abstract class PaymentProcessor
                - String merchantId   (shared state!)
                + validate()          (concrete shared logic)
                + abstract charge()   (subclass MUST implement)
                         ▲
            ┌────────────┴────────────┐
            │                         │
   StripeProcessor            PaypalProcessor
   + charge() { ... }         + charge() { ... }
```

### Rules of `abstract` classes

- **Cannot be instantiated directly**: `new PaymentProcessor()` fails to compile, even if the class contains zero `abstract` methods. (You *can* create an anonymous subclass `new PaymentProcessor(...) { ... }`.)
- **Can hold constructors and mutable state**: Unlike interfaces, abstract classes can declare `private` or `protected` instance fields and constructors invoked via `super(...)` from subclasses.
- **Mixes concrete and abstract methods**: Concrete methods provide shared template logic (the **Template Method** design pattern); `abstract` methods have no body and must be overridden by the first concrete subclass.
- **Single inheritance**: A class can `extend` only one abstract class, while implementing any number of interfaces.

| Feature | `abstract class` | `interface` |
| :--- | :--- | :--- |
| Instantiable with `new`? | No (unless anonymous subclass) | No (unless anonymous or lambda) |
| Instance fields | Yes (`private`, `protected`, mutable) | No (`public static final` constants only) |
| Constructors | Yes (called via `super()`) | No |
| Multiple inheritance | Extend 1 class | Implement many interfaces |
| Method visibility | `public`, `protected`, package-private, or `private` for concrete helpers | `public` (or `private` helper methods since Java 9) |
| Primary design role | Shared "is-a" base template & state | Decoupled "can-do" capability contract |

> [!TIP]
> In design interviews, reach for an **interface** first to define boundaries between components, and introduce an **abstract class** only when multiple implementations genuinely share state or invariant-enforcing template code.

## Worked example

Trace how the JVM initializes and dispatches calls through an abstract base class (`Shape`) and a concrete subclass (`Circle`):

```java
abstract class Shape {
    private final String name;
    Shape(String name) { this.name = name; }
    abstract double area();
    void printSummary() { System.out.println(name + ": " + String.format(java.util.Locale.ROOT, "%.2f", area())); }
}

class Circle extends Shape {
    private final double radius;
    Circle(double radius) {
        super("Circle");
        this.radius = radius;
    }
    @Override
    double area() { return Math.PI * radius * radius; }
}

public class ShapeTrace {

    public static void main(String[] args) {
        Shape s = new Circle(2.0);
        s.printSummary();
    }
}
```

When `Shape s = new Circle(2.0); s.printSummary();` runs:

| Step | Execution phase | Stack / Heap / Dispatch detail |
| :--- | :--- | :--- |
| 1 | `new Circle(2.0)` | JVM allocates a single `Circle` object on the Heap containing *both* `Shape.name` and `Circle.radius`. |
| 2 | `Circle(2.0)` -> `super("Circle")` | `Circle`'s constructor calls `Shape("Circle")` first, initializing `this.name = "Circle"`, then sets `this.radius = 2.0`. |
| 3 | `s.printSummary()` | Static reference type `Shape` has `printSummary()`, so compiler emits `invokevirtual Shape.printSummary`. |
| 4 | Inside `printSummary()` calls `area()` | `area()` is abstract on `Shape`, so `invokevirtual` checks `Circle`'s vtable and dispatches dynamically to `Circle.area()`. |
| 5 | Return | Computes `4 * Math.PI` (`12.57`) and prints `Circle: 12.57`. |

Notice why abstract classes have constructors even though you cannot instantiate them directly: every concrete subclass instance *contains* the parent's fields and must initialize them cleanly before its own constructor body runs.

## Code

### 1. Template Method pattern with an abstract class

A classic production use of abstraction: the base class locks down the invariant workflow (`process`) while subclasses customize only the varying step (`charge`).

```java
abstract class PaymentProcessor {
    private final String merchantId;

    protected PaymentProcessor(String merchantId) {
        this.merchantId = merchantId;
    }

    // Template method: final so subclasses cannot skip validation
    public final String process(double amount) {
        if (!Double.isFinite(amount) || amount <= 0) {
            return "Rejected invalid amount";
        }
        return charge(merchantId, amount);
    }

    protected abstract String charge(String merchantId, double amount);
}

class CardProcessor extends PaymentProcessor {
    CardProcessor(String merchantId) {
        super(merchantId);
    }

    @Override
    protected String charge(String merchantId, double amount) {
        return "Charged $" + amount + " via card for " + merchantId;
    }
}

public class AbstractionDemo {
    public static void main(String[] args) {
        PaymentProcessor processor = new CardProcessor("merch_42");
        System.out.println(processor.process(49.50));
        System.out.println(processor.process(-10));
    }
}
// Output:
// Charged $49.5 via card for merch_42
// Rejected invalid amount
```

Marking `process(...)` as `final` guarantees every subclass honors the validation check before `charge(...)` runs.

### 2. Combining an interface contract with an abstract skeletal class

Java's own Collections Framework uses this pattern (`List` interface + `AbstractList` skeletal implementation): callers program to the interface, while implementations can optionally extend the base helper.

```java
interface Cache<K, V> {
    V get(K key);
    void put(K key, V value);
    int size();
}

abstract class AbstractBoundedCache<K, V> implements Cache<K, V> {
    protected final int capacity;

    protected AbstractBoundedCache(int capacity) {
        if (capacity <= 0) throw new IllegalArgumentException("capacity must be > 0");
        this.capacity = capacity;
    }

    public boolean isFull() {
        return size() >= capacity;
    }
}

class SimplePairCache extends AbstractBoundedCache<String, String> {
    private String lastKey, lastVal;
    private int count = 0;

    SimplePairCache() { super(1); }

    @Override public String get(String key) { return key.equals(lastKey) ? lastVal : null; }
    @Override public void put(String key, String value) { lastKey = key; lastVal = value; count = 1; }
    @Override public int size() { return count; }
}

public class SkeletalDemo {
    public static void main(String[] args) {
        AbstractBoundedCache<String, String> cache = new SimplePairCache();
        cache.put("env", "prod");
        System.out.println("env=" + cache.get("env") + ", full=" + cache.isFull());
    }
}
// Output:
// env=prod, full=true
```

Callers can still inject any mock `Cache<K, V>` without extending `AbstractBoundedCache`, keeping the public API uncoupled from inheritance.

## Gotchas

| Gotcha | Why it surprises people | Safe fix |
| :--- | :--- | :--- |
| Calling overridable methods in a base constructor | Base constructor runs *before* subclass fields initialize—subclass sees `0`/`null` | Never call non-`final` / abstract methods from constructors |
| Marking an `abstract` class or method `final` | `abstract` demands subclassing/overriding; `final` forbids it -> compile error | Only mark concrete template methods `final`, never the abstract class |
| `private abstract` method | Subclasses cannot see `private` methods, so they could never override them | Use `protected` or `public` for abstract methods |
| Concrete subclass leaves an abstract method unimplemented | Compiler rejects the class unless it is also marked `abstract` | Implement every inherited abstract method |

```java
abstract class Base {
    Base() {
        printValue(); // Trap: dispatches to Child BEFORE Child's field is initialized!
    }
    abstract void printValue();
}

class Child extends Base {
    private int value = 99;
    @Override
    void printValue() {
        System.out.println("Child value during Base(): " + value);
    }
}

public class ConstructorDispatchTrap {
    public static void main(String[] args) {
        new Child();
    }
}
// Output:
// Child value during Base(): 0
```

> [!WARNING]
> Calling an `abstract` or overridable method inside a superclass constructor is a subtle Java bug: `Child.value` is still `0` (its default zero-init value) while `Base()` runs, even though `private int value = 99;` appears directly on the field. Making this primitive `final` with a constant initializer would let the compiler inline `99` and hide the bug.

## Common mistakes

1. **Confusing abstraction with encapsulation**: **Abstraction** hides implementation complexity behind a clean API (`List.sort`, `PaymentProcessor`); **encapsulation** restricts direct access to an object's internal fields (`private` fields + invariant checks).
2. **Reaching for `abstract class` when there is no shared state**: Choosing an abstract class over an interface forces subclasses to burn their single inheritance slot (`extends`) for no benefit and makes unit-test mocking harder.
3. **Leaving abstract classes open without `final` invariants**: If you write a template method in an abstract class, forgetting `final` lets subclasses silently override the skeleton and bypass validation steps.
4. **Calling abstract methods inside constructors**: Leads to uninitialized subclass state (`0` / `null`) when the constructor runs top-down from `Object` -> superclass -> subclass.
5. **Creating deep abstract class hierarchies**: Five-level abstract inheritance trees become rigid when a new implementation needs half of branch A and half of branch B; prefer small interfaces composed together.

## Go deeper

In modern Java (Java 17+), **sealed classes** (`public abstract sealed class Result permits Success, Failure`) bridge classical OOP abstraction and algebraic data types. A sealed class restricts which classes can extend it directly. That unlocks exhaustive pattern matching in Java 21 `switch` expressions without a defensive `default` catch-all branch.

Notice also why Java's standard library pairs interfaces with skeletal abstract classes (`List` + `AbstractList`, `Set` + `AbstractSet`, `Map` + `AbstractMap`): as Joshua Bloch noted in *Effective Java*, interfaces define the contract cleanly for callers and composition wrappers, while skeletal abstract classes eliminate boilerplate for implementers who don't need to extend anything else.

## Interview questions

**Q:** What is the difference between an abstract class and an interface in Java?
An abstract class can have constructors, mutable instance fields, and `protected`/package-private methods, and a class can extend only one abstract class. An interface defines a contract with no instance state (only `public static final` constants), no constructors, and a class can implement multiple interfaces.

**Q:** If an abstract class cannot be instantiated with `new`, why can it have a constructor?
Because concrete subclasses inherit the abstract class's fields. When a subclass instance is created, its constructor invokes `super(...)` so the abstract class constructor initializes its own fields and invariants before the subclass body runs.

**Q:** Can an abstract class have zero abstract methods?
Yes. Marking a class `abstract` with only concrete methods is valid and prevents direct instantiation—useful when a base class shouldn't stand on its own as a concrete type.

**Q:** What happens if a superclass constructor calls an abstract method implemented by a subclass?
Java executes constructors from top to bottom (`Base` before `Child`). Dynamic dispatch still invokes `Child`'s override, which runs *before* `Child`'s instance initializers or constructor assignments—reading uninitialized `0` or `null` fields.

**Q:** When would you choose an abstract class over an interface with `default` methods?
Choose an abstract class when implementations share **mutable state**, require **constructors** or non-public (`protected`) helper state, or enforce **template invariants** across steps. Choose an interface when modeling a stateless capability or allowing unrelated classes to adopt the contract.

**Q:** How is abstraction different from encapsulation?
Encapsulation bundles data and methods while hiding internal state behind access modifiers (`private`) to protect invariants. Abstraction hides *implementation details* behind a higher-level interface or base contract so callers program against *what* something does rather than *how* it does it.

## Practice

- Contrast abstract classes with pure contracts in [Java Interfaces](/languages/java/oops/interfaces).
- Review inheritance and dynamic dispatch in [Java Inheritance](/languages/java/oops/inheritance).
- Practice OOP design rounds in [AI Mock Interview](/mock) and [Code Review](/code-review).

## Key takeaways

- Abstraction decouples callers from implementation details using `abstract` classes (shared state + partial implementation) and interfaces (pure behavioral contracts).
- Abstract classes cannot be instantiated directly, yet they still define constructors invoked via `super(...)` to initialize inherited fields.
- Never call non-`final` or `abstract` methods inside a constructor—subclass fields are still at default `0`/`null` values.
- Prefer interfaces for public contracts and combine them with an abstract skeletal class only when subclasses share non-trivial state or template workflows.
