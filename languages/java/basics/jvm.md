---
title: "JVM Architecture"
description: "How the JVM loads bytecode, separates stack and heap memory, and uses the JIT compiler to run Java at native speed."
importance: "🔥 High Frequency"
emoji: "⚙️"
difficulty: intermediate
---

The **JVM** (Java Virtual Machine) is the runtime engine that turns compiled Java bytecode into native CPU instructions on any operating system while managing memory automatically. Interviewers ask about JVM internals whenever debugging `OutOfMemoryError`, `StackOverflowError`, thread safety, or latency spikes caused by warmup and garbage collection.

## In plain English

Imagine writing sheet music (Java `.class` bytecode) in a standard notation that any orchestra around the world can read. You do not rewrite the song for violins in Tokyo versus cellos in Berlin; instead, each local orchestra has a conductor (the JVM for Linux, macOS, or Windows) who reads that same sheet music and directs the local instruments in real time.

At first, the conductor reads the music note by note (the **interpreter**). Once the conductor notices a chorus repeating hundreds of times, they memorize it and play it straight from muscle memory at full speed (the **JIT compiler**). Meanwhile, a stage crew (the **garbage collector**) quietly clears away old props nobody is using anymore.

## How it works

When you compile `.java` source files with `javac`, you get platform-neutral `.class` files containing **bytecode** (compact stack-machine instructions). Running `java Main` starts a JVM instance with three major subsystems:

```text
 .class files ──> [ Class Loader Subsystem ] (Load -> Link -> Initialize)
                            │
                            ▼
 ┌─────────────────── Runtime Data Areas ────────────────────┐
 │  Shared across all threads:                               │
 │    [ Method Area / Metaspace ]  [ Heap (Objects) ]        │
 │  Private per thread:                                      │
 │    [ JVM Stack ]   [ PC Register ]   [ Native Stack ]     │
 └──────────────────────────┬────────────────────────────────┘
                            │
                            ▼
                 [ Execution Engine ]
          Interpreter + JIT Compiler + Garbage Collector
```

### 1. Class Loader Subsystem

Classes can load and link early. Initialization normally occurs on first active use (such as `new`, calling a static method, or reading a non-constant static field):

1. **Loading**: Reads `.class` bytes into memory via a three-tier parent-delegation hierarchy (`Bootstrap` -> `Platform` -> `Application` class loader). Parent delegation prevents untrusted code from spoofing core classes like `java.lang.String`.
2. **Linking**:
   - *Verify*: Checks bytecode safety (valid stack height, type rules, no illegal jumps).
   - *Prepare*: Allocates space for `static` fields and sets them to default values (`0`, `false`, `null`).
   - *Resolve*: Replaces symbolic class/method names in the constant pool with direct memory references (may happen lazily).
3. **Initialization**: Executes `static` variable initializers and `static { ... }` blocks in source order.

### 2. Runtime Data Areas

- **Heap** (shared across threads): Stores every object instance and array. Managed by the [Garbage Collector](/languages/java/memory/garbage-collection). Too full -> `OutOfMemoryError: Java heap space`.
- **Metaspace** (shared, off-heap native memory since Java 8): Replaced the old size-limited PermGen. Stores class metadata, method bytecode, and runtime constant pools. Constrained by native memory and JVM limits, with an explicit cap if `-XX:MaxMetaspaceSize` is set.
- **JVM Stack** (one per thread): Holds **stack frames**—one frame per active method call, storing local primitive variables, object references, and an operand stack for intermediate math. Deep recursion -> `StackOverflowError`.
- **PC Register** (one per thread): Holds the bytecode instruction address currently executing on that thread. Its value is undefined in native methods.
- **Native Method Stack** (one per thread): Supports JNI (Java Native Interface) calls written in C/C++.

### 3. Execution Engine

- **Interpreter**: Executes bytecode immediately with zero startup compilation delay, collecting runtime profiling counters (which branches are taken, which concrete types appear at call sites).
- **JIT (Just-In-Time) Compiler**: Once a method or loop passes a hotness threshold, HotSpot compiles it to optimized native machine code (C1 for fast warmup, C2 for aggressive optimization).

> [!TIP]
> The JVM's **JIT compiler** can optimize *more* aggressively than static ahead-of-time compilers in some workloads because it sees real runtime behavior—for example, devirtualizing an interface call when only one implementation is loaded in practice.

## Worked example

Trace what happens inside the JVM when `main` calls `new MathBox().multiply(3)` on a small class:

```java
public class MathBox {
    static int factor = 10;
    int multiply(int n) { return n * factor; }

    public static void main(String[] args) {
        System.out.println(new MathBox().multiply(3));
    }
}
```

