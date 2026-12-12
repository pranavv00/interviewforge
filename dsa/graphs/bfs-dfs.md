---
title: "Graph BFS & DFS"
description: "Follow BFS and DFS on the same graph, prove when a distance becomes final, and avoid revisiting shared neighbors."
difficulty: intermediate
---

Breadth-first search (BFS) explores a graph in layers, while depth-first search (DFS) follows one branch before coming back for alternatives. Interviewers ask you to choose between them because finding any route and finding a route with the fewest edges require different guarantees.

## In plain English

Drop a pebble into a pond. The ripple reaches nearby points before distant ones. Now imagine that each step between connected places takes one tick. After one tick you reach your neighbors. After another you reach their neighbors. This is the idea behind BFS.

DFS feels more like exploring a cave. Choose a passage and follow it until you have no unexplored exit. Return to the latest junction where another passage is available. Repeat until every reachable room has been inspected.

A cave can have passages that circle back or meet a room reached from somewhere else. Mark each doorway's destination on your map as soon as you discover it. Otherwise, two paths could make you explore the same room repeatedly.

## How it works

A **graph** contains vertices, the places, and edges, the allowed steps. An **adjacency list** stores the outgoing neighbors of each vertex. In a directed graph follow each arrow only in its given direction. An unweighted distance counts the fewest edges needed to reach a destination.

### BFS keeps a waiting line

A **queue** removes the oldest waiting item first. Initialize the source distance to zero, all other distances to minus one for undiscovered, and enqueue the source. Remove a vertex u from the front, scan its neighbors, and give each undiscovered neighbor v the distance `d[u] + 1` before appending it.

The **invariant** is that queued distances are in nondecreasing order and span at most two consecutive layers. Removing an item at distance d adds only items at distance d plus one, behind all remaining items at distance d. The promise holds initially with one source and survives every removal.

Why is a first discovery final? Suppose a neighbor just received distance d plus one but had a shorter route. Its predecessor on that route would have distance at most d minus one. BFS would have processed that predecessor earlier and discovered the neighbor already. This contradiction rules out a shorter route.

### DFS keeps a return address

A **stack** removes the newest item first. Recursive DFS marks a vertex, then calls itself on each unvisited neighbor in order. The runtime stack remembers where each unfinished neighbor scan should resume. When all neighbors have been handled, return to the previous call. This explores every reachable vertex, but the first route can be longer than a later alternative.

| Need | Useful traversal | Reason |
| --- | --- | --- |
| Fewest unweighted edges | BFS | Completes nearer layers first |
| Any reachable route | Either | Both follow all reachable outgoing edges |
| Finish descendants before a parent | DFS | Returning from a call marks completion |
| Count undirected components | Either | Each fresh start finds a whole connected group |

### How to spot it

- “Minimum moves” suggests BFS if every legal move costs one.
- “Paint all connected cells” suggests either traversal with coordinates as vertices.
- “Find a cycle among dependencies” suggests tracking active DFS calls.
- “Visit every disconnected region” requires restarting from still-unvisited vertices.

## Worked example

Return the distances from vertex zero to all six vertices in this directed adjacency list. Preserve the given neighbor order.

```text
0 -> [1, 2]
1 -> [3]
2 -> [3, 4]
3 -> [4]
4 -> []
5 -> []
```

Read the queue from the front on the left. A dash means the destination hasn't been reached.

| Removed | Newly discovered | Queue after processing | Distances for 0 through 5 |
| --- | --- | --- | --- |
| Start | 0 | 0 | 0, -, -, -, -, - |
| 0 | 1, 2 | 1, 2 | 0, 1, 1, -, -, - |
| 1 | 3 | 2, 3 | 0, 1, 1, 2, -, - |
| 2 | 4 | 3, 4 | 0, 1, 1, 2, 2, - |
| 3 | None | 4 | 0, 1, 1, 2, 2, - |
| 4 | None | Empty | 0, 1, 1, 2, 2, - |

At vertex 2 the route to 3 also takes two edges, but 3 already has a distance. Vertex 4 is new and gets `1 + 1 = 2`. The later route through 3 would take `2 + 1 = 3` edges. Vertex 5 is unreachable and keeps minus one.

Recursive DFS discovers `0, 1, 3, 4, 2`. Its active path first grows to `0 → 1 → 3 → 4`, then shrinks to 0 before continuing to 2. Its first route to 4 takes three edges, exposing exactly why DFS discovery depth is unreliable for shortest distance.

> [!TIP]
> If you need the actual route, save the discovering vertex as a parent when assigning distance. From 4 the parents are 2 then 0. Reverse that chain to get the forward route.

## Code

The brute-force baseline finds each layer by scanning the entire distance array, taking O(V² + E) time for V vertices and E directed edges. The optimized queue records which vertices need processing. Both return distances and use O(V) space including the result. A separate DFS helper records discovery order for comparison.

### Python

```python
from collections import deque


def brute(g, start):
    d = [-1] * len(g)
    d[start] = 0
    for level in range(len(g) - 1):
        for u in range(len(g)):
            if d[u] == level:
                for v in g[u]:
                    if d[v] == -1:
                        d[v] = level + 1
    return d


def bfs(g, start):
    d = [-1] * len(g)
    d[start] = 0
    q = deque([start])
    while q:
        u = q.popleft()
        for v in g[u]:
            if d[v] == -1:
                d[v] = d[u] + 1
                q.append(v)
    return d


def dfs(g, start):
    seen = [False] * len(g)
    order = []

    def visit(u):
        seen[u] = True
        order.append(u)
        for v in g[u]:
            if not seen[v]:
                visit(v)

    visit(start)
    return order


if __name__ == "__main__":
    g = [[1, 2], [3], [3, 4], [4], [], []]
    print(brute(g, 0))  # [0, 1, 1, 2, 2, -1]
    print(bfs(g, 0))    # [0, 1, 1, 2, 2, -1]
    print(dfs(g, 0))    # [0, 1, 3, 4, 2]
```

