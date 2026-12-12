---
title: "Java Syntax & Basics"
description: "Understand Java source file rules, packages, the main entry point, and how javac compiles code into JVM bytecode."
importance: "⭐ Must Know"
emoji: "☕"
difficulty: beginner
---

These examples use the traditional class-based launcher in Java 21 without preview features. Java 25 also supports compact source files and instance `main` methods. Interviewers check these fundamentals early—especially when you have to write compile-clean code on a whiteboard or debug why a multi-file solution fails to compile or launch.

## In plain English

Think of a Java source file like a shipping container labeled on the outside with its main manifest. If you put a `public` blueprint called `Account` inside the container, the container label (the filename) must match that exact name: `Account.java`.

Before anyone can run the program, an inspector (`javac`) reads the container, verifies every type label and semicolon, and packs it into standardized crates (`.class` bytecode files). When you start the engine (`java com.app.billing.Account`), the runtime knocks specifically on the door marked `public static void main(String[] args)`—and complains if the sign is spelled differently or missing `static`.

## How it works

Java separates **compile time** (`javac`) from **runtime** (`java`). Understanding the anatomy of a single `.java` file eliminates almost every beginner compilation error:

```text
  Account.java (Source)
  ┌────────────────────────────────────────────────┐
  │ package com.app.billing;      // 1. Optional   │
  │ import java.util.List;        // 2. Imports    │
  │                                                │
  │ public class Account {        // 3. Matches    │
  │     public static void main(String[] args) {   │
  │         ...                                    │
  │     }                                          │
  │ }                                              │
  │ class Helper { }              // Non-public OK │
  └───────────────┬────────────────────────────────┘
                  │  javac -d . Account.java
                  ▼
     Account.class  +  Helper.class  (One .class per class)
```

### Core compilation and entry-point rules

- **At most one public top-level type per file**: If a `.java` file declares a top-level `public class Foo`, the file *must* be named `Foo.java` (case-sensitive). Helper non-public classes in the same file compile into their own `.class` files.
- **Statements vs blocks**: Simple statements such as assignments end with `;`. Blocks such as `if (...) { ... }` need no trailing semicolon, and scopes are enclosed in `{ }`.
- **The `main` method contract**:
  - `public`: Accessible to the JVM launcher from outside the package.
  - `static`: Callable directly on the class without instantiating an object first.
  - `void`: Returns nothing to the JVM (exit codes use `System.exit(code)`).
  - `String[] args` (or `String... args`): Receives command-line arguments.
- **Default import**: Everything in `java.lang` (`String`, `System`, `Math`, `Integer`, `Object`) is imported automatically without an `import` statement.

> [!NOTE]
> Since Java 11, you can run a single-file program directly with `java HelloWorld.java` in one command—useful for quick tests—though standard multi-file builds still compile with `javac` into `.class` files.

## Worked example

Trace what `javac` and `java` do when compiling and executing a file named `Greeter.java` that contains two classes:

```java
class Helper {
    static String format(String name) { return "Hello, " + name; }
}

public class Greeter {
    public static void main(String[] args) {
        String target = args.length > 0 ? args[0] : "World";
        System.out.println(Helper.format(target));
    }
}
```

| Stage | Command / Component | What happens under the hood |
| :--- | :--- | :--- |
| 1. File check | `javac Greeter.java` | Verifies `public class Greeter` matches filename `Greeter.java` (fails if named `greeter.java`). |
| 2. Emit bytecode | `javac` compiler | Produces **two** files on disk: `Greeter.class` and `Helper.class` (one per class declaration). |
| 3. Launch JVM | `java Greeter Ada` | JVM loads `Greeter.class`, passes `["Ada"]` as `String[] args`, and looks up `public static void main(String[])`. |
| 4. Run `main` | Execution engine | Evaluates `args.length > 0` (`true`), reads `args[0]` (`"Ada"`), lazily loads `Helper.class`, prints `"Hello, Ada"`. |

Notice why `main` *must* be `static`: at step 3, zero `Greeter` objects exist yet. The JVM calls `Greeter.main(...)` directly on the class itself.

## Code

### 1. Valid entry point, varargs `main`, and command-line args

You can write `String[] args` or `String... args` (varargs), and `final` is allowed on parameters or the method.

```java
public class EntryPointDemo {
    public static void main(String... args) {
        System.out.println("Arg count: " + args.length);
        String mode = args.length > 0 ? args[0] : "default";
        System.out.println("Running in mode: " + mode);
    }
}
// Output (when invoked with: java EntryPointDemo):
// Arg count: 0
// Running in mode: default
```

Because the launcher supplies `args` as a non-null array (empty length `0` when no arguments are passed), checking `args.length > 0` never throws a `NullPointerException`.

### 2. Static vs instance members inside the same class

Calling an instance method or reading a non-static field directly from `main` fails to compile because `static` code has no `this` reference.

```java
public class StaticVsInstanceDemo {
    private String instanceGreeting = "Hi from instance";
    private static String classTag = "v1";

    public void greet() {
        System.out.println(instanceGreeting + " (" + classTag + ")");
    }

    public static void main(String[] args) {
        // System.out.println(instanceGreeting); // Compile error: non-static cannot be referenced from static
        System.out.println("Class tag: " + classTag);

        StaticVsInstanceDemo app = new StaticVsInstanceDemo();
        app.greet();
    }
}
// Output:
// Class tag: v1
// Hi from instance (v1)
```

Creating `new StaticVsInstanceDemo()` gives `app` an object on the heap, allowing `app.greet()` to access both `instanceGreeting` and static `classTag`.

### 3. Local type inference with `var` (Java 10+)

Local variables inside methods can use `var` when initialized immediately, without sacrificing static typing.

