---
title: "Singly Linked List"
description: "Understand non-contiguous node chains, pointer rewiring, dummy sentinels, and O(1)-space in-place list reversal."
difficulty: beginner
---

A **singly linked list** is a linear sequence of **nodes** scattered anywhere in memory, where each node stores a value and a single **pointer** (`next`) pointing to the following node. Unlike arrays, linked lists insert or remove nodes in `O(1)` once you hold the predecessor—at the cost of losing `O(1)` random index access.

## In plain English

Think of a linked list as a treasure hunt across a city. Each clue card holds two things: a secret number (`val`) and the street address of the *next* clue (`next`).

Because the clues are hidden in arbitrary spots rather than numbered lockers in one hallway, you cannot teleport directly to clue #5. You have to start at clue #1 (`head`) and follow every address link in order. The trade-off? Adding a new clue right after #2 only means rewriting two address cards instead of moving every clue down the street.

## How it works

Each node wraps data alongside one reference (`next`), ending when `next` is `None` (`null` in Java):

```text
head
 |
 v
[ 1 | *-]---> [ 2 | *-]---> [ 3 | *-]---> [ 4 | None ]
```

Because nodes live at separate heap addresses, linked lists behave almost opposite to arrays:

| Operation | Singly Linked List | Dynamic Array | Why |
| :--- | :--- | :--- | :--- |
| Read `k`-th item | `O(k)` (`O(n)` worst) | `O(1)` | Must walk `k - 1` `next` links from `head` |
| Insert/delete at `head` | `O(1)` | `O(n)` | Only updates `new_node.next` and `head` |
| Insert/delete after known node | `O(1)` | `O(n)` | Rewires two pointers; arrays shift tail |
| Delete given only target node (not tail) | `O(n)` (or `O(1)` value trick) | `O(n)` | Need predecessor's `next` pointer to unlink |
| Search by value | `O(n)` | `O(n)` | Sequential traversal (and cache-unfriendly) |

Two patterns eliminate almost every pointer bug in interviews:

1. **Dummy (sentinel) head node:** Create `dummy = ListNode(0, head)` before inserting, merging, or deleting nodes so even modifying the very first node (`head`) has a real predecessor (`dummy`) and needs zero special `if head is None` branches. Return `dummy.next`.
2. **Save `next` before rewiring:** Whenever you change `curr.next`, store `nxt = curr.next` first—otherwise you lose the rest of the chain permanently.

> [!TIP]
> Draw boxes and arrows on paper or in comments before writing pointer code. Rewiring a single line in the wrong order either drops the tail of the list or creates an accidental cycle.

### How to spot it

Look for singly linked list manipulation when prompts feature:

- **"Reverse a linked list (fully, in sub-ranges, or in `k`-groups)"**: Three-pointer iterative rewiring (`prev`, `curr`, `nxt`) runs in `O(n)` time and `O(1)` space.
- **"Merge two sorted lists" or "partition list around `x`"**: Attach nodes onto a `dummy` builder tail (`tail.next = ...; tail = tail.next`).
- **"Remove nodes matching a condition or N-th from end"**: Use a `dummy` sentinel before `head` so removing the head requires no separate branch.
- **"Add two numbers stored in reverse digit order"**: Walk both heads simultaneously carrying overflow digit by digit.

## Worked example

Consider **Reverse Linked List**: given the `head` of a singly linked list, reverse all node links in place and return the new head.

Maintain three pointers: `prev = None`, `curr = head`, and temporary `nxt`. On each iteration, save `nxt = curr.next`, flip `curr.next = prev`, and slide `(prev, curr)` one step forward to `(curr, nxt)`.

Let's trace `1 -> 2 -> 3 -> 4 -> None`:

| Step | `prev` before | `curr` before | `nxt` saved | Link reversed | List structure after step |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Init | `None` | `1` | — | — | `1 -> 2 -> 3 -> 4 -> None` |
| `1` | `None` | `1` | `2` | `1.next = None` | `None <- 1` , `2 -> 3 -> 4` |
| `2` | `1` | `2` | `3` | `2.next = 1` | `None <- 1 <- 2` , `3 -> 4` |
| `3` | `2` | `3` | `4` | `3.next = 2` | `None <- 1 <- 2 <- 3` , `4` |
| `4` | `3` | `4` | `None` | `4.next = 3` | `None <- 1 <- 2 <- 3 <- 4` |
| Done | `4` | `None` | — | Return `prev` (`4`) | `4 -> 3 -> 2 -> 1 -> None` |

Notice how `curr` stops at `None` while `prev` lands cleanly on the new head (`4`).

## Code

### Brute force (`O(n)` time, `O(n)` space)

Collect every node reference (or value) onto a stack/list while traversing forward, then rebuild or re-link nodes from back to front using `O(n)` extra memory.

