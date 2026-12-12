---
title: "Java Exception Handling"
description: "Master checked vs unchecked exceptions, try-with-resources cleanup, Throwable hierarchy, and custom exception design."
importance: "⭐ Must Know"
emoji: "⚠️"
difficulty: beginner
---

Exceptions give Java a structured way to report and recover from failures without cluttering every return value with integer error codes. Interviewers expect you to know the `Throwable` hierarchy, when to choose **checked** vs **unchecked** exceptions, how `try-with-resources` prevents resource leaks, and why catching `Exception` blindly hides real bugs.

## In plain English

Think of exceptions like emergency exits and fire alarms in a building:

- An **`Error`** (like `OutOfMemoryError`) is an earthquake or structural collapse—your normal app code cannot meaningfully patch it at runtime and should let the process fail loudly or restart.
- A **checked exception** (like `IOException`) is a predictable detour sign ("Bridge out ahead—file missing"): the compiler forces your method to handle it or declare `throws` so callers plan a recovery path.
- An **unchecked (`RuntimeException`)** (like `NullPointerException` or `IllegalArgumentException`) is a driver ignoring a red light—a programming bug or broken contract that should be fixed in code rather than wrapped in boilerplate `try/catch` blocks everywhere.

## How it works

Every exception or error inherits from `java.lang.Throwable`:

```text
                       Throwable
                     ┌─────┴──────┐
                   Error      Exception
              (Unchecked)    ┌────┴──────────────┐
              OOM, SOF   Checked          RuntimeException
                        IOException         (Unchecked)
                       SQLException      NPE, IllegalArgument
```

### Checked vs Unchecked vs Error

| Branch | Checked at compile time? | Meaning | Typical examples |
| :--- | :--- | :--- | :--- |
| `Error` | No (unchecked) | Serious JVM/environment failure you cannot recover from | `OutOfMemoryError`, `StackOverflowError` |
| `RuntimeException` | No (unchecked) | Programming error, violated precondition, or unrecoverable API bug | `NullPointerException`, `IllegalArgumentException`, `IndexOutOfBoundsException` |
| Other `Exception` subclasses | **Yes** (checked) | Anticipated external failure callers can reasonably recover from | `IOException`, `TimeoutException`, `InterruptedException` |

### Key control keywords

- **`try` / `catch`**: Executes risky code and handles specific exception types ordered from **most specific subclass** to **most general superclass** (catching `Exception` first makes later catches for its subclasses unreachable).
- **`finally`**: Always runs when exiting `try` or `catch`—even after `return` or an uncaught exception (only skipping if `System.exit()` runs or the JVM crashes).
- **`try-with-resources` (Java 7+)**: Automatically calls `.close()` on any `AutoCloseable` resource when leaving `try`, eliminating resource leaks cleanly.

> [!TIP]
> Prefer `try (var reader = ...)` over manual `finally { reader.close(); }`. Not only is it shorter and null-safe, it also prevents a close failure inside `finally` from overwriting the original exception thrown inside `try`!

## Worked example

Trace what happens on the JVM stack and inside `try / catch / finally` when `try` throws, `catch` returns and `finally` runs:

```java
public class FinallyTrace {
    static String demo() {
        try {
            int x = 10 / 0;
            return "ok";
        } catch (ArithmeticException e) {
            return "from-catch";
        } finally {
            System.out.println("cleanup");
        }
    }

    public static void main(String[] args) {
        System.out.println(demo());
    }
}
```

| Step | Execution | Stack / Exception table action | State |
| :--- | :--- | :--- | :--- |
| 1 | `10 / 0` | JVM throws `ArithmeticException` (captures stack trace by walking active frames). | Enters JVM exception handler lookup |
| 2 | Exception table match | Matches `ArithmeticException` handler (`catch` block). | Skips `return "ok"` |
| 3 | `return "from-catch";` | Evaluates return value `"from-catch"` and stores it in a temporary local slot, **pauses** before returning. | Pending return = `"from-catch"` |
| 4 | `finally` executes | Prints `"cleanup"`. | Side effect runs |
| 5 | Method returns | Hands `"from-catch"` back to caller. | Caller receives `"from-catch"` |

Now compare what happens if `finally` itself executed `return "from-finally";`: step 5 would **overwrite** `"from-catch"`—or even swallow an uncaught exception completely! That is why putting `return` or uncaught throws inside `finally` is considered a major bug.

## Code

