---
title: "C++ Templates"
description: "Follow template argument deduction, instantiation, and overload selection through C++17 examples."
importance: "⭐ Must Know"
emoji: "🧩"
difficulty: advanced
---

A C++ template describes a family of functions or types. Interviewers use templates to see whether you can predict which function a call selects and explain why code that works for integers might fail for another type.

## In plain English

Think of a pattern for making a box. The pattern says where to fold and how to close the lid. You supply the material and dimensions. Cardboard works because it folds. Glass might fit the measurements but fails at the first fold.

A template works the same way. Supplying a type fills in a blank. The operations inside the template determine whether that choice actually works.

## How it works

In `template<class T>`, the name `T` stands for a type. Here `class` and `typename` mean the same thing. You can supply a built-in type like `int` as easily as a class. A template can also accept a constant value, such as the number of elements in `std::array<int, 4>`.

For a call to a function template, separate these questions.

| Stage | Question the compiler answers |
| --- | --- |
| Name lookup | Which declarations can this name refer to? |
| Argument deduction | Can the parameter patterns determine the missing template arguments? |
| Substitution | Does inserting those arguments into the declaration produce a usable candidate? |
| Overload resolution | Which eligible function best matches the call? |
| Instantiation | When the definition is required, does its body work with those arguments? |

An **overload** is one of several functions sharing a name. A **specialization** is a particular version of a template, such as `myMax<int>`. Instantiation produces a needed definition from the template. The compiler checks syntax and names independent of template parameters even before you use it.

> [!TIP]
> When a diagnostic fills a screen, locate the call in your own code. Write down the deduced type of every parameter and substitute those types into the failing expression.

## Worked example

Consider `myMax(T x, T y)` returning a `T`. The body chooses `y` when `x < y` and `x` otherwise.

| Call | Deduction or explicit choice | Compile-time result | Runtime result |
| --- | --- | --- | --- |
| `myMax(3, 7)` | Both arguments imply `int` | Select `myMax<int>` | 3 < 7, return 7 |
| `myMax(9, 2)` | Both imply `int` again | Same specialization | 9 < 2 is false, return 9 |
| `myMax(3.0, 7.5)` | Both imply `double` | Select `myMax<double>` | Return 7.5 |
| `myMax(3, 7.5)` | Conflicting deductions | No match with this declaration alone | Never runs |
| `myMax<double>(3, 7.5)` | Caller fixes `T` | Convert the first input to `double` | Return 7.5 |

The mixed call fails before the compiler needs to compare the values. Choosing a common arithmetic type inside an expression is a different rule from deducing the same template parameter twice.

## Code

### Return an independent value

```cpp
#include <iostream>

template<class T>
T myMax(T x, T y) {
    return x < y ? y : x;
}

int main() {
    std::cout << myMax(3, 7) << ' ' << myMax(9, 2) << '\n';
    std::cout << myMax(3.0, 7.5) << ' '
              << myMax<double>(3, 7.5) << '\n';
    // 7 9
    // 7.5 7.5
}
```

The inputs are local copies for ordinary copyable lvalue arguments, meaning named objects like a local string. The conditional selects an existing parameter. Returning by value copies the selected object here, so the caller gets a result that survives the destruction of the parameters.

### Deduce both a type and a size

```cpp
#include <array>
#include <cstddef>
#include <iostream>
#include <string>

template<class T, std::size_t N>
std::size_t occurrences(const std::array<T, N>& items, const T& key) {
    std::size_t matches = 0;
    for (const auto& item : items) {
        if (item == key) ++matches;
    }
    return matches;
}

int main() {
    std::array<std::string, 3> tags{"red", "blue", "red"};
    std::cout << occurrences(tags, std::string{"red"}) << '\n';
    // 2
}
```

The first parameter exposes both `std::string` and the length 3. The references let the function read the array and key without copying them. The loop makes three equality comparisons, finding one match at each end for 1 + 1 = 2. Comparing long strings can itself require scanning their characters.

