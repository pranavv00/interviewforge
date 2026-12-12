---
title: "Doubly Linked List"
description: "Support O(1) bidirectional traversal and arbitrary-node deletion using prev/next links, sentinels, and LRU caching."
difficulty: intermediate
---

A **doubly linked list (DLL)** extends each node with a **second pointer** (`prev`) pointing to its predecessor in addition to `next`. That extra link lets you walk forward or backward and unlink *any* node directly in `O(1)` time without scanning from `head`—making doubly linked lists the backbone of deques, browser histories, and **LRU caches**.

## In plain English

Think of a passenger train with locking doors between every car. In a singly linked list, doors only push open toward the caboose—if you want to remove car #7, someone has to walk all the way from the engine to find car #6 first and uncouple it.

In a doubly linked list, every car connects forward *and* backward. Standing inside car #7, you already know who sits directly ahead (`prev`) and behind (`next`), so you can uncouple yourself cleanly and stitch #6 directly to #8 on the spot without walking from the engine.

## How it works

Each node stores `(key/val, prev, next)`. Wrapping the list between two permanent **dummy sentinel nodes** (`head` on the left, `tail` on the right) eliminates every null-pointer check when adding, removing, or moving nodes:

```text
  +------+     +-------+     +-------+     +------+
  | head |<===>| nodeA |<===>| nodeB |<===>| tail |
  +------+     +-------+     +-------+     +------+
  (dummy)      (LRU end)     (MRU end)     (dummy)
```

With dummy `head` and `tail` initialized once (`head.next = tail`, `tail.prev = head`), every real node always sits between two non-null neighbors! Unlinking any real node `x` takes just two lines, and appending `x` right before `tail` takes just four lines:

```text
Unlink node x:              Insert node x before tail:
  x.prev.next = x.next        x.prev = tail.prev
  x.next.prev = x.prev        x.next = tail
                              tail.prev.next = x
                              tail.prev = x
```

| Operation | Singly Linked List | Doubly Linked List | Why |
| :--- | :--- | :--- | :--- |
| Insert/remove at `head` | `O(1)` | `O(1)` | Fixed sentinel pointer update |
| Insert/remove at `tail` | `O(n)` (`O(1)` w/ tail ptr for insert) | `O(1)` | Direct `tail.prev` access supports `O(1)` tail *deletion* too! |
| Delete a given node `x` | `O(n)` | `O(1)` | `x.prev` is already known without scanning from `head` |
| Extra memory per node | 1 pointer | 2 pointers | Extra `prev` reference (typically 8 bytes on 64-bit systems) |

> [!TIP]
> Always use both a dummy `head` and a dummy `tail` in interviews. You eliminate all `if head == None`, `if head == tail`, and single-element edge branches from every insert and delete method.

### How to spot it

Look for a doubly linked list whenever a prompt requires:

- **"Design an LRU Cache (or LFU Cache)"**: Pair a hash map for average `O(1)` lookup with a DLL for recency. LFU needs frequency tracking as well.
- **"Remove a specific node in `O(1)` given its reference"**: Unlink using `node.prev` and `node.next` without traversing from `head`.
- **"Browser history, text editor cursor, or undo/redo navigation"**: Stepping `back(steps)` and `forward(steps)` efficiently in both directions.
- **"Implement a double-ended queue (`deque`) with `O(1)` push/pop on both ends"**: Both `head.next` and `tail.prev` update in `O(1)` time.

## Worked example

Consider the classic **LRU (Least Recently Used) Cache**: design a cache with fixed positive `capacity` supporting `get(key)` and `put(key, value)` in `O(1)` average time. When inserting a new key at full capacity, evict the key used longest ago.

Store `cache: dict[int, Node]` mapping keys directly to DLL nodes. Keep **least recently used** near dummy `head` (`head.next`), and **most recently used** near dummy `tail` (`tail.prev`). Let's trace `capacity = 2`:

| Operation | `cache` keys -> DLL order (`LRU -> MRU`) | Evicted? | Return value |
| :--- | :--- | :--- | :--- |
| `put(1, 1)` | `[(1,1)]` | — | — |
| `put(2, 2)` | `[(1,1), (2,2)]` | — | — |
| `get(1)` | Touch `1`: move to MRU -> `[(2,2), (1,1)]` | — | `1` |
| `put(3, 3)` | Full (`2 == cap`): evict `head.next` (`2`), add `3` -> `[(1,1), (3,3)]` | Key `2` | — |
| `get(2)` | Key `2` absent | — | `-1` |
| `put(4, 4)` | Full (`2 == cap`): evict `head.next` (`1`), add `4` -> `[(3,3), (4,4)]` | Key `1` | — |
| `get(1)`, `get(3)`, `get(4)` | `1` missing; touch `3` -> `[(4,4), (3,3)]`; touch `4` -> `[(3,3), (4,4)]` | — | `-1`, `3`, `4` |

