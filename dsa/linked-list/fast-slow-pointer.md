---
title: "Fast & Slow Pointers"
description: "Use speed-ratio and fixed-gap pointers to find list midpoints, locate k-th nodes from end, and verify palindromes in O(1) space."
difficulty: intermediate
---

The **fast and slow pointer** pattern moves two pointers through a linked list (or sequence) at different speeds or with a fixed lead gap. A single pass finds the midpoint or the predecessor of the k-th node from the tail. A palindrome check adds several passes over half the list and still uses `O(1)` extra space.

## In plain English

Imagine two runners starting at one end of a straight track where you cannot measure its total length beforehand. If Runner B jogs **twice as fast** as Runner A, the exact moment Runner B crosses the finish line, Runner A stands cleanly at the **halfway mark**.

Or suppose you want to stop `3` steps *before* the finish line without knowing how long the track is: give Runner B a `3`-step head start, then have both jog at the same speed. When Runner B reaches the finish tape, Runner A stops exactly `3` steps from the end.

## How it works

Speed-ratio and offset pointers solve three foundational linked-list tasks without counting total length `n` first:

1. **Find the middle node (`slow` = +1, `fast` = +2):**
   - Loop `while fast and fast.next:`: `slow` advances 1 step while `fast` advances 2 steps.
   - For odd length `[1, 2, 3, 4, 5]`, `slow` lands on `3` (exact middle).
   - For even length `[1, 2, 3, 4]`, `slow` lands on the **second** middle (`3`)—ideal for splitting second halves or palindrome checks. (Start `fast = head.next` if you want the **first** middle `2` instead, such as before splitting for merge sort!)

```text
Odd length:   1 ---> 2 ---> 3 ---> 4 ---> 5 ---> None
                           slow                  fast.next == None

Even length:  1 ---> 2 ---> 3 ---> 4 ---> None
                           slow                  fast == None
```

2. **K-th node from end (fixed-gap `k`):** Start both pointers at a dummy node before `head`. Advance `fast` by `k` steps (`1 <= k <= n`), then move `slow` and `fast` together by `1` step until `fast` hits the tail (`fast.next == None`). `slow` stops directly *before* the target node for `O(1)` removal.
3. **Palindrome Linked List in `O(1)` space:** Combine **midpoint** (`fast`/`slow`), **in-place reversal** of the second half, **value comparison**, and **list restoration** so the caller's list remains intact!

> [!TIP]
> Whenever you reverse the second half of a linked list inside an interview problem (like Palindrome Linked List), reverse it back before returning. Restoring the original pointers takes `O(n)` time, preserves `O(1)` space, and shows production engineering care toward callers.

### How to spot it

Look for fast and slow pointer cues whenever a prompt asks for:

- **"Find the middle node" or "split list into halves (Merge Sort / Reorder List)"**: Run `1x` and `2x` pointers until `fast` reaches the end.
- **"Check if a singly linked list is a palindrome in `O(1)` space"**: Midpoint (`1x`/`2x`) + reverse second half + compare.
- **"Remove the N-th node from the end in one pass"**: Fixed lead gap of `N` steps from a `dummy` sentinel.
- **"Detect a loop or find cycle start"**: Speed-ratio `1x`/`2x` pointers meet inside any cycle (covered in [Cycle Detection](/dsa/linked-list/cycle-detection)).

## Worked example

Consider **Palindrome Linked List**: given the `head` of a singly linked list, return `true` if the node values form a palindrome, and `false` otherwise, using `O(1)` extra space.

Let's trace `1 -> 2 -> 3 -> 2 -> 1 -> None`:

| Stage | Step | Pointer / List State | Action / Result |
| :--- | :--- | :--- | :--- |
| Find midpoint | Init | `slow = 1(0), fast = 1(0)` | `fast and fast.next` true |
| Find midpoint | `1` | `slow = 2(1), fast = 3(2)` | `fast and fast.next` true |
| Find midpoint | `2` | `slow = 3(2), fast = 1(4)` | `fast.next` is `None` -> stop at `slow = 3` |
| Reverse 2nd half | `3` | Reverse `3 -> 2 -> 1` | `rev = 1(4) -> 2(3) -> 3(2) -> None` |
| Compare halves | `4` | `left=1, right=1` -> `2,2` -> `3,3` | All match until `right` hits `None` -> `True` |
| Restore 2nd half | `5` | Reverse `1 -> 2 -> 3` back | Original `1 -> 2 -> 3 -> 2 -> 1` preserved! |

Check an even-length list `1 -> 2 -> 2 -> 1` as well: `slow` stops at the second `2` (`index 2`), reversing `2 -> 1` gives `1 -> 2`, which matches the first two nodes `1, 2` before `right` hits `None`—so no odd-vs-even special case is needed!

## Code

### Brute force (`O(n)` time, `O(n)` space)

Copy every node value into a Python list / Java `ArrayList`, then check symmetry from both ends with ordinary array indices.

