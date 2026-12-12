---
title: "Binary Search Tree (BST)"
description: "Use the ordering rule to search, insert, delete, and validate a binary search tree, and see why height controls performance."
difficulty: intermediate
---

A binary search tree (BST) arranges keys so one comparison can rule out a whole branch. Interviewers ask about it because the rule applies to every descendant, and keeping that rule intact is a separate problem from keeping the tree short.

## In plain English

Imagine a filing cabinet whose first divider reads 50. Everything smaller belongs in the left drawer and everything larger in the right. To find file 42, open the left drawer. Inside, a divider marked 30 sends you right.

That second drawer has two restrictions. Its files must be above 30 because you went right there, and below 50 because you went left earlier. A file marked 60 would look fine next to 30 yet still be misplaced. You would never find it by following the directions from the entrance.

A good cabinet eliminates many files at every turn. A bad one might put everything except a single file in the same drawer again and again. Both cabinets can obey the directions.

## How it works

A **binary tree** consists of nodes with up to two children, one left and one right. A **key** is the value used for ordering. A node's **subtree** includes that node and all nodes below it. We require distinct integer keys.

The **invariant**, a rule every operation must preserve, says every key in the left subtree is strictly smaller than the current key, and every key in the right subtree is strictly larger. Both subtrees must obey the same rule recursively. Empty trees are valid.

### Search and insert

Start at the root, the top node. If the key matches, stop. If the target is smaller, continue left. Otherwise continue right. Each discarded subtree lies entirely on the wrong side of the comparison. An empty link proves the key is absent.

To insert an absent key, replace that empty link with a new leaf, a node with no children. Every earlier turn already established the comparison required by that ancestor. If the key exists, leave the tree unchanged under our distinct-key policy.

### Delete without breaking the order

| Children of target | Replacement |
| --- | --- |
| None | An empty link |
| One | The existing child, carrying its subtree with it |
| Two | The smallest key in the right subtree, followed by removal of its old occurrence |

That smallest larger key is the **inorder successor**, the next key in sorted order. Find it by taking one step right and then following left links until one is missing. It has no left child, so removing its old occurrence needs only a zero-child or one-child deletion.

All original left keys are smaller than the old target and therefore smaller than its successor. All remaining right keys exceed the successor because it was their unique minimum. The successor was already within the target's ancestor limits. Together these facts justify replacing the target. When records have associated values, carry the matching value along with the key.

### How to spot it

- “Look up and insert keys while keeping them ordered” suggests a search tree.
- “Validate a proposed search tree” requires carrying earlier decisions down the path.
- “Find the smallest item greater than a threshold” suggests saving a candidate while descending.
- “Find the item at a sorted rank” suggests an inorder walk or stored subtree sizes.

## Worked example

Determine whether this binary tree satisfies the strict ordering rule.

```text
          8
        /   \
       3     10
      / \
     1   6
        /
       4
```

Give each node an **open interval**, the range of allowed keys excluding both endpoints. Initially neither bound exists. Going left replaces only the upper limit. Going right replaces only the lower limit. Visit the left subtree first.

| Node | Lower limit | Upper limit | Decision |
| --- | --- | --- | --- |
| 8 | None | None | Accept and pass 8 down |
| 3 | None | 8 | 3 is below 8 |
| 1 | None | 3 | 1 is below 3 |
| 6 | 3 | 8 | 3 < 6 < 8 |
| 4 | 3 | 6 | 3 < 4 < 6 |
| 10 | 8 | None | 10 exceeds 8 |

Every row passes. Change 4 to 2. The new key is still below its parent 6, yet it fails the lower limit 3. A search for 2 would go from 8 to 3 to 1, then follow an empty right link. The misplaced node would be invisible to search.

For a deletion example, remove 3 from the original tree. The minimum below its right child 6 is 4. Replace 3 with 4 and remove the old leaf. The new subtree has root 4 with children 1 and 6, still entirely below 8.

> [!WARNING]
> A successful search for one key tells you nothing about unrelated branches. Validation must account for every node before declaring the tree valid.

## Code

Brute force checks every descendant against each ancestor by rescanning subtrees. A valid chain takes O(n²) time and O(n) stack space. The optimized validator combines all ancestor restrictions into two limits and visits each node once.

### Python