| Step | Subsystem | Action in memory / execution |
| :--- | :--- | :--- |
| 1 | Class Loader | `Application` loader delegates to `Bootstrap`/`Platform`; loads `MathBox.class`, verifies bytecode, allocates `factor` in static storage (`0`), then runs `factor = 10`. |
| 2 | Thread `main` | Allocates a `MathBox` instance on the **Heap** (`new MathBox()`), and pushes a frame for `multiply` onto `main`'s **JVM Stack**. |
| 3 | JVM Stack frame | Local variable array holds `[this (ref), n (3)]`. Operand stack pushes `3`, loads `MathBox.factor` (`10`), runs `imul` -> `30`. |
| 4 | Return & pop | `ireturn` hands `30` back to caller's frame and pops `multiply`'s frame immediately (no GC needed for locals). |
| 5 | JIT warmup | After sufficient warmup, C2 may inline `multiply` directly into the caller and eliminate the call-frame overhead entirely. |

## Code

### 1. Inspecting thread stacks, heap usage, and class loaders

This snippet demonstrates where class loaders live and how heap memory is reported by the JVM runtime at execution time.

```java
public class JvmRuntimeProbe {
    public static void main(String[] args) {
        System.out.println("String loader: " + String.class.getClassLoader());
        System.out.println("App loader: " + JvmRuntimeProbe.class.getClassLoader().getClass().getSimpleName());

        Runtime rt = Runtime.getRuntime();
        long mb = 1024 * 1024;
        System.out.println("Max heap (MiB): " + (rt.maxMemory() / mb));

        byte[] chunk = new byte[10 * 1024 * 1024]; // 10 MiB allocated on Heap
        System.out.println("Allocated bytes: " + chunk.length);
    }
}
// Output (maxMemory varies by machine RAM and -Xmx):
// String loader: null
// App loader: AppClassLoader
// Max heap (MiB): 4096
// Allocated bytes: 10485760
```

HotSpot represents the bootstrap loader with `null` in `Class.getClassLoader()`.

### 2. StackOverflowError vs Heap OutOfMemoryError

Knowing which error hits which memory region lets you diagnose production crashes immediately.

```java
import java.util.ArrayList;
import java.util.List;

public class MemoryErrorsDemo {
    static int recurse(int depth) {
        return recurse(depth + 1); // Each call pushes a new JVM stack frame
    }

    public static void main(String[] args) {
        try {
            recurse(1);
        } catch (StackOverflowError e) {
            System.out.println("Exhausted thread stack: " + e.getClass().getSimpleName());
        }

        List<byte[]> held = new ArrayList<>();
        System.out.println("Held list size before allocation test: " + held.size());
    }
}
// Output:
// Exhausted thread stack: StackOverflowError
// Held list size before allocation test: 0
```

Calling `recurse` endlessly exhausts the thread's fixed stack (commonly 512 KB–1 MB via `-Xss`), whereas continually retaining new objects inside a live `List` can fill the shared Heap until `OutOfMemoryError` occurs.

## Gotchas

| Misconception | Reality inside the JVM | Why it matters |
| :--- | :--- | :--- |
| "Objects live on Heap, primitives on Stack" | Primitives *inside objects* live on the **Heap** with their object | Frames hold locals, parameters and the operand stack |
| "Benchmarks are valid on iteration #1" | Cold iterations run in the **Interpreter** before JIT compilation | Always warm up before measuring Java latency |
| "`String.class` has no loader" | `getClassLoader()` returns `null` for the **Bootstrap** loader | Don't assume `null` means error when inspecting reflection metadata |
| "Metaspace never leaks" | Dynamic class generation (proxies, reflection) can fill native memory | Cap with `-XX:MaxMetaspaceSize` in containerized services |

```java
public class StackVsHeapFields {
    int instanceCount = 42; // Lives INSIDE this object on the Heap, NOT on the stack!

    public static void main(String[] args) {
        int localCount = 42; // Lives in main's JVM Stack frame
        StackVsHeapFields obj = new StackVsHeapFields(); // 'obj' ref on Stack; object on Heap
        System.out.println(localCount + " vs " + obj.instanceCount);
    }
}
// Output:
// 42 vs 42
```

> [!WARNING]
> With a 1 MiB stack reservation, 5,000 platform threads reserve 5,000 MiB (about 4.9 GiB) of virtual address space for stacks. Actual committed memory may be smaller. Consider [thread pools](/languages/java/concurrency/executors) or virtual threads.

## Common mistakes

