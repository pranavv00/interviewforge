---
title: "C++ Dynamic Memory"
description: "Trace allocation, construction, ownership transfer, and cleanup with new, delete, vectors, and C++17 smart pointers."
importance: "🔥 High Frequency"
emoji: "🏗️"
difficulty: advanced
---

Dynamic memory lets a program obtain storage at runtime and keep an object alive beyond the call that created it. Interviewers care about the entire lifetime, including who releases the resource when construction fails or an exception interrupts the normal path.

## In plain English

Imagine renting a storage unit. Obtaining the unit gives you space. Moving furniture in gives the space contents. Emptying it and ending the rental are separate responsibilities, even when a service handles both together.

Now give the rental agreement to one responsible person. That person can hand the agreement to a successor, but photocopying the unit number does not create a second rental. C++ ownership works best when the agreement is represented by an object that handles cleanup automatically.

## How it works

An ordinary local variable has **automatic storage duration**. Its storage is associated with execution of its block, typically on the call stack. An object created by an ordinary allocating `new` expression has **dynamic storage duration**. Its storage typically comes from a region called the heap.

The expression `new int(5)` obtains storage, initializes an integer to 5, and returns a pointer. A matching `delete` ends the object's lifetime and releases its storage. For a class this includes running its **destructor**, the cleanup function invoked when the object is destroyed.

| Resource | Representation | Who handles cleanup? |
| --- | --- | --- |
| Single manually allocated object | `new T(args)` | Owner must use `delete` |
| Manually allocated array | `new T[n]` | Owner must use `delete[]` |
| One exclusive owner | `std::unique_ptr<T>` | Owning pointer invokes its deleter |
| Resizable element sequence | `std::vector<T>` | Vector destroys elements and releases storage |
| Shared lifetime | `std::shared_ptr<T>` | Last strong owner triggers managed cleanup |

**RAII**, short for Resource Acquisition Is Initialization, ties responsibility for a resource to an object's lifetime. Construct an owner when acquiring the resource. Its destructor performs cleanup on normal scope exit and during exception unwinding, when C++ leaves scopes to reach a matching handler.

> [!WARNING]
> Losing the last owning address leaks a manual allocation. Deleting it twice, mismatching array deletion, or reading a destroyed object has undefined behavior. C++ gives no guarantee that any of these invalid accesses will crash visibly.

## Worked example

A factory returns an exclusively owned integer initialized to 5. The caller borrows its address, moves ownership, and releases it early.

| Runtime step | First owner | Second owner | Dynamic object |
| --- | --- | --- | --- |
| Factory calls `make_unique<int>(5)` | Result being constructed | Absent | Alive, value 5 |
| Initialize `first` from result | Owns integer | Absent | Same integer |
| `auto* view = first.get()` | Still owns | Absent | Borrowed address recorded |
| `auto second = std::move(first)` | Empty | Owns integer | Address unchanged |
| `*view += 2` | Empty | Owns integer | 5 + 2 = 7 |
| `second.reset()` | Empty | Empty | Destroyed and storage released |

The two smart pointers are local objects. The dynamically allocated integer has a separate lifetime. Moving its owner preserves the integer's address, whereas resetting its last owner makes the borrowed pointer unusable.

## Code

### Return ownership from a factory

```cpp
#include <iostream>
#include <memory>
#include <utility>

std::unique_ptr<int> make_count() {
    return std::make_unique<int>(5);
}

int main() {
    auto first = make_count();
    int* view = first.get();
    auto second = std::move(first);
    *view += 2;
    std::cout << bool(first) << ' ' << *second << '\n';
    second.reset();
    std::cout << bool(second) << '\n';
    // 0 7
    // 0
}
```

`get()` exposes the address without transferring ownership. `std::move` permits the move constructor to take the resource. The final reset releases it immediately. Both empty owners can subsequently leave scope safely.

### Observe cleanup during an exception

```cpp
#include <iostream>
#include <memory>
#include <stdexcept>

struct Session {
    Session() { std::cout << "open\n"; }
    ~Session() { std::cout << "close\n"; }
};

void process() {
    auto session = std::make_unique<Session>();
    throw std::runtime_error("invalid record");
}

int main() {
    try {
        process();
    } catch (const std::runtime_error& error) {
        std::cout << error.what() << '\n';
    }
    // open
    // close
    // invalid record
}
```