A miss changes no links. Inserting uses four link writes and unlinking uses two. Inserting at capacity removes one map entry and adds another, for `O(1)` average time.

## Code

### Brute force (`O(capacity)` time per op, `O(capacity)` space)

Without a DLL, storing entries in an array or list of `(key, val)` pairs forces linear scans on `get`/`put` and `O(capacity)` element shifting when moving an accessed key to the most-recent end.

```python
class LRUCacheBrute:
    def __init__(self, capacity: int) -> None:
        if capacity <= 0:
            raise ValueError("capacity must be positive")
        self.capacity = capacity
        self.items: list[tuple[int, int]] = []  # LRU at index 0, MRU at end

    def get(self, key: int) -> int:
        for i, (k, v) in enumerate(self.items):
            if k == key:
                self.items.pop(i)
                self.items.append((k, v))
                return v
        return -1

    def put(self, key: int, value: int) -> None:
        for i, (k, _) in enumerate(self.items):
            if k == key:
                self.items.pop(i)
                self.items.append((key, value))
                return
        if len(self.items) == self.capacity:
            self.items.pop(0)
        self.items.append((key, value))


if __name__ == "__main__":
    cache = LRUCacheBrute(2)
    cache.put(1, 1)
    cache.put(2, 2)
    print(cache.get(1))  # 1
    cache.put(3, 3)
    print(cache.get(2))  # -1
```

### Optimal: HashMap + Doubly Linked List (`O(1)` average time per op, `O(capacity)` space)

Pair a hash map (`key -> Node`) with a sentinel-bounded DLL (`head <-> ... <-> tail`). Note `_remove` and `_add_to_mru` assert that the necessary neighbors exist. Sentinels make the same link updates work at both ends.

```python
class DLLNode:
    def __init__(self, key: int = 0, val: int = 0) -> None:
        self.key = key
        self.val = val
        self.prev: DLLNode | None = None
        self.next: DLLNode | None = None


class LRUCache:
    def __init__(self, capacity: int) -> None:
        if capacity <= 0:
            raise ValueError("capacity must be positive")
        self.capacity = capacity
        self.map: dict[int, DLLNode] = {}
        self.head = DLLNode()  # LRU sentinel
        self.tail = DLLNode()  # MRU sentinel
        self.head.next = self.tail
        self.tail.prev = self.head

    def _remove(self, node: DLLNode) -> None:
        assert node.prev is not None and node.next is not None
        node.prev.next = node.next
        node.next.prev = node.prev

    def _add_to_mru(self, node: DLLNode) -> None:
        assert self.tail.prev is not None
        prev_mru = self.tail.prev
        prev_mru.next = node
        node.prev = prev_mru
        node.next = self.tail
        self.tail.prev = node

    def get(self, key: int) -> int:
        if key not in self.map:
            return -1
        node = self.map[key]
        self._remove(node)
        self._add_to_mru(node)
        return node.val

    def put(self, key: int, value: int) -> None:
        if key in self.map:
            node = self.map[key]
            node.val = value
            self._remove(node)
            self._add_to_mru(node)
            return

        if len(self.map) == self.capacity:
            assert self.head.next is not None
            lru = self.head.next
            self._remove(lru)
            del self.map[lru.key]

        node = DLLNode(key, value)
        self.map[key] = node
        self._add_to_mru(node)


if __name__ == "__main__":
    lru = LRUCache(2)
    lru.put(1, 1)
    lru.put(2, 2)
    print(lru.get(1))  # 1
    lru.put(3, 3)
    print(lru.get(2))  # -1
    lru.put(4, 4)
    print(lru.get(1))  # -1
    print(lru.get(3))  # 3
    print(lru.get(4))  # 4
```

