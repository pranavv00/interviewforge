---
title: "Dijkstra's Algorithm"
description: "Trace Dijkstra's shortest-path algorithm, prove why nonnegative weights matter, and handle outdated priority queue entries."
difficulty: advanced
---

Dijkstra's algorithm finds the minimum total cost from one starting vertex to every reachable vertex when edge costs are nonnegative. Interviewers ask about it because you need to know exactly when a promising route becomes a proven shortest route.

## In plain English

Imagine sending a signal through a network of pipes. Each pipe has a known transit time. At every junction the signal immediately continues into every outgoing pipe. A pipe may take no time at all, but it cannot deliver a signal before it entered.

You can simulate this with a notebook of scheduled arrivals. Always open the earliest appointment first. If a signal has already arrived at that junction earlier, ignore the old appointment. Otherwise record the arrival and schedule the next ones.

The first appointment you write down for a junction might be a slow direct connection. A faster route through another junction can appear later in your calculations but arrive earlier on the clock. The order in which you process appointments is what matters.

## How it works

A **weighted graph** has vertices, the junctions, and edges, the connections with costs. A directed edge can be followed only in its indicated direction. A route's cost is the sum of its edge weights. The **source** is the vertex where the route starts.

Keep a **tentative distance** for each vertex, the cheapest cost discovered so far. Initialize the source to zero and everything else to infinity, a marker meaning no known route. Every finite value represents a real route, so it can only overestimate or equal the true shortest distance.

A **min-priority queue** returns the entry with the smallest stored cost. Start with the source. Repeat while the queue has entries.

1. Remove a pair containing cost d and vertex u.
2. If d differs from the current distance for u, skip the pair. An improvement has made it obsolete.
3. Otherwise **settle** u, meaning its distance is now final. Inspect each outgoing edge from u to v of weight w.
4. If `d + w` improves the distance for v, record that sum and push a fresh pair. This improvement step is called **relaxation**.

### Why the earliest current entry is safe

The **invariant** is that every settled vertex has its true shortest distance. The source starts correctly because no route costs less than zero. Suppose the next current entry for u had a strictly cheaper alternative route. On that route, take the first unsettled vertex x. Its predecessor was settled earlier and already offered x a cost no greater than the route's cost up to x.

The remaining edges cannot reduce that prefix cost. So x would have a current queue entry cheaper than the one selected for u. That contradicts removing the smallest current entry. Ties, including those produced by zero-weight edges, cause no problem because the argument rules out a strictly cheaper route.

### How to spot it

- “Minimum total time, fare, or distance” suggests adding edge costs.
- “All costs are zero or greater” supplies the condition needed for finalization.
- “One origin and many destinations” suggests computing a distance array once.
- “Every move costs one” allows a simpler breadth-first queue that visits by hop count.

## Worked example

Find costs from vertex 0. Each adjacency list entry is `(destination, weight)`. Vertex 5 is isolated.

```text
0 -> [(1, 7), (2, 2)]
1 -> [(3, 0)]
2 -> [(1, 2), (3, 6), (4, 9)]
3 -> [(4, 1)]
4 -> []
5 -> []
```

For readability, the queue below is displayed in increasing cost order as `cost/vertex`. A dash denotes infinity.

| Removed | Distances for 0 through 5 | Pending pairs |
| --- | --- | --- |
| Start | 0, -, -, -, -, - | 0/0 |
| 0/0 | 0, 7, 2, -, -, - | 2/2, 7/1 |
| 2/2 | 0, 4, 2, 8, 11, - | 4/1, 7/1, 8/3, 11/4 |
| 4/1 | 0, 4, 2, 4, 11, - | 4/3, 7/1, 8/3, 11/4 |
| 4/3 | 0, 4, 2, 4, 5, - | 5/4, 7/1, 8/3, 11/4 |
| 5/4 | 0, 4, 2, 4, 5, - | 7/1, 8/3, 11/4 |
| 7/1, stale | Unchanged | 8/3, 11/4 |
| 8/3, stale | Unchanged | 11/4 |
| 11/4, stale | Unchanged | Empty |