1. **Saying "Java is slow because it's interpreted"**: HotSpot can interpret bytecode and run hot loops as compiled native machine instructions emitted by the C2 JIT compiler.
2. **Confusing `StackOverflowError` with `OutOfMemoryError`**: `StackOverflowError` means a single thread exhausted its call stack depth (unbounded recursion); `OutOfMemoryError` means the Heap, Metaspace, or OS thread limit is exhausted.
3. **Believing `final` or `static` prevents memory leaks**: A `static List` or `ThreadLocal` held on a pooled thread can keep data reachable for the lifetime of the class or thread, causing slow heap leaks even though Garbage Collection is running.
4. **Measuring Java performance without warmup**: Timing the very first loop call measures class loading and interpreter overhead, not steady-state JIT-compiled throughput.
5. **Forgetting the Java Memory Model (JMM) across threads**: Because threads cache variables in CPU registers/L1 caches and each thread has its own stack, sharing mutable fields across threads on the Heap requires `volatile`, `synchronized`, or `java.util.concurrent` atomics for visibility.

## Go deeper

HotSpot uses **tiered compilation** by default (`-XX:+TieredCompilation`): code begins in the interpreter (Tier 0), can progress through C1 (tiers 1–3, with varying levels of profiling), and may compile hot paths with C2 (Tier 4), applying speculative optimizations such as **method inlining**, **loop unrolling**, and **monomorphic devirtualization**. If a new class is later loaded that violates a speculative assumption (for example, a second implementation of a previously single-implementation interface), HotSpot can invalidate compiled code, deoptimize affected frames and later recompile.

In a typical HotSpot layout, each heap object starts with a **Mark Word** (holding hash code, GC age bits, and lock state) plus a **Klass pointer** referencing its class metadata in Metaspace. With **escape analysis**, if C2 proves a newly allocated object never escapes the current method or thread, it can perform **scalar replacement**—dissolving the object completely into local CPU registers or stack slots so zero heap allocation occurs.

## Interview questions

**Q:** What is the difference between JDK, JRE, and JVM?
The **JVM** executes bytecode and manages memory. The **JRE** bundles the JVM plus standard class libraries needed to run Java applications. The **JDK** includes the JRE plus development tools such as `javac` (compiler), `javap` (disassembler), and debuggers. (Modern JDK distributions include everything together without separate JRE installers.)

**Q:** What are the three phases of class loading in the JVM?
**Loading** finds and reads `.class` bytes into memory using parent delegation; **Linking** verifies bytecode, allocates default static fields, and resolves symbolic references; **Initialization** runs static field assignments and `static` blocks.

**Q:** How does the parent-delegation model protect core Java classes?
When asked to load a class like `java.lang.String`, a child class loader delegates upward to its parent before attempting to load the class itself. Because the Bootstrap loader finds the trusted JDK `String` first, user code cannot substitute a malicious `java.lang.String`.

**Q:** What lives on the JVM Stack vs the Heap?
The **Heap** is shared across all threads and stores all object instances and arrays (including any primitive fields inside those objects). Each thread has its own **JVM Stack** made of frames for active method calls, storing local primitives, method parameters, and references pointing into the Heap.

**Q:** Why does Java warm up over time, and what happens if an optimization assumption breaks?
HotSpot profiles running bytecode in the interpreter and C1 compiler, then compiles hot paths with the optimizing C2 compiler (inlining, devirtualization). If a newly loaded class invalidates a speculative optimization, HotSpot executes a **deoptimization** back to bytecode and recompiles safely.

**Q:** What moved from PermGen to Metaspace in Java 8, and why?
Class metadata moved out of PermGen into **Metaspace** in native memory. PermGen size limits caused frequent `OutOfMemoryError: PermGen space` crashes in apps that loaded many classes or proxies; Metaspace grows dynamically up to native limits unless explicitly capped.

## Practice

- Connect Heap management to collectors in [Garbage Collection in Java](/languages/java/memory/garbage-collection).
- See how stack frames hold references in [Java Methods and Parameter Passing](/languages/java/methods/parameter-passing).
- Test memory and concurrency concepts in [Arena](/arena) or review bugs in [Debug Drills](/debug).

## Key takeaways

- `javac` compiles `.java` source to platform-independent bytecode; the JVM loads, verifies, interprets, and JIT-compiles hot paths to native machine code.
- **Stack** memory is per-thread and holds call frames (`StackOverflowError`); **Heap** memory is shared and holds all objects (`OutOfMemoryError`).
- Typical class loaders delegate to parents. Verification checks bytecode safety during linking.
- Primitives inside objects live on the Heap with their parent object; stack frames hold locals and intermediate operands, which can include references.
