---
title: "Disjoint Set Union (DSU)"
description: "Track connected groups as edges arrive, trace path compression and union by size, and understand the amortized cost of union-find."
difficulty: advanced
---

Disjoint set union (DSU), also called union-find, maintains groups that can merge as new connections arrive. Interviewers use it to test whether you can answer repeated connectivity questions without searching an entire network after every update.

## In plain English

Imagine several clubs joining a federation. Initially each person runs a club of one. When two clubs merge, choose one leader to represent the combined club. The other leader now reports to that person. Members can keep their old contacts.

To check whether two people belong to the same club, ask each to follow the chain of contacts until they reach someone who reports to themselves. Matching leaders mean matching clubs. A member can shorten future searches by saving the final leader's name directly.

Merging clubs is easy in this system. Undoing a particular friendship is harder. The contact list records who represents a club, but it does not preserve the reasons every member joined. That distinction determines which problems this structure can solve.

## How it works

A **set** is a group of elements. Sets are **disjoint** when no element belongs to more than one. A **partition** divides all elements into disjoint sets that together cover the entire collection. We start with n elements numbered zero through n minus one, each alone.

In an undirected graph, where a connection can be followed either way, a **connected component** is a maximal group whose members can reach each other. Each new edge joins two components or adds a link inside one. Store the partition using a **forest**, a collection of separate rooted trees.

| Operation | Meaning | Implementation |
| --- | --- | --- |
| Initialize | Create singleton groups | Each parent points to itself and each size is one |
| Find x | Return the current representative | Follow parents until a root points to itself |
| Union a and b | Combine their groups if different | Link one root beneath the other |
| Connected a and b | Test membership in one group | Compare the two roots |

Our **invariant** is that two elements have the same root exactly when the edges processed so far connect them. The component count equals the number of roots. Initially only an element can reach itself. Adding an edge inside one component changes neither connectivity nor count. An edge between different components creates paths between all members of those two groups, so linking their roots and subtracting one from the count exactly models the change.

### Keep paths short

**Union by size** attaches the smaller root under the larger root. On a tie the implementation keeps the first root. Update the size only at the surviving root. Every element whose depth increases now belongs to a group at least twice as large as its previous group.

**Path compression** shortens a search after the representative is known. First walk upward to find the root. Then walk the original path again, replacing each parent with that root. Save the old parent before overwriting it. All rewritten links stay within the same component, so the partition is unchanged.

### How to spot it

- “After each new friendship, how many groups remain?” Maintain a counter during unions.
- “Are these two accounts connected through any chain of merges?” Compare representatives.
- “Which added undirected edge is redundant?” Test whether both endpoints already belong together.
- “Remove arbitrary edges or report an actual path” signals that ordinary DSU alone lacks needed information.

## Worked example

Start with six vertices. Process undirected edges `(0,1), (2,3), (0,2), (3,1), (4,5), (3,4)` in that order. The completed graph has this adjacency list.

```text
0 -> [1, 2]
1 -> [0, 3]
2 -> [3, 0]
3 -> [2, 1, 4]
4 -> [5, 3]
5 -> [4]
```

Return the number of connected groups after each edge. The parent array lists the immediate parent for each index. Only roots have authoritative sizes.

| Edge | Roots before linking | Parent array afterward | Root sizes afterward | Groups |
| --- | --- | --- | --- | --- |
| Start | None | 0, 1, 2, 3, 4, 5 | All one | 6 |
| 0, 1 | 0, 1 | 0, 0, 2, 3, 4, 5 | 0 has 2, others 1 | 5 |
| 2, 3 | 2, 3 | 0, 0, 2, 2, 4, 5 | 0 and 2 have 2, others 1 | 4 |
| 0, 2 | 0, 2 | 0, 0, 0, 2, 4, 5 | 0 has 4, others 1 | 3 |
| 3, 1 | 0, 0 | 0, 0, 0, 0, 4, 5 | Unchanged | 3 |
| 4, 5 | 4, 5 | 0, 0, 0, 0, 4, 4 | 0 has 4, 4 has 2 | 2 |
| 3, 4 | 0, 4 | 0, 0, 0, 0, 0, 4 | 0 has 6 | 1 |

