---
title: Java Control Flow Basics
description: Master Java branching, switch expressions, loops, and loop invariants without falling into switch fall-through or equality bugs.
difficulty: beginner
---

Control flow determines which statements execute, how many times a block repeats, and when execution exits early. In coding interviews, control-flow bugs—off-by-one loop bounds, missing `break` in a `switch`, or mutating a collection inside an enhanced `for` loop—are the fastest way to fail an otherwise sound algorithm.

## In plain English

Think of control flow as the traffic intersections and roundabouts on a road trip. Without them, every trip would be a straight line from start to finish.

- **`if / else`** is a fork in the road: check a sign and take one lane or the other.
- **`switch`** is a multi-lane highway toll plaza: jump directly to lane `A`, `B`, or `C` based on a single ticket value instead of testing ten `if` signs one by one.
- **Loops (`for`, `while`, `do-while`)** are laps around a track: keep circling while the condition holds, using `continue` to skip the rest of the current lap and `break` to pull off the track immediately.

## How it works

Java provides three categories of control flow: **selection** (`if/else`, ternary `?:`, `switch`), **iteration** (`for`, enhanced `for-each`, `while`, `do-while`), and **jump** (`break`, `continue`, `return`, `throw`).

```text
  for (int i = 0; i < n; i++)
       │
       ├──[i < n is true]──> loop body ──(continue)──> i++ ──┐
       │                          │                           │
       │                       (break)                        │
       │                          ▼                           │
       └──[i < n is false]──> exit loop <─────────────────────┘
```

### Selection: `if`, ternary, and `switch`

- **`if / else if / else`**: Evaluates boolean expressions sequentially with **short-circuiting** (`&&` stops if left is `false`; `||` stops if left is `true`).
- **Classic `switch` statement**: Supports `byte`, `short`, `char`, `int` (plus wrappers), `enum`, and `String`. Control **falls through** from one `case` into the next unless stopped by `break` or `return`.
- **Modern `switch` expression (Java 14+)**: Uses arrow syntax `case X -> ...` with **no fall-through** and can yield a value directly into a variable, with compile-time exhaustiveness checking on enums or sealed types.

### Iteration: choosing the right loop

| Loop construct | When condition checks | Best used for |
| :--- | :--- | :--- |
| Standard `for (init; cond; step)` | Before each pass | Index-based access, two pointers, reverse scans |
| Enhanced `for (T item : iterable)` | Before each pass | Read-only traversal of arrays and `Iterable` collections |
| `while (cond)` | Before each pass | Unknown iteration count (BFS queues, linked list traversal) |
| `do { ... } while (cond);` | **After** each pass | Menus or retry loops that must run at least once |

> [!TIP]
> You can attach a **label** (like `outer: for (...)`) to break or continue out of deeply nested loops cleanly in matrix searches without extra boolean flags.

## Worked example

Trace how the Java compiler compiles and runs a classic `switch` statement versus an enhanced `for` loop on `score = 85` and `milestones = {10, 40, 90}`:

```java
public class GradeTrace {
    public static void main(String[] args) {
        int score = 85;
        char grade;
        switch (score / 10) {
            case 10:
            case 9:  grade = 'A'; break;
            case 8:  grade = 'B'; break;
            default: grade = 'F';
        }
        int[] milestones = {10, 40, 90};
        for (int m : milestones) {
            if (m <= score) System.out.println(m);
        }
        System.out.println("Grade: " + grade);
    }
}
```

| Step | Expression / Statement | Runtime / Bytecode state | Result |
| :--- | :--- | :--- | :--- |
| 1 | `score / 10` | Integer division truncates `85 / 10` -> `8`. | Selector = `8` |
| 2 | `tableswitch` jump | `javac` compiles dense cases `8, 9, 10` into an `O(1)` `tableswitch` jump table (sparse cases often use `lookupswitch`). | Jumps directly to `case 8:` |
| 3 | `grade = 'B'; break;` | Assigns `'B'`, then `goto` exits past `default`. | `grade == 'B'` |
| 4 | `for (int m : milestones)` | Compiler desugars array loop into `for (int i = 0; i < arr.length; i++) { int m = arr[i]; ... }` (for `Iterable`, it creates an `Iterator`). | Prints `10`, `40`, skips `90` |

An enhanced loop over a list uses its iterator. Many iterators detect structural changes on a best-effort basis.

## Code

### 1. Classic `switch` vs modern arrow `switch` expression

