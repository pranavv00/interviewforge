---
title: "Cycle Detection"
description: "Detect directed cycles with active DFS calls, distinguish harmless revisits, and adapt the test for undirected edges."
difficulty: intermediate
---

Cycle detection asks whether a sequence of edges can bring you back to its start without reusing an edge. Interviewers care about the difference between seeing a familiar vertex and finding a route that actually closes a loop.

## In plain English

Suppose getting a job requires experience, and the only way to gain that experience is to get the job first. Following requirements leads you back to a task you are still trying to finish. Neither task can go first.

Now imagine two courses that both require the same introductory class. When planning the second course you recognize that class because you already completed it. Nothing is wrong. A completed requirement and an unfinished requirement need different marks on your checklist.

On a two-way park trail there is another wrinkle. You can always walk back over the trail you just used. That alone tells you nothing about whether the park contains a circular route using different trails.

## How it works

A graph has **vertices**, the items, and **edges**, the connections. In a directed graph an edge `u → v` goes one way. In an undirected graph one edge can be followed in either direction. A cycle follows edges back to its start without repeating another vertex or an edge. A directed self-loop, an edge from a vertex to itself, counts.

### Directed graphs need three states

**Depth-first search** (DFS) follows a neighbor before returning to try the next one. When implemented recursively, each call remembers its current vertex and where to continue in its neighbor list. The unfinished calls form the **active path** from the starting vertex to the vertex currently being examined.

| State | Meaning | Action when an edge reaches it |
| --- | --- | --- |
| White, 0 | Undiscovered | Begin a new call |
| Gray, 1 | Active on the current path | Report a cycle |
| Black, 2 | Every outgoing edge has been processed | Continue to the next edge |

The **invariant** is that gray vertices are exactly the calls on the current path while the search continues. Color a vertex gray as you enter and black only when every outgoing edge has been checked. If the current vertex reaches a gray vertex, the call path already provides a directed route from that ancestor down to the current vertex. The new edge closes it. Such a link is called a **back edge**.

Why must this find every directed cycle if allowed to search the entire graph? Suppose the search finishes with no back edge. For each edge, its destination must have finished before its source. It was either already black or finished during a child call. Going around a cycle would require finish times to decrease strictly and then return to the original time. That is impossible.

### Undirected graphs need an incoming edge check

In a simple undirected graph, which has no repeated edges or loops, record the parent that discovered each vertex. Ignore the edge back to that parent. A visited neighbor reached by another edge reveals a cycle because the discovery edges already connect the two endpoints along a unique route. For multiple edges between the same vertices, assign an ID to each edge and skip only the exact incoming edge.

A second undirected test needs no traversal at all. Process the edges one at a time with a [disjoint set union](/dsa/advanced/disjoint-set-union) structure. If an edge's endpoints already have the same representative, a path between them exists, and this edge closes a cycle. Otherwise union them. This test does not work for directed graphs, because union-find forgets edge direction: `0 → 1`, `0 → 2`, `1 → 2` puts 1 and 2 in the same set without any directed cycle.

### How to spot it

- “Can all courses be completed?” Check whether directed prerequisites form a cycle.
- “Find a circular reference” suggests recording the active chain.
- “Which extra cable creates a loop?” Consider undirected connectivity before inserting it.
- “Produce a valid order or explain why none exists” suggests a cycle test that also records an order or witness.

## Worked example

Use this directed adjacency list, where each row contains the destinations of outgoing edges.

```text
0 -> [1, 2]
1 -> [3]
2 -> [3, 4]
3 -> [4]
4 -> []
5 -> []
```

Start DFS at 0. Visit neighbors in listed order. The table records states after each event. All vertices outside the two listed groups are still white.