```python
class ListNode:
    def __init__(self, val: int = 0, next: "ListNode | None" = None) -> None:
        self.val = val
        self.next = next


def reverse_list_brute(head: ListNode | None) -> ListNode | None:
    if not head:
        return None
    nodes: list[ListNode] = []
    curr = head
    while curr:
        nodes.append(curr)
        curr = curr.next

    for i in range(len(nodes) - 1, 0, -1):
        nodes[i].next = nodes[i - 1]
    nodes[0].next = None
    return nodes[-1]


def to_list(head: ListNode | None) -> list[int]:
    out: list[int] = []
    while head:
        out.append(head.val)
        head = head.next
    return out


if __name__ == "__main__":
    n4 = ListNode(4)
    n3 = ListNode(3, n4)
    n2 = ListNode(2, n3)
    n1 = ListNode(1, n2)
    print(to_list(reverse_list_brute(n1)))  # [4, 3, 2, 1]
```

### Optimal (`O(n)` time, `O(1)` space)

Rewire `curr.next` directly backward toward `prev` in a single pass using only three scalar pointer variables.

```python
class ListNode:
    def __init__(self, val: int = 0, next: "ListNode | None" = None) -> None:
        self.val = val
        self.next = next


def reverse_list(head: ListNode | None) -> ListNode | None:
    prev: ListNode | None = None
    curr = head
    while curr:
        nxt = curr.next
        curr.next = prev
        prev = curr
        curr = nxt
    return prev


def build_list(values: list[int]) -> ListNode | None:
    dummy = ListNode(0)
    tail = dummy
    for v in values:
        tail.next = ListNode(v)
        tail = tail.next
    return dummy.next


def to_list(head: ListNode | None) -> list[int]:
    out: list[int] = []
    while head:
        out.append(head.val)
        head = head.next
    return out


if __name__ == "__main__":
    print(to_list(reverse_list(build_list([1, 2, 3, 4]))))  # [4, 3, 2, 1]
    print(to_list(reverse_list(build_list([42]))))          # [42]
    print(to_list(reverse_list(build_list([]))))            # []
```

```java
import java.util.ArrayList;
import java.util.List;

public class Main {
    static class ListNode {
        int val;
        ListNode next;
        ListNode(int val) { this.val = val; }
        ListNode(int val, ListNode next) { this.val = val; this.next = next; }
    }

    public static ListNode reverseList(ListNode head) {
        ListNode prev = null;
        ListNode curr = head;
        while (curr != null) {
            ListNode nxt = curr.next;
            curr.next = prev;
            prev = curr;
            curr = nxt;
        }
        return prev;
    }

    private static ListNode buildList(int[] values) {
        ListNode dummy = new ListNode(0);
        ListNode tail = dummy;
        for (int v : values) {
            tail.next = new ListNode(v);
            tail = tail.next;
        }
        return dummy.next;
    }

    private static List<Integer> toList(ListNode head) {
        List<Integer> out = new ArrayList<>();
        while (head != null) {
            out.add(head.val);
            head = head.next;
        }
        return out;
    }

    public static void main(String[] args) {
        System.out.println(toList(reverseList(buildList(new int[]{1, 2, 3, 4})))); // [4, 3, 2, 1]
        System.out.println(toList(reverseList(buildList(new int[]{42}))));         // [42]
        System.out.println(toList(reverseList(buildList(new int[]{}))));           // []
    }
}
```

Notice `build_list` also demonstrates the **dummy head** pattern: appending elements cleanly without any `if head is None` branch inside the loop.

### Variations

- **Reverse Linked List II (sub-range `[left, right]`)**: Walk `left - 1` steps from a dummy node to find `before`, then repeatedly pluck `curr.next` and insert it right after `before` (`O(n)` time, `O(1)` space).
- **Reverse Nodes in k-Group**: Check if `k` nodes remain, reverse the `k`-slice iteratively, connect the group's original head (now its tail) to the next group, and repeat.
- **Merge Two Sorted Lists**: Attach the smaller of `l1` and `l2` onto a `dummy` tail pointer until one finishes, then link the remainder (`O(n + m)` time, `O(1)` space).
- **Reorder List (`L0 -> Ln -> L1 -> Ln-1...`)**: Find the middle via [Fast & Slow Pointers](/dsa/linked-list/fast-slow-pointer), reverse the second half, and interleave nodes pairwise.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (stack/array of nodes) | `O(n)` | `O(n)` | Stores references to all `n` nodes before re-linking backward |
| Optimal (three-pointer iterative) | `O(n)` | `O(1)` | Visits each node once and flips `curr.next` in place with three pointers |

Saving `nxt` before overwriting `curr.next` eliminates the need to buffer node pointers in an auxiliary array.

## Common mistakes