Arrow `switch` expressions prevent accidental fall-through and ensure every path returns a value.

```java
public class SwitchComparison {
    public static void main(String[] args) {
        int score = 85;

        // Classic switch: requires break to stop fall-through
        char classicGrade;
        switch (score / 10) {
            case 10:
            case 9:  classicGrade = 'A'; break;
            case 8:  classicGrade = 'B'; break;
            case 7:  classicGrade = 'C'; break;
            default: classicGrade = 'F';
        }

        // Modern switch expression (Java 14+): no fall-through, returns a value
        char modernGrade = switch (score / 10) {
            case 10, 9 -> 'A';
            case 8 -> 'B';
            case 7 -> 'C';
            default -> 'F';
        };

        System.out.println("Classic: " + classicGrade + ", Modern: " + modernGrade);
    }
}
// Output:
// Classic: B, Modern: B
```

Using `case 10, 9 -> 'A';` groups labels cleanly on one line and eliminates the possibility of forgetting `break`.

### 2. Short-circuit guards and labeled `break` in a 2D search

Short-circuiting (`&&`) prevents out-of-bounds or null pointer errors on the right-hand side, while labeled `break` exits nested loops cleanly.

```java
public class LoopControlDemo {
    public static void main(String[] args) {
        int[][] grid = {
            {1, 3, 5},
            {7, 9, 11}
        };
        int target = 9;
        int foundRow = -1, foundCol = -1;

        search:
        for (int r = 0; r < grid.length; r++) {
            for (int c = 0; c < grid[r].length; c++) {
                if (grid[r][c] == target) {
                    foundRow = r;
                    foundCol = c;
                    break search; // Exits BOTH loops immediately
                }
            }
        }

        System.out.println("Found at: (" + foundRow + ", " + foundCol + ")");

        String text = null;
        if (text != null && text.length() > 0) { // Safe: right side skipped when null
            System.out.println("Non-empty");
        } else {
            System.out.println("Null or empty guarded safely");
        }
    }
}
// Output:
// Found at: (1, 1)
// Null or empty guarded safely
```

Replacing `&&` with bitwise `&` in `text != null & text.length() > 0` would evaluate both sides and crash with a `NullPointerException`.

## Gotchas

| Gotcha | What breaks | Fix |
| :--- | :--- | :--- |
| Switching on a `null` `String` or `Integer` | Without a `case null`, a null selector throws `NullPointerException` | Guard `if (s == null)` first or use Java 21 `case null ->` |
| Removing from `List` in `for-each` | `list.remove(x)` inside `for (String x : list)` can throw `ConcurrentModificationException` | Use `Iterator.remove()` or `list.removeIf(...)` |
| Classic `switch` fall-through | Missing `break` runs the next `case` even if its label doesn't match | Use arrow syntax `case X ->` or add explicit `break` |
| Comparing `String` with `==` in `if` | `s == "ok"` checks memory identity, failing on non-interned strings | Always write `"ok".equals(s)` |

```java
import java.util.ArrayList;
import java.util.List;

public class IterationGotcha {
    public static void main(String[] args) {
        List<String> tags = new ArrayList<>(List.of("keep", "drop", "keep"));

        // Safe in-place removal (direct removal in for-each can silently skip the final element)
        tags.removeIf(tag -> tag.equals("drop"));
        System.out.println("Filtered tags: " + tags);
    }
}
// Output:
// Filtered tags: [keep, keep]
```

> [!WARNING]
> Never write `for (double x = 0.0; x != 1.0; x += 0.1)`—because `0.1` is imprecise in binary floating point, `x` skips past `1.0` (`0.9999999999999999`, then `1.0999999999999999`) and loops forever! Always drive loops with integers or inequality (`<=`).

## Common mistakes

1. **Forgetting `break` in classic `switch`**: Control silently executes the next `case` body ("fall-through"), overwriting the result. Prefer arrow `switch` (`->`) whenever your Java version supports it.
2. **Using `==` instead of `.equals()` for `String` conditions**: Input strings built at runtime (from `trim()`, `Scanner`, or JSON) may be distinct objects, so `role == "admin"` can evaluate to `false`. Write `"admin".equals(role)` to stay null-safe too.
3. **Writing `i <= arr.length` instead of `i < arr.length`**: Zero-indexed arrays stop at `arr.length - 1`; `<=` throws `ArrayIndexOutOfBoundsException` on the final iteration.
4. **Mutating a `List` inside an enhanced `for` loop**: Calling `list.remove(...)` or `list.add(...)` changes `modCount` while the hidden `Iterator` checks `expectedModCount`, potentially throwing `ConcurrentModificationException`. Use `list.removeIf(...)` or an explicit `Iterator`.
5. **Evaluating floating-point equality in loop conditions**: Accumulation drift breaks exact `==` or `!=` checks on `float` or `double`. Count with an `int` loop variable and derive the `double` step inside the loop.

