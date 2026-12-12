---
title: "Tree Traversals"
description: "Trace preorder, inorder, postorder, and level order on one binary tree, then group nodes by depth with a queue."
difficulty: intermediate
---

A traversal visits the nodes of a tree in a chosen order. Interviewers ask you to choose an order that makes the information you need available at exactly the right time, whether you need a parent's decision, a child's result, or a whole level.

## In plain English

Imagine searching a building with branching corridors. One strategy follows a corridor to its end, returns to the most recent junction with an unexplored turn, and tries that turn. You remember the junctions in the opposite order from how you reached them.

A search party might work differently. First inspect every room one door from the entrance. Then inspect every room two doors away, then three. You keep a waiting line of rooms to visit, adding new rooms at the back.

Both searches can cover the same rooms. If you need the nearest exit by door count, the waiting line gives you a useful guarantee. If you need to total the contents of each wing before reporting to its manager, finishing one branch before returning is convenient.

## How it works

We use a **rooted binary tree**, where each node has a left and right child position and either may be empty. Each node below the root has exactly one parent. **Depth** counts the links from the root. A **subtree** includes a node and everything below it.

**Depth-first search** (DFS) finishes a child subtree before moving to the next one. A **stack** holds unfinished work and removes the most recently added item first. Recursion, where a function calls itself for each child, uses the runtime's stack automatically.

There are three useful times to process the current node. Processing might mean printing its key, saving a copy, or combining results.

| Order | Sequence at each node | Useful when |
| --- | --- | --- |
| Preorder | Node, left, right | Children depend on a parent decision |
| Inorder | Left, node, right | Reading a binary search tree in sorted order |
| Postorder | Left, right, node | Parents need completed child results |
| Level order | Increasing depth, left to right | Collecting one row at a time |

Trace a finger around the outside of a drawn tree, starting above the root and heading down the left side. Imagine each node as a circle. Record it when you first reach its left side for preorder, when you pass below it between the two child positions for inorder, or when you leave its right side for postorder. An empty child still has a position in this walk.

**Breadth-first search** (BFS) visits nodes by increasing depth. It uses a **queue**, a waiting line that removes the oldest entry first. Put the root in the queue. At the start of each round the queue holds exactly the nodes at one depth, in left-to-right order. This promise is the loop **invariant**.

Save the current queue length. Remove exactly that many nodes, recording each key and appending existing children left before right. Every child has exactly one parent, so all nodes at the next depth arrive once. The queue now contains just that next level, proving the promise for the next round.

### How to spot it

- “Group by distance from the root” suggests level order.
- “Find the first leaf at minimum depth” suggests stopping BFS at the first leaf removed.
- “Compute the size of every subtree” needs postorder results.
- “Output keys in increasing order” suggests inorder if the tree has the search ordering.

## Worked example

Return a list of lists, one row per depth, for this input.

```text
          8
        /   \
       3     10
      / \
     1   6
        /
       4
```

Read the queue from front to back. Remaining counts how many nodes from the current round still need processing.

| Removed | Queue after adding children | Remaining | Current row |
| --- | --- | --- | --- |
| Start | 8 | 1 | Empty |
| 8 | 3, 10 | 0 | 8 |
| 3 | 10, 1, 6 | 1 | 3 |
| 10 | 1, 6 | 0 | 3, 10 |
| 1 | 6 | 1 | 1 |
| 6 | 4 | 0 | 1, 6 |
| 4 | Empty | 0 | 4 |

After removing 3 the queue briefly mixes two depths. The saved count tells us to process only 10 before closing the row. The answer is `[[8], [3, 10], [1, 6], [4]]`.

Compare the depth-first sequences on the same tree. Preorder produces `8, 3, 1, 6, 4, 10`. Inorder produces `1, 3, 4, 6, 8, 10`. Postorder produces `1, 4, 6, 3, 10, 8`. Only inorder is sorted here because every left subtree holds smaller keys and every right subtree larger ones.

