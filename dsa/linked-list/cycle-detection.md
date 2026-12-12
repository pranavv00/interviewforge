---
title: "Cycle Detection"
description: "Detect cycles in linked lists and state sequences and locate the exact loop entry node in O(1) space using Floyd's algorithm."
difficulty: intermediate
---

**Cycle detection** determines whether traversing a chain of references ever loops back onto an earlier node instead of reaching an end (`None`). Detecting loops—and pinpointing the exact **entry node** where the loop begins—protects programs from infinite traversal and models state-machine loops without needing `O(n)` hash sets.

## In plain English

Imagine jogging along a trail that runs straight for a mile and then loops endlessly around a circular park track. If you walk alone without marking trees, you might circle the track forever without realizing you have passed the same oak tree ten times.

You have two ways to catch the loop. The easy way is dropping chalk marks at every milestone—if you step on your own chalk mark, you found the loop (`O(n)` memory). The clever way is bringing a friend who runs **twice as fast** as you: on a straight path they vanish ahead, whereas on a circular loop they inevitably lap you and tap your shoulder from behind (`O(1)` memory).

## How it works

Given a linked list whose tail bends back into an earlier node at distance `a` from `head`, forming a cycle of length `L`:

```text
head
 |
[3] ---> [2] ---> [0]
          ^        |
          |        v
          +------ [-4]      a = 1, cycle L = 3 (2 -> 0 -> -4 -> 2)
```

**Floyd's Tortoise and Hare Algorithm** solves both detection and cycle-entry recovery in two linear phases using `O(1)` space:

1. **Phase 1 (Detect cycle):** Start `slow = head` and `fast = head`. Each step moves `slow = slow.next` (`1` hop) and `fast = fast.next.next` (`2` hops). If `fast` or `fast.next` hits `None`, no cycle exists. Inside a cycle, the gap between `fast` and `slow` shrinks by `1` node per step, so `fast` *must* catch `slow` within at most `L` steps inside the loop.
2. **Phase 2 (Find cycle start):** If `a = 0`, the first meeting occurs back at `head` after `L` iterations, and the reset already puts both pointers at the entry. For `a > 0`, suppose they first meet `b` steps past the cycle entry node (`0 <= b < L`), with `c = L - b` steps remaining back to the entry node.
   - Distance walked by `slow`: `d_slow = a + b`
   - Distance walked by `fast`: `d_fast = a + b + k * L` (for some integer `k >= 1` full laps)
   - Because `fast` runs at twice `slow`'s speed (`d_fast = 2 * d_slow`):
     `a + b + k * L = 2(a + b)  ==>  a = k * L - b = (k - 1) * L + c`
   - Reset `slow = head` while leaving `fast` at the meeting point, and now advance **both** by `1` step at a time. After `a` steps, `slow` arrives at the cycle entry, and `fast` completes `(k - 1)` full laps plus the remaining `c` steps—landing on the **exact same entry node**!

> [!NOTE]
> Notice why Floyd's algorithm checks **object identity** (`slow is fast` in Python, `slow == fast` in Java)—never node values (`slow.val == fast.val`). Two completely different nodes in an acyclic list can hold the same integer value.

### How to spot it

Look for cycle detection whenever a prompt states or hints:

- **"Linked list has a cycle" or "find the node where the cycle begins"**: Direct application of Floyd's Phase 1 and Phase 2.
- **"`O(1)` extra space constraint on pointer/sequence traversal"**: Rules out a visited `HashSet`, pointing directly to Floyd's algorithm.
- **"Happy Number" or "repeated functional transformation `x = f(x)`"**: A deterministic sequence over a finite state space eventually repeats. In Happy Number, `1` is a successful fixed point.
- **"Find the Duplicate Number in `[1..n]` without modifying the read-only array"**: With `n + 1` entries in `1..n`, follow `i -> nums[i]` from index `0`. The cycle entry is a duplicated value.

## Worked example

