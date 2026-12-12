---
title: "Graph Representation"
description: "Choose an edge list, adjacency list, or matrix by tracing the cost of building a graph and answering neighbor queries."
difficulty: beginner
---

A graph stores objects and the connections between them. Interviewers care about how you represent those connections because the same search can spend most of its time checking irrelevant entries or look directly at the few connections that matter.

## In plain English

Imagine a social network with a list of people and a notebook of follows. Whenever someone follows another person, write the two names on a new line, with the follower first. This is convenient for recording events. Finding everyone a particular person follows requires reading the whole notebook.

Now give each person a separate page and write the names they follow there. You can open one page and read just their names. Someone who follows nobody still has a page.

A third option is a wall chart with every name across the top and down the side. Put a check in the row for the follower and the column for the person followed. Checking one particular relationship is quick, but most of the wall might be blank.

## How it works

A **vertex**, also called a node, represents an object. An **edge** represents a connection. Let V be the number of vertices and E the number of edges. Number vertices from zero through V minus one so each can index an array directly.

A **directed** edge `u → v` permits movement from u to v. The reverse requires its own edge. A mutual friendship is an **undirected** edge, allowing movement either way. A **weighted** edge carries an additional value such as distance. Direction and weight are independent choices.

A **neighbor** here means a vertex reachable in one outgoing step. The number of outgoing edges is the **outdegree**. The number entering a vertex is its **indegree**. In an undirected graph the degree counts incident edge ends. A path follows consecutive connections. A cycle returns to its starting vertex without repeating an intermediate vertex or reusing an edge. An undirected graph is connected when every pair of vertices has a path between them.

### Three ways to store the same information

| Representation | Storage rule | Useful operation |
| --- | --- | --- |
| Edge list | Store one pair per directed edge | Scan every connection |
| Adjacency list | Store a row of destinations per source | Enumerate outgoing neighbors |
| Adjacency matrix | Store a cell for every ordered pair | Test one specific connection |

An **adjacency list** is an index over the edge list. Its invariant, the rule it must maintain, is that row u contains exactly the destinations of edges whose source is u. Begin with V independent empty rows. For each pair append the destination to its source row. After each insertion every processed edge appears exactly where it belongs. With undirected edges, append each endpoint to the other's row.

A **matrix** uses a square array of rows and columns. For an unweighted graph without repeated edges, a true cell at row u and column v means the edge exists. A weighted matrix needs a separate marker for absence if zero is a legal weight.

### How to spot it

- “For every user, list everyone they follow” suggests grouping by source.
- “Check whether these two accounts are linked” suggests a matrix or a set per row for repeated tests.
- “Process all routes in order of cost” suggests keeping a sortable edge list.
- “Find everyone who follows this account” asks for incoming edges. Reverse the indexing direction.

## Worked example

Six accounts have IDs zero through five. The directed pairs in arrival order are `(0,1), (0,2), (1,3), (2,3), (2,4), (3,4)`. Return the outgoing neighbors of every account, preserving arrival order within each row.

| Step | Pair read | Row that changes | Total stored destinations |
| --- | --- | --- | --- |
| Initialize | None | Six empty rows | 0 |
| 1 | 0 to 1 | 0 becomes [1] | 1 |
| 2 | 0 to 2 | 0 becomes [1, 2] | 2 |
| 3 | 1 to 3 | 1 becomes [3] | 3 |
| 4 | 2 to 3 | 2 becomes [3] | 4 |
| 5 | 2 to 4 | 2 becomes [3, 4] | 5 |
| 6 | 3 to 4 | 3 becomes [4] | 6 |

The final adjacency list makes the empty rows explicit.

```text
0 -> [1, 2]
1 -> [3]
2 -> [3, 4]
3 -> [4]
4 -> []
5 -> []
```

Account 4 follows nobody but has two followers, 2 and 3. Account 5 has no incoming or outgoing edges and is **isolated**. Inferring vertices from the edge pairs alone would miss it. The sum of the row lengths is `2 + 1 + 2 + 1 + 0 + 0 = 6`, matching E.

A matrix for this input uses `6 × 6 = 36` cells. Row 2 would contain `[0, 0, 0, 1, 1, 0]`, with ones marking destinations 3 and 4. These counts measure entries. Rows, references, and packed Boolean cells can have different storage costs.

> [!TIP]
> To check an undirected build without self-loops, add up all row lengths. Each edge contributes two entries, so the total must be twice the number of edges. Also check that reverse entries match.

## Code

The brute-force solution builds each account's page by reading the entire notebook again. It takes O(V + VE) time and stores the same output as the one-pass solution. Both assume the input contains valid integer IDs and keep repeated pairs as separate entries.

### Python

```python
def brute(n, edges):
    return [[v for u, v in edges if u == source]
            for source in range(n)]


def build(n, edges):
    rows = [[] for _ in range(n)]
    for u, v in edges:
        rows[u].append(v)
    return rows


if __name__ == "__main__":
    pairs = [(0, 1), (0, 2), (1, 3), (2, 3), (2, 4), (3, 4)]
    print(brute(6, pairs))  # [[1, 2], [3], [3, 4], [4], [], []]
    print(build(6, pairs))  # [[1, 2], [3], [3, 4], [4], [], []]
```

### Java