```java
import java.util.HashMap;
import java.util.Map;

public class Main {
    static class LRUCache {
        private static class Node {
            int key;
            int val;
            Node prev;
            Node next;
            Node(int key, int val) { this.key = key; this.val = val; }
        }

        private final int capacity;
        private final Map<Integer, Node> map = new HashMap<>();
        private final Node head = new Node(0, 0); // LRU sentinel
        private final Node tail = new Node(0, 0); // MRU sentinel

        public LRUCache(int capacity) {
            if (capacity <= 0) {
                throw new IllegalArgumentException("capacity must be positive");
            }
            this.capacity = capacity;
            head.next = tail;
            tail.prev = head;
        }

        private void remove(Node node) {
            node.prev.next = node.next;
            node.next.prev = node.prev;
        }

        private void addToMru(Node node) {
            Node prevMru = tail.prev;
            prevMru.next = node;
            node.prev = prevMru;
            node.next = tail;
            tail.prev = node;
        }

        public int get(int key) {
            Node node = map.get(key);
            if (node == null) {
                return -1;
            }
            remove(node);
            addToMru(node);
            return node.val;
        }

        public void put(int key, int value) {
            Node existing = map.get(key);
            if (existing != null) {
                existing.val = value;
                remove(existing);
                addToMru(existing);
                return;
            }

            if (map.size() == capacity) {
                Node lru = head.next;
                remove(lru);
                map.remove(lru.key);
            }

            Node node = new Node(key, value);
            map.put(key, node);
            addToMru(node);
        }
    }

    public static void main(String[] args) {
        LRUCache lru = new LRUCache(2);
        lru.put(1, 1);
        lru.put(2, 2);
        System.out.println(lru.get(1)); // 1
        lru.put(3, 3);
        System.out.println(lru.get(2)); // -1
        lru.put(4, 4);
        System.out.println(lru.get(1)); // -1
        System.out.println(lru.get(3)); // 3
        System.out.println(lru.get(4)); // 4
    }
}
```

Storing `key` inside `Node` (alongside `val`) is crucial: when evicting `head.next`, we need `lru.key` to delete the evicted entry from the hash map in `O(1)`!

### Variations

- **Design Browser History**: Track a current pointer `curr` inside a DLL; `visit` chops off forward history (`curr.next = new_node`), while `back`/`forward` step `prev`/`next`.
- **Flatten a Multilevel Doubly Linked List**: Splice each node's `child` sub-DLL directly between `curr` and `curr.next`, updating both `prev` and `next` pointers (and clearing `curr.child = null`).
- **LFU Cache (`O(1)` per op)**: Maintain a map from `freq -> doubly linked list` of keys sharing that frequency, plus `min_freq` and `{key: node}`.
- **All O(1) Data Structure (`inc`, `dec`, `getMaxKey`, `getMinKey`)**: Store frequency buckets in a DLL ordered by count, each bucket holding a `Set` of keys.

## Complexity

| Approach | Time per `get` / `put` | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (list scan + shift) | `O(capacity)` | `O(capacity)` | Searches linearly for `key` and shifts array elements on reorder/evict |
| Optimal (HashMap + DLL) | `O(1)` average | `O(capacity)` | Hash lookup locates `Node` in `O(1)` and DLL rewires at most 6 links in `O(1)` |

Separating *lookup* (HashMap) from *recency order* (DLL) lets both operations run in `O(1)` without scanning or shifting.

## Common mistakes

- **Omitting `key` inside `Node` for LRU Cache:** Without storing `key` on the node, evicting `lru = head.next` gives you the node to unlink from the DLL, yet leaves you unable to delete `lru.key` from the hash map in `O(1)`.
- **Forgetting to update *both* `prev` and `next` pointers (4 links on insert, 2 on delete):** Updating only `next` leaves stale `prev` links that break subsequent removals or corrupt the list silently.
- **Not moving `existing` node to MRU when `put(existing_key, new_value)` updates an existing value:** Updating `existing.val` without calling `remove` + `addToMru` leaves an updated key stranded at the LRU position and evicts it prematurely!
- **Skipping dummy `head` and `tail` sentinels:** Manual `if head == tail` / `if node == head` logic across insert, delete, and move-to-tail can introduce extra branches and edge-case bugs.
- **Forgetting `capacity <= 0` or `del map[lru.key]` when evicting:** Evicting from the DLL without deleting from the hash map lets stale keys remain reachable via `get` and leaks memory forever.

## Go deeper

Understanding DLL trade-offs and system-level alternatives separates senior engineers from standard LeetCode implementations:

