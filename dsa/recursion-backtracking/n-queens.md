---
title: "N-Queens Problem"
description: "Count nonattacking queen placements by tracking occupied columns and diagonals, then prove that undoing a move restores the search."
difficulty: advanced
---

N-Queens asks how many ways you can put n queens on an n by n board so no two share a row, column, or diagonal. Interviewers use it to test how you rule out impossible choices early and keep one search branch from affecting the next.

## In plain English

Imagine seating guests in a square hall. Each guest insists on having an entire row, column, and both diagonal lines to themselves. Seat one guest in the first row. In the next row try the first chair that meets every rule.

Eventually you may reach a row with no free chair. Move the previous guest to their next possible seat. If that guest has already tried every option, go back another row. Leave earlier guests alone until their turn comes.

This is **backtracking**. Make one choice, explore what it allows, then take it back so you can try another. Even after finding a complete arrangement you need to undo the last choice if you want to count every arrangement.

## How it works

Each queen needs its own row. With n queens and n rows, every valid board must use exactly one square per row. Work from top to bottom, numbering both rows and columns from zero. A partial board is just a list of chosen columns. For example, `[1, 3]` means queens at `(0, 1)` and `(1, 3)`.

Checking a new position against each earlier queen works. We can make each check cheaper by recording which lines are already occupied.

| Line through (r, c) | Identifier | Possible identifiers |
| --- | --- | --- |
| Column | c | 0 through n minus 1 |
| Diagonal running down and left | r + c | 0 through 2n minus 2 |
| Diagonal running down and right | r - c | 1 minus n through n minus 1 |

Moving down and left increases the row by one and decreases the column by one, preserving the sum. Moving down and right increases both by one, preserving the difference. Conversely, two squares with equal sums or equal differences lie on the corresponding diagonal. Adding `n - 1` to every difference makes it a safe array index without changing which identifiers match.

Use three arrays of **Boolean flags**, entries holding true or false. Our **invariant** is that on entry to row r the flags describe precisely the nonattacking queens in rows zero through r minus one. Initially every flag is false.

Try every column. If any required flag is true, no future queen could remove that existing conflict. Discarding a whole impossible branch this way is called **pruning**. Otherwise mark all three flags, ask the next row for its count, and clear those flags. Clearing is safe because the square passed all three checks before you marked it.

At row n every row is occupied, so return one. Each legal board has a unique sequence of column choices. Following its sequence never triggers a conflict, and two different sequences describe different boards. Summing the returned counts therefore counts every legal board exactly once.

### How to spot it

- “Place one object per row subject to several restrictions.” Choose a row as the next decision.
- “Count all valid assignments.” Sum the counts of disjoint branches.
- “A partial conflict can never be repaired by later choices.” Reject it immediately.
- “Checking previous choices costs too much.” Maintain flags for the resources they occupy.

## Worked example

Take n equal to four. Try columns in increasing order. The table shows the unshifted differences for readability. A prefix records columns from the top row downward.

| Prefix | Occupied sums | Occupied differences | Next legal columns |
| --- | --- | --- | --- |
| Empty | None | None | 0, 1, 2, 3 |
| 0 | 0 | 0 | 2, 3 |
| 0, 2 | 0, 3 | 0, -1 | None |
| 0, 3 | 0, 4 | 0, -2 | 1 |
| 0, 3, 1 | 0, 4, 3 | 0, -2, 1 | None |
| 1 | 1 | -1 | 3 |
| 1, 3 | 1, 4 | -1, -2 | 0 |
| 1, 3, 0 | 1, 4, 2 | -1, -2, 2 | 2 |
| 1, 3, 0, 2 | 1, 4, 2, 5 | -1, -2, 2, 1 | Complete |

At `[0, 2]`, only columns 1 and 3 are unused. Row 2 with column 1 gives `2 + 1 = 3`, already occupied. Column 3 gives `2 - 3 = -1`, also occupied. Undo column 2 and try column 3 in row 1.

Reflecting the first two starting branches across the vertical center gives the other two. The mirror of `[1, 3, 0, 2]` is `[2, 0, 3, 1]`. The total is `0 + 1 + 1 + 0 = 2`.

> [!TIP]
> Draw each queen by its column number first. You only need to construct a board of characters if the problem asks you to display it.

## Code

Brute force tries all `n^n` row assignments and checks up to `n(n - 1)/2` pairs per assignment. This gives an O(n² × n^n) time upper bound and O(n) working space. The optimized version tests each proposed square in constant time. Use small positive n with a count that fits a Java long. The drivers use four so both methods finish quickly.

### Python

```python
def brute(n):
    a = [0] * n

    def visit(r):
        if r == n:
            for i in range(n):
                for j in range(i):
                    if a[i] == a[j] or abs(a[i] - a[j]) == i - j:
                        return 0
            return 1
        total = 0
        for c in range(n):
            a[r] = c
            total += visit(r + 1)
        return total

    return visit(0)


def queens(n):
    col = [False] * n
    sums = [False] * (2 * n - 1)
    diff = [False] * (2 * n - 1)

    def visit(r):
        if r == n:
            return 1
        total = 0
        for c in range(n):
            s, d = r + c, r - c + n - 1
            if col[c] or sums[s] or diff[d]:
                continue
            col[c] = sums[s] = diff[d] = True
            total += visit(r + 1)
            col[c] = sums[s] = diff[d] = False
        return total

    return visit(0)


if __name__ == "__main__":
    print(brute(4))   # 2
    print(queens(4))  # 2
```