```java
import java.util.*;

public class Main {
    static List<List<Integer>> brute(int n, int[][] edges) {
        List<List<Integer>> rows = new ArrayList<>();
        for (int u = 0; u < n; u++) {
            List<Integer> row = new ArrayList<>();
            for (int[] edge : edges)
                if (edge[0] == u) row.add(edge[1]);
            rows.add(row);
        }
        return rows;
    }

    static List<List<Integer>> build(int n, int[][] edges) {
        List<List<Integer>> rows = new ArrayList<>();
        for (int u = 0; u < n; u++) rows.add(new ArrayList<>());
        for (int[] edge : edges) rows.get(edge[0]).add(edge[1]);
        return rows;
    }

    public static void main(String[] args) {
        int[][] pairs = {{0,1}, {0,2}, {1,3}, {2,3}, {2,4}, {3,4}};
        System.out.println(brute(6, pairs)); // [[1, 2], [3], [3, 4], [4], [], []]
        System.out.println(build(6, pairs)); // [[1, 2], [3], [3, 4], [4], [], []]
    }
}
```

Python constructs a fresh list for each vertex. Repeating a single mutable list would make every row refer to the same object. Java creates each inner list before appending edges, including for vertices with no connections. Keeping the outer list indexed by ID makes locating a row constant time.

## Complexity

Let d be the outdegree of the requested source. The table assumes array-backed rows, a Boolean matrix for edge existence, and a separate count of vertices for the raw pair list.

| Approach | Build time | Stored space | Enumerate neighbors | Test one edge |
| --- | --- | --- | --- | --- |
| Raw pairs already supplied | O(1) to reuse | O(E + 1) | O(E + 1) | O(E + 1) |
| Repeated scans into rows | O(V + VE) | O(V + E) | O(d + 1) | O(d + 1) |
| One-pass rows | O(V + E) | O(V + E) | O(d + 1) | O(d + 1) |
| Matrix | O(V² + E) | O(V²) | O(V) | O(1) |

The baseline inspects `6 × 6 = 36` pairs in our example. The improved method initializes six rows and reads six pairs once. Appending to a growing array is **amortized** constant time, meaning occasional resizing costs average out over the whole sequence of appends. Both list builders require constant working variables beyond their output.

## Common mistakes

- Adding both directions for a follow invents a relationship. Check edge direction before building.
- Allocating rows only for sources drops isolated vertices. Use the supplied vertex count.
- Treating zero as a missing weighted edge loses free transitions. Use a separate absence marker.
- Converting rows into sets silently removes repeated edges. Decide whether repeated links carry information.
- Assuming a list checks membership in constant time ignores its scan. Index frequent membership queries separately.

## Go deeper

### How dense is dense?

A simple undirected graph allows no self-loops and at most one edge per pair. Each of V vertices can connect to V minus one others, and counting both endpoints counts each edge twice. The maximum is `V(V - 1)/2`. A directed graph without loops or repeated arcs can have `V(V - 1)` edges. When E grows proportionally to V squared, both matrix and list storage grow quadratically. For a **sparse** graph, where E is small compared with V squared, lists avoid many unused cells.

### Freeze a graph into flat arrays

For a large graph that rarely changes, concatenate the rows and keep their starting offsets. This is **compressed sparse row** storage. Our destinations become `[1, 2, 3, 3, 4, 4]` and the offsets are `[0, 2, 3, 5, 6, 6, 6]`. Row 2 occupies positions starting at offset 3 and ending before offset 5. Equal adjacent offsets encode empty rows. The final offset equals E.

Flat arrays avoid a separate allocation for each row and allow sequential reads. Inserting into the middle can shift many destinations and change later offsets. For frequent updates, separate mutable rows can be simpler.

### Variations

- **Weighted adjacency lists** store a destination and weight together.
- **Reverse graph** groups each original source under its destination.
- **Grid graph** generates legal neighboring cells from coordinates without storing every edge.
- **Named vertices** map strings to compact IDs while retaining a reverse lookup for output.

## Interview questions

**Q: Why pass the vertex count separately?**

An isolated vertex never appears in an edge pair.

**Q: Can an adjacency list answer whether an edge exists?**

Yes. Scan the source row, or use a set when membership tests dominate and duplicates are irrelevant.

**Q: What does a symmetric Boolean matrix indicate?**

Every recorded connection also exists in reverse. The matrix alone cannot tell whether those were modeled as mutual or paired directed links.

**Q: How do you compute indegrees efficiently?**

Initialize one counter per vertex and increment the destination counter for each directed edge.

**Q: When is a raw edge list enough?**

When an operation scans all connections once and never requests individual neighbor rows, indexing may add unnecessary work.

**Q: How do you preserve several costs between the same endpoints?**

Store separate weighted entries or deliberately combine them according to the question. A single Boolean cell loses that information.

## Practice

- [Graph traversal](/dsa/graphs/bfs-dfs) uses these exact neighbor rows to find distances.
- [Dijkstra's algorithm](/dsa/graphs/dijkstra-shortest-path) adds costs to the connections.
- [Review graph code](/code-review) for reversed edges and missing isolated vertices.

## Key takeaways

- Specify direction, weights, and duplicate behavior first.
- Build independent rows for every vertex.
- Match representation to the operation repeated most often.
- Count both vertices and stored edge entries when estimating memory.