> [!TIP]
> To check a traversal quickly, find the root. It must appear first in preorder and last in postorder. In inorder, the number of entries before it equals the size of its left subtree.

## Code

The brute-force method measures height, then starts from the root separately for each requested depth. On a chain this takes O(n²) time and O(n) stack space. BFS keeps the next nodes ready and visits each once. Both return an empty list for an empty tree.

### Python

```python
from collections import deque


class Node:
    def __init__(self, key, left=None, right=None):
        self.key = key
        self.left = left
        self.right = right


def height(t):
    if t is None:
        return -1
    return 1 + max(height(t.left), height(t.right))


def collect(t, depth, row):
    if t is None:
        return
    if depth == 0:
        row.append(t.key)
        return
    collect(t.left, depth - 1, row)
    collect(t.right, depth - 1, row)


def brute(root):
    rows = []
    for d in range(height(root) + 1):
        row = []
        collect(root, d, row)
        rows.append(row)
    return rows


def levels(root):
    rows = []
    q = deque([root]) if root else deque()
    while q:
        row = []
        for _ in range(len(q)):
            t = q.popleft()
            row.append(t.key)
            if t.left:
                q.append(t.left)
            if t.right:
                q.append(t.right)
        rows.append(row)
    return rows


def inorder(t, out):
    if t is None:
        return
    inorder(t.left, out)
    out.append(t.key)
    inorder(t.right, out)


if __name__ == "__main__":
    root = Node(8, Node(3, Node(1), Node(6, Node(4))), Node(10))
    print(brute(root))   # [[8], [3, 10], [1, 6], [4]]
    print(levels(root))  # [[8], [3, 10], [1, 6], [4]]
    order = []
    inorder(root, order)
    print(order)  # [1, 3, 4, 6, 8, 10]
```

### Java

```java
import java.util.*;

public class Main {
    static class Node {
        int key;
        Node left, right;
        Node(int key) { this(key, null, null); }
        Node(int key, Node left, Node right) {
            this.key = key;
            this.left = left;
            this.right = right;
        }
    }

    static int height(Node t) {
        if (t == null) return -1;
        return 1 + Math.max(height(t.left), height(t.right));
    }

    static void collect(Node t, int d, List<Integer> row) {
        if (t == null) return;
        if (d == 0) {
            row.add(t.key);
            return;
        }
        collect(t.left, d - 1, row);
        collect(t.right, d - 1, row);
    }

    static List<List<Integer>> brute(Node root) {
        List<List<Integer>> rows = new ArrayList<>();
        int h = height(root);
        for (int d = 0; d <= h; d++) {
            List<Integer> row = new ArrayList<>();
            collect(root, d, row);
            rows.add(row);
        }
        return rows;
    }

    static List<List<Integer>> levels(Node root) {
        List<List<Integer>> rows = new ArrayList<>();
        Queue<Node> q = new ArrayDeque<>();
        if (root != null) q.add(root);
        while (!q.isEmpty()) {
            int count = q.size();
            List<Integer> row = new ArrayList<>();
            for (int i = 0; i < count; i++) {
                Node t = q.remove();
                row.add(t.key);
                if (t.left != null) q.add(t.left);
                if (t.right != null) q.add(t.right);
            }
            rows.add(row);
        }
        return rows;
    }

    static void inorder(Node t, List<Integer> out) {
        if (t == null) return;
        inorder(t.left, out);
        out.add(t.key);
        inorder(t.right, out);
    }

    public static void main(String[] args) {
        Node root = new Node(8, new Node(3, new Node(1),
            new Node(6, new Node(4), null)), new Node(10));
        System.out.println(brute(root)); // [[8], [3, 10], [1, 6], [4]]
        System.out.println(levels(root)); // [[8], [3, 10], [1, 6], [4]]
        List<Integer> order = new ArrayList<>();
        inorder(root, order);
        System.out.println(order); // [1, 3, 4, 6, 8, 10]
    }
}
```

In the inorder helper, moving the line that saves the key before both calls produces preorder. Moving it after both calls produces postorder. All three versions skip empty child links.

