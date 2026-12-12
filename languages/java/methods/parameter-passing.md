---
title: Java Methods and Parameter Passing
description: Trace stack frames in Java to see why everything is pass-by-value—including object references—and how overloading resolves.
difficulty: intermediate
---

"Is Java pass-by-value or pass-by-reference?" is one of the oldest Java interview traps—and candidates still miss it because mutating an object inside a helper method looks like pass-by-reference on the surface. Knowing exactly what sits on the call stack explains both parameter passing and why reassigning a parameter never changes the caller's variable.

## In plain English

Suppose you share a Google Doc with a teammate by texting them the link URL. You are **not** handing them your phone; you are sending them a *copy* of the link text.

- If your teammate opens the link and edits paragraph 2, **you both see the edit**, because both links point to the same document in the cloud.
- If your teammate crosses out the link on their phone and types a brand-new link to a blank document, **your copy of the original link still points to the old document**.

In Java, primitives pass a copy of the number itself. Objects pass a copy of the "link" (the object reference)—never a reference to the caller's variable slot.

## How it works

In the JVM, **Java is strictly pass-by-value** in every method call:

1. **Primitive arguments** (`int`, `double`, `boolean`): The caller copies the raw bits into the callee's local parameter slot. Reassigning the parameter inside the method has zero effect on the caller.
2. **Object arguments** (`String`, arrays, `List`, custom classes): The caller copies the **reference value** (the heap pointer) into the callee's local parameter slot.
   - Mutating fields or elements *through* that copied pointer (`obj.name = "Bob"`, `arr[0] = 99`) mutates the shared heap object.
   - Reassigning the parameter variable itself (`obj = new User("Charlie")`) only changes which heap address the callee's local slot holds.

```text
Caller (main)         Callee (modify)        Heap
+--------------+      +--------------+       +------------------+
| x:    [ 10 ] | ---> | val:  [ 20 ] |       | User @ 0x100     |
| user:[0x100] | ---> | obj: [0x200] | (old) | name: "Bob"      |
+------│-------+      +------│-------+       +------------------+
       │                     │                        ▲
       └─────────────────────┼────────────────────────┘
                             │               +------------------+
                             └─────────────> | User @ 0x200     |
                                (reassigned) | name: "Charlie"  |
                                             +------------------+
```

### Method signatures and resolution

For a non-generic method, the **signature** consists of the **method name and parameter list** (parameter types and order)—not the return type or access modifier.

- **Method overloading** (compile-time polymorphism): Two methods in the same class (or subclass) share a name with different parameter lists. `javac` picks the exact target at compile time based on the *declared* types of the arguments.
- **Method overriding** (runtime polymorphism): A subclass redefines an inherited instance method with the same signature. The JVM picks the implementation at runtime based on the *actual* object class on the heap (`invokevirtual`).

> [!NOTE]
> You cannot write a classic `swap(int a, int b)` or `swap(User a, User b)` method in Java that swaps the caller's variables, because Java has no pointer-to-variable or C++-style `&` pass-by-reference parameter modifier.

## Worked example

Trace the stack frames and heap objects line by line in this classic interview snippet:

```java
public class ModifyTrace {
    static class User {
        String name;
        User(String name) { this.name = name; }
    }

    static void modify(int val, User obj) {
        val = 20;
        obj.name = "Bob";
        obj = new User("Charlie");
    }

    public static void main(String[] args) {
        int x = 10;
        User user = new User("Alice");
        modify(x, user);
        System.out.println(x + " " + user.name);
    }
}
```

Called from `main` with `int x = 10; User user = new User("Alice"); modify(x, user);`:

| Step | Active frame | `main.x` | `main.user` | `modify.val` | `modify.obj` | Heap object(s) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `main` setup | `10` | `@0x100` | - | - | `@0x100 {name:"Alice"}` |
| 2 | Enter `modify` | `10` | `@0x100` | `10` (copy) | `@0x100` (copy) | `@0x100 {name:"Alice"}` |
| 3 | `val = 20;` | `10` | `@0x100` | `20` | `@0x100` | `@0x100 {name:"Alice"}` |
| 4 | `obj.name = "Bob";` | `10` | `@0x100` | `20` | `@0x100` | `@0x100 {name:"Bob"}` |
| 5 | `obj = new User("Charlie");` | `10` | `@0x100` | `20` | `@0x200` | `@0x100 {name:"Bob"}`, `@0x200 {name:"Charlie"}` |
| 6 | Return to `main` | `10` | `@0x100` | (popped) | (popped) | `@0x200` now unreachable -> eligible for GC |

