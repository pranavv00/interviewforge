---
title: "Java Data Types"
description: "How Java stores primitives vs wrapper objects in memory, handles autoboxing, and avoids numeric overflow and equality bugs."
importance: "⭐ Must Know"
emoji: "🔢"
difficulty: beginner
---

Java splits all data into two worlds: eight lightweight **primitive types** that hold raw values directly, and **reference types** (including wrapper classes like `Integer`) that point to heap objects. Interviewers test this distinction constantly because misunderstanding it causes silent integer overflow, `NullPointerException` crashes on unboxing, and broken `==` comparisons.

## In plain English

Think of a primitive variable like writing a number directly on a sticky note (`42`). If you hand a copy of that sticky note to someone else, you each hold the raw number, and reading it takes zero extra steps.

A reference variable (like `Integer` or `String`) is like writing a locker number (`#804`) on the sticky note. The actual data sits inside locker `#804` in a shared warehouse (the heap). Two sticky notes can hold the same locker number, or even two different locker numbers that both happen to contain the number `1000` inside. And if the sticky note is blank (`null`), opening the locker crashes your program.

## How it works

Java is **statically typed**: every variable has a fixed type verified at compile time before the program runs. The seven numeric primitives have fixed, platform-independent bit widths specified by the Java Language Specification—unlike C or C++, an `int` is always 32 bits everywhere.

```text
Local int (example)            Stack -> Heap (Wrapper)
+--------------------+       +------------+     +---------------+
| int count = 500    |       | Integer bx | --> | Integer @0x4a |
| [ 0x000001F4 ]     |       | [ 0x004A ] |     | header: 12 B  |
+--------------------+       +------------+     | int val: 500  |
  4 bytes, no header           4-8 B ref        +---------------+
                                                  ~16 bytes heap
```

| Type | Kind | Size | Range / Values | Default (as field) |
| :--- | :--- | :--- | :--- | :--- |
| `byte` | Signed int | 8 bits | `-128` to `127` | `0` |
| `short` | Signed int | 16 bits | `-32,768` to `32,767` | `0` |
| `int` | Signed int | 32 bits | `-2,147,483,648` to `2,147,483,647` | `0` |
| `long` | Signed int | 64 bits | `-2^63` to `2^63 - 1` | `0L` |
| `float` | IEEE 754 | 32 bits | ~6-7 decimal digits precision | `0.0f` |
| `double` | IEEE 754 | 64 bits | ~15 decimal digits precision | `0.0d` |
| `char` | Unsigned UTF-16 | 16 bits | `'\u0000'` (`0`) to `'\uffff'` (`65,535`) | `'\u0000'` |
| `boolean` | Logical | JVM-dependent | `true` or `false` | `false` |

### Why wrapper classes exist

Generic collections such as `List<T>` and `Map<K, V>` cannot store primitives directly because Java generics require reference-type arguments. Java bridges that gap with wrapper classes (`Integer`, `Long`, `Double`, `Boolean`, etc.):

- **Autoboxing**: The compiler silently inserts `Integer.valueOf(x)` when you pass an `int` where an `Integer` is expected.
- **Unboxing**: The compiler inserts `box.intValue()` when you assign an `Integer` back to an `int` or use arithmetic operators like `+` or `<`.

> [!NOTE]
> Local primitive variables inside a method are **not** initialized to zero by Java. Reading an unassigned local variable fails at compile time, whereas object fields automatically receive their zero/false/`null` defaults.

## Worked example

Consider what the Java compiler (`javac`) and JVM do with these four boxed assignments:

```java
public class CacheTrace {
    public static void main(String[] args) {
        Integer a = 127;
        Integer b = 127;
        Integer c = 128;
        Integer d = 128;
        System.out.println(a == b);
        System.out.println(c == d);
    }
}
```

For these boxed assignments, `javac` emits `Integer.valueOf(...)`. The cache covers at least `-128` through `127`. The trace and sample output assume the usual upper bound of `127`. With a larger cache, two boxed `128` values can also be identical.

| Step | Source code | Compiler emits | JVM runtime action | `==` check |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `Integer a = 127;` | `Integer.valueOf(127)` | Returns cached object for `127` (say `@0x10`) | - |
| 2 | `Integer b = 127;` | `Integer.valueOf(127)` | Returns **same** cached object `@0x10` | `a == b` is `true` |
| 3 | `Integer c = 128;` | `Integer.valueOf(128)` | Outside cache; allocates `new Integer(128)` at `@0x20` | - |
| 4 | `Integer d = 128;` | `Integer.valueOf(128)` | Outside cache; allocates **another** object at `@0x30` | `c == d` is `false` |

