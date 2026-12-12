---
title: "Interval Scheduling"
description: "Maximize compatible meetings in one room, prove the earliest-finish rule, and handle meetings that touch at an endpoint."
difficulty: intermediate
---

Interval scheduling asks for the largest number of nonoverlapping activities you can fit into one resource. Interviewers use it to test whether you can justify a greedy choice, handle touching endpoints, and recognize when a change in the objective requires another algorithm.

## In plain English

Imagine a movie marathon with several screens. You can enter a movie only at the beginning and must stay until the credits finish. You want to see as many complete movies as possible, and moving between screens takes no time.

Choosing the earliest start can trap you in a long feature. Suppose one movie runs from 0 to 6 while three others run from 1 to 2, 2 to 3, and 3 to 4. The earliest start gives one movie. The three shorter movies fit together because each starts exactly when the previous one ends.

Consider the movie that finishes first. Whichever movie a friend chooses first, you will be free again at least as early as they are. You can copy the rest of their schedule. That simple observation is enough to prove the strategy.

## How it works

An **interval** describes a start and end time. We use the **half-open** convention `[start, end)`, meaning the start is included and the end is free. Each activity must have positive duration, so start is strictly less than end. Times may be negative. Each meeting counts equally and uses the entire room.

Sort by increasing end time. Keep the finish time of the last accepted meeting, initially absent. For each candidate in order, accept it if there is no previous meeting or its start is at least the previous finish. On acceptance increase the count and update the finish. On rejection leave both unchanged.

| Candidate relative to last finish f | Action | Reason |
| --- | --- | --- |
| Start below f | Reject | The room is still occupied during part of this interval |
| Start equal to f | Accept | The previous meeting has released the room |
| Start above f | Accept | The gap is allowed |

Because the endpoints are sorted by finish, any rejected candidate ends at or after the last accepted finish. It therefore overlaps the last meeting when it starts earlier than that finish. All earlier accepted meetings ended no later, so checking the most recent finish is sufficient.

### Prove the greedy choice

An **exchange argument** modifies an optimal solution to include the algorithm's choice without lowering its score. Take any maximum-count schedule and call its first meeting A. Let G be an available meeting with earliest finish. G ends no later than A. Every meeting after A starts at or after A ends, so it can still follow G. Replacing A with G preserves the number of meetings.

Now restrict attention to candidates starting at or after G ends. The same reasoning applies to this smaller request. The **invariant** is that after every acceptance there exists a maximum schedule beginning with exactly the meetings chosen so far. At the end no compatible candidate remains, so that prefix is a complete optimum.

### How to spot it

- “Maximum number of activities” gives each accepted interval the same benefit.
- “Only one meeting at a time” gives one availability boundary.
- “Minimum removals to eliminate overlaps” asks for the complement of a maximum compatible set.
- “All meetings must happen” changes the goal. You may need to count rooms instead.

## Worked example

Use six meetings `A = [1,2)`, `B = [3,4)`, `C = [0,6)`, `D = [5,7)`, `E = [8,9)`, and `F = [5,9)`. Add `G = [2,3)` to test a meeting that touches both neighbors. Break finish ties by earlier start.

| Candidate in finish order | Last end before | Decision | Last end after | Count |
| --- | --- | --- | --- | --- |
| A [1,2) | None | First meeting | 2 | 1 |
| G [2,3) | 2 | 2 equals 2 | 3 | 2 |
| B [3,4) | 3 | 3 equals 3 | 4 | 3 |
| C [0,6) | 4 | 0 below 4 | 4 | 3 |
| D [5,7) | 4 | 5 exceeds 4 | 7 | 4 |
| F [5,9) | 7 | 5 below 7 | 7 | 4 |
| E [8,9) | 7 | 8 exceeds 7 | 9 | 5 |

The answer is A, G, B, D, E. Removing G from the input leaves A, B, D, E, so the original six meetings allow four. Notice how rejecting F leaves the room available at 7. If you mistakenly update the end to 9, you lose E.

> [!WARNING]
> Some questions require a strict gap or treat both endpoints as occupied. Under that contract use a strict greater-than test. For a fixed cleanup time add that duration to the last finish before comparing.

## Code

The brute-force solution tries skipping and, when possible, taking each meeting in finish order. Every feasible set occurs in that order because a meeting that precedes another must finish earlier. There are at most two choices per step, so the worst case takes O(2^n) time and O(n) space. The greedy scan needs only the last finish and count after sorting.

### Python

```python
def ordered(a):
    return sorted(a, key=lambda x: (x[1], x[0]))


def brute(a):
    meetings = ordered(a)

    def visit(i, last):
        if i == len(meetings):
            return 0
        start, end = meetings[i]
        best = visit(i + 1, last)
        if last is None or start >= last:
            best = max(best, 1 + visit(i + 1, end))
        return best

    return visit(0, None)


def greedy(a):
    last = None
    count = 0
    for start, end in ordered(a):
        if last is None or start >= last:
            count += 1
            last = end
    return count


if __name__ == "__main__":
    a = [(1, 2), (3, 4), (0, 6), (5, 7), (8, 9), (5, 9), (2, 3)]
    print(brute(a))   # 5
    print(greedy(a))  # 5
```

### Java