Back in `main`, `x` is still `10`, and `user.name` is `"Bob"`—never `"Charlie"`.

## Code

### 1. Proving pass-by-value for primitives, mutable objects, and Strings

Even `String` behaves consistently: `String` is immutable, so reassigning `s = "changed"` uses the interned literal and rebinds only the local parameter.

```java
public class ParameterPassingDemo {
    static class User {
        String name;
        User(String name) { this.name = name; }
    }

    static void modify(int val, User obj, String text) {
        val = 20;
        obj.name = "Bob";
        obj = new User("Charlie"); // Rebinds local parameter only
        text = "Modified";         // Rebinds local parameter only
    }

    public static void main(String[] args) {
        int x = 10;
        User user = new User("Alice");
        String title = "Original";

        modify(x, user, title);

        System.out.println("x = " + x);
        System.out.println("user.name = " + user.name);
        System.out.println("title = " + title);
    }
}
// Output:
// x = 10
// user.name = Bob
// title = Original
```

Notice that `modify` could mutate `user.name` because `User` is mutable, whereas `String` cannot be mutated in place—not because `String` uses a different parameter-passing rule.

### 2. Varargs array creation and overloading resolution order

`javac` first tries fixed-arity calls without boxing, then allows boxing and unboxing, and finally tries variable arity. It picks the most specific applicable overload in the first successful phase. Passing a compatible array directly can match a varargs declaration in a fixed-arity phase.

```java
public class OverloadingResolutionDemo {
    static String pick(int a, int b) { return "exact ints"; }
    static String pick(long a, long b) { return "widened longs"; }
    static String pick(Integer a, Integer b) { return "boxed Integers"; }
    static String pick(int... nums) { return "varargs count=" + nums.length; }

    public static void main(String[] args) {
        System.out.println(pick(1, 2));          // Exact primitive match
        System.out.println(pick(1, 2L));         // Widening beats boxing
        System.out.println(pick(1, 2, 3));       // Varargs fallback
    }
}
// Output:
// exact ints
// widened longs
// varargs count=3
```

When `pick(1, 2L)` is called, Java widens `1` to `long`. The `Integer, Integer` and `int...` overloads cannot accept the second `long` argument.

## Gotchas

| Gotcha | Why it surprises people | Safe pattern |
| :--- | :--- | :--- |
| Trying to write `swap(a, b)` | Reassigning `a = b; b = tmp;` inside a method never touches caller locals | Return a wrapper/pair or swap array indices `swap(arr, i, j)` |
| Passing `null` to overloaded methods | `foo(null)` fails to compile if both `foo(String)` and `foo(Integer)` exist (ambiguous) | Cast the null (`foo((String) null)`) to pick the overload |
| `Object...` varargs with an array | Passing `int[]` to `print(Object... args)` wraps the entire array as 1 element! | Pass `Integer[]` or avoid mixing arrays with `Object...` |
| Static methods look like overrides | Defining `static void f()` in a subclass **hides** the parent's method instead of overriding it | Dispatch depends on reference type, not heap object type |

```java
import java.util.Arrays;

public class VarargsArrayGotcha {
    static void inspect(Object... items) {
        System.out.println("length=" + items.length + ", first=" + items[0]);
    }

    public static void main(String[] args) {
        int[] prim = {1, 2, 3};
        Integer[] boxed = {1, 2, 3};

        inspect(prim);  // int[] is a single Object, NOT unpacked into Object...
        inspect((Object[]) boxed); // Unpacked as 3 elements
        System.out.println("Array contents: " + Arrays.toString(prim));
    }
}
// Output:
// length=1, first=[I@... (an int[] object)
// length=3, first=1
// Array contents: [1, 2, 3]
```

> [!WARNING]
> Calling a variadic method like `log(String fmt, Object... args)` inside a hot loop with separate arguments creates an `Object[]` per call—even when zero varargs are passed (`new Object[0]`) unless the JVM's escape analysis eliminates it or explicit 0/1/2-arg overloads exist.

## Common mistakes

