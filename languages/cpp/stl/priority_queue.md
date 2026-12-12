---
title: "C++ STL Priority Queue"
description: "Trace heap operations, choose max or min priority, and solve streaming top-k problems with a bounded priority queue."
importance: "🔥 High Frequency"
emoji: "🏔️"
difficulty: intermediate
---

A `std::priority_queue` keeps the highest-priority element available at the top while allowing new elements to arrive. Interviewers often ask you to maintain the largest k values in a stream, where the most useful element to see is actually the smallest one you decided to keep.

## In plain English

Imagine judging a contest with three finalist places. Once all places are full, the first score you need to know is the lowest finalist score. A new contestant must beat that cutoff to earn a place. You can ignore anyone below it without comparing them with every finalist.

A priority queue makes one such extreme value easy to inspect. You can choose whether the largest or the smallest value is next to leave.

## How it works

A **container adaptor** wraps another container and exposes a smaller set of operations. The default priority queue uses a vector arranged as a **binary heap**, a tree represented in a flat sequence. Each parent has at least as much priority as its children. The root at index zero therefore has the highest priority.

With zero-based indexing, the children of index i occupy 2 × i + 1 and 2 × i + 2 when those positions exist. Siblings need no particular order. In a maximum heap containing 30, 10, and 20, either child can appear first because both are below 30.

| Operation | Effect | Cost with the default vector |
| --- | --- | --- |
| `top()` | Read a const reference to the root | Constant time |
| `push(x)` | Append and restore heap order | Logarithmic comparisons plus vector append |
| `pop()` | Remove the root and restore heap order | Logarithmic comparisons plus removing the last element |
| `empty()` | Test whether an element exists | Constant time |

An insertion can move a new entry upward along its ancestor path. Removal can move a replacement down toward the leaves. Each level approximately doubles the available positions, so the number of levels grows logarithmically. A vector append can still relocate existing elements when capacity runs out.

> [!TIP]
> For a bounded selection problem, put the candidate you would evict next at the top. The largest k values need a minimum heap. The smallest k values need a maximum heap.

## Worked example

Keep the largest three scores from `10, 30, 20, 5, 40, 25`. After each input the heap must contain the best three scores seen so far, or all scores if fewer have arrived.

| Input | Action | Retained scores shown in ascending order | Top |
| --- | --- | --- | --- |
| 10 | Insert | 10 | 10 |
| 30 | Insert | 10, 30 | 10 |
| 20 | Insert | 10, 20, 30 | 10 |
| 5 | Reject because 5 ≤ 10 | 10, 20, 30 | 10 |
| 40 | Remove 10 and insert 40 | 20, 30, 40 | 20 |
| 25 | Remove 20 and insert 25 | 25, 30, 40 | 25 |

The displayed scores describe membership. The internal vector only has to satisfy heap order. After the final input, two retained scores exceed 25, so 25 ranks 2 + 1 = 3 from the top.

## Code

### Compare maximum and minimum queues

```cpp
#include <functional>
#include <initializer_list>
#include <iostream>
#include <queue>
#include <vector>

int main() {
    std::priority_queue<int> high;
    std::priority_queue<int, std::vector<int>, std::greater<int>> low;
    for (int n : {10, 30, 20}) {
        high.push(n);
        low.push(n);
    }
    std::cout << high.top() << ' ' << low.top() << '\n';
    high.pop();
    std::cout << high.top() << '\n';
    // 30 10
    // 20
}
```

The comparator says which value comes before another in the underlying ordering. The queue exposes the last element in that ordering. With the default less-than comparison, the largest value wins. With greater-than, the smallest wins.

### Keep only the finalists