### Java

```java
public class Main {
    static long brute(int[] a, int r) {
        if (r == a.length) {
            for (int i = 0; i < r; i++)
                for (int j = 0; j < i; j++)
                    if (a[i] == a[j] || Math.abs(a[i] - a[j]) == i - j)
                        return 0;
            return 1;
        }
        long total = 0;
        for (int c = 0; c < a.length; c++) {
            a[r] = c;
            total += brute(a, r + 1);
        }
        return total;
    }

    static long visit(int r, boolean[] col, boolean[] sums, boolean[] diff) {
        int n = col.length;
        if (r == n) return 1;
        long total = 0;
        for (int c = 0; c < n; c++) {
            int s = r + c, d = r - c + n - 1;
            if (col[c] || sums[s] || diff[d]) continue;
            col[c] = sums[s] = diff[d] = true;
            total += visit(r + 1, col, sums, diff);
            col[c] = sums[s] = diff[d] = false;
        }
        return total;
    }

    public static void main(String[] args) {
        int n = 4;
        System.out.println(brute(new int[n], 0)); // 2
        System.out.println(visit(0, new boolean[n],
            new boolean[2*n-1], new boolean[2*n-1])); // 2
    }
}
```

The arrays are shared by all active calls. The variable holding the subtotal belongs to each individual call. At a dead end the loop adds nothing, naturally returning zero.

## Complexity

| Counting method | Worst-case time upper bound | Extra space |
| --- | --- | --- |
| Check complete assignments | O(n² × n^n) | O(n) |
| Prune with line flags | O(n × n!) | O(n) |

Here `n!` means the product of positive integers through n. With distinct columns, there are at most `n! / (n - r)!` prefixes of length r. Summing across depths gives less than `3 × n!` because `1 + 1 + 1/2! + 1/3! + ...` is less than three. To see this, bound the terms starting at one half by `1/2 + 1/4 + 1/8 + ... = 1`. After the first of these terms, factorial denominators grow faster than doubling. Each unfinished prefix scans n columns, including occupied ones. This explains the extra factor n in the conservative bound. The arrays hold `n + 2(2n - 1) = 5n - 2` flags and at most n plus one calls are active.

## Common mistakes

- Using the raw difference as an index can access the wrong flag or throw an exception. Shift by n minus one.
- Sharing one diagonal array merges unrelated lines with equal numbers. Use separate arrays.
- Returning after the first success misses other boards. Accumulate every child's count.
- Forgetting to clear a flag blocks legal siblings. Pair each placement with its exact undo.
- Counting only complete boards as running time overlooks failed partial boards. Include every visited prefix.

## Go deeper

### Symmetry and packed state

Vertical reflection maps every column c to `n - 1 - c` and preserves all conflicts. Search first-row columns strictly left of center and double the subtotal. For odd n, search the center column separately and add its result once. Reflection maps that center branch back into itself. Dividing the final count by eight to remove rotations and reflections is unsafe because some boards are unchanged by a nonidentity transformation.

For a board that fits in a machine word, store one bit per column. Mark columns attacked in the current row by vertical, leftward, and rightward attacks. Combine those masks with bitwise OR, complement the result, then mask off positions outside the board. A selected bit joins each attack mask. Shift the diagonal masks in opposite directions for the next row. Passing these integers by value makes undo automatic. This reduces wasted candidate checks while preserving the same search choices.

### Variations

- **Return boards** by recording a column per row and copying each completed arrangement.
- **Blocked squares** add a per-row mask of unavailable positions.
- **Sudoku** tracks used digits by row, column, and box.
- **Word search** marks cells on the current path and clears them when returning.

## Interview questions

**Q: Why does one row per call work?**

Any valid placement must occupy every row exactly once.

**Q: Why are there two diagonal arrays of length 2n minus one?**

Each identifier covers that many distinct integers when both endpoints are included.

**Q: What does a completed board contribute?**

One. Its parent adds that contribution to those from other legal choices.

**Q: Can two earlier queens require the same flag?**

No. Such a placement would have failed the conflict test before entering the next row.

**Q: Why can a cache keyed only by row give wrong counts?**

Different prefixes at the same depth can leave different columns and diagonals available.

**Q: How can you distribute this search?**

Assign disjoint legal prefixes to workers with private state and add their counts. Smaller tasks help when branch sizes differ.

## Practice

- [Recursion](/dsa/recursion-backtracking/basics) explains how each caller remembers its subtotal.
- [Bit manipulation](/dsa/bit-manipulation/basics) develops the operations used for packed flags.
- [Practice debugging](/debug) by tracing the failed prefix with columns zero and two.

## Key takeaways

- One row per call handles the row restriction automatically.
- Equal sums or differences identify diagonal conflicts.
- Undo every successful placement before testing the next column.
- Bound work using visited prefixes and candidate checks.