The exception skips the ordinary path through the rest of `process`. The local owner is destroyed before the handler in main runs. Its destructor deletes the session, which prints the middle line.

## Gotchas

Compare matching manual cleanup with an owning array wrapper.

```cpp
#include <iostream>
#include <memory>

int main() {
    int* raw = new int[3]{5, 6, 7};
    int saved = raw[1];
    delete[] raw;
    auto values = std::make_unique<int[]>(3);
    values[1] = saved;
    std::cout << values[0] << ' ' << values[1] << '\n';
    // 0 6
}
```

| Expression | Important difference |
| --- | --- |
| `new int[3]` | Leaves these integers uninitialized |
| `new int[3]{}` | Initializes the integers to zero |
| `std::make_unique<int[]>(3)` | Initializes the integers to zero and supplies array deletion |
| `owner.release()` | Gives up ownership without deleting, so the recipient must take responsibility |

## Common mistakes

- Constructing two independent smart pointers from one raw address can release it twice. Transfer one owner or copy an existing shared owner.
- Choosing shared ownership for every observer makes lifetime hard to follow. Borrow with a reference or pointer when the owner already outlives the use.
- Building a cycle of shared owners prevents the last strong count from reaching zero. Make a non-owning link with `std::weak_ptr`.
- Assuming allocation and deletion take constant time ignores allocator behavior and element construction. Count object work separately from storage management.
- Using raw allocated arrays for variable-length input requires tracking length separately. Prefer a vector for ordinary sequences.

## Go deeper

When construction in an ordinary `new T` expression throws, the matching deallocation function releases the allocated storage. Already constructed bases and members are destroyed in reverse completion order. The failed complete object's destructor does not run. A raw allocation assigned to a pointer member before a later failure can therefore leak. An owning member cleans itself up.

This motivates the **rule of zero**. Let resource-aware members provide destruction, copying, and moving. A vector member gives independent copies. A unique pointer member normally makes copying unavailable. If a class directly manages a raw resource, the **rule of three** asks you to consider destructor, copy constructor, and copy assignment together. The **rule of five** adds move construction and move assignment. Explicitly deleting unsupported operations is a valid design.

Shared ownership has its own costs. A `shared_ptr` keeps a **control block** holding a strong count (owners) and a weak count (observers). `std::make_shared<T>(args)` typically places the control block and the object in a single allocation, while `std::shared_ptr<T>(new T(args))` needs two. The trade-off: with `make_shared`, the object is destroyed when the last strong owner goes away, but that combined block cannot be freed until the last `weak_ptr` is gone too. Copying a `shared_ptr` updates the count atomically, so passing it by value on a hot path has a measurable cost. A `weak_ptr` does not contribute to the strong count, which is why it breaks a cycle such as parent and child holding `shared_ptr`s to each other.

Apply the same reasoning beyond memory. A file handle needs a close operation and a locked mutex, a device for coordinating access between threads, needs an unlock. An owner can encode either cleanup action. If the final operation can fail in a way a caller must handle, expose an explicit completion method and keep destructor cleanup as a fallback.

## Interview questions

**Q:** Why can a local smart pointer manage an object beyond a function call?

Returning ownership initializes an owner in the caller. The allocated object's lifetime follows ownership.

**Q:** What happens when ordinary throwing allocation fails?

The usual allocation failure is reported by `std::bad_alloc`. A constructor can separately throw its own exception.

**Q:** Is deleting a null pointer safe?

Yes. No object is destroyed through it.

**Q:** Why does array deletion need its matching form?

The implementation must destroy the array elements and release the corresponding allocation correctly. Mixing forms violates the allocation contract.

**Q:** How does a weak pointer safely obtain access?

Call `lock()` and test the resulting shared pointer. A successful result keeps the object alive during use.

## Practice

- [Memory pointers](/languages/cpp/memory-management/pointers) examines borrowing and invalidation.
- [Classes and objects](/languages/cpp/oops/classes-objects) connects special members to ownership.
- [Code review](/code-review) helps you trace cleanup paths.

## Key takeaways

- Track storage, object lifetime, and ownership separately.
- Give each allocation a responsible owner immediately.
- Prefer RAII members so partial construction and exceptions are safe.
- A borrowed address never extends the lifetime of its target.