## Gotchas

Passing an array by value to a template usually loses its length through **decay**, the conversion to a pointer to the first element. Binding a reference preserves the array type.

```cpp
#include <iostream>
#include <type_traits>

template<class A, class B>
void show(A, B&) {
    std::cout << std::is_pointer_v<A> << ' '
              << std::extent_v<B> << '\n';
}

int main() {
    int data[]{4, 5, 6};
    show(data, data);
    // 1 3
}
```

The type traits are compile-time queries. The first tests for a pointer. The second reads the array bound.

| Expression | Trap | Repair |
| --- | --- | --- |
| `myMax("a", "b")` | Decayed pointers compare addresses without lexical meaning | Pass strings |
| `occurrences(tags, "red")` | The key deduces a character array that conflicts with the string type | Construct a string explicitly |
| `std::max(1, 2)` | Saving its returned reference beyond the statement can leave it dangling | Store the result by value |

## Common mistakes

- Hiding a template definition in a separate source file can leave callers without generated code. Put the definition in a header or explicitly instantiate the supported cases.
- Assuming every type supports ordering makes failures hard to diagnose. Document the comparison or accept a caller-supplied comparison function.
- Returning a reference to a by-value parameter leaves the caller referring to a destroyed object. Return an owning value.
- Adding a cast until deduction succeeds can lose fractional data. Decide which conversions the interface should permit first.

## Go deeper

In an overloaded function template, a substitution failure in the immediate context of the function type or template parameter declarations can remove that candidate from consideration. This rule is called **SFINAE**, short for substitution failure is not an error. An invalid expression discovered later in the selected body generally produces a hard error. Moving a requirement into a trailing return type such as `decltype(x.size())` can therefore change which overload wins.

For a large library, consider how many versions of a heavy operation you actually need. A thin template can extract a pointer and length from different array sizes and call one ordinary implementation for each element type. This shares the expensive loop across lengths while preserving length deduction at the boundary. Measure generated code before making that trade, since compilers can merge equivalent implementations.

### `if constexpr` versus SFINAE

SFINAE chooses among overloads. Each overload needs a constraint, such as `std::enable_if_t<std::is_integral_v<T>, int> = 0`, and the constraints must not overlap, or calls become ambiguous. A failed call lists every rejected candidate, which makes the error hard to read. C++17 `if constexpr` keeps a single function and picks a branch at compile time. Inside a template, when the condition depends on a template parameter, the discarded branch is not instantiated, so it may contain code that would be invalid for that type. Outside a template, both branches are still fully checked. The two techniques suit different jobs. A chain of `if constexpr` branches is closed, so callers cannot add a case. Overloads are open, so callers can add their own. Before C++23, a plain `static_assert(false)` in a fallback branch could fire even when that branch was discarded. Make the condition depend on `T`, for example `always_false<T>`, a variable template that is always `false`.

### Variadic templates and fold expressions

A parameter pack `Ts... xs` holds zero or more arguments, and `sizeof...(Ts)` counts them. C++17 fold expressions reduce a pack with a binary operator and no recursion. `(xs + ...)` is a unary fold. `(0 + ... + xs)` is a binary fold whose initial value handles the empty pack. A unary fold over an empty pack is ill-formed except for `&&` (gives `true`), `||` (gives `false`), and the comma operator (gives `void()`). A comma fold such as `((std::cout << xs), ...)` evaluates left to right. Pre-C++17 code peeled one argument per recursive call, which creates a separate instantiation for each pack length. A fold avoids that.

### Concepts (C++20)

Concepts give constraints names, and an overload whose constraints fail is dropped from the viable set. `template <std::integral T>` replaces a typical `enable_if`. An error then names the concept that was not satisfied. When two overloads are both viable and one constraint **subsumes** the other, the more constrained overload wins. Subsumption only works through named concepts; two identical `requires` expressions written out separately do not count as the same constraint. Concepts check the call site, not the body. A template can still use an operation its concept never mentions, and that error appears only at instantiation.