Python evaluates the length when constructing the range. Java stores it explicitly in `count`. The two queue types support efficient removal from the front. Each round allocates a new row so later writes cannot change a completed row.

## Complexity

Let n count nodes, h measure height in edges, and w be the maximum number of nodes at one depth. The table excludes the O(n) returned lists for a nonempty tree.

| Method | Worst time | Extra working space |
| --- | --- | --- |
| Repeated depth searches | O(n(h + 1)) | O(h + 1) |
| Queue level order | O(n) | O(w) |
| Single recursive DFS | O(n) | O(h + 1) |

Repeated searches visit at most n nodes on each of h plus one passes after measuring height. On a chain their visit counts sum to `1 + 2 + ... + n = n(n + 1)/2`. BFS adds and removes each node once. During a round the queue holds parts of two levels, at most `w + w = 2w` entries. On a chain w is one. On a wide tree the last level alone might contain roughly half the nodes.

## Common mistakes

- Testing against the changing queue length mixes levels or ends a row early. Snapshot the count first.
- Removing index zero from a dynamic array shifts later entries. Use a queue with efficient front removal.
- Treating every inorder result as sorted assumes an ordering rule arbitrary trees lack. Check the input contract.
- Pushing left before right on an explicit preorder stack visits right first. Push right before left.
- Calling a node a leaf when one child is missing stops too early. Both child positions must be empty.

## Go deeper

### Reconstruct the waiting work

For iterative inorder, follow left links, pushing each node. When the current link is empty, pop a node and process it. Its entire left subtree is finished. Continue from its right child, repeating until both the current link and stack are empty. Every node enters and leaves the stack once. A paused traversal can therefore act as an iterator, delivering the next key on demand without storing the full output.

Postorder needs an additional distinction. Returning from a left child means the right child still needs work. Returning from a right child means the node itself is ready. Store a phase with each stack entry, or push a separate instruction to process the parent after scheduling both children.

### Recovering tree shape

With distinct keys, preorder identifies the root and inorder splits the remaining keys into left and right groups. Apply the same reasoning recursively. A table mapping each key to its inorder position avoids rescanning each range. With expected constant-time table lookups and index ranges, reconstruction takes expected O(n) time. Repeated keys can make the split ambiguous. Explicit markers for missing children in preorder preserve shape even when values repeat.

### Variations

- **Zigzag order** reverses every other completed row while keeping queue insertion consistent.
- **Right-side view** saves the last key in each left-to-right round.
- **Maximum occupied width** tracks the largest saved queue length at round boundaries.
- **Minimum depth** returns the depth of the first leaf removed, adjusting for the requested counting convention.

## Interview questions

**Q: Why can BFS stop at the first leaf for minimum depth?**

All shallower nodes have already been removed. No later leaf can be closer.

**Q: Does a tree traversal need a visited set?**

Following only child links in a valid tree reaches each node once. Parent links or shared children change that assumption.

**Q: Can DFS produce grouped levels?**

Yes. Append each visited key to a list indexed by depth, exploring the left subtree first.

**Q: Which order evaluates an expression tree?**

Postorder gives each operator the values of its operands before applying it.

**Q: Why can a single traversal be insufficient to recover shape?**

A lone child could be left or right in the same preorder sequence. Missing-child markers resolve that ambiguity.

**Q: How do you choose between DFS and BFS for memory?**

Estimate both height and width. A wide shallow tree favors a stack while a long chain favors the queue.

## Practice

- [Tree basics](/dsa/trees/basics) uses postorder to compute a diameter.
- [Graph traversal](/dsa/graphs/bfs-dfs) explains what changes when several paths reach one node.
- [Review traversal code](/code-review) for accidental changes to level boundaries.

## Key takeaways

- DFS orders differ in when the current node is processed.
- BFS uses a queue and a saved level size.
- Inorder needs a search ordering to produce sorted keys.
- Height controls recursive storage and width controls queue storage.