### 1. Safe cleanup with `try-with-resources` and suppressed exceptions

When both `try` and `close()` throw, `try-with-resources` preserves the primary failure and attaches the close exception via `getSuppressed()`.

```java
public class TryWithResourcesDemo {
    static class FakeConnection implements AutoCloseable {
        private final String name;
        FakeConnection(String name) { this.name = name; }

        public void query() {
            throw new IllegalStateException("Query failed on " + name);
        }

        @Override
        public void close() {
            System.out.println("Closing " + name);
            throw new RuntimeException("Close failed on " + name);
        }
    }

    public static void main(String[] args) {
        try (FakeConnection c1 = new FakeConnection("DB-1");
             FakeConnection c2 = new FakeConnection("DB-2")) {
            c2.query();
        } catch (Exception e) {
            System.out.println("Primary: " + e.getMessage());
            for (Throwable sup : e.getSuppressed()) {
                System.out.println("Suppressed: " + sup.getMessage());
            }
        }
    }
}
// Output:
// Closing DB-2
// Closing DB-1
// Primary: Query failed on DB-2
// Suppressed: Close failed on DB-2
// Suppressed: Close failed on DB-1
```

Notice resources close in **reverse declaration order** (`DB-2` before `DB-1`)—just like a stack—and the primary `Query failed` exception is never lost.

### 2. Custom domain exception with cause chaining

Wrap low-level exceptions in meaningful domain exceptions while passing the original `cause` so stack traces stay intact.

```java
public class CustomExceptionDemo {
    static class ConfigException extends RuntimeException {
        public ConfigException(String message, Throwable cause) {
            super(message, cause); // Preserves original root cause stack trace!
        }
    }

    static int parsePort(String raw) {
        try {
            int port = Integer.parseInt(raw);
            if (port <= 0 || port > 65535) {
                throw new IllegalArgumentException("Out of range: " + port);
            }
            return port;
        } catch (IllegalArgumentException e) {
            throw new ConfigException("Invalid server port: " + raw, e);
        }
    }

    public static void main(String[] args) {
        try {
            parsePort("abc");
        } catch (ConfigException e) {
            System.out.println(e.getMessage() + " -> cause: " + e.getCause().getClass().getSimpleName());
        }
    }
}
// Output:
// Invalid server port: abc -> cause: NumberFormatException
```

`NumberFormatException` extends `IllegalArgumentException`, so one catch handles both failures. A multi-catch requires unrelated alternatives, and its parameter is implicitly `final`.

## Gotchas

| Gotcha | What happens | Fix |
| :--- | :--- | :--- |
| `return` inside `finally` | Silently overrides exceptions thrown in `try`/`catch` and replaces return values | Never `return` from `finally` |
| Swallowing `InterruptedException` | Catching it empty clears thread interrupt status so callers never know to stop | Restore flag: `Thread.currentThread().interrupt()` or rethrow |
| Throwing a new exception without `cause` | `throw new MyException(e.getMessage())` destroys the original stack trace | Pass `e` as the second argument: `new MyException("...", e)` |
| Overriding a method with broader checked `throws` | Subclass cannot declare a broader checked exception than the superclass method | Only throw the same/narrower checked exceptions (or unchecked) |

```java
public class FinallyReturnTrap {
    static int trap() {
        try {
            throw new RuntimeException("Boom!");
        } finally {
            return 42; // DANGER: Swallows RuntimeException completely!
        }
    }

    public static void main(String[] args) {
        System.out.println("Returned: " + trap());
    }
}
// Output:
// Returned: 42
```

> [!WARNING]
> Writing `return` inside `finally` silently swallows even unchecked crashes! Always let `finally` handle cleanup only—or better yet, replace manual `finally` cleanup with `try-with-resources`.

## Common mistakes

1. **Empty `catch` blocks (`catch (Exception e) {}`)**: Silently swallows errors, turning loud failures into mysterious downstream data corruption. Log, wrap and rethrow, or handle with an explicit fallback.
2. **Catching `Throwable` or `Exception` at low layers**: Catching `Throwable` accidentally catches `OutOfMemoryError` and `StackOverflowError` when the JVM itself is unstable. Catch specific recoverable types.
3. **Using exceptions for normal control flow**: Calling `Integer.parseInt` in a hot loop and catching `NumberFormatException` on expected non-numbers is slow because constructing an exception walks the stack to build its trace. Validate inputs first (`Character.isDigit` or regex).
4. **Leaking streams/connections without `try-with-resources`**: Calling `reader.close()` at the bottom of `try` leaves file descriptors open whenever an exception occurs mid-read.
5. **Re-throwing checked exceptions without wrapping when writing lambdas**: Functional interfaces like `Function<T, R>` in Java Streams cannot throw checked exceptions; extract a small helper wrapping checked exceptions into a domain `RuntimeException`.