```python
class Node:
    def __init__(self, key, left=None, right=None):
        self.key = key
        self.left = left
        self.right = right


def side(t, key, smaller):
    if t is None:
        return True
    ok = t.key < key if smaller else t.key > key
    return ok and side(t.left, key, smaller) and side(t.right, key, smaller)


def brute(t):
    if t is None:
        return True
    return (side(t.left, t.key, True) and side(t.right, t.key, False)
            and brute(t.left) and brute(t.right))


def valid(t, low=None, high=None):
    if t is None:
        return True
    if low is not None and t.key <= low:
        return False
    if high is not None and t.key >= high:
        return False
    return valid(t.left, low, t.key) and valid(t.right, t.key, high)


def search(t, key):
    while t is not None and key != t.key:
        t = t.left if key < t.key else t.right
    return t


def insert(t, key):
    if t is None:
        return Node(key)
    if key < t.key:
        t.left = insert(t.left, key)
    elif key > t.key:
        t.right = insert(t.right, key)
    return t


if __name__ == "__main__":
    root = Node(8, Node(3, Node(1), Node(6, Node(4))), Node(10))
    print(brute(root), valid(root))  # True True
    root = insert(root, 7)
    print(search(root, 7).key)  # 7
    root.left.right.left.key = 2
    print(brute(root), valid(root))  # False False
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

    static boolean side(Node t, int key, boolean smaller) {
        if (t == null) return true;
        boolean ok = smaller ? t.key < key : t.key > key;
        return ok && side(t.left, key, smaller) && side(t.right, key, smaller);
    }

    static boolean brute(Node t) {
        if (t == null) return true;
        return side(t.left, t.key, true) && side(t.right, t.key, false)
            && brute(t.left) && brute(t.right);
    }

    static boolean valid(Node t, long low, long high) {
        if (t == null) return true;
        if (t.key <= low || t.key >= high) return false;
        return valid(t.left, low, t.key) && valid(t.right, t.key, high);
    }

    static Node search(Node t, int key) {
        while (t != null && key != t.key)
            t = key < t.key ? t.left : t.right;
        return t;
    }

    static Node insert(Node t, int key) {
        if (t == null) return new Node(key);
        if (key < t.key) t.left = insert(t.left, key);
        else if (key > t.key) t.right = insert(t.right, key);
        return t;
    }

    public static void main(String[] args) {
        Node root = new Node(8, new Node(3, new Node(1),
            new Node(6, new Node(4), null)), new Node(10));
        System.out.println(brute(root) + " " +
            valid(root, Long.MIN_VALUE, Long.MAX_VALUE)); // true true
        root = insert(root, 7);
        System.out.println(search(root, 7).key); // 7
        root.left.right.left.key = 2;
        System.out.println(brute(root) + " " +
            valid(root, Long.MIN_VALUE, Long.MAX_VALUE)); // false false
    }
}
```

Both drivers also insert 7 and search for it before deliberately breaking the tree. The comparisons send 7 left of 8, right of 3, then right of 6. The insertion helper returns the new subtree root so an empty link can become a leaf. Each caller reconnects that root to its own child position. The recursive insertion shown here takes O(h + 1) stack space, while an iterative insertion can remember just the parent and current node.

Python uses `None` for a missing limit. Java uses long bounds outside the entire int range, so even the smallest and largest valid integer keys pass at the root. The comparisons reject equality. If the keys themselves occupied the full long range, use separate flags for absent limits.

## Complexity

Let n count nodes and h be the longest root-to-leaf distance in edges for a nonempty tree. The stack holds unfinished calls on one path.

| Operation | Worst time | Extra space |
| --- | --- | --- |
| Brute validation | O(n²) | O(h + 1) |
| Bound validation | O(n) | O(h + 1) |
| Iterative search, insert, or delete | O(h + 1) | O(1) excluding new nodes |

In a chain the repeated scans check `(n - 1) + ... + 1 = n(n - 1)/2` descendant relationships. Bounds reduce that to constant work per visited node. A balanced tree with logarithmic height supports logarithmic search. Inserting `1, 2, 3, 4` into an ordinary empty BST creates three consecutive right links, demonstrating how height can reach `n - 1`.

## Common mistakes

- Checking only immediate children misses inherited limits. Pass both bounds.
- Sending equal keys right while validating strict order makes policies inconsistent. Reject duplicates or store a count.
- Using a legal minimum key as a forbidden lower bound rejects valid input. Represent missing bounds explicitly or widen the type.
- Forgetting the successor's right child loses data during deletion. Reconnect that child at the successor's old link.
- Ignoring a returned root after deleting the top node leaves a stale entry point. Update the tree's root reference.

## Go deeper

### Range queries and rank

For a closed query interval from a through b, skip the left subtree whenever the current key is at most a. Skip the right subtree whenever the key is at least b. Report keys inside the interval between the two visits. This yields sorted output. Outside the reported region, visited nodes follow the two boundary search paths. With k results the cost is O(h + k + 1).

For frequent rank queries, store each subtree's size. If the left size is s, the node has local one-based rank `s + 1`. Go left for a smaller rank. For a larger rank, go right after subtracting `s + 1`. Update stored sizes after insertion, deletion, and any local rearrangement used for balancing. Otherwise ordinary search can remain correct while rank answers silently drift.

### Variations

- **Sorted array to BST** chooses a middle key and builds each side from its corresponding range.
- **Lowest common ancestor** follows the shared search path until the target keys split or one matches, assuming both exist.
- **Floor** remembers the largest visited key at or below the target while seeking a better candidate.
- **Inorder validation** checks that visiting left, node, then right gives a strictly increasing sequence.

## Interview questions

**Q: Why can a search ignore one side?**

Every key there fails the comparison required by the target.

**Q: Can a valid BST be a chain?**

Yes. Ordering alone places no upper bound below n minus one on height.

**Q: Why replace only one interval endpoint?**

A left turn creates a tighter upper limit while all lower restrictions remain relevant. Right turns work symmetrically.

**Q: Can the largest left key replace a deleted node?**

Yes. That predecessor has no right child and preserves the same strict comparisons after removal.

**Q: Can validation take logarithmic time on a balanced tree?**

A valid tree still requires inspecting every node without additional trusted information. One unseen violation could change the result.

**Q: What changes when clients hold references to individual records?**

Copying keys changes what an existing node represents. Moving the successor node itself may better preserve record identity.

## Practice

- [Tree traversals](/dsa/trees/traversals) explains inorder iteration.
- [Self-balancing trees](/dsa/trees/avl-red-black-theory) shows how rotations limit height.
- [Debug a validator](/debug) using the misplaced key 2.

## Key takeaways

- A BST orders whole subtrees.
- Two limits capture every ancestor restriction.
- Deletion with two children can use the next larger key.
- Height determines search cost, while full validation needs linear work.
