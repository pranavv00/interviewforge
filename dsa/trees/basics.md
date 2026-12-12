---
title: "Trees Basics"
description: "Learn tree vocabulary, distinguish common binary tree shapes, and compute the longest path by combining child heights."
difficulty: beginner
---

A tree represents a hierarchy of items connected by links. Interviewers use trees to see whether you can turn a question about an entire hierarchy into a small calculation at each item, including when the answer lies entirely below the top.

## In plain English

Draw an organization chart with one director at the top. Each person below the director reports to exactly one manager. A manager may have several direct reports, and some employees manage nobody. Starting at any employee, there is exactly one chain of managers leading back to the director.

Now ask how many introductions it takes to get a message between the two most distant people if messages travel along these links in either direction. The longest trip could pass through the director. It could also stay inside one department.

A family tree drawn with a single ancestor at the top and branches down to descendants gives a similar picture. For our purposes, keep just one incoming link per person below the top. A chart showing both parents would need a more general model.

## How it works

A **node** holds an item and an **edge** connects two nodes. A tree connects all its nodes without cycles, meaning you cannot follow distinct edges around a loop. That gives exactly one simple path between any two nodes, where simple means no node repeats. Two different simple paths would enclose a loop.

Choose one node as the **root** to give the tree a direction. Every other node has one parent, its neighbor toward the root. Its other neighbors are its children. A node with no children is a **leaf**. A **subtree** consists of a node and all its descendants, the nodes reachable by following child links.

| Term | How to measure it |
| --- | --- |
| Depth | Count edges from the root down to this node |
| Height | Count edges on the longest downward path from this node to a leaf |
| Diameter | Count edges on the longest simple path anywhere in the tree |
| Size | Count nodes in the tree or subtree |

A **binary tree** gives each node at most two children, called left and right. Either can be absent. There is no required order on the stored numbers. A **full** binary tree has zero or two children at every node. A **complete** tree fills levels from top to bottom and the final level from left to right without gaps. A **perfect** tree has two children at every internal node and all leaves at the same depth.

A tree is **height-balanced** under the rule used here when the two child heights at every node differ by at most one. Balance concerns path lengths. Two groups with different numbers of nodes can have the same height.

### Combine child answers

For the diameter problem, define the height of an empty child as minus one. A leaf then has height `1 + max(-1, -1) = 0`. If the child heights are L and R, the longest downward arms from the current node have lengths `L + 1` and `R + 1`. A missing side contributes zero.

A path has one highest node, the node closest to the root. At that point the path can use at most one arm on each side. Taking the longest available arm on each side gives a valid path of length `L + R + 2`. Try every node as the highest point and keep the largest result. Return only the longer arm to the parent because a path continuing upward can take just one downward branch.

### How to spot it

- “One parent per item except the root” suggests a rooted tree.
- “Longest path between any two nodes” suggests combining two arms.
- “Every subtree must satisfy a rule” suggests checking children before their parent.
- “Distance from the top” asks for depth. “How far down can I go?” asks for height.

## Worked example

Find the diameter of this tree. Numbers are labels. The path length counts links regardless of the labels.

```text
          8
        /   \
       3     10
      / \
     1   6
        /
       4
```

Process both children before their parent. This order is called **postorder**. Each row shows the height sent upward and the best path seen anywhere so far.

| Node | Left height | Right height | Returned height | Through node | Best |
| --- | --- | --- | --- | --- | --- |
| 1 | -1 | -1 | 0 | 0 | 0 |
| 4 | -1 | -1 | 0 | 0 | 0 |
| 6 | 0 | -1 | 1 | 1 | 1 |
| 3 | 0 | 1 | 2 | 3 | 3 |
| 10 | -1 | -1 | 0 | 0 | 3 |
| 8 | 2 | 0 | 3 | 4 | 4 |

Node 4 has depth three along `8 → 3 → 6 → 4`, yet its height is zero. The root has depth zero and height three. The winning path `4 → 6 → 3 → 8 → 10` contains five nodes and therefore `5 - 1 = 4` edges. Node 6 has only one child, so this binary tree is not full.

> [!NOTE]
> Some questions define height in nodes. Under that convention an empty tree has height zero and a leaf has height one. Choose a convention before writing the recurrence.

## Code

The brute-force solution measures child heights from scratch at every node, taking O(n²) time on a chain. The one-pass solution returns height while updating a separate maximum. Both use O(h + 1) active calls for a nonempty tree of height h. Define the diameter of an empty tree as zero.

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
        return 0
    through = height(t.left) + height(t.right) + 2
    return max(through, brute(t.left), brute(t.right))


