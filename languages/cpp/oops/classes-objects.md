---
title: "C++ Classes & Objects"
description: "Follow a C++ object from construction to destruction, trace member copies, and apply the rules of zero, three, and five."
importance: "⭐ Must Know"
emoji: "🏗️"
difficulty: beginner
---

A class defines a type, and an object is a particular instance of that type. Interviewers use small classes to ask which data belongs to each instance, how construction establishes a valid state, and what happens when an object is copied or destroyed.

## In plain English

A blueprint describes a car. Each car built from it has its own odometer and brand label. Driving one car changes its mileage while another car made from the same blueprint stays parked.

The blueprint can also describe how to start a new car, how to read its mileage, and how to retire it. A well-designed class puts those instructions next to the data they govern.

## How it works

A **data member** is a variable declared in a class. An ordinary non-static data member belongs to each object. A **member function**, often called a method, describes an operation. When you call `car.drive()`, the function can access that particular car through an implicit pointer named `this`.

| Feature | Job |
| --- | --- |
| Constructor | Initializes a new object |
| Member initializer list | Specifies how bases and members start their lifetimes |
| `public` | Exposes operations to callers |
| `private` | Restricts direct access to members and friends |
| A trailing `const` on a method | Allows calls on const objects and restricts modification through this object |
| Destructor | Runs cleanup as an object is destroyed |

A constructor has the name of its class and no return type. Members are initialized in the order of their declarations in the class. By the time the constructor body begins, member initialization has already happened. A default member initializer such as `int trips_ = 0;` gives a starting value when a constructor supplies no other initializer for that member.

A **copy constructor** creates a new object from an existing one. **Copy assignment** replaces the state of an object that already exists. The distinction matters when an existing object owns resources that need releasing.

> [!TIP]
> Whenever you see an equals sign, check whether the statement also declares a new object. `Car b = a;` initializes b. A later `b = a;` assigns to it.

## Worked example

Create a car named Nova, drive it once, copy it, and drive the copy again. Each car stores a string and an integer trip counter.

| Step | Original state | Copy state | Runtime action |
| --- | --- | --- | --- |
| Construct original | Nova, 0 | Absent | Initialize name and counter |
| Call `original.drive()` | Nova, 1 | Absent | Increment 0 to 1 |
| `Car copy = original;` | Nova, 1 | Nova, 1 | Copy both members |
| Call `copy.drive()` | Nova, 1 | Nova, 2 | Increment 1 to 2 in copy |
| Leave inner block | Nova, 1 | Destroyed | Destroy copy and its members |
| Leave main | Destroyed | Absent | Destroy original |

The compiler can generate a copy constructor that copies each member. A `std::string` manages its own contents, so the copies behave as independent values. The two objects share the definition of the member function while each call operates on a different receiver.

## Code

### Let members manage their own lifetimes

```cpp
#include <iostream>
#include <string>
#include <utility>

class Car {
    std::string brand_;
    int trips_ = 0;

public:
    explicit Car(std::string brand) : brand_(std::move(brand)) {}

    void drive() {
        ++trips_;
        std::cout << "Driving " << brand_ << '\n';
    }

    int trips() const { return trips_; }
};

int main() {
    Car original{"Nova"};
    original.drive();
    {
        Car copy = original;
        copy.drive();
        std::cout << copy.trips() << '\n';
    }
    std::cout << original.trips() << '\n';
    // Driving Nova
    // Driving Nova
    // 2
    // 1
}
```

`explicit` prevents this constructor from silently converting an input string into a car. The constructor takes its string by value and offers that local value for moving into the member. `trips()` only reads the object. The example assumes the number of trips fits an integer.

### Observe the order of construction and cleanup

```cpp
#include <iostream>

struct Part {
    const char* name;
    explicit Part(const char* n) : name(n) {
        std::cout << "start " << name << '\n';
    }
    ~Part() { std::cout << "stop " << name << '\n'; }
};

struct Cart {
    Part frame{"frame"};
    Part wheel{"wheel"};
    Cart() { std::cout << "ready\n"; }
    ~Cart() { std::cout << "closing\n"; }
};

int main() {
    Cart cart;
    // start frame
    // start wheel
    // ready
    // closing
    // stop wheel
    // stop frame
}
```

The parts store pointers to string literals, which remain valid throughout execution. The destructor body of Cart runs while both parts are still alive. The parts then shut down in reverse declaration order.

## Gotchas

A member that owns an exclusive resource changes what the compiler can generate for its enclosing class.

```cpp
#include <iostream>
#include <memory>
#include <type_traits>
#include <utility>

struct Ticket {
    std::unique_ptr<int> number;
};

int main() {
    static_assert(!std::is_copy_constructible_v<Ticket>);
    Ticket a{std::make_unique<int>(8)};
    Ticket b = std::move(a);
    std::cout << bool(a.number) << ' ' << *b.number << '\n';
    // 0 8
}
```

| Form | Consequence |
| --- | --- |
| `Ticket b = a;` | Would require copying the exclusive pointer, so compilation fails |
| `Ticket b = std::move(a);` | Moves the member and leaves the original pointer empty |
| `Ticket ticket();` | Declares a function returning Ticket |
| `Ticket ticket{};` | Creates an object with an empty pointer |

## Common mistakes

- Omitting the semicolon after a class definition can confuse the following declaration. End the definition with `};`.
- Leaving an integer member uninitialized can make an ordinary read undefined. Provide an initializer or initialize it in every constructor.
- Depending on initializer list order can read a member too early. Declare dependencies before the members that use them.
- Copying a raw owning pointer by default creates two apparent owners of one allocation. Prefer a standard owner with suitable copy behavior.

## Go deeper

The **rule of zero** recommends letting member types handle resource operations. Car follows it even with a custom ordinary constructor. Its string already handles destruction, copying, and moving.

For a class managing a resource directly, the **rule of three** asks you to consider destructor, copy constructor, and copy assignment together. The **rule of five** adds move construction and move assignment. You can explicitly delete operations that make no sense. A user-declared destructor, even a defaulted one, prevents implicit declaration of the move operations. An attempted move might then select a copy constructor if one is available.

Construction failure also tests this design. If wheel construction throws, the already constructed frame is destroyed, but Cart's destructor body never runs because the complete Cart never finished construction. Giving each resource its own managing member keeps that path safe.

## Interview questions

**Q:** How do class and struct differ?

Default member access and default inheritance are private for class and public for struct. Both support constructors and methods.

**Q:** Does every object need a heap allocation?

No. An ordinary local object has automatic storage duration. Individual members may still allocate separately.

**Q:** What does a const method promise?

It cannot ordinarily change non-mutable members through its receiver. It can still affect external state.

**Q:** Is object creation constant time?

It depends on member initialization and constructor work. Copying a vector of n integers takes linear work.

**Q:** When does a base class need a virtual destructor?

When clients will delete derived objects through ordinary base pointers, the base destructor must be virtual for that deletion to be defined.

## Practice

- [Encapsulation](/languages/cpp/oops/encapsulation) develops class guarantees.
- [Dynamic memory](/languages/cpp/memory-management/dynamic-memory) explains automatic cleanup.
- [Mock interviews](/mock) helps you rehearse special member questions.

## Key takeaways

- Trace initialization in declaration order and destruction in reverse.
- Distinguish constructing a copy from assigning an existing object.
- Prefer members that already implement the ownership your class needs.