Let's trace `detect_cycle` on `3 -> 2 -> 0 -> -4 -> (back to 2)`, where `a = 1` and `L = 3`:

| Phase | Step | `slow` node | `fast` node | Event / Condition |
| :--- | :--- | :--- | :--- | :--- |
| Phase 1 | Init | `3` | `3` | Start both at `head` |
| Phase 1 | `1` | `2` | `0` | `slow` (`1` hop), `fast` (`2` hops) |
| Phase 1 | `2` | `0` | `2` | `slow != fast` |
| Phase 1 | `3` | `-4` | `-4` | `slow is fast` -> cycle detected at `-4`! |
| Phase 2 | Reset | `3` (`head`) | `-4` (stay) | Both now step by `1` |
| Phase 2 | `4` | `2` | `2` | `slow is fast` -> return cycle entry node `2` |

Both phases complete in only 4 iterations total, touching zero extra heap memory.

## Code

### Brute force (`O(n)` time, `O(n)` space)

Store every visited node reference in a hash set; the very first node encountered twice is the cycle entry node.

```python
class ListNode:
    def __init__(self, val: int = 0, next: "ListNode | None" = None) -> None:
        self.val = val
        self.next = next


def detect_cycle_set(head: ListNode | None) -> ListNode | None:
    visited: set[ListNode] = set()
    curr = head
    while curr:
        if curr in visited:
            return curr
        visited.add(curr)
        curr = curr.next
    return None


if __name__ == "__main__":
    n0, n1, n2, n3 = ListNode(3), ListNode(2), ListNode(0), ListNode(-4)
    n0.next, n1.next, n2.next, n3.next = n1, n2, n3, n1
    entry = detect_cycle_set(n0)
    print(entry.val if entry else None)  # 2
```

### Optimal: Floyd's Algorithm (`O(n)` time, `O(1)` space)

Phase 1 tests whether `fast` catches `slow`; Phase 2 resets `slow` to `head` and walks both at speed `1` until they collide at the loop entry.

```python
class ListNode:
    def __init__(self, val: int = 0, next: "ListNode | None" = None) -> None:
        self.val = val
        self.next = next


def detect_cycle(head: ListNode | None) -> ListNode | None:
    slow = head
    fast = head

    while fast and fast.next:
        assert slow is not None
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            slow = head
            while slow is not fast:
                assert slow is not None and fast is not None
                slow = slow.next
                fast = fast.next
            return slow

    return None


if __name__ == "__main__":
    a0, a1, a2, a3 = ListNode(3), ListNode(2), ListNode(0), ListNode(-4)
    a0.next, a1.next, a2.next, a3.next = a1, a2, a3, a1
    entry = detect_cycle(a0)
    print(entry.val if entry else None)  # 2

    b0, b1 = ListNode(1), ListNode(2)
    b0.next = b1
    print(detect_cycle(b0))              # None
```

```java
public class Main {
    static class ListNode {
        int val;
        ListNode next;
        ListNode(int val) { this.val = val; }
    }

    public static ListNode detectCycle(ListNode head) {
        ListNode slow = head;
        ListNode fast = head;

        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            if (slow == fast) {
                slow = head;
                while (slow != fast) {
                    slow = slow.next;
                    fast = fast.next;
                }
                return slow;
            }
        }
        return null;
    }

    public static void main(String[] args) {
        ListNode a0 = new ListNode(3);
        ListNode a1 = new ListNode(2);
        ListNode a2 = new ListNode(0);
        ListNode a3 = new ListNode(-4);
        a0.next = a1;
        a1.next = a2;
        a2.next = a3;
        a3.next = a1;
        ListNode entry = detectCycle(a0);
        System.out.println(entry != null ? entry.val : "null"); // 2

        ListNode b0 = new ListNode(1);
        b0.next = new ListNode(2);
        System.out.println(detectCycle(b0)); // null
    }
}
```