def diameter(root):
    best = 0

    def visit(t):
        nonlocal best
        if t is None:
            return -1
        left = visit(t.left)
        right = visit(t.right)
        best = max(best, left + right + 2)
        return 1 + max(left, right)

    visit(root)
    return best


if __name__ == "__main__":
    root = Node(8, Node(3, Node(1), Node(6, Node(4))), Node(10))
    print(brute(root))     # 4
    print(diameter(root))  # 4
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

    static int brute(Node t) {
        if (t == null) return 0;
        int through = height(t.left) + height(t.right) + 2;
        return Math.max(through, Math.max(brute(t.left), brute(t.right)));
    }

    static int visit(Node t, int[] best) {
        if (t == null) return -1;
        int left = visit(t.left, best);
        int right = visit(t.right, best);
        best[0] = Math.max(best[0], left + right + 2);
        return 1 + Math.max(left, right);
    }

    static int diameter(Node root) {
        int[] best = {0};
        visit(root, best);
        return best[0];
    }

    public static void main(String[] args) {
        Node root = new Node(8, new Node(3, new Node(1),
            new Node(6, new Node(4), null)), new Node(10));
        System.out.println(brute(root)); // 4
        System.out.println(diameter(root)); // 4
    }
}
```

Python's `nonlocal` lets the inner function update the enclosing function's variable. The Java helper shares a one-element array so each call can update the same maximum. Both create fresh state for every top-level request. A child returning minus one represents an absent link, while a best value of zero represents a path with no edges.

## Complexity

| Method | Worst time for n nodes | Extra space |
| --- | --- | --- |
| Recompute heights | O(n²) | O(h + 1) |
| Combine heights once | O(n) | O(h + 1) |

On a chain the repeated height scans visit `n - 1, n - 2, ..., 1` descendants, totaling `n(n - 1)/2` visits. In the improved solution each real node combines two answers exactly once. Unfinished calls occupy the **call stack**, memory holding the work to resume after each child returns. Only one path is active at a time. A chain can require n active node calls.

## Common mistakes

- Counting nodes in a path when the question counts edges adds one. Test a lone root.
- Checking only the root misses paths inside a child subtree. Update the maximum at every node.
- Returning both arms to the parent creates a fork instead of a path. Return one arm.
- Treating a missing child as a leaf invents an edge. Give the missing child height minus one here.
- Assuming binary means sorted can discard an entire valid branch. Require an explicit search ordering before doing that.

## Go deeper

### Why local summaries are enough

A subtree communicates with its parent through one edge. Any simple path that crosses that edge cannot cross it again. The outside world therefore needs only the best path ending at the subtree root and the best path wholly inside. This gives an alternative to shared state. Return a pair containing height and diameter. The parent takes the maximum of both child diameters and the path through itself.

This separation also helps with large inputs. If a chain might exhaust the runtime stack, store explicit entries containing a node and whether its children have finished. On the first encounter schedule a return visit followed by the child work. On return combine the summaries. Storing every result in a table costs O(n) memory. Storing just pending child summaries in the active entries recovers the height-based bound.

### Variations

- **Maximum depth in nodes** adds one to the larger child depth, with zero for an absent child.
- **Balanced tree check** propagates a failure whenever child heights differ by more than one.
- **Maximum path sum** adds node values and can discard negative arms while preserving a nonempty path.
- **General tree diameter** combines the two longest arms from distinct children, allowing a missing arm to have length zero.

## Interview questions

**Q: How many edges does a nonempty tree have?**

Each node except the root contributes one parent edge. That gives n minus one edges.

**Q: Can a node be both root and leaf?**

Yes. A one-node tree satisfies both definitions.

**Q: Is every full tree complete?**

No. Give the root a left leaf and a right child with two children. The last level has gaps on the left.

**Q: Why can a child's diameter exceed its height?**

A diameter can join two branches while height measures just one downward path.

**Q: Why is linear time a good target?**

In an arbitrary linked tree an unexplored branch could extend the longest path, so the worst case requires examining every branch.

**Q: What if two parents share one child?**

The input violates the tree contract. Traversing it as two independent subtrees can count a shared node twice and produce an invalid path.

## Practice

- [Tree traversals](/dsa/trees/traversals) explains how to visit children before parents.
- [Binary search trees](/dsa/trees/binary-search-tree) adds an ordering rule to the same node structure.
- [Try a mock interview](/mock) and explain why the two returned quantities differ.

## Key takeaways

- Depth looks toward the root and height looks toward leaves.
- Count edges and nodes consistently.
- A diameter can join two arms at any node.
- Return one arm upward and preserve the best complete path separately.
