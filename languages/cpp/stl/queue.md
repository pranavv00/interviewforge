---
title: "C++ STL Queue"
description: "Trace FIFO operations, move values out safely, and use std::queue to visit a graph in breadth-first order."
importance: "⭐ Must Know"
emoji: "🚶‍♂️"
difficulty: beginner
---

A `std::queue` stores items in arrival order and removes the oldest item first. Interviewers ask you to use that ordering to schedule work, explore a graph one layer at a time, or explain when a reference to the next item stops being valid.

## In plain English

Imagine a line at a ticket counter. New customers join at the back. The clerk serves the customer at the front. You can see who arrived most recently, but that person waits for everyone ahead of them.

If a customer brings another request while being served, the clerk puts that request at the back too. This small detail explains why a queue can finish all the work from one group before beginning the next.

## How it works

**FIFO** means first in, first out. A queue is a **container adaptor**, a wrapper that exposes selected operations of another container. Its default storage is `std::deque<T>`, a double-ended sequence that supports efficient insertion and removal at both ends.

| Operation | What happens | Requirement |
| --- | --- | --- |
| `q.push(x)` | Append a copy of an ordinary named value | Element must support copying for this overload |
| `q.emplace(args...)` | Construct an element at the back from arguments | Arguments must match a constructor |
| `q.front()` | Return a reference to the oldest element | Queue must contain an element |
| `q.back()` | Return a reference to the newest element | Queue must contain an element |
| `q.pop()` | Destroy and remove the front element | Queue must contain an element |
| `q.empty()` | Report whether the queue has no elements | Always valid |

The default deque provides constant-time single-element operations at its ends. Account separately for the work of copying, constructing, or destroying an element. Copying a long string into the queue can take time proportional to the string length.

A deque also keeps elements in place more than a vector does. Inserting at either end invalidates the deque's iterators but leaves references and pointers to existing elements valid, and popping an end invalidates only the removed element. So a reference obtained from `front()` survives later `push` calls and dies only when that element is popped.

The queue exposes both ends for inspection. It offers no public iterator for walking the middle. Use a deque directly if your algorithm needs indexed access or removal from either end.

> [!WARNING]
> In C++17, reading either end or popping an empty queue has undefined behavior. Check `empty()` before access unless your algorithm already proves that an item is present.

## Worked example

Use **breadth-first search** (BFS), a traversal that visits nearby vertices before more distant ones. A vertex is a location and an edge connects locations. Start at 0. It connects to 1 and 2, and both of those connect to 3. Every edge counts as one step.

| Runtime event | Front removed | Queue after processing, front first | Known distances from 0 |
| --- | --- | --- | --- |
| Discover start | None | 0 | 0 has distance 0 |
| Visit neighbors of 0 | 0 | 1, 2 | 1 and 2 get 0 + 1 = 1 |
| Visit neighbors of 1 | 1 | 2, 3 | 3 gets 1 + 1 = 2 |
| Visit neighbors of 2 | 2 | 3 | 3 already discovered |
| Finish vertex 3 | 3 | Empty | All distances final |

Mark a vertex discovered when it enters the queue. By the time vertex 2 examines vertex 3, a waiting entry already exists for 3. This prevents duplicate work. Each removal destroys the queued integer, leaving the separate distance record intact.

## Code

### Read both ends and save the next value

```cpp
#include <iostream>
#include <queue>

int main() {
    std::queue<int> q;
    q.push(10);
    q.push(20);
    std::cout << q.front() << ' ' << q.back() << '\n';
    int served = q.front();
    q.pop();
    std::cout << served << ' ' << q.front() << '\n';
    // 10 20
    // 10 20
}
```

The first line looks at two live entries. The second line prints an independent copy of the removed 10 and the new front, 20. The identical output comes from different objects.

### Compute shortest distances in an unweighted graph