Checking `if slow == fast` *after* moving both pointers ensures single-node self-loops (`head.next == head`) still advance one hop before testing equality, and running Phase 2 directly inside `if slow == fast` handles the `a = 0` case (where `head` itself is the cycle entry) cleanly because `while slow != fast` skips immediately and returns `head`.

### Variations

- **Break / Remove the Cycle**: Locate `entry` with Phase 2, then keep advancing one pointer around the loop until `ptr.next == entry` and set `ptr.next = None`.
- **Measure Cycle Length**: Once `slow == fast` in Phase 1, freeze `fast` and advance `slow` step-by-step counting hops until returning to `fast` (`O(L)`).
- **Find the Duplicate Number (`nums` of length `n + 1`, values in `1..n`)**: Apply Floyd's Phase 1 and Phase 2 treating `nums[i]` as `i.next`, finding the repeated target in `O(n)` time and `O(1)` space without mutating `nums`.
- **Intersection of Two Linked Lists**: Check if two lists share a tail by running two pointers (`pA`, `pB`) that swap to the opposite head upon reaching `None`—equivalent to traversing `a + c + b` vs `b + c + a` in `O(1)` space.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (hash set) | `O(n)` average | `O(n)` | Stores up to all `n` visited node references in a set |
| Optimal (Floyd's algorithm) | `O(n)` | `O(1)` | Phase 1 stops within `a + L <= n` steps; Phase 2 takes `a <= n` steps using two pointers |

Floyd's algorithm preserves `O(n)` traversal speed while shrinking auxiliary memory from `O(n)` down to two pointer variables.

## Common mistakes

- **Checking `if slow is fast:` *before* moving pointers in Phase 1:** Because both `slow` and `fast` initialize at `head`, checking before advancing immediately falsely reports a cycle at step 0 for *every* non-empty list! Always advance `slow` and `fast` first.
- **Advancing `fast` by `2` hops in Phase 2 instead of `1`:** Phase 2 relies on *both* pointers moving `1` step at a time (`fast = fast.next`), otherwise `fast` keeps lapping past `entry`.
- **Comparing node values (`slow.val == fast.val`) instead of references (`slow is fast` / `slow == fast`):** An acyclic list `[1, 2, 2]` would trigger a false match on value `2` after the first advance. Always compare node object identity.
- **Only checking `while fast:` without `and fast.next`:** Calling `fast.next.next` when `fast` sits on the tail node (`fast.next is None`) crashes with `AttributeError` / `NullPointerException`.
- **Confusing cycle detection in linked lists with graphs:** Linked-list nodes have out-degree at most `1`, so `O(1)`-space Floyd's works cleanly; general directed graphs allow branching out-degree `>= 2` and require [Graph Cycle Detection](/dsa/graphs/cycle-detection) with `visited` + recursion stack (`O(V)` space).

## Go deeper

Cycle detection in `O(1)` space extends well beyond interview linked lists into number theory, pseudo-random testing, and constant-memory graph algorithms:

- **Brent's Cycle-Finding Algorithm (Teleporting Turtle):** Instead of advancing `slow` every step alongside `fast`, **Brent's algorithm** holds `slow` stationary while `fast` takes `1, 2, 4, 8, ...` steps (`power = 2^k`), teleporting `slow = fast` whenever the step limit doubles. Brent’s algorithm advances just one pointer per step and measures the cycle length `L` during detection. To locate the entry, start two pointers at the head, advance one by `L` hops, then move both together until they meet.
- **Functional graphs (`rho`-shaped components):** Any deterministic function `f: S -> S` over a finite state space `S` forms a **functional graph** where every node has out-degree 1. Every path forms a tail of length `mu` entering a cycle of length `lambda` (shaped like the Greek letter `ρ`). Floyd's and Brent's algorithms allow **Pollard's rho integer factorization** and cryptographic hash collision attacks (distinguished-point cycle finding) to run in tiny fixed RAM even when the state space has `2^64` states!
- **Why Floyd's fails on general directed graphs:** In a graph where nodes have multiple outgoing edges, two pointers following fixed steps cannot explore branches without missing paths—finding cycles there needs DFS 3-color marking (`unvisited`, `visiting`, `visited`) or Kahn's topological sort (`O(V + E)` time, `O(V)` space).

## Interview questions

**Q:** Why is `fast` guaranteed to meet `slow` instead of jumping right over `slow` inside the cycle?
**A:** In each iteration inside the cycle, `fast` moves 2 nodes forward and `slow` moves 1 node forward, so their relative distance along the cycle shrinks by `2 - 1 = 1` node per step. A relative step size of `1` cannot skip over `0`—they are guaranteed to land on the exact same node within at most `L` steps after `slow` enters the cycle.

**Q:** Prove briefly why resetting `slow` to `head` in Phase 2 and moving both by `1` meets at the cycle start.
**A:** Let tail length be `a`, meeting offset past cycle start be `b`, and cycle length `L`. If `a = 0` they first meet at the head after a full slow lap. Otherwise, when they first meet, `d_fast = 2 * d_slow`, so `a + b + kL = 2(a + b)`, giving `a = kL - b = (k - 1)L + (L - b)`. Walking `a` steps from `head` puts `slow` at the entry node, while walking `a` steps from `b` puts `fast` around `(k - 1)` laps plus `L - b`, landing on the exact same entry node.

**Q:** Why does Floyd's algorithm move `fast` by `2` steps instead of `3` or `4` steps per iteration?
**A:** A speed difference of `2 - 1 = 1` guarantees two critical properties. First, `fast` closes the gap by `1` node per iteration, so it catches `slow` within at most one lap (`<= L` steps) and never skips past `slow` even if pointers start misaligned (unlike higher speed gaps on even cycles). Second, the extra distance traveled by `fast` is exactly the distance traveled by `slow`. This makes the meeting time a multiple of `L`. At speed 3, only twice the meeting time must be a multiple of `L`, so the reset can fail.

**Q:** How can you use Floyd's cycle detection to find the duplicate number in an array of `n + 1` integers in `[1..n]` without modifying the array?
**A:** Treat index `i` as pointing to node `nums[i]`. Because values are in `1..n` (`0` has in-degree `0` and cannot be part of a cycle), following `i -> nums[i]` from index `0` starts outside any cycle and must enter a cycle at the duplicated target value (which has in-degree `>= 2`). Phase 1 and Phase 2 return that duplicate in `O(n)` time and `O(1)` space.

**Q:** When would you choose a `HashSet` over Floyd's algorithm?
**A:** When you have extra memory budget (`O(n)` is small), when tracking the active path in a branching directed graph (a visited set alone is insufficient), or when you want simpler single-pass logic without two phases on small lists.

## Practice

- [Fast & Slow Pointers](/dsa/linked-list/fast-slow-pointer) — apply speed-ratio pointers to midpoints, palindromes, and k-th from end.
- [Singly Linked List](/dsa/linked-list/singly-linked-list) — master basic traversal and pointer rewiring.
- [Graph Cycle Detection](/dsa/graphs/cycle-detection) — compare linked-list loops against directed and undirected graph cycles.
- [Pattern Trainer](/patterns) — spot functional-graph cycle cues in array and math problems.

## Key takeaways

- Floyd's Tortoise and Hare detects linked-list cycles in `O(n)` time and `O(1)` space using `1`-hop vs `2`-hop pointers.
- Always compare node object references (`slow is fast` / `slow == fast`) rather than `.val`, and advance pointers *before* testing equality.
- Resetting `slow = head` after meeting and advancing both by `1` step finds the exact cycle entry node via `a = (k - 1)L + c`.
- Speed difference `2 - 1 = 1` guarantees `fast` never steps over `slow`, and the same model solves read-only duplicate detection (`i -> nums[i]`).