- **Overwriting `curr.next` before saving `nxt`:** Writing `curr.next = prev; curr = curr.next;` sets `curr = prev` instead of advancing forward, either dropping the tail or creating an infinite loop. Always capture `nxt = curr.next` first.
- **Forgetting `nodes[0].next = None` when reversing with a stack/array (or forgetting `prev = None` initially):** Leaving the original head's `.next` pointing to the second node creates a two-node cycle at the end of the reversed list (`1 <-> 2`) that loops forever during printing!
- **Skipping a dummy sentinel when `head` can change:** Deleting the first node or merging into an empty list without a dummy node forces duplicate edge-case code that frequently introduces `NullPointerException` / `AttributeError`.
- **Using recursive reversal blindly on `n = 10^5` lists:** Recursive reversal looks elegant (`rest = reverse(head.next); head.next.next = head; head.next = None`), yet consumes `O(n)` call-stack space and overflows CPython's 1,000-frame limit or small thread stacks. Prefer iterative three-pointer reversal in production.
- **Dereferencing `node.next` without checking `node is not None`:** Always check `curr` (and `curr.next` when stepping two hops) before reading `.next` or `.val`.

## Go deeper

Singly linked lists rarely beat dynamic arrays for general sequential storage in modern hardware, yet shine in specialized systems settings:

- **Why arrays crush linked lists on CPU speed despite identical `O(n)` traversal:** Individual nodes need space for a link and may have allocation overhead. Following scattered links can incur cache misses and limit prefetching. Sequential array scans access adjacent slots, which usually improves locality.
- **Where singly linked lists excel in systems:**
  - **Intrusive lists in OS kernels**: Rather than allocating wrapper `Node` objects around structs, the pointer fields sit *inside* the struct itself, eliminating extra heap allocations and fragmentation.
  - **Lock-free concurrent stacks (Treiber stack)**: A compare-and-swap loop updates the head and retries on contention. Unmanaged implementations also need safe memory reclamation and protection against the ABA problem, where a pointer changes and later returns to its old value.
  - **Garbage-collected / immutable persistent lists (Lisp, functional data structures)**: Multiple versions of a list can share the exact same immutable tail nodes in `O(1)` memory per prepended head!
- **Merge Sort on Linked Lists (`O(n log n)` time, `O(log n)` stack space):** Unlike arrays, linked lists support `O(1)` node splicing during merge without allocating an `O(n)` auxiliary buffer, making Merge Sort (not Quick Sort) the gold standard for sorting linked lists.

## Interview questions

**Q:** Why is inserting at the front (`head`) of a singly linked list `O(1)` while inserting at the end (`tail`) without a tail pointer is `O(n)`?
**A:** Inserting at `head` only points `new_node.next = head` and updates `head = new_node`. Without a maintained `tail` pointer, inserting at the end requires walking all `n` nodes from `head` to reach the final node whose `next` is `None`.

**Q:** What is the space complexity of recursive vs. iterative linked-list reversal?
**A:** Iterative reversal uses three pointers (`O(1)` auxiliary space). Recursive reversal pushes one stack frame per node (`O(n)` auxiliary space) and can exceed the runtime’s recursion limit on long lists.

**Q:** How can you delete a node `node` from the middle of a singly linked list in `O(1)` if you are *not* given `head` (and `node` is guaranteed not to be the tail)?
**A:** Copy `node.next.val` into `node.val`, then bypass `node.next` via `node.next = node.next.next`. The target object keeps its identity but changes value. Its successor is unlinked. This trick fails for a tail or when callers require removal of the original node object.

**Q:** Why is Merge Sort preferred over Quick Sort for sorting a singly linked list?
**A:** Quick Sort can partition linked lists, but poor pivot choices can give quadratic time. Merge Sort finds the midpoint in `O(n)` via fast/slow pointers and merges two sorted lists by rewiring `next` pointers in `O(1)` extra heap space (plus `O(log n)` recursion depth).

**Q:** Why does `dummy = ListNode(0, head)` simplify linked-list insertion and deletion code?
**A:** Every real node in the list—including `head`—is guaranteed to have a non-null predecessor (`dummy` sits before `head`), unifying head modifications with middle-node modifications and avoiding `if head is None` special cases. Return `dummy.next` at the end.

## Practice

- [Doubly Linked List](/dsa/linked-list/doubly-linked-list) — add backward `prev` pointers for `O(1)` arbitrary-node deletion and LRU caches.
- [Cycle Detection](/dsa/linked-list/cycle-detection) — detect loops and locate cycle entry nodes in `O(1)` space.
- [Fast & Slow Pointers](/dsa/linked-list/fast-slow-pointer) — find midpoints and check palindromes in one pass.
- [Debug Drills](/debug) — practice catching lost pointers and accidental two-node cycles.

## Key takeaways

- Singly linked lists trade `O(1)` index access and cache locality for `O(1)` pointer-based insertion and deletion once positioned.
- Save `nxt = curr.next` before flipping `curr.next = prev` so you never lose the remainder of the list.
- Wrap `head` in a `dummy` sentinel node whenever the first node might be deleted, inserted before, or replaced.
- Prefer iterative `O(1)`-space reversal over `O(n)`-stack recursion for production-sized lists.
