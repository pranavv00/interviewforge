---
title: "Self-Balancing Trees"
description: "Compare AVL and red-black invariants, trace a double rotation, and verify height balance in one bottom-up pass."
difficulty: advanced
---

Self-balancing search trees keep their height logarithmic as keys arrive and leave. Interviewers ask about AVL and red-black trees to see whether you can explain what limits height, what a rotation preserves, and why an update might need repairs above the changed node.

## In plain English

Think of a hanging mobile. Add decorations along a single chain and it can hang far below everything else. You can shorten that chain by moving a joint higher and reconnecting the smaller pieces around it.

A search tree has an extra restriction. Imagine every decoration has a number and the numbers must read in increasing order from left to right. A useful repair changes which decoration hangs highest while keeping the same reading order.

There are several ways to decide when to repair. One measures how far the branches hang. Another marks joints with colors and limits which colors can appear together. Both keep you from having to walk down a long chain to find one number.

## How it works

In a **binary search tree** with distinct keys, all keys below a node on the left are smaller and all those on the right are larger. Search follows one child link per comparison. A chain of n nodes can require n comparisons. If the longest path grows only logarithmically, doubling the number of keys adds at most a constant to a logarithmic upper bound.

### AVL height balance

Measure **height** in edges from a node to its deepest leaf. An empty child has height minus one and a leaf has height zero. The **balance factor** is left height minus right height. An AVL tree requires every factor to be minus one, zero, or one.

A **rotation** rearranges a few local links while preserving the sorted order. A left rotation at x promotes its right child y. The letters A, B, and C stand for whole subtrees that can be empty.

```text
        x                     y
       / \                   / \
      A   y       -->       x   C
         / \               / \
        B   C             A   B
```

Reading left subtree, node, then right subtree gives `A, x, B, y, C` on both sides. B changes parents because its keys exceed x and fall below y. A right rotation reverses the drawing.

After an insertion, find the lowest ancestor whose factor has magnitude two. Name the case by the first two directions toward the inserted node from that ancestor.

| Case | Repair |
| --- | --- |
| Left then left | Rotate right at the ancestor |
| Right then right | Rotate left at the ancestor |
| Left then right | Rotate left at its left child, then right at the ancestor |
| Right then left | Rotate right at its right child, then left at the ancestor |

### Red-black balance

A red-black tree gives every real node a color, either red or black. Use the convention that the root and every missing child, represented conceptually by an empty leaf, are black. A red node has only black children. From any node, every downward path to an empty leaf contains the same number of black nodes, counting endpoints consistently. This count is called **black height** under the chosen convention.

Red nodes can extend a path, but two consecutive red nodes are forbidden. Equal black counts therefore limit how much longer one path can be than another. Updates may change colors, rotate, or do both to restore these rules.

### How to spot it

- “Keys arrive sorted but lookups must stay fast” calls for a height guarantee.
- “Support ordered ranges and frequent updates” suggests a balanced search tree.
- “Validate balance at every node” calls for child heights computed before parent heights.
- “Fix a bent insertion path” suggests a double rotation.

## Worked example

Start with a valid AVL tree containing 8, 3, 10, 1, and 6. Insert 4 below 6. The resulting search tree is still ordered.

```text
          8
        /   \
       3     10
      / \
     1   6
        /
       4
```

Check nodes upward from the new leaf. A positive factor means the left side is taller.

| Stage | Node | Left height | Right height | Factor |
| --- | --- | --- | --- | --- |
| Insert | 4 | -1 | -1 | 0 |
| Return | 6 | 0 | -1 | 1 |
| Return | 3 | 0 | 1 | -1 |
| Return | 8 | 2 | 0 | 2 |
| Rotate left at 3 | 3 | 0 | 0 | 0 |
| Rotate right at 8 | 8 | -1 | 0 | -1 |
| New root | 6 | 1 | 1 | 0 |

The path from 8 begins left then right. First promote 6 over 3, transferring 4 to the right of 3. Then promote 6 over 8. The right child of 6 before that second rotation was empty, so 8 now has an empty left link.

```text
          6
        /   \
       3     8
      / \     \
     1   4     10
```

Both trees read `1, 3, 4, 6, 8, 10` in sorted order. The longest path shrank from three edges to two.

> [!TIP]
> If you store heights in nodes, update the demoted node first. The promoted node needs that new child height to compute its own.

## Code

Given an already ordered tree, check the AVL height condition before and after the demonstrated repair. Brute force measures both child heights at every node, spending O(n²) time on a chain. The improved checker returns height or a failure value in O(n) time. Both use stack space proportional to the longest active path.

### Python

```python
class Node:
    def __init__(self, key, left=None, right=None):
        self.key = key
        self.left = left
        self.right = right


def height(t):
    if t is None:
        return -1
    return 1 + max(height(t.left), height(t.right))


def brute(t):
    if t is None:
        return True
    left, right = brute(t.left), brute(t.right)
    gap = abs(height(t.left) - height(t.right))
    return left and right and gap <= 1


def check(t):
    if t is None:
        return -1
    a, b = check(t.left), check(t.right)
    if a == -2 or b == -2 or abs(a - b) > 1:
        return -2
    return 1 + max(a, b)


def left(x):
    y = x.right
    x.right = y.left
    y.left = x
    return y


def right(y):
    x = y.left
    y.left = x.right
    x.right = y
    return x


if __name__ == "__main__":
    root = Node(8, Node(3, Node(1), Node(6, Node(4))), Node(10))
    print(brute(root), check(root) != -2)  # False False
    root.left = left(root.left)
    root = right(root)
    print(brute(root), check(root) != -2)  # True True
```