## Go deeper

At the bytecode level, `javac` inspects the density of integer `case` values in a `switch` statement to decide between two instructions:

- **`tableswitch`**: Used when case labels are closely packed (for example, `1, 2, 3, 4`). It builds a contiguous jump table indexed directly by `selector - low`, giving strict `O(1)` dispatch.
- **`lookupswitch`**: Used when case labels are sparse (for example, `1, 1000, 100000`). It emits sorted `(key, offset)` pairs which permit `O(log k)` binary search. The JVM can also use a linear scan or another strategy.

Traditional string switches commonly use `hashCode()` to select candidate cases and `equals()` to distinguish collisions, then dispatch on an integer case index. The exact bytecode depends on the compiler and cases. Without a matching `case null`, a null selector throws `NullPointerException`.

In modern Java (Java 21+), **pattern matching for `switch`** extends this further with type patterns (`case Integer i when i > 0 -> ...`) and `case null -> ...`, letting the compiler prove exhaustiveness over `sealed` class hierarchies without a `default` branch.

## Interview questions

**Q:** Why does `switch` on a `String` throw `NullPointerException` if the string is `null`?
Under the hood, `javac` compiles a `String` `switch` by calling `.hashCode()` on the selector value first to jump into a `lookupswitch` table, followed by `.equals()` checks. Calling `.hashCode()` on `null` immediately throws `NullPointerException` unless handled explicitly (or using `case null` in Java 21+).

**Q:** What happens if you remove an element from an `ArrayList` inside a `for-each` loop?
An enhanced `for` loop over an `ArrayList` uses an `Iterator` under the hood. Calling `list.remove()` modifies the list's internal `modCount` without updating the iterator's `expectedModCount`, causing the next `next()` call to throw `ConcurrentModificationException`. Use `iterator.remove()` or `list.removeIf()`.

**Q:** How does a `switch` statement perform compared to a long `if-else if` chain?
Testing `k` constant-time conditions in sequence takes `O(k)` worst case. A dense integer switch can use a constant-time jump table. Sparse cases can use binary search over sorted keys, but the JVM does not guarantee a search algorithm. String switches can also pay for hashing and equality checks.

**Q:** What is the difference between `break` and `continue`, and when would you label a loop?
`break` exits the innermost enclosing loop (or `switch`) completely; `continue` skips the rest of the current iteration and jumps to the loop's update/condition check. Attaching a label (`outer: for (...)`) lets `break outer;` exit nested loops cleanly without introducing extra flag variables.

**Q:** Why does `do-while` exist when `while` already handles general conditions?
A `while` loop tests its condition before the first iteration (executing 0 or more times). A `do-while` loop tests its condition *after* the body, guaranteeing at least one execution—useful for retry-until-success or input-validation loops.

**Q:** Why is `if (a != null && a.isValid())` safe, while `if (a != null & a.isValid())` crashes when `a` is `null`?
`&&` is a short-circuit logical AND: when `a != null` is `false`, Java skips evaluating `a.isValid()`. Single `&` on booleans is non-short-circuiting, forcing both sides to execute and causing a `NullPointerException`.

## Practice

- Review why `==` fails on `Integer` and `String` in [Java Data Types](/languages/java/basics/data-types).
- Apply loop invariants to array scanning in [Two Pointers](/dsa/arrays/two-pointer) and [Sliding Window](/dsa/arrays/sliding-window).
- Catch off-by-one and `ConcurrentModificationException` bugs in [Debug Drills](/debug).

## Key takeaways

- Classic `switch` falls through across cases without `break`; arrow `switch` (`case X ->`) prevents fall-through and works as a value-returning expression.
- Dense integer `switch` blocks compile to `O(1)` `tableswitch` jump tables, whereas `String` switches first hash with `.hashCode()` and verify with `.equals()`.
- Never mutate a collection directly inside an enhanced `for` loop (`ConcurrentModificationException`), and never test exact equality (`==` / `!=`) on accumulating floats.
- Use short-circuit `&&` and `||` to place null and bounds guards before dereferencing or indexing.