At vertex 2 the route to 1 improves from 7 to `2 + 2 = 4`. Vertex 3 first receives `2 + 6 = 8`, then `4 + 0 = 4`. Vertex 4 improves from `2 + 9 = 11` to `4 + 1 = 5`. The winning route `0 → 2 → 1 → 3 → 4` costs `2 + 2 + 0 + 1 = 5` despite having more edges.

> [!WARNING]
> For a single destination you may stop when you remove its current minimum entry. Stopping when you first insert vertex 4 here would report 11.

## Code

The brute-force baseline scans every vertex to find the next minimum, taking O(V² + E) time and O(V) extra space. The heap version replaces those scans with a queue. Both assume a valid source, nonnegative integer weights fitting a Java int, and vertex IDs from zero through V minus one. Both display unreachable distances as minus one.

### Python

```python
from heapq import heappop, heappush
from math import inf


def brute(g, s):
    d = [inf] * len(g)
    d[s] = 0
    done = [False] * len(g)
    for _ in g:
        u = -1
        for i in range(len(g)):
            if not done[i] and (u == -1 or d[i] < d[u]):
                u = i
        if u == -1 or d[u] == inf:
            break
        done[u] = True
        for v, w in g[u]:
            d[v] = min(d[v], d[u] + w)
    return [-1 if x == inf else x for x in d]


def shortest(g, s):
    d = [inf] * len(g)
    d[s] = 0
    q = [(0, s)]
    while q:
        cost, u = heappop(q)
        if cost != d[u]:
            continue
        for v, w in g[u]:
            if cost + w < d[v]:
                d[v] = cost + w
                heappush(q, (d[v], v))
    return [-1 if x == inf else x for x in d]


if __name__ == "__main__":
    g = [[(1, 7), (2, 2)], [(3, 0)], [(1, 2), (3, 6), (4, 9)],
         [(4, 1)], [], []]
    print(brute(g, 0))     # [0, 4, 2, 4, 5, -1]
    print(shortest(g, 0))  # [0, 4, 2, 4, 5, -1]
```

### Java

```java
import java.util.*;

public class Main {
    static long[] display(long[] d) {
        for (int i = 0; i < d.length; i++)
            if (d[i] == Long.MAX_VALUE) d[i] = -1;
        return d;
    }

    static long[] brute(int[][][] g, int s) {
        long[] d = new long[g.length];
        Arrays.fill(d, Long.MAX_VALUE);
        d[s] = 0;
        boolean[] done = new boolean[g.length];
        for (int step = 0; step < g.length; step++) {
            int u = -1;
            for (int i = 0; i < g.length; i++)
                if (!done[i] && (u == -1 || d[i] < d[u])) u = i;
            if (u == -1 || d[u] == Long.MAX_VALUE) break;
            done[u] = true;
            for (int[] e : g[u])
                d[e[0]] = Math.min(d[e[0]], d[u] + e[1]);
        }
        return display(d);
    }

    static long[] shortest(int[][][] g, int s) {
        long[] d = new long[g.length];
        Arrays.fill(d, Long.MAX_VALUE);
        d[s] = 0;
        PriorityQueue<long[]> q = new PriorityQueue<>(
            (a, b) -> Long.compare(a[0], b[0]));
        q.add(new long[]{0, s});
        while (!q.isEmpty()) {
            long[] item = q.remove();
            long cost = item[0];
            int u = (int) item[1];
            if (cost != d[u]) continue;
            for (int[] e : g[u]) {
                int v = e[0];
                long next = cost + e[1];
                if (next < d[v]) {
                    d[v] = next;
                    q.add(new long[]{next, v});
                }
            }
        }
        return display(d);
    }

    public static void main(String[] args) {
        int[][][] g = {{{1,7},{2,2}}, {{3,0}}, {{1,2},{3,6},{4,9}},
                       {{4,1}}, {}, {}};
        System.out.println(Arrays.toString(brute(g, 0))); // [0, 4, 2, 4, 5, -1]
        System.out.println(Arrays.toString(shortest(g, 0))); // [0, 4, 2, 4, 5, -1]
    }
}
```

The Java queue stores distance first and compares costs directly without subtraction. A long holds the cost of a simple path under these array and int-weight limits. Infinity is never added to an edge because only finite entries are processed. Both implementations update on strict improvement, so zero-cost cycles cannot keep producing equal entries.