The fourth edge causes a visible change without merging anything. Finding 3 follows `3 → 2 → 0` and rewrites its parent to 0. Finding 1 also gives 0. The group count stays three. The final edge combines sizes `4 + 2 = 6`. Vertex 5 still points at 4 until a later find shortens its path.

> [!NOTE]
> The parent link from 3 to 0 after compression is absent from the input graph. Following DSU parents cannot reconstruct a friendship path.

## Code

Brute force gives each element a group label and scans all n labels on every successful merge. For m edges this takes O(n + m + mn) time as a simple upper bound and O(n) working space. The optimized method changes one root link per successful merge plus any compression writes.

### Python

```python
def brute(n, edges):
    labels = list(range(n))
    count = n
    out = []
    for a, b in edges:
        x, y = labels[a], labels[b]
        if x != y:
            for i in range(n):
                if labels[i] == y:
                    labels[i] = x
            count -= 1
        out.append(count)
    return out


class DSU:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n

    def find(self, x):
        root = x
        while self.parent[root] != root:
            root = self.parent[root]
        while x != root:
            old = self.parent[x]
            self.parent[x] = root
            x = old
        return root

    def union(self, a, b):
        x, y = self.find(a), self.find(b)
        if x == y:
            return False
        if self.size[x] < self.size[y]:
            x, y = y, x
        self.parent[y] = x
        self.size[x] += self.size[y]
        return True


def counts(n, edges):
    groups = DSU(n)
    out = []
    for a, b in edges:
        if groups.union(a, b):
            n -= 1
        out.append(n)
    return out


if __name__ == "__main__":
    edges = [(0, 1), (2, 3), (0, 2), (3, 1), (4, 5), (3, 4)]
    print(brute(6, edges))   # [5, 4, 3, 3, 2, 1]
    print(counts(6, edges))  # [5, 4, 3, 3, 2, 1]
```

### Java

```java
import java.util.Arrays;

public class Main {
    static int[] brute(int n, int[][] edges) {
        int[] label = new int[n], out = new int[edges.length];
        for (int i = 0; i < n; i++) label[i] = i;
        int count = n;
        for (int k = 0; k < edges.length; k++) {
            int x = label[edges[k][0]], y = label[edges[k][1]];
            if (x != y) {
                for (int i = 0; i < n; i++)
                    if (label[i] == y) label[i] = x;
                count--;
            }
            out[k] = count;
        }
        return out;
    }

    static class DSU {
        int[] parent, size;
        DSU(int n) {
            parent = new int[n];
            size = new int[n];
            Arrays.fill(size, 1);
            for (int i = 0; i < n; i++) parent[i] = i;
        }

        int find(int x) {
            int root = x;
            while (parent[root] != root) root = parent[root];
            while (x != root) {
                int old = parent[x];
                parent[x] = root;
                x = old;
            }
            return root;
        }

        boolean union(int a, int b) {
            int x = find(a), y = find(b);
            if (x == y) return false;
            if (size[x] < size[y]) {
                int t = x;
                x = y;
                y = t;
            }
            parent[y] = x;
            size[x] += size[y];
            return true;
        }
    }

    static int[] counts(int n, int[][] edges) {
        DSU groups = new DSU(n);
        int[] out = new int[edges.length];
        for (int i = 0; i < edges.length; i++) {
            if (groups.union(edges[i][0], edges[i][1])) n--;
            out[i] = n;
        }
        return out;
    }

    public static void main(String[] args) {
        int[][] edges = {{0,1},{2,3},{0,2},{3,1},{4,5},{3,4}};
        System.out.println(Arrays.toString(brute(6, edges))); // [5, 4, 3, 3, 2, 1]
        System.out.println(Arrays.toString(counts(6, edges))); // [5, 4, 3, 3, 2, 1]
    }
}
```