| Event | Gray path | Black vertices | Result |
| --- | --- | --- | --- |
| Enter 0 | 0 | None | Start |
| Follow 0 to 1 | 0, 1 | None | Descend |
| Follow 1 to 3 | 0, 1, 3 | None | Descend |
| Follow 3 to 4 | 0, 1, 3, 4 | None | No outgoing edges at 4 |
| Finish 4 and 3 | 0, 1 | 4, 3 | Return |
| Finish 1 | 0 | 4, 3, 1 | Resume 0 |
| Follow 0 to 2 | 0, 2 | 4, 3, 1 | Descend |
| Inspect 2 to 3 and 4 | 0, 2 | 4, 3, 1 | Both black, safe |
| Finish 2 and 0 | Empty | 4, 3, 1, 2, 0 | First search done |
| Enter and finish 5 | Empty | 4, 3, 1, 2, 0, 5 | No cycle |

Now replace row 4 with `[1]`. At the fourth event the path still holds `0, 1, 3, 4`. Inspecting `4 → 1` finds gray 1. The cycle is `1 → 3 → 4 → 1`. Vertex 0 led us there but does not belong to that cycle.

> [!WARNING]
> In a directed graph, do not skip an edge just because it points to the parent. Two opposite directed edges between a pair of vertices form a genuine cycle.

## Code

The brute-force solution starts a fresh search from each vertex and checks for a nonempty route back to that start. For V vertices and E edges it takes O(V(V + E)) time and O(V) working space. The optimized DFS shares completed work across starts. Both drivers test the original graph and then replace row 4.

### Python

```python
from collections import deque


def brute(g):
    for start in range(len(g)):
        seen = [False] * len(g)
        seen[start] = True
        q = deque([start])
        while q:
            u = q.popleft()
            for v in g[u]:
                if v == start:
                    return True
                if not seen[v]:
                    seen[v] = True
                    q.append(v)
    return False


def cyclic(g):
    color = [0] * len(g)

    def visit(u):
        color[u] = 1
        for v in g[u]:
            if color[v] == 1:
                return True
            if color[v] == 0 and visit(v):
                return True
        color[u] = 2
        return False

    return any(color[u] == 0 and visit(u) for u in range(len(g)))


if __name__ == "__main__":
    g = [[1, 2], [3], [3, 4], [4], [], []]
    print(brute(g), cyclic(g))  # False False
    g[4] = [1]
    print(brute(g), cyclic(g))  # True True
```

### Java

```java
import java.util.*;

public class Main {
    static boolean brute(int[][] g) {
        for (int start = 0; start < g.length; start++) {
            boolean[] seen = new boolean[g.length];
            seen[start] = true;
            Queue<Integer> q = new ArrayDeque<>();
            q.add(start);
            while (!q.isEmpty()) {
                int u = q.remove();
                for (int v : g[u]) {
                    if (v == start) return true;
                    if (!seen[v]) {
                        seen[v] = true;
                        q.add(v);
                    }
                }
            }
        }
        return false;
    }

    static boolean visit(int[][] g, int u, int[] color) {
        color[u] = 1;
        for (int v : g[u]) {
            if (color[v] == 1) return true;
            if (color[v] == 0 && visit(g, v, color)) return true;
        }
        color[u] = 2;
        return false;
    }

    static boolean cyclic(int[][] g) {
        int[] color = new int[g.length];
        for (int u = 0; u < g.length; u++)
            if (color[u] == 0 && visit(g, u, color)) return true;
        return false;
    }

    public static void main(String[] args) {
        int[][] g = {{1, 2}, {3}, {3, 4}, {4}, {}, {}};
        System.out.println(brute(g) + " " + cyclic(g)); // false false
        g[4] = new int[]{1};
        System.out.println(brute(g) + " " + cyclic(g)); // true true
    }
}
```

In brute force the test for returning to the start comes before the visited check. Otherwise marking the starting vertex would hide the evidence. In the optimized version an early true ends the entire search. No later call relies on cleanup after that return. Each new invocation allocates fresh colors.

## Complexity