## Complexity

| Method | Worst time | Extra space beyond graph |
| --- | --- | --- |
| Full vertex scan | O(V² + E) | O(V) |
| Heap with fresh entries | O(V + (E + 1) log(E + 2)) | O(V + E) |
| Indexed binary heap | O((V + E) log(V + 1)) | O(V) |

Each reachable vertex's outgoing row is processed once. Every successful improvement corresponds to one examined edge. Including the source, at most E plus one entries are inserted and eventually removed. A heap operation costs at most logarithmic time in the heap size. For a simple graph E is at most V squared, so the logarithm simplifies to O(log(V + 1)). Both heap versions therefore match the usual statement, O((V + E) log V) with a binary heap. The graph itself occupies O(V + E) storage.

## Common mistakes

- Marking a vertex final when first discovered prevents better routes. Settle on minimum removal.
- Relaxing equal distances can create endless work around zero-cost cycles. Require a strict decrease.
- Expanding obsolete entries repeatedly rescans outgoing edges. Compare with the distance array first.
- Adding a weight to a finite integer used as infinity can overflow. Process only reached vertices.
- Assuming every destination has a path can produce invalid parent walks. Check reachability before reconstruction.

## Go deeper

### Where the proof breaks

Consider edges from S to A costing 2, S to B costing 5, B to A costing minus 4, and A to C costing 1. The minimum removal rule settles A at 2 and gives C the cost `2 + 1 = 3`. Only later does B reveal that A really costs `5 - 4 = 1`, so C should cost 2. The prefix reaching B costs more than the complete alternative, and the proof no longer applies. Run the `brute` version above on this graph and it returns 3 for C, because A was already settled when its distance dropped. The lazy heap version happens to repair this example by expanding A a second time, but with negative edges such re-expansions can grow exponentially in number, so the finality guarantee and complexity argument are gone. Use an algorithm designed for negative weights such as Bellman-Ford, which repeatedly relaxes edges and can detect reachable negative cycles.

### Queue design and density

An indexed heap keeps one live entry per unsettled vertex and a table mapping each vertex to its heap position. When a cheaper route appears, lower that entry's priority value and move it upward. This **decrease-key** operation avoids stale records but requires maintaining the position table on every swap.

When E grows proportionally to V squared, scanning V candidates per step can be competitive because processing the edges already requires quadratic work. For sparse graphs, where comparatively few connections exist, the queue avoids repeated scans of unrelated vertices.

### Variations

- **Path reconstruction** records the predecessor on strict improvement, then walks backward from a reachable destination.
- **Multiple sources** begin with every source at cost zero to find the nearest origin.
- **0-1 BFS** uses a double-ended queue for binary weights, adding zero-cost improvements at the front and unit-cost improvements at the back.
- **A-star search** prioritizes distance plus an estimated remaining cost, using a consistent estimate for safe finalization.

## Interview questions

**Q: Are zero-weight edges allowed?**

Yes. They preserve the fact that extending a route cannot reduce its cost.

**Q: Why can the heap contain a vertex twice?**

Each improved route creates a fresh entry while older, more expensive entries remain until removed.

**Q: What happens to unreachable vertices?**

They never acquire a finite distance. The drivers translate their marker to minus one.

**Q: Does a shortest route always use the fewest edges?**

No. A longer sequence of cheap connections can beat a single expensive connection.

**Q: How does this differ from Prim's algorithm?**

Dijkstra compares total route costs from a source. Prim chooses a cheapest crossing edge to grow a minimum-total-weight spanning tree in a connected undirected graph.

**Q: Why can equal-cost paths give different predecessor trees?**

With strict updates the first route reaching a given minimum cost keeps its parent. Queue tie order can change that route without changing distances.

## Practice

- [Graph BFS and DFS](/dsa/graphs/bfs-dfs) covers equal-cost moves.
- [Priority queue problems](/dsa/heaps/priority-queue-problems) explains how to choose the next minimum.
- [Debug a shortest-path loop](/debug) using a free connection and an outdated entry.

## Key takeaways

- Nonnegative costs make minimum removal safe.
- First discovery is tentative.
- Relax only strict improvements and skip obsolete entries.
- Count queued records when estimating storage.