### Bloat and compile-time cost

Every distinct set of template arguments produces a new instantiation in every translation unit that uses it. The linker discards duplicates, but each translation unit has already paid to compile them. `extern template class Box<int>;` in a header suppresses implicit instantiation in each user. A single source file then provides `template class Box<int>;`. Measure before optimizing. Clang's `-ftime-trace` writes a per-instantiation timeline, and GCC's `-ftime-report` summarizes time by compiler phase.

```cpp
#include <cstddef>
#include <iostream>
#include <string>
#include <type_traits>
#include <vector>

template <class T, std::enable_if_t<std::is_integral_v<T>, int> = 0>
std::string kind(T) { return "integral"; }

template <class T, std::enable_if_t<!std::is_integral_v<T>, int> = 0>
std::string kind(T) { return "other"; }

template <class T>
std::size_t length(const T& x) {
    if constexpr (std::is_arithmetic_v<T>) {
        return 1;
    } else {
        return x.size();  // never instantiated for int, so no error
    }
}

template <class... Ts>
auto sum(Ts... xs) { return (0 + ... + xs); }

template <class... Ts>
void print_all(const Ts&... xs) {
    ((std::cout << xs << ' '), ...);
    std::cout << sizeof...(Ts) << '\n';
}

int main() {
    std::cout << kind(3) << ' ' << kind(2.5) << '\n';
    std::cout << length(42) << ' ' << length(std::string("abc")) << ' '
              << length(std::vector<int>{1, 2}) << '\n';
    std::cout << sum() << ' ' << sum(1, 2, 3) << ' ' << sum(1, 2.5) << '\n';
    print_all("x", 7, 'c');
    // integral other
    // 1 3 2
    // 0 6 3.5
    // x 7 c 3
}
```

```cpp
// C++20
#include <concepts>
#include <cstddef>
#include <iostream>
#include <string>

template <class T>
concept Sized = requires(const T& x) {
    { x.size() } -> std::convertible_to<std::size_t>;
};

std::size_t length(std::integral auto) { return 1; }
std::size_t length(const Sized auto& x) { return x.size(); }
// length(2.5) fails, and the error names the unsatisfied constraints.

template <std::integral T>
std::string describe(T) { return "integral"; }

template <std::signed_integral T>  // subsumes std::integral, so it wins for int
std::string describe(T) { return "signed integral"; }

int main() {
    std::cout << length(7) << ' ' << length(std::string("abcd")) << '\n';
    std::cout << describe(5) << ", " << describe(5u) << '\n';
    // 1 4
    // signed integral, integral
}
```

## Interview questions

**Q:** Is template dispatch a runtime type check?

The compiler chooses the specialization from static types and template arguments. Its body can still perform runtime work.

**Q:** Why use a class template?

It can keep state whose type depends on the caller, as a stack of integers or a stack of strings would.

**Q:** Does instantiating a class instantiate every member function body?

Generally no. Ordinary member function definitions can wait until needed.

**Q:** Can a function template be partially specialized?

No. Overload it or delegate to a class template that supports partial specialization.

**Q:** What happens if two equally good matches include an ordinary function and a function template specialization?

When the other applicable ranking criteria tie, the ordinary function wins.

## Practice

- [Arrays](/languages/cpp/arrays-strings/arrays) explores which parameters preserve length.
- [Lambda functions](/languages/cpp/advanced/lambda-functions) introduces templated call operators.
- [Debugging practice](/debug) gives you a place to reason from compiler errors.

## Key takeaways

- Deduction matches parameter patterns before the selected body runs.
- Specify the operations a type must support.
- Use references when preserving an array bound matters.
- Separate the cost of generating specializations from the work each call performs.