```java
import java.util.List;

public class VarSyntaxDemo {
    public static void main(String[] args) {
        var names = List.of("Ada", "Linus"); // Inferred as List<String> at compile time
        for (var name : names) {
            System.out.println(name.toUpperCase(java.util.Locale.ROOT));
        }
    }
}
// Output:
// ADA
// LINUS
```

`var` is **not** dynamic typing like Python or JavaScript: `names` has the fixed compile-time type `List<String>`, so reassigning `names = 42;` fails compilation.

## Gotchas

| Syntax surprise | Why it happens | Rule to remember |
| :--- | :--- | :--- |
| `var x;` or `var x = null;` fails | Compiler needs a concrete initializer expression to infer the type | Only use `var` on local variables with initializers whose type can be inferred |
| Importing `java.util.*` misses subpackages | `*` imports classes in `java.util`, not `java.util.concurrent` | Import subpackages explicitly |
| Overloaded `main` compiles cleanly | You can declare `main(int x)`, `main()`, etc. | JVM only invokes `public static void main(String[])` |
| Access modifier mismatch | Package-private `class Foo` works even if filename differs | Only `public class Foo` forces filename `Foo.java` |

```java
public class MainOverloadDemo {
    public static void main(String[] args) {
        System.out.println("JVM entry point");
        main(42);
    }

    public static void main(int number) {
        System.out.println("Overloaded main: " + number);
    }
}
// Output:
// JVM entry point
// Overloaded main: 42
```

> [!WARNING]
> Never name your own class `String`, `Math`, or `System` in the default package—it shadows the auto-imported `java.lang` classes inside your package and breaks standard code like `public static void main(String[] args)`!

## Common mistakes

1. **Mismatching filename and `public class` name**: Naming a file `solution.java` when the class is `public class Solution` fails immediately with `class Solution is public, should be declared in a file named Solution.java`.
2. **Accessing instance fields directly from `main`**: Beginners write helper fields on the main class without `static` and hit `non-static variable cannot be referenced from a static context`. Either instantiate the class (`new Solution()`) or mark stateless helpers `static`.
3. **Writing `var` for class fields or method parameters**: `var` only works for local variables with an initializer, enhanced `for` variables, and lambda parameters—not fields, return types, or method parameters.
4. **Assuming `import java.util.*;` increases runtime memory or slows execution**: Imports are purely compile-time shorthand so you do not have to write `java.util.ArrayList`. Bytecode stores fully qualified names either way.
5. **Omitting `public` or `static` on `main`**: Changing `public static void main` to `private` or non-`static` compiles cleanly in `javac`, then crashes at launch when the `java` launcher looks for the exact entry signature in the Java 21 mode used here.

## Go deeper

When `javac` compiles source files, it preserves **checked exception signatures**, **generic metadata**, and **constant folding** (`static final` compile-time constants like `int X = 2 + 3` are inlined directly into callers' bytecode!). That inlining has a famous maintenance trap: if class `A` references a `public static final int VERSION = 1;` constant from class `B`, and you recompile only `B` with `VERSION = 2` without recompiling `A`, `A` still prints `1` because `1` was baked into `A.class` at compile time.

Also notice Java's package-to-directory mapping: a class declared as `package com.forge.app;` conventionally resides at `com/forge/app/MyClass.java` relative to the source root, and is launched by its fully qualified name `java com.forge.app.MyClass`, never by its `.class` file path (`java com/forge/app/MyClass.class` fails). For coding interviews in online editors, keep helper classes non-`public` inside the single file or as `static` nested classes inside `Solution` so compilation needs only one `.java` file.

## Interview questions

**Q:** Why must the standard Java `main` method be `public`, `static`, and `void`?
`public` lets the JVM launcher access it from outside the class's package, `static` lets the JVM invoke it before any instance of the class exists, and `void` reflects that the JVM does not consume a Java return value (process exit status is set explicitly via `System.exit`).

**Q:** Can a single `.java` file contain multiple classes?
Yes. A `.java` file can contain any number of top-level classes, as long as **at most one** is `public` and the file name matches that `public` class. Compiling it emits one `.class` file per class.

**Q:** Does `import java.util.*;` slow down my program or load every class in `java.util`?
No. `import` only tells `javac` how to resolve short names at compile time. Class loading can occur before first use, and compiled bytecode always references fully qualified class names.

**Q:** What happens if you overload the `main` method in Java?
It compiles cleanly because Java supports method overloading, including for `main`. At launch, the JVM specifically invokes `public static void main(String[] args)` and ignores the other overloads unless your code calls them explicitly.

**Q:** Is `var` in Java the same as dynamic typing in Python or JavaScript?
No. `var` performs **compile-time local variable type inference**. The compiler infers the static type once from the initializer expression and enforces it strictly everywhere afterward.

**Q:** Why is an explicit `java.lang.*` import unnecessary?
`java.lang` holds core types fundamental to every Java program (`Object`, `String`, `System`, `Math`, wrapper classes, and `RuntimeException`), so the Java specification imports `java.lang.*` automatically into every compilation unit.

## Practice

- Learn what types Java variables can hold in [Java Data Types](/languages/java/basics/data-types).
- Trace what happens after `javac` emits `.class` files in [JVM Architecture](/languages/java/basics/jvm).
- Spot syntax and modifier bugs in [Debug Drills](/debug) or test recall in [Arena](/arena).

## Key takeaways

- A `.java` file can have at most one `public` top-level class, whose exact case-sensitive name must match the filename.
- `javac` compiles every class in a source file into its own `.class` bytecode file; `import` statements are strictly compile-time name resolution.
- Standard programs start at `public static void main(String[] args)` because the JVM needs a `public` entry point before any object is constructed.
- `var` infers a variable's fixed static type at compile time and can also appear in enhanced loops and lambda parameters.