### Java

```java
import java.util.*;

public class Main {
    static int[] brute(int[][] g, int start) {
        int[] d = new int[g.length];
        Arrays.fill(d, -1);
        d[start] = 0;
        for (int level = 0; level < g.length - 1; level++) {
            for (int u = 0; u < g.length; u++) {
                if (d[u] != level) continue;
                for (int v : g[u])
                    if (d[v] == -1) d[v] = level + 1;
            }
        }
        return d;
    }

    static int[] bfs(int[][] g, int start) {
        int[] d = new int[g.length];
        Arrays.fill(d, -1);
        d[start] = 0;
        Queue<Integer> q = new ArrayDeque<>();
        q.add(start);
        while (!q.isEmpty()) {
            int u = q.remove();
            for (int v : g[u]) {
                if (d[v] == -1) {
                    d[v] = d[u] + 1;
                    q.add(v);
                }
            }
        }
        return d;
    }

    static void dfs(int[][] g, int u, boolean[] seen, List<Integer> order) {
        seen[u] = true;
        order.add(u);
        for (int v : g[u])
            if (!seen[v]) dfs(g, v, seen, order);
    }

    public static void main(String[] args) {
        int[][] g = {{1, 2}, {3}, {3, 4}, {4}, {}, {}};
        System.out.println(Arrays.toString(brute(g, 0))); // [0, 1, 1, 2, 2, -1]
        System.out.println(Arrays.toString(bfs(g, 0))); // [0, 1, 1, 2, 2, -1]
        List<Integer> order = new ArrayList<>();
        dfs(g, 0, new boolean[g.length], order);
        System.out.println(order); // [0, 1, 3, 4, 2]
    }
}
```

In the baseline a newly labeled vertex belongs to the next level, so it cannot expand during the same pass. A shortest route never needs a repeated vertex since deleting a loop reduces its length. That limits a reachable distance to V minus one, making V minus one passes sufficient.

## Complexity

| Method | Worst time | Extra space including results |
| --- | --- | --- |
| Scan array for every layer | O(V² + E) | O(V) |
| Queue BFS | O(V + E) | O(V) |
| DFS for reachability | O(V + E) | O(V) |

The baseline performs `V(V - 1)` vertex checks. With the queue each vertex enters at most once, and scanning its row costs one step per outgoing edge. For undirected adjacency lists each edge appears twice, giving `V + 2E` in the same linear bound. DFS may hold a chain of V unfinished calls. An explicit stack avoids depending on the language's recursion limit.

## Common mistakes

- Marking vertices only when dequeued can schedule a shared neighbor many times. Mark at discovery.
- Using zero to mean unseen conflicts with the source distance. Use minus one or a separate flag.
- Returning the first DFS path for a minimum-hop question ignores shorter alternatives. Use BFS.
- Assuming a single start covers the graph misses unreachable vertices. Restart only when the task requires full coverage.
- Treating different move costs as one hop each optimizes the wrong quantity. Use a suitable weighted shortest-path algorithm.

## Go deeper

### Preserve DFS completion order

An iterative search that pushes all neighbors at once can compute reachability. To reproduce recursive entry and exit events exactly, store a frame containing the vertex and its next neighbor index. Advance that index before descending into an unseen child. Pop the frame only when its neighbor row is exhausted. This distinction matters when an algorithm needs the current ancestor path or completion order, as in directed cycle detection.

### Count shortest paths

Initialize one way to reach the source and zero elsewhere. On first discovery copy the parent's count. When an already discovered neighbor satisfies `d[v] = d[u] + 1`, add the parent's count to its existing total. Vertices in the previous layer all finish before the new layer expands, so counts are ready in time. Vertex 3 in the example receives `1 + 1 = 2` shortest routes. Stopping at first discovery would miss the second contribution. Counts may require wide integers.

### Variations

- **Multi-source BFS** enqueues every source at distance zero to compute distance to the nearest one.
- **Flood fill** generates adjacent cells and marks them as soon as they enter the queue.
- **Undirected component counting** increments a counter each time an unmarked vertex starts a fresh search.
- **State-space search** includes extra facts such as keys held alongside a position when those facts change future moves.

## Interview questions

**Q: What makes BFS distances final on discovery?**

Every shorter route would have reached the destination from a layer already processed.

**Q: Can BFS handle cycles?**

Yes. An edge back to a discovered vertex causes no new enqueue.

**Q: Does DFS visit neighbors in a unique order?**

No. The order depends on the starting vertex and the order of each neighbor list.

**Q: When is it safe to stop BFS early?**

For one minimum distance, first discovery suffices, including the source case. Counting all shortest routes needs the preceding layer completed.

**Q: Why can two searches use different amounts of memory?**

BFS holds waiting layers while recursive DFS holds the current path. A wide shallow graph and a long chain stress different structures.

**Q: What changes with an adjacency matrix?**

Expanding a vertex scans V cells. Visiting all vertices therefore costs O(V²) time even with few edges.

## Practice

- [Graph representation](/dsa/graphs/representation) constructs the neighbor rows used here.
- [Cycle detection](/dsa/graphs/cycle-detection) distinguishes active and finished DFS calls.
- [Dijkstra's algorithm](/dsa/graphs/dijkstra-shortest-path) handles differing nonnegative costs.
- [Debug a traversal](/debug) with two routes into one vertex.

## Key takeaways

- Match the traversal order to the guarantee you need.
- Mark a BFS vertex when adding it to the queue.
- DFS returns to the latest unfinished branch.
- Reachability from one start can leave other vertices untouched.
