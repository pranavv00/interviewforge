---
title: "C++ Encapsulation"
description: "Design C++ classes that start valid, reject unsafe updates, and preserve their guarantees across copies and failures."
importance: "⭐ Must Know"
emoji: "🔒"
difficulty: beginner
---

Encapsulation puts data and the operations that protect it behind a class interface. Interviewers look for a precise explanation of what must always be true about an object and how every public operation preserves that promise.

## In plain English

Think of a ticket office. You can ask how many seats are available or request a reservation. You cannot reach over the counter and erase the number on the clerk's sheet. The clerk checks your request against the remaining seats before recording a sale.

A class can offer the same arrangement. Callers ask for meaningful actions. The class decides which changes are permitted and what to do when a request fails.

## How it works

An **invariant** is a condition that must hold after successful construction and at the boundaries of ordinary public operations. For a ticket office, the reserved count must stay between zero and capacity. For an employee in a model requiring a positive salary, the stored salary must always exceed zero.

A class's **interface** consists of operations that callers can use. Its **representation** is how it stores the information internally. Separating the two lets you change storage without forcing callers to rewrite their business logic.

| Access level | Who can directly use a member? |
| --- | --- |
| `public` | Any caller with appropriate access to the object |
| `private` | Members and explicitly authorized friends of the class |
| `protected` | Members and friends, plus derived classes and their friends subject to protected access rules |

A **friend** is a function or class explicitly granted access. A derived class builds on another class through inheritance. Keep mutable data private when changes must go through validation, even when you plan to provide derived classes.

A **getter** reads state. A **setter** replaces a value. Mechanical getters and setters for every field can still leave callers responsible for rules spanning several fields. Prefer an operation like `reserve(count)` when the class needs to check a relationship before updating anything.

> [!TIP]
> Write down the promised state after a failed call as well as after a successful call. A useful default for a rejected request is to leave the object unchanged.

## Worked example

A room holds five people. Process requests for three seats, three more seats, a negative quantity, and finally two seats. The class stores capacity and the current reservation count.

| Operation | Available before | Check performed | Reserved afterward | Result |
| --- | --- | --- | --- | --- |
| Construct with capacity 5 | No object | 5 is nonnegative | 0 | Ready |
| Reserve 3 | 5 − 0 = 5 | 3 fits | 0 + 3 = 3 | Accepted |
| Reserve 3 | 5 − 3 = 2 | 3 exceeds 2 | 3 | Rejected |
| Reserve −1 | 2 | Quantity must be positive | 3 | Rejected |
| Reserve 2 | 2 | Exact fit | 3 + 2 = 5 | Accepted |

The compiler rejects attempts by ordinary callers to write the private count directly. The runtime checks decide which requests are valid. Notice that the last request succeeds only because neither failed request changed the stored count.

## Code

### Validate before updating a count

```cpp
#include <initializer_list>
#include <iostream>
#include <stdexcept>

class Room {
    int capacity_;
    int reserved_ = 0;

public:
    explicit Room(int capacity) : capacity_(capacity) {
        if (capacity < 0) throw std::invalid_argument("negative capacity");
    }

    int available() const { return capacity_ - reserved_; }

    bool reserve(int count) {
        if (count <= 0 || count > available()) return false;
        reserved_ += count;
        return true;
    }
};

int main() {
    Room room{5};
    for (int count : {3, 3, -1, 2}) {
        bool accepted = room.reserve(count);
        std::cout << accepted << ' ' << room.available() << '\n';
    }
    // 1 2
    // 0 2
    // 0 2
    // 1 0
}
```

Checking `count > available()` avoids adding an untrusted number before proving the sum fits. Since the reserved count is already between zero and capacity, subtraction is safe. A successful addition can reach at most capacity. This proves the invariant for each call.

### Make an invalid initial salary impossible

```cpp
#include <iostream>
#include <stdexcept>

class Employee {
    int salary_;

public:
    explicit Employee(int salary) : salary_(salary) {
        if (salary <= 0) throw std::invalid_argument("positive salary required");
    }

    int salary() const { return salary_; }

    bool setSalary(int next) {
        if (next <= 0) return false;
        salary_ = next;
        return true;
    }
};

int main() {
    Employee employee{40};
    bool changed = employee.setSalary(0);
    std::cout << changed << ' ' << employee.salary() << '\n';
    // 0 40
}
```

An invalid constructor argument prevents successful construction. An invalid update returns false and keeps the original salary. Returning the integer by value lets the caller inspect it without gaining writable access to the member.

## Gotchas

A private member can still be modified externally if a public method hands out a writable reference.

```cpp
#include <iostream>

class LeakyCounter {
    int count_ = 1;

public:
    int& count() { return count_; }
};

int main() {
    LeakyCounter counter;
    int copy = counter.count();
    copy = 5;
    std::cout << copy << ' ' << counter.count() << '\n';
    counter.count() = -1;
    std::cout << counter.count() << '\n';
    // 5 1
    // -1
}
```

| Return form | What a caller gets |
| --- | --- |
| `int` | An independent value |
| `int&` | A writable alias that bypasses future checks |
| `const int&` | Read-only access through that name, dependent on object lifetime |

## Common mistakes

- Leaving a field uninitialized until a setter succeeds can expose an indeterminate value. Establish valid state during construction.
- Exposing separate setters for related counts permits impossible combinations. Offer one operation that checks the entire change.
- Making data protected lets derived classes bypass validation. Keep the fields private and offer protected operations when needed.
- Ignoring a failed request can make callers report success incorrectly. Return a meaningful status and check it.
- Assuming access control prevents concurrent updates confuses visibility with synchronization. Coordinate access when threads share mutable state.

## Go deeper

The **strong exception guarantee** means a failed operation leaves the observable state unchanged. For a class holding a collection and a cached total, appending to the collection might allocate and throw. Updating the total first can leave the two inconsistent. Compute and validate the proposed total locally, perform the potentially throwing insertion with an appropriate rollback guarantee, then commit the integer total with a nonthrowing assignment.

Generated move operations also deserve review. Suppose a class stores a vector and a separate count that must equal its size. A memberwise move can transfer the vector while copying the integer. A move-constructed source vector is left empty (move assignment leaves it valid but typically empty too), while the source's count still holds the old size. Deriving the count from `size()` eliminates that failure mode and simplifies the class.

The scope of an invariant also matters when you call outside code. Suppose a method updates the reserved count, calls a notification function, and only then updates a cached available count. The notification might call back into the same object and observe a contradiction. Finish all related updates before notifying observers or handing control to an external callback.

## Interview questions

**Q:** Is making every field private sufficient?

No. Every public operation must also preserve the documented rules and avoid leaking uncontrolled writable access.

**Q:** Why make a getter const?

It allows inspection of const objects and restricts modifications through the receiver.

**Q:** Should every member have a setter?

Only expose changes callers are meant to request. Some values should remain fixed after construction.

**Q:** What happens if a constructor throws?

No successfully constructed complete object reaches the caller. Already constructed members and bases are cleaned up.

**Q:** When is a public struct reasonable?

For a simple group of independent values where every combination is meaningful and no cross-field checks are required.

## Practice

- [Classes and objects](/languages/cpp/oops/classes-objects) explains initialization.
- [References](/languages/cpp/memory-management/references) covers writable aliases.
- [Code review](/code-review) helps you inspect failure paths.

## Key takeaways

- State the invariant before designing methods.
- Reject invalid changes before committing any writes.
- Expose meaningful operations and preserve ownership boundaries.
- Remove redundant state when it can be computed safely.