The union method returns a Boolean indicating whether the partition changed. The caller uses it to update the count. The counter can fall even when a future query still has to follow several parent links. It measures how many roots exist, independently of how flat each tree has become. Both versions include isolated vertices from initialization.

## Complexity

| Method | Time for initialization and m edges | Working space |
| --- | --- | --- |
| Relabel whole groups | O(n + m + n × min(m, n)) | O(n) |
| Union by size alone | O(n + m log(n + 1)) | O(n) |
| Size plus compression | O(n + m α(n)) amortized | O(n) |

At most n minus one merges can succeed for positive n, tightening the relabeling bound. Without compression, an element starting in a singleton and moving down d times belongs to at least `2^d` elements. Since `2^d <= n`, its depth is at most `floor(log2 n)`.

With both optimizations the standard analysis gives the **inverse Ackermann function**, written α, an extremely slowly growing factor. For any input size that could ever be stored, α(n) is at most 4, which is why the cost is often described as near-constant per operation. Using only one of the two optimizations gives a weaker O(log n) amortized bound. **Amortized** describes cost spread across an operation sequence. An individual find can still walk a logarithmic path before shortening it. The m returned counts require an additional O(m) output space in all versions.

## Common mistakes

- Comparing immediate parents misses members at different depths. Compare roots returned by find.
- Linking arbitrary members can detach a subtree from its own component. Link representatives only.
- Decrementing on every edge undercounts groups after redundant connections. Decrement only for successful unions.
- Reading size at a former root gives stale information. Find its current representative first.
- Treating directed reachability as mutual membership loses direction. Use a directed traversal for one-way paths.

## Go deeper

### Rank, metadata, and rollback

Union by **rank** uses a height bound in place of exact group size. Attach a lower rank below a higher one. When ranks tie, raise the surviving root's rank by one. Compression can shorten paths without changing ranks, so rank need not equal current height.

A representative can change after a merge. If callers need the smallest account ID as a permanent naming rule, store a separate minimum at each root and combine minima on union. Forcing the smallest ID to become the structural root can defeat the doubling argument.

For searches that temporarily add connections and later undo them in reverse order, use a **rollback DSU**. Omit path compression and retain union by size. Log the losing root, the surviving root, and its previous size for each successful merge. A snapshot is the current log length. Undo entries until that length is restored, including the component counter. Each successful merge changes a constant number of fields, while finds remain logarithmic. Compression would require logging the extra parent rewrites as well.

### Variations

- **Kruskal's minimum spanning tree** processes edges by increasing weight and accepts only successful unions to connect a graph at minimum total cost.
- **Account merging** joins records sharing an identifier, then groups records by their final root.
- **Online islands** activates land cells individually and merges each with active neighbors.
- **Undirected cycle detection** flags an edge that joins already connected endpoints in a simple graph receiving new edges.

## Interview questions

**Q: Can find change the structure?**

Yes. Compression rewrites parent links while preserving the represented groups.

**Q: Why does joining roots avoid a cycle?**

Distinct roots belong to different trees. A single link between those trees cannot lead back to its origin.

**Q: Is the representative always the first element inserted?**

No. Size, rank, and tie rules choose it. Store any required semantic label separately.

**Q: When is ordinary traversal simpler?**

For a fixed graph and a single request for every component, one full traversal can label all vertices in linear time.

**Q: Why is arbitrary edge deletion difficult?**

The same partition may come from a chain or a richly connected graph. Removing one edge can split the former and leave the latter connected.

**Q: Can you count components without scanning all roots afterward?**

Yes. Begin at n and subtract one per successful merge.

## Practice

- [Cycle detection](/dsa/graphs/cycle-detection) compares directed and undirected tests.
- [Graph traversal](/dsa/graphs/bfs-dfs) finds components in a fixed network.
- [Debug a merge](/debug) by adding the same connection twice.

## Key takeaways

- Roots represent membership and can change.
- Join smaller groups under larger ones and compress find paths.
- Only successful unions reduce the component count.
- Parent pointers describe the data structure, so keep original edges if routes matter.