- **Standard-library shortcuts vs. manual DLL:**
  - **Python `collections.OrderedDict`** implements a hash table backed by a C-level doubly linked list (`move_to_end(key)` and `popitem(last=False)` in `O(1)`), and **Java `LinkedHashMap(capacity, 0.75f, true)`** supports access-order mode + `removeEldestEntry`! In interviews, still implement the manual DLL when asked to design LRU from scratch—demonstrating pointer mastery while mentioning the stdlib equivalent.
- **Why XOR Linked Lists exist (and why production rarely uses them):** A regular DLL stores two pointers per node (`prev` and `next`). An **XOR linked list** packs `prev ^ next` into a *single* pointer-sized field; knowing the previous node's address recovers `next = prev ^ link`. It halves pointer overhead, yet prevents garbage collectors from tracing pointers, breaks debugging tools, and defeats modern pointer-chasing prefetchers—mostly a low-level trivia curiosity.
- **Thread-safe caches & lock contention in production:** Wrapping a HashMap + DLL inside one global mutex turns every `get` (even cache hits!) into a write lock because touching the DLL moves the node to MRU. Ways to reduce contention include
  - **Sharded (striped) caches** (partitioning keyspace across 16–64 independent shards),
  - **Ring-buffer batching** (recording read hits lock-free in a ring buffer and applying LRU list updates asynchronously), or
  - **Clock / Second-Chance eviction** (a visited bit per slot avoids pointer rewiring on hits).
- **Memory fragmentation:** Like singly linked lists, DLL nodes scatter across heap memory and suffer poor CPU cache locality. When cache items are uniform or `O(1)` deletion isn't needed on arbitrary handles, flat array-backed index pools (`next[idx]`, `prev[idx]`) keep nodes contiguous in a single array!

## Interview questions

**Q:** Why can a doubly linked list delete a given node in `O(1)` while a singly linked list generally takes `O(n)`?
**A:** Deleting a node requires updating its predecessor's `next` link (`prev.next = node.next`). A singly linked list has no backward link, so finding `prev` requires scanning from `head` (`O(n)`), whereas a doubly linked node already carries `node.prev`.

**Q:** In an LRU Cache, why aren't Python's `list` or Java's `ArrayDeque` enough on their own without a HashMap + DLL?
**A:** `ArrayDeque` removes from front/back in `O(1)` yet takes `O(capacity)` to locate and remove an arbitrary middle key on cache hit. Pairing a `HashMap` with a DLL gives average `O(1)` key lookup *and* `O(1)` middle unlinking.

**Q:** Why does `LRUCache.Node` need to store `key` as well as `val`?
**A:** When capacity overflows, you locate the victim node via `head.next` in `O(1)` directly from the DLL, not via the map. You must know `lru.key` to remove its entry from the hash map in `O(1)` as well.

**Q:** How do dummy `head` and `tail` sentinel nodes eliminate edge cases?
**A:** Every real node always has a non-null `prev` and a non-null `next`, even when the list holds zero or one real element. Thus `_remove` and `_add_to_mru` never need conditional checks for `head == null` or `head == tail`.

**Q:** Why do high-concurrency production caches avoid moving nodes in a doubly linked list on every single `get()`?
**A:** Mutating a shared DLL on every read forces exclusive locking (or complex lock-free CAS across multiple pointers), creating severe lock contention across CPU cores. Real caches use sharding, read-hit ring buffers drained in batches, or SIEVE/Clock algorithms that only flip a single atomic bit on cache hits.

## Practice

- [Singly Linked List](/dsa/linked-list/singly-linked-list) — contrast one-way pointer rewiring and dummy heads.
- [HashMaps & Dictionaries](/dsa/hashing/hashmap) — review how hash tables power `O(1)` node lookup in LRU caches.
- [Queue Foundations](/dsa/stack-queue/queue) — see how DLLs and circular arrays implement `O(1)` deques.
- [Code Review](/code-review) — submit your LRU Cache implementation for interviewer-style pointer critique.

## Key takeaways

- A doubly linked list trades one extra `prev` pointer per node for `O(1)` steps in either direction and `O(1)` deletion given the node. Traversing the list takes `O(n)` time.
- Wrapping real nodes between permanent dummy `head` and `tail` sentinels eliminates all empty/single-node pointer edge cases.
- Pairing `HashMap<key, Node>` with a sentinel DLL yields average `O(1)` `get` and `put` for LRU Cache—just remember to store `key` inside `Node` and move updated keys to MRU.
- In production high-concurrency caches, mutating a global DLL on every read causes lock contention; batching or Clock/SIEVE eviction scales much better.