| Approach | Worst time | Working space |
| --- | --- | --- |
| Search separately from every start | O(V(V + E)) | O(V) |
| Three-state DFS | O(V + E) | O(V) |
| Remove zero-indegree vertices | O(V + E) | O(V) |

A single fresh search can initialize V marks and scan E outgoing entries. Repeating this V times gives the first bound. In three-state DFS each vertex changes from white to gray at most once and scans its row at most once. The active path can include V vertices in a chain. For deep graphs, simulate the calls with explicit entries holding a vertex and its next neighbor index.

## Common mistakes

- Treating a black neighbor as a cycle rejects shared prerequisites. Report only an edge into the active path.
- Marking a vertex black before checking children hides back edges. Finish it after the last neighbor.
- Starting only at vertex zero misses disconnected cycles. Restart at every still-white vertex.
- Applying the directed rule to two-way edges reports every ordinary return link. Exclude the incoming undirected edge.
- Calling every blocked task a cycle member overstates the diagnosis. Reconstruct the actual loop.

## Go deeper

### Produce a witness or a schedule

Keep a parent for each vertex when DFS first enters it. On a gray edge from u to v, walk parents backward from u until reaching v. Reverse that sequence and append v to show the closing edge. The caller now has a concrete reason the dependency graph failed. A self-loop yields the same vertex twice.

If the search succeeds without a cycle, reverse the order in which vertices finished. Our finish-time argument proves this is a **topological order**, a sequence placing the source of every directed edge before its destination. For scheduling, orient each edge from prerequisite to dependent. Reversing all edges preserves the presence of a cycle but reverses what a schedule means.

### Kahn's algorithm and blocked work

An alternative counts incoming edges, the **indegree** of each vertex. Queue every vertex with indegree zero. Remove one, append it to the ordering, and decrement each outgoing neighbor's indegree. Enqueue neighbors that reach zero. Each edge contributes one initial increment and one possible decrement.

If fewer than V vertices leave the queue, the remaining graph has a cycle. Every remaining vertex has an incoming edge from another remaining vertex. Following predecessors in a finite set must eventually repeat a vertex. The leftover set can also contain vertices downstream of a cycle. To isolate every cyclic group, find **strongly connected components**, maximal groups in which each vertex can reach every other one. Groups larger than one contain cycles, and singletons need a self-loop.

### Variations

- **Course schedule** returns whether the topological ordering includes all courses.
- **Redundant undirected edge** reports an insertion whose endpoints are already connected.
- **Weighted dependency graph** ignores weights when only the existence of a cycle matters.
- **Circular linked structure** follows one successor per node with pointers moving at different speeds.

## Interview questions

**Q: Why is a single visited flag insufficient for directed DFS?**

It merges unfinished ancestors with completed branches. Only the former prove a cycle on contact.

**Q: What happens on an empty graph?**

No vertex can start a cycle, so both methods return false.

**Q: Can a directed graph with converging paths be acyclic?**

Yes. Different paths can end at the same finished vertex without any route back.

**Q: Why does a parent check work for simple undirected graphs?**

The discovery edge appears in both neighbor rows. Its reverse entry represents the same edge already used.

**Q: Can the order of neighbors affect the answer?**

It changes which cycle is found first and the completion order, but cannot change whether a cycle exists.

**Q: How would you choose between DFS and indegree removal?**

DFS exposes a witness directly through the active path. Indegree removal makes ready tasks and the blocked remainder easy to track.

## Practice

- [Graph BFS and DFS](/dsa/graphs/bfs-dfs) explains recursive neighbor scans.
- [Disjoint sets](/dsa/advanced/disjoint-set-union) handles incremental undirected connectivity.
- [Debug a cycle test](/debug) using two branches that meet at a finished vertex.

## Key takeaways

- A directed edge into the active DFS path closes a cycle.
- A completed neighbor can be safely reused.
- Skip the incoming edge when traversing undirected links.
- Search every region before declaring a graph acyclic.