1. **Claiming "Java passes primitives by value and objects by reference"**: This is the classic wrong interview answer. Java always passes **by value**; for objects, the value being copied is the object reference (memory address), which is why callers never observe parameter reassignment.
2. **Expecting return type alone to overload a method**: Declaring `int parse(String s)` and `double parse(String s)` in the same class fails to compile because return types are not part of a method's signature.
3. **Mutating input collections unintentionally inside helper methods**: Passing a `List` or array shares the heap container with the caller, so helper mutations leak back unless you copy defensively (e.g., `new ArrayList<>(input)` or `List.copyOf(input)`).
4. **Confusing compile-time overload resolution with runtime override dispatch**: Overloads resolve using the *declared variable type* at compile time, while overrides resolve using the *actual runtime object type* at runtime.
5. **Passing `null` directly to ambiguous overloads**: If a class has `save(String)` and `save(List<?>)`, calling `save(null)` produces a compile error because neither `String` nor `List` is a subtype of the other.

## Go deeper

When `javac` compiles method calls, it emits different bytecode instructions depending on how dispatch works:

- **`invokestatic` / `invokespecial`** call static methods and, respectively, constructors or explicit superclass implementations. Private calls are non-polymorphic even when modern `javac` uses `invokevirtual`.
- **`invokevirtual` / `invokeinterface`**: Used for normal and interface instance methods—bound at runtime via the object's vtable/itable based on its actual heap class.

That explains the overload-resolution puzzle interviewers love: if `Parent p = new Child();`, and a helper class has overloaded methods `process(Parent x)` and `process(Child x)`, calling `process(p)` calls `process(Parent)`! Why? Because overload selection happens strictly at compile time from the static reference type `Parent`, whereas overriding would dispatch at runtime on `Child`.

At runtime, HotSpot's JIT compiler frequently **inlines** small methods (such as getters, setters, and short helpers under default bytecode size thresholds like `-XX:MaxInlineSize=35` bytes), pasting the callee's instructions straight into the caller's native code so there is no stack frame push, parameter copy, or `return` jump at all.

## Interview questions

**Q:** Is Java pass-by-value or pass-by-reference?
Java is **always pass-by-value**. For primitives, the raw value is copied into the parameter; for objects, the *reference value* (the heap address) is copied into the parameter. Mutating fields through the copied reference affects the shared object, but reassigning the parameter variable never affects the caller's variable.

**Q:** Why can't you write a method `swap(Integer a, Integer b)` in Java that swaps the caller's variables?
Because `a` and `b` inside `swap` receive copies of the caller's references, and `Integer` itself is immutable. Swapping `a` and `b` only swaps the local parameter variables on `swap`'s stack frame.

**Q:** What is the difference between method overloading and method overriding?
**Overloading** means multiple methods share a name with different parameter lists (compile-time resolution based on static reference types). **Overriding** means a subclass provides a new body for an inherited instance method with the exact same signature (runtime resolution based on the actual object type).

**Q:** Can two methods differ only by return type in Java?
No. The compiler treats name + parameter types as the method signature. Two methods in the same scope differing only by return type fail to compile.

**Q:** In what order does `javac` resolve overloaded method calls like `f(5)`?
For `f(5)`, `f(int)` beats `f(long)` within the first fixed-arity phase. If neither applies, boxing can match `f(Integer)` in the second phase. Variable arity, such as `f(int...)` with separate values, comes last.

**Q:** What happens to heap memory if you call `obj = new User()` inside a method?
Only the local parameter `obj` points to the new `User`. Once the method returns and its stack frame pops, that local reference disappears—and if nothing else points to the new `User`, it immediately becomes eligible for garbage collection.

## Practice

- Review how stack frames store local variables and parameters in [JVM Architecture](/languages/java/basics/jvm).
- See how method overriding enables runtime polymorphism in [Java Inheritance](/languages/java/oops/inheritance).
- Spot parameter-mutation and overload bugs in [Debug Drills](/debug) or practice live in [AI Mock Interview](/mock).

## Key takeaways

- Java is strictly **pass-by-value**: primitive parameters copy raw values, and object parameters copy the reference address.
- Mutating an object through a copied reference updates the shared heap object; reassigning the parameter only rebinds the callee's local slot.
- Overloading resolves at **compile time** from static argument types (fixed arity first, then boxing or unboxing, then variable arity); overriding resolves at **runtime** from the heap object's class.
- Avoid hidden allocations from `Object...` varargs in tight loops and copy mutable collections defensively when callers shouldn't observe changes.