```java
import java.util.*;

public class Main {
    static int[][] ordered(int[][] input) {
        int[][] a = input.clone();
        Arrays.sort(a, Comparator.comparingInt((int[] x) -> x[1])
                                 .thenComparingInt(x -> x[0]));
        return a;
    }

    static int brute(int[][] a, int i, long last) {
        if (i == a.length) return 0;
        int best = brute(a, i + 1, last);
        if (a[i][0] >= last)
            best = Math.max(best, 1 + brute(a, i + 1, a[i][1]));
        return best;
    }

    static int greedy(int[][] input) {
        long last = Long.MIN_VALUE;
        int count = 0;
        for (int[] x : ordered(input)) {
            if (x[0] >= last) {
                count++;
                last = x[1];
            }
        }
        return count;
    }

    public static void main(String[] args) {
        int[][] a = {{1,2}, {3,4}, {0,6}, {5,7}, {8,9}, {5,9}, {2,3}};
        System.out.println(brute(ordered(a), 0, Long.MIN_VALUE)); // 5
        System.out.println(greedy(a)); // 5
    }
}
```

Python uses a missing value for the initial boundary. Java uses a long value smaller than every legal int start time. Sorting a copy preserves caller order, and neither method edits the interval pairs. The programs return counts. Append a meeting to an output list at each acceptance if you need the schedule itself.

## Complexity

| Approach | Worst time | Working space |
| --- | --- | --- |
| Exhaustive choices after sorting | O(2^n) | O(n) |
| Sort and greedy scan | O(n log n) | O(n) |
| Greedy scan of presorted input | O(n) | O(1) |

If all n meetings fit together, each may be skipped or taken independently, producing `2^n` complete choices. The active recursion path holds at most n plus one calls. In the optimized version sorting dominates n compatibility checks. The copied array and sort workspace account for the linear space shown. A presorted stream needs only the current boundary and count.

## Common mistakes

- Choosing the earliest start can block many later meetings. Prioritize earliest finish.
- Accepting the shortest duration first can block meetings on both sides. Compare how soon the resource becomes available.
- Initializing the finish to minus one rejects some valid negative start times. Use an absent or safely smaller boundary.
- Updating the finish after a rejection invents occupied time. Change it only on acceptance.
- Using strict comparison for half-open intervals rejects back-to-back meetings. Match the stated endpoint convention.

## Go deeper

### Test the tempting alternatives

Shortest duration fails even with distinct lengths. Consider `[0,4)`, `[3,5)`, and `[4,9)`. Their lengths are `4 - 0 = 4`, `5 - 3 = 2`, and `9 - 4 = 5`. The middle interval is shortest yet overlaps both others. Taking the outer two yields two activities while taking the middle yields one.

An alternative proof uses **staying ahead**. After k meetings the greedy finish is no later than the kth finish of any feasible schedule with at least k meetings. The first step follows from sorting. If the claim holds after k, the other schedule's next meeting is available after our kth finish too. Greedy chooses a finish no later than that next meeting. Consequently any schedule that can reach another meeting implies greedy can reach one as well.

### What changes with rewards?

Suppose `[0,4)` earns ten points while `[0,2)` and `[2,4)` earn three each. Greedy by finish earns `3 + 3 = 6`. The long interval earns ten. The exchange proof preserved count but can reduce reward.

For weighted scheduling, sort by finish and number meetings starting at one. Let `p(i)` be the number of earlier meetings ending no later than meeting i starts. Find it by binary search on the earlier sorted finishes. Define `best[0] = 0` and `best[i] = max(best[i - 1], reward[i] + best[p(i)])`. The two choices exclude or include meeting i. This dynamic program compares both possibilities using previously computed answers.

### Variations

- **Minimum removals** subtracts the maximum accepted count from n.
- **Minimum rooms** processes starts in order and releases rooms whose end times have passed using a min-heap.
- **Insert an interval** scans an already sorted disjoint list and merges overlapping ranges when the desired output is their union.
- **Fixed cleanup delay** extends each finish by the required delay before applying the compatibility rule.

## Interview questions

**Q: Why is an earlier finish always safe here?**

It leaves every later meeting available that could have followed the first choice of an optimal schedule.

**Q: What if two compatible candidates finish together?**

Either leaves the same availability boundary. A secondary key makes the returned schedule deterministic.

**Q: Does the algorithm require nonnegative times?**

No. It needs only a consistent ordering and an initial boundary that allows the first candidate.

**Q: Can you solve the same problem backward?**

Yes. Choose the latest start and work backward, accepting an earlier meeting whose finish is at most the current start.

**Q: Can this handle arbitrary arrival order without sorting?**

An irrevocable early acceptance can block better future choices. The proof depends on seeing the earliest eligible finish.

**Q: Why is scheduling every meeting a different problem?**

There is no choice to reject conflicts. The maximum number simultaneously active determines the rooms needed.

## Practice

- [Greedy algorithms](/dsa/greedy/basics) develops exchange proofs.
- [Priority queues](/dsa/heaps/priority-queue-problems) explains how to track the earliest free room.
- [Try a mock interview](/mock) and defend the endpoint test.

## Key takeaways

- Decide whether touching endpoints are compatible.
- Sort by finish to maximize the number of meetings.
- Keep the last accepted finish unchanged on rejection.
- Revisit the proof if intervals have different rewards.