Here `==` tests whether two references identify the same object. Java does not expose physical addresses through this comparison.

## Code

### 1. Primitives, overflow, and exact arithmetic

Signed integers wrap silently around `Integer.MAX_VALUE` (`2,147,483,647`) using two's complement arithmetic. Use `long` or `Math.addExact` when overflow must be caught.

```java
public class PrimitiveDemo {
    public static void main(String[] args) {
        int max = Integer.MAX_VALUE;
        System.out.println("Wrapped: " + (max + 1));

        long safeSum = (long) max + 1;
        System.out.println("Promoted to long: " + safeSum);

        try {
            Math.addExact(max, 1);
        } catch (ArithmeticException e) {
            System.out.println("Caught overflow: " + e.getMessage());
        }
    }
}
// Output:
// Wrapped: -2147483648
// Promoted to long: 2147483648
// Caught overflow: integer overflow
```

Casting `(long) max` before adding is essential: `long safe = max + 1;` would still overflow in `int` first and widen the negative result afterward.

### 2. Integer cache, equality, and BigDecimal for money

Binary floating-point (`double`) cannot represent base-10 fractions like `0.1` cleanly, and wrapper `==` checks identity instead of value.

```java
import java.math.BigDecimal;

public class WrapperAndPrecisionDemo {
    public static void main(String[] args) {
        Integer x = 127, y = 127;
        Integer p = 128, q = 128;
        System.out.println("127 == : " + (x == y));
        System.out.println("128 == : " + (p == q));
        System.out.println("128 equals: " + p.equals(q));

        System.out.println("double 0.1 + 0.2 = " + (0.1 + 0.2));
        BigDecimal price = new BigDecimal("0.1").add(new BigDecimal("0.2"));
        System.out.println("BigDecimal = " + price);
    }
}
// Output:
// 127 == : true
// 128 == : false
// 128 equals: true
// double 0.1 + 0.2 = 0.30000000000000004
// BigDecimal = 0.3
```

Always construct `BigDecimal` from a `String` (like `"0.1"`), never from a `double` literal (`new BigDecimal(0.1)` captures the imprecise binary float).

## Gotchas

| Behavior | Why it surprises people | Safe fix |
| :--- | :--- | :--- |
| Unboxing `null` | `int x = map.get("missing")` compiles, then throws `NullPointerException` | Check for `null` or use `getOrDefault` for absent keys when stored values are non-null |
| `==` on mixed types | `Integer.valueOf(1000) == 1000` is `true` because the wrapper unboxes to `int` | Call `.equals()` whenever both sides are objects |
| Compound assignment cast | `byte b = 10; b += 1;` compiles even though `b = b + 1` does not | Remember `+=` inserts an implicit narrowing cast |
| `char` arithmetic | `'a' + 1` promotes to `int` (`98`), not `char` (`'b'`) | Cast back: `(char) ('a' + 1)` |

```java
public class UnboxingTrap {
    public static void main(String[] args) {
        Integer maybeCount = null;
        try {
            int n = maybeCount; // javac emits maybeCount.intValue() -> NPE
            System.out.println(n);
        } catch (NullPointerException e) {
            System.out.println("Null unbox crashed!");
        }

        Integer boxed = 1000;
        System.out.println("Mixed == : " + (boxed == 1000)); // unboxes to int
    }
}
// Output:
// Null unbox crashed!
// Mixed == : true
```

> [!WARNING]
> Autoboxing inside a tight loop—such as summing `Long sum = 0L; sum += i;` a million times—can allocate many `Long` objects, adding heavy garbage-collection pressure for no reason.

## Common mistakes

1. **Using `==` to compare `Integer` or `Long` values**: Code passes unit tests with small numbers (`0..127`) thanks to `IntegerCache`, then fails unpredictably in production when IDs exceed `127`. Always compare wrappers with `.equals()` or `Objects.equals()`.
2. **Doing financial math with `float` or `double`**: Binary floating-point introduces rounding drift such as `0.1 + 0.2 = 0.30000000000000004`. Store cents as `long` or use `BigDecimal` built from strings.
3. **Writing `a - b` inside a `Comparator<Integer>`**: Subtracting `Integer.MIN_VALUE - 10` overflows 32-bit signed arithmetic and flips the sign bit, corrupting sorts. Use `Integer.compare(a, b)` instead.
4. **Assuming `new BigDecimal(0.1)` is exact**: Passing a `double` literal passes the already-inexact IEEE 754 bit pattern into `BigDecimal`. Use `new BigDecimal("0.1")` or `BigDecimal.valueOf(0.1)`.
5. **Forgetting binary numeric promotion**: Adding two `byte` or `short` values produces an `int`, so `short c = a + b;` will not compile without an explicit cast.