```python
class ListNode:
    def __init__(self, val: int = 0, next: "ListNode | None" = None) -> None:
        self.val = val
        self.next = next


def is_palindrome_brute(head: ListNode | None) -> bool:
    vals: list[int] = []
    curr = head
    while curr:
        vals.append(curr.val)
        curr = curr.next

    left, right = 0, len(vals) - 1
    while left < right:
        if vals[left] != vals[right]:
            return False
        left += 1
        right -= 1
    return True


def build_list(values: list[int]) -> ListNode | None:
    dummy = ListNode(0)
    tail = dummy
    for v in values:
        tail.next = ListNode(v)
        tail = tail.next
    return dummy.next


if __name__ == "__main__":
    print(is_palindrome_brute(build_list([1, 2, 3, 2, 1])))  # True
    print(is_palindrome_brute(build_list([1, 2, 3])))        # False
```

### Optimal: Midpoint + In-Place Reversal (`O(n)` time, `O(1)` space)

Locate the middle with `slow` (`+1`) and `fast` (`+2`), reverse from `slow` onward, compare `head` against the reversed half, and reverse the second half back so the caller's list stays unmodified.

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


def is_palindrome(head: ListNode | None) -> bool:
    if not head or not head.next:
        return True

    slow: ListNode | None = head
    fast: ListNode | None = head
    while fast and fast.next:
        assert slow is not None
        slow = slow.next
        fast = fast.next.next

    second_half = reverse_list(slow)
    left: ListNode | None = head
    right = second_half
    matched = True

    while right:
        assert left is not None
        if left.val != right.val:
            matched = False
            break
        left = left.next
        right = right.next

    reverse_list(second_half)
    return matched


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
    odd = build_list([1, 2, 3, 2, 1])
    print(is_palindrome(odd), to_list(odd))          # True [1, 2, 3, 2, 1]
    even = build_list([1, 2, 2, 1])
    print(is_palindrome(even), to_list(even))        # True [1, 2, 2, 1]
    not_pal = build_list([1, 2, 3, 4])
    print(is_palindrome(not_pal), to_list(not_pal))  # False [1, 2, 3, 4]
```

```java
import java.util.ArrayList;
import java.util.List;

public class Main {
    static class ListNode {
        int val;
        ListNode next;
        ListNode(int val) { this.val = val; }
    }