```cpp
#include <cstddef>
#include <iostream>
#include <queue>
#include <vector>

int main() {
    using Vertex = std::size_t;
    const std::vector<std::vector<Vertex>> edges{{1, 2}, {3}, {3}, {}};
    std::vector<int> distance(edges.size(), -1);
    std::queue<Vertex> pending;
    distance[0] = 0;
    pending.push(0);

    while (!pending.empty()) {
        Vertex u = pending.front();
        pending.pop();
        for (Vertex v : edges[u]) {
            if (distance[v] != -1) continue;
            distance[v] = distance[u] + 1;
            pending.push(v);
        }
    }
    for (int d : distance) std::cout << d << '\n';
    // 0
    // 1
    // 1
    // 2
}
```

The outer vector indexes vertices. Each inner vector lists outgoing neighbors. The marker −1 means undiscovered because every real distance is nonnegative. This example has a valid starting vertex and every neighbor is a valid index. Validate those assumptions for external data.

## Gotchas

For an item that owns a resource exclusively, move ownership out before popping.

```cpp
#include <iostream>
#include <memory>
#include <queue>
#include <utility>

int main() {
    std::queue<std::unique_ptr<int>> jobs;
    jobs.push(std::make_unique<int>(7));
    auto current = std::move(jobs.front());
    jobs.pop();
    std::cout << *current << ' ' << jobs.empty() << '\n';
    // 7 1
}
```

| Expression | Lifetime consequence |
| --- | --- |
| `auto& current = jobs.front()` | The reference dangles after removing its element |
| `auto current = jobs.front()` | Would copy an exclusive pointer, which is forbidden |
| `auto current = std::move(jobs.front())` | Transfers ownership, leaving an empty pointer to remove |

## Common mistakes

- Assigning the result of `pop()` fails because it returns void. Read or move the front item first.
- Assuming the newest item is inaccessible misses `back()`. Use it for inspection while preserving FIFO removal.
- Marking graph vertices only after removal can enqueue duplicates. Mark them at discovery time.
- Using a queue for unequal travel costs can produce the wrong cheapest route. Use a shortest-path algorithm suited to the edge weights.
- Using a vector as the queue's underlying container fails when removal needs `pop_front()`. Keep the default deque or choose another compatible sequence.

## Go deeper

The BFS queue contains vertices in nondecreasing distance order. While processing distance d, every newly discovered neighbor receives d + 1 and joins behind all waiting vertices at distance d. A shorter path would have required an earlier layer to discover that neighbor already. This proves the first recorded distance is minimal for unit-cost edges.

With V vertices and E directed edges, initialization touches V entries. Every reachable vertex enters once and every outgoing edge from those vertices is examined once. Total work is O(V + E), with O(V) extra storage for distances and pending work. For reporting layers, save the queue size at the start of each layer and process exactly that many items. Reading the changing size in the loop condition mixes layers.

## Interview questions

**Q:** What distinguishes a queue from a stack?

A queue removes the oldest pending item. A stack removes the newest.

**Q:** Can you inspect the back of a queue?

Yes. `back()` returns a reference to the last element when nonempty.

**Q:** Why separate front and pop?

Callers can inspect without removal and choose whether to copy, move, or discard the element.

**Q:** Does FIFO imply jobs finish in arrival order with multiple workers?

No. Ordered removal does not constrain the time each worker needs to finish.

**Q:** Is checking empty and then popping safe with concurrent consumers?

Only with coordination. Protect the check, retrieval, and removal together so another consumer cannot intervene.

## Practice

- [Stack](/languages/cpp/stl/stack) explores last-in, first-out order.
- [Priority queue](/languages/cpp/stl/priority_queue) selects work by rank.
- [Patterns](/patterns) helps you identify traversal problems.

## Key takeaways

- Append at the back and remove from the front.
- Save what you need before destroying a queue element.
- Mark BFS discoveries when enqueuing.
- Prove shortest paths using the queue's layer order.