## Go deeper

An `int` is a 32-bit value occupying one JVM operand stack unit. Its physical stack storage is implementation-dependent. In a typical 64-bit HotSpot layout with compressed references and class pointers, each distinct `Integer` costs a 12-byte header plus a 4-byte field. Including a 4-byte reference in an `Integer[]` gives 16 + 4 = 20 bytes per element for distinct boxes, excluding the array header. An `int[]` uses 4 bytes per element.

That memory-layout penalty explains why primitives dominate latency-sensitive Java systems and why libraries like `IntStream` or primitive-specialized collections exist. Modern JVMs also apply **escape analysis** and **scalar replacement** in the JIT compiler to eliminate short-lived wrapper allocations when an object never leaves a method, though you should not rely on the JIT to rescue `List<Integer>` storage overhead. Note also that `new Integer(x)` has been deprecated since Java 9 in favor of `Integer.valueOf(x)` so callers preserve caching.

## Interview questions

**Q:** Why does `Integer a = 100; Integer b = 100; System.out.println(a == b);` print `true`, while two separately boxed `Integer` values of `200` can compare unequal with `==`?
Autoboxing compiles to `Integer.valueOf(...)`, which returns cached `Integer` instances for values `-128` through `127` (`IntegerCache`). Beyond that range, caching is optional and `==` can return `false` even for equal values.

**Q:** Why can't you put `int` directly inside `ArrayList<int>`?
Java generics use type erasure: generic type parameters erase to their leftmost bound (`Object` by default) at runtime, and primitive types do not inherit from `Object`. You must use `ArrayList<Integer>` or a primitive array `int[]` (or an `IntStream`).

**Q:** What is the difference between `int` and `Integer` as class fields?
An `int` field defaults to `0`, occupies 4 bytes inline in the enclosing object, and can never be `null`. An `Integer` field defaults to `null`, stores a reference to a separate heap object, and throws `NullPointerException` if unboxed while `null`.

**Q:** Why is `BigDecimal` preferred over `double` for currency, and what pitfall exists when constructing it?
`double` represents numbers in base-2 floating point, so common decimal fractions like `0.1` and `0.01` repeat infinitely and round inaccurately. `BigDecimal` stores an unscaled integer plus a base-10 scale; construct it with a `String` (`new BigDecimal("0.1")`) rather than a `double` (`new BigDecimal(0.1)`).

**Q:** How does a `Comparator` like `(a, b) -> a - b` fail on edge cases?
If `a` is `-2_000_000_000` and `b` is `2_000_000_000`, `a - b` overflows signed 32-bit `int` and wraps to a positive number, violating `Comparator` transitivity and causing `Arrays.sort` or `TreeMap` to misorder elements. Use `Integer.compare(a, b)`.

**Q:** What is binary numeric promotion in Java expressions?
Before arithmetic (`+`, `-`, `*`, `/`), Java automatically widens operands narrower than `int` (`byte`, `short`, `char`) to `int`, and if either operand is `long`, `float`, or `double`, widens the other operand to match.

## Practice

- Review reference and stack behavior in [Java Methods and Parameter Passing](/languages/java/methods/parameter-passing).
- Explore how `ArrayList` stores wrapper references in [ArrayList in Java](/languages/java/collections/list-arraylist).
- Catch real wrapper and overflow bugs in [Debug Drills](/debug) and test your speed in [Arena](/arena).

## Key takeaways

- Primitives store raw bits directly; wrapper classes (`Integer`, `Double`) are nullable heap objects with object-header overhead.
- Always compare wrapper objects with `.equals()`, never `==`, because the guaranteed cache range is `-128` to `127`.
- Unboxing a `null` wrapper throws `NullPointerException`, and autoboxing inside loops silently allocates garbage.
- Guard against signed `int` overflow with `long` casts before arithmetic or `Math.addExact`, and use `BigDecimal("...")` for money.