```cpp
#include <cstddef>
#include <functional>
#include <iostream>
#include <optional>
#include <queue>
#include <vector>

std::optional<int> kth_largest(const std::vector<int>& scores,
                               std::size_t k) {
    if (k == 0 || k > scores.size()) return std::nullopt;
    std::priority_queue<int, std::vector<int>, std::greater<int>> best;
    for (int score : scores) {
        if (best.size() < k) best.push(score);
        else if (score > best.top()) {
            best.pop();
            best.push(score);
        }
    }
    return best.top();
}

int main() {
    auto cutoff = kth_largest({10, 30, 20, 5, 40, 25}, 3);
    if (cutoff) std::cout << *cutoff << '\n';
    // 25
}
```

The optional return represents a missing rank without reserving a special score. The final return copies the integer before the local heap is destroyed. Duplicate scores count as separate entries. Once full, replacing the cutoff with an equal score would leave the same multiset of values.

## Gotchas

Equal priorities do not guarantee arrival order. Give every entry a sequence number when ties matter.

```cpp
#include <functional>
#include <iostream>
#include <queue>
#include <utility>
#include <vector>

int main() {
    using Job = std::pair<int, int>;
    std::priority_queue<Job, std::vector<Job>, std::greater<Job>> jobs;
    jobs.emplace(5, 2);
    jobs.emplace(5, 1);
    auto next = jobs.top();
    jobs.pop();
    std::cout << next.second << ' ' << jobs.top().second << '\n';
    // 1 2
}
```

| Pattern | Risk | Fix |
| --- | --- | --- |
| `const auto& next = jobs.top()` across pop | Reference can dangle or observe a replacement | Save a value first |
| `jobs.top()` on an empty queue | Undefined behavior | Check `empty()` |
| Comparator using `>=` | Equal elements compare before themselves | Use a strict comparison |

## Common mistakes

- Building a maximum heap for the largest k scores evicts the best candidate. Keep the worst retained score at the root.
- Treating `pop()` as a value-returning function fails to compile. Read the top before removal.
- Changing a priority through a stored pointer can break heap order. Reinsert a replacement and discard outdated entries.
- Expecting fast arbitrary lookup from the adaptor overlooks its limited interface. Use an ordered set when you need searches and erasure by key.

## Go deeper

For n inputs and a valid k, the bounded algorithm uses O(k) extra storage and O(n log(k + 1)) worst-case work for integer entries with amortized vector growth. Each input needs a constant check and at most one removal and insertion. Writing k + 1 keeps the expression meaningful for k = 1.

For a whole batch, building a heap from an existing range can use linear comparisons. Many nodes sit near the leaves and require little downward movement. For shortest paths with nonnegative edge weights, a different issue arises. The adaptor lacks a decrease-key operation to lower an existing priority. A common Dijkstra implementation pushes improved distance records and skips a popped record when its distance differs from the current best. Budget space for obsolete entries too.

Choose a tie rule before deciding whether to store a raw score or a complete record. When only the numeric cutoff matters, equal scores are interchangeable. If the caller needs the identities of the finalists and earlier arrivals win ties, the worst retained candidate among equal scores is the latest arrival. Make that record the first one eligible for eviction.

## Interview questions

**Q:** Is the internal sequence sorted?

No. Heap order constrains parents and children, leaving unrelated positions unordered.

**Q:** Why is top constant time?

The heap keeps a highest-priority element at the root.

**Q:** How do you implement a minimum heap?

Supply `std::greater<T>` with an appropriate underlying container such as a vector.

**Q:** Can one push take linear time?

Yes. Vector reallocation can relocate the existing elements even though heap repair uses logarithmic comparisons.

**Q:** When might you skip the heap?

For a single rank in a modifiable batch, `std::nth_element` offers average linear comparisons without maintaining a streaming structure.

## Practice

- [Pair](/languages/cpp/stl/pair) explains deterministic ties.
- [Vector](/languages/cpp/stl/vector) explains reallocation costs.
- [Patterns](/patterns) helps you identify bounded selection problems.

## Key takeaways

- Choose the root according to the next removal.
- Save the top value before mutating the heap.
- Count storage growth separately from heap comparisons.