### Java

```java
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

    static boolean brute(Node t) {
        if (t == null) return true;
        boolean a = brute(t.left), b = brute(t.right);
        int gap = Math.abs(height(t.left) - height(t.right));
        return a && b && gap <= 1;
    }

    static int check(Node t) {
        if (t == null) return -1;
        int a = check(t.left), b = check(t.right);
        if (a == -2 || b == -2 || Math.abs(a - b) > 1) return -2;
        return 1 + Math.max(a, b);
    }

    static Node left(Node x) {
        Node y = x.right;
        x.right = y.left;
        y.left = x;
        return y;
    }

    static Node right(Node y) {
        Node x = y.left;
        y.left = x.right;
        x.right = y;
        return x;
    }

    public static void main(String[] args) {
        Node root = new Node(8, new Node(3, new Node(1),
            new Node(6, new Node(4), null)), new Node(10));
        System.out.println(brute(root) + " " + (check(root) != -2)); // false false
        root.left = left(root.left);
        root = right(root);
        System.out.println(brute(root) + " " + (check(root) != -2)); // true true
    }
}
```

Minus two cannot be a legitimate height, so it safely carries failure through every ancestor. The rotations assume the promoted child exists. Each returns a replacement root that the caller reconnects. The driver knows the specific insertion case. A general update procedure would inspect factors along the path to choose the repair.

## Complexity

| Operation | Worst time | Extra working space |
| --- | --- | --- |
| Repeated height checks | O(n²) | O(h + 1) |
| Combined validation | O(n) | O(h + 1) |
| Single rotation with stored heights | O(1) | O(1) |
| Recursive balanced insertion | O(log n) | O(log n) |

Here h is input height in edges for a nonempty tree. A chain forces `1 + 2 + ... + (n - 1) = n(n - 1)/2` descendant visits in the brute version, which evaluates both subtrees before checking local balance. The improved version computes each summary once. A rotation reassigns a fixed number of links even when a transferred subtree holds many nodes.

## Common mistakes

- Checking only the root misses failures lower down. Propagate a failure from either child.
- Discarding the middle subtree during rotation loses keys. Save or reconnect it before overwriting its old link.
- Forgetting to install the promoted root makes part of the tree unreachable. Assign the returned reference.
- Treating a height check as full AVL validation overlooks ordering. Check search bounds separately for untrusted input.
- Choosing a tree solely by expected read speed ignores memory layout and update costs. Measure representative operations.

## Go deeper

### Deriving the height bounds

Let N(h) be the fewest nodes possible in an AVL tree of height h. One child must reach height h minus one, and the shortest allowed other child has height h minus two. Thus `N(h) = 1 + N(h - 1) + N(h - 2)`, with `N(-1) = 0` and `N(0) = 1`. Because the sequence increases, `N(h) >= 1 + 2N(h - 2)`. Every two levels at least double the required nodes once the smaller tree is nonempty. Height is therefore logarithmic. Solving the recurrence exactly gives `N(h) = F(h + 3) - 1`, where F is the Fibonacci sequence with `F(1) = F(2) = 1`, so an AVL tree's height stays below about `1.44 log2(n + 2)`.

For a red-black tree let b count black real nodes along any root-to-empty path. At least `2^b - 1` real nodes are necessary. A black root consumes one black level and requires two subtrees with b minus one remaining. A red root in a subtree consumes none and cannot reduce the requirement. With a black overall root and no consecutive reds, a path has at most `2b` real nodes. Combining these inequalities gives at most `2 log2(n + 1)` real nodes on a search path. The AVL constant of about 1.44 is smaller than the red-black constant of 2, which is why AVL lookups tend to touch fewer nodes while red-black updates need fewer rotations.

### Variations

- **AVL deletion** checks ancestors after a repair because a repaired subtree can become shorter.
- **Red-black insertion** starts a new internal node red to preserve black counts, then fixes red conflicts and root color.
- **Order-statistic trees** store subtree sizes and update those sizes after rotations to support rank queries.
- **Persistent trees** copy changed paths and share unchanged branches so older roots remain usable.

## Interview questions

**Q: Why does a rotation preserve search order?**

The transferred middle subtree fits between the same two keys before and after the change.

**Q: Why can two rotations be necessary?**

An inner-heavy child bends the path. The first rotation straightens it so the second can shorten it.

**Q: Does AVL balance require equal child sizes?**

No. It compares heights at every node.

**Q: Why is a newly inserted red-black node often red?**

Replacing an empty black leaf with a red node and two empty black children preserves the black count on each path.

**Q: Is AVL always faster for queries?**

Its stricter height rule is attractive for searches, but actual cost depends on shape, memory access, and the workload.

**Q: Why store heights during updates?**

Recomputing entire subtree heights could turn a logarithmic path update into linear work.

## Practice

- [Binary search trees](/dsa/trees/binary-search-tree) covers the ordering that rotations preserve.
- [Tree basics](/dsa/trees/basics) develops the child-height calculation.
- [Review rotation code](/code-review) for lost links and stale heights.

## Key takeaways

- AVL limits local height differences and red-black trees constrain colored paths.
- Rotations preserve sorted order while changing ancestry.
- Return replacement roots and update dependent summaries bottom up.
- A single pass can validate height balance on an arbitrary input tree.