    private static ListNode reverseList(ListNode head) {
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

    public static boolean isPalindrome(ListNode head) {
        if (head == null || head.next == null) {
            return true;
        }

        ListNode slow = head;
        ListNode fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
        }

        ListNode secondHalf = reverseList(slow);
        ListNode left = head;
        ListNode right = secondHalf;
        boolean matched = true;

        while (right != null) {
            if (left.val != right.val) {
                matched = false;
                break;
            }
            left = left.next;
            right = right.next;
        }

        reverseList(secondHalf);
        return matched;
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
        ListNode odd = buildList(new int[]{1, 2, 3, 2, 1});
        System.out.println(isPalindrome(odd) + " " + toList(odd));       // true [1, 2, 3, 2, 1]
        ListNode even = buildList(new int[]{1, 2, 2, 1});
        System.out.println(isPalindrome(even) + " " + toList(even));     // true [1, 2, 2, 1]
        ListNode notPal = buildList(new int[]{1, 2, 3, 4});
        System.out.println(isPalindrome(notPal) + " " + toList(notPal)); // false [1, 2, 3, 4]
    }
}
```

Note why `reverseList(secondHalf)` cleanly repairs the entire list even though we never severed the link between node `slow`'s predecessor and `slow`: the last node of the first half *kept* pointing to `slow` (the tail of the reversed half), so reversing `secondHalf` again reconnects every node identically back to the original chain!

### Variations

- **Middle of the Linked List**: Run `slow += 1`, `fast += 2` while `fast and fast.next`; return `slow` (start `fast = head.next` to stop on the first middle for Merge Sort splitting).
- **Remove N-th Node From End of List**: Advance `fast` `n` hops from `dummy = ListNode(0, head)`, then move `slow` and `fast` together until `fast.next is None`; delete `slow.next`.
- **Reorder List (`L0 -> Ln -> L1 -> Ln-1...`)**: Split at midpoint (`fast = head.next`), reverse second half, and weave nodes alternately.
- **Delete the Middle Node**: For fewer than two nodes, return an empty list. Otherwise start `fast = head.next.next` (or track `prev_slow`) so `slow` stops one hop *before* the middle node for `O(1)` deletion.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (array copy) | `O(n)` | `O(n)` | Allocates an `n`-element array to compare indices inward |
| Optimal (fast/slow + reverse) | `O(n)` | `O(1)` | Midpoint (`floor(n/2)` iterations), reverse, compare and restore (at most `ceil(n/2)` iterations each) use fixed pointers |

Finding the midpoint and reversing in place eliminates the `O(n)` array copy while staying in linear time.

## Common mistakes

- **Choosing the wrong middle pointer initialization when splitting lists (`Merge Sort` / `Reorder List`):** On a 2-node list `[1, 2]`, `slow = head, fast = head` leaves `slow` at `2`—splitting **after** `slow` leaves the entire list on the left and can cause infinite recursion. Splitting before it requires its predecessor. Start `fast = head.next` whenever you need the *end* of the first half (`slow` lands on `1`, so `mid = slow.next; slow.next = None`).
- **Forgetting `while right:` instead of `while left:` when comparing halves in Palindrome Linked List:** Because the first half still points forward into the tail node `slow`, `left` is connected all the way to `slow.next == None`; looping on `right` stops cleanly at the end of the reversed second half.
- **Returning early inside the mismatch `if` without restoring the list:** Doing `return False` directly on mismatch leaves the caller's linked list half-reversed! Store `matched = False; break` and restore before returning.
- **Skipping the `dummy` node in `Remove N-th Node From End`:** With this gap rule, deleting the head (`N == length`) needs a predecessor. Start both pointers at the dummy node or handle head deletion separately.
- **Using recursive palindrome tricks thinking they are `O(1)` space:** Recursively walking to the end while advancing a `front` pointer still pushes `O(n)` stack frames onto the call stack—not `O(1)` space!

## Go deeper

Fast and slow pointers connect neatly to single-pass streaming geometry, sorting, and concurrency safety:

- **Choosing exact stopping positions via lead offset (`k` vs `1:2`):**
  - Want index `floor(n / 2)` (second middle on even `n`): `slow = head, fast = head`, loop `while fast and fast.next`.
  - Want index `floor((n - 1) / 2)` (first middle on even `n`, safe for splitting `[head..slow]` vs `[slow.next..end]`): `slow = head, fast = head.next`, loop `while fast and fast.next`.
  - Want `1/3` or `k`-th quantile in one pass: move `fast` by `3` steps per `1` step of `slow` (generalizable to any rational ratio `p / q`).
- **Concurrency trade-off with in-place mutation (`is_palindrome`):** Notice a subtle production caveat when optimizing memory from `O(n)` to `O(1)`: temporarily reversing the second half mutates shared memory! Even though it restores pointers before returning, another thread concurrently traversing that linked list would see corrupted/broken links mid-check. In concurrent or read-only systems, the `O(n)` copy (or immutable data) is safer unless protected by a lock.
- **Cache behavior of multi-pass pointer algorithms:** The midpoint scan advances two pointers. Reversal, comparison, and restoration revisit nodes. The array copy follows each `next` link once, then compares array entries. When `n` fits comfortably in RAM, copying `int` values into a contiguous array can actually finish faster and enable SIMD-friendly inward scanning, whereas `O(1)` in-place shines under strict memory limits or embedded/kernel code.

## Interview questions

**Q:** What is the difference between starting `fast = head` versus `fast = head.next` when finding the middle of an even-length linked list?
**A:** With `while fast and fast.next:`, `fast = head` puts `slow` at the *second* middle node (index `n / 2`, e.g., node `3` in `[1, 2, 3, 4]`), whereas `fast = head.next` puts `slow` at the *first* middle node (index `n / 2 - 1`, node `2`). Use `fast = head.next` when splitting a list into two non-empty halves (`right = slow.next; slow.next = None`).

**Q:** Why can't recursive linked-list palindrome verification claim `O(1)` space?
**A:** Although it allocates no lists or maps, recursing to the tail of an `n`-node linked list places `n` activation frames on the call stack simultaneously, taking `O(n)` auxiliary stack space.

**Q:** In `Palindrome Linked List`, why do we break out of the comparison loop instead of returning `False` immediately?
**A:** So the function still executes `reverse_list(second_half)` before returning, restoring the input linked list back to its original structure rather than leaving it mutated.

**Q:** How does Remove N-th Node From End avoid doing two separate passes (`length` pass then delete pass)?
**A:** Introduce a `dummy` node before `head`. Advance `fast` `n` steps ahead of `slow`, then move both together until `fast.next` is `None`. When `fast` sits on the tail, `slow` sits directly before the `n`-th node from the end, ready for `slow.next = slow.next.next`.

**Q:** When is the `O(n)` space array-copy check for Palindrome Linked List preferable to the `O(1)` pointer-reversal version?
**A:** When the list is shared concurrently across threads (since mutating `.next` links temporarily creates a race condition), when nodes are read-only, or when `n` is moderate and contiguous array access avoids extra pointer-chasing passes.

## Practice

- [Cycle Detection](/dsa/linked-list/cycle-detection) — use `1x`/`2x` pointers to detect loops and locate cycle entry nodes.
- [Singly Linked List](/dsa/linked-list/singly-linked-list) — master three-pointer reversal and dummy sentinels.
- [Merge Sort](/dsa/sorting/merge-sort) — split linked lists at the midpoint (`fast = head.next`) for `O(n log n)` sorting.
- [Pattern Trainer](/patterns) — sharpen your speed-ratio vs. fixed-gap recognition.

## Key takeaways

- Moving `slow` by `1` and `fast` by `2` locates the midpoint in a single pass without measuring list length `n` first.
- Use `fast = head` for the second middle (palindrome checks) and `fast = head.next` for the first middle (splitting lists for Merge Sort or Reorder List).
- Maintain a fixed lead gap of `k` steps from a `dummy` sentinel to remove the `k`-th node from the end in one pass.
- If you reverse part of a linked list in place for `O(1)` space, reverse it back before returning unless mutation is explicitly requested.