## Go deeper

Why are Java exceptions fast when **not** thrown and expensive when **thrown**? Look at the bytecode: a `try/catch` needs no per-instruction exception test, though normal execution can include a jump over a handler. Instead, `javac` stores an **exception table** (`fromPC`, `toPC`, `targetPC`, `catchType`) in the `.class` metadata. When everything succeeds, the CPU executes linearly with no extra checks.

Stack capture normally happens when the exception is constructed. `Throwable` calls `fillInStackTrace()` to record the current stack. Throwing the object separately involves finding a handler and unwinding frames. Two production consequences follow.
1. Never use exceptions for routine branching (like checking if a key is an integer or terminating a loop).
2. In ultra-hot internal control paths where an exception object is strictly internal and needs no trace, custom exceptions can override `fillInStackTrace()` to `return this;` (or HotSpot's JIT `-XX:+OmitStackTraceInFastThrow` eventually drops traces on repeated built-in exceptions like hot `NullPointerException`—which is also why stack traces sometimes "disappear" in long-running servers!).

Also understand the modern Java trend away from **checked exceptions**: large frameworks (Spring, Streams, reactive pipelines) favor **unchecked (`RuntimeException`)** subclasses for most failures because checked exceptions leak implementation details across interfaces (`throws SQLException` breaks abstraction) and break `Stream.map` lambdas.

## Interview questions

**Q:** What is the difference between checked and unchecked exceptions in Java?
**Checked exceptions** (`Exception` subclasses excluding `RuntimeException`) are enforced at compile time—callers must catch them or declare `throws`. **Unchecked exceptions** (`RuntimeException` and `Error` subclasses) are not checked by `javac`, representing programming bugs (`NullPointerException`), invalid arguments, or unrecoverable JVM errors (`OutOfMemoryError`).

**Q:** What is the difference between `throw` and `throws`?
`throw` is an executable keyword used inside a method body to actually throw an exception instance (`throw new IllegalArgumentException();`). `throws` appears in a method declaration to declare which checked exceptions the method may propagate to callers.

**Q:** How does `try-with-resources` improve upon `try-finally`?
`try-with-resources` automatically invokes `close()` on any `AutoCloseable` declared in `try (...)` in reverse declaration order, eliminates `null`-check boilerplate, and preserves the primary exception if `close()` also fails by attaching the close failure as a **suppressed exception** (`getSuppressed()`).

**Q:** Does a `finally` block always execute?
`finally` executes whenever control leaves `try` or `catch` (including via `return`, `break`, `continue`, or uncaught exceptions)—unless the JVM exits (`System.exit`), the host crashes, or a fatal `Error` kills the thread/process before entering `finally`.

**Q:** What happens if you catch `Exception` before catching `IOException`?
It fails to compile! Java requires catch blocks to list subclasses before superclasses (`IOException` before `Exception`), because `Exception` would match every exception first and make `IOException` unreachable code.

**Q:** Why can throwing exceptions in a tight loop hurt Java service latency?
Because constructing a `Throwable` invokes `fillInStackTrace()`, which walks the thread's call stack to capture frame metadata. In addition, breaking normal control flow can affect JIT optimization along that path.

## Practice

- Review `StackOverflowError` vs `OutOfMemoryError` in [JVM Architecture](/languages/java/basics/jvm).
- See why `try-with-resources` matters for streams and I/O bugs in [Debug Drills](/debug).
- Test exception knowledge in [Arena](/arena) or [Code Review](/code-review).

## Key takeaways

- `Throwable` splits into `Error` (fatal JVM/system failures), unchecked `RuntimeException` (bugs/invalid state), and checked `Exception` (recoverable external failures).
- Always use `try-with-resources` for `AutoCloseable` resources—it closes in reverse order and preserves primary exceptions via `getSuppressed()`.
- Never `return` from `finally`, never swallow exceptions silently, and always preserve the original `cause` when wrapping exceptions.
- Exceptions carry zero happy-path overhead thanks to bytecode exception tables, yet throwing one is expensive due to stack-trace capture.
