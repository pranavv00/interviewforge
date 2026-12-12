---
title: "Pattern Matching"
description: "Find all occurrences of a pattern inside text in linear O(n + m) time using KMP's LPS prefix-suffix fallback table."
difficulty: advanced
---

**Pattern matching** searches a larger **text** (`T` of length `n`) for all occurrences of a **pattern** (`P` of length `m`), powering `Ctrl+F`, IDE refactoring, DNA sequence alignment, and network intrusion scanners. While naive sliding checks degrade to `O(n * m)` on repetitive strings, algorithms like **Knuth-Morris-Pratt (KMP)** reuse already-matched prefix information to scan text in strict `O(n + m)` linear time.

## In plain English

Suppose you are scanning a long ledger looking for the code `"ABAB"` and start matching `"A-B-A"`, only to hit an `"X"` where `"B"` was expected. A naive reader throws away everything, backs up to the very next letter after the starting `"A"`, and re-reads characters they already inspected.

Instead, look at what you *just* read: `"ABA"`. Its trailing `"A"` is already the beginning of `"ABAB"`. Rather than backing up in the ledger, you keep your eye right on `"X"` and instantly slide your pattern bookmark back to checking position `1` (`"B"`). KMP precomputes those exact safe fallback positions once before ever scanning the text.

## How it works

Naive search fails slowly on strings like `T = "AAAA...AAAB"` and `P = "AAAAB"`, rechecking up to `m` characters at each alignment (`O(n * m)`). **KMP** guarantees the text pointer `i` **never moves backward** by precomputing an **LPS (Longest Proper Prefix which is also Suffix)** array of length `m` on the pattern `P`:

- `lps[k]` = the length of the longest **proper** prefix of `P[0..k]` (not the whole slice itself) that equals a suffix of `P[0..k]`.

```text
Pattern P:    A   B   A   B
Index k:      0   1   2   3
lps[k]:       0   0   1   2
                      ^   ^
                      |   +-- "AB" borders "ABAB" (len 2)
                      +------ "A" borders "ABA" (len 1)
```

When a mismatch occurs while matching `P[j]` against `T[i]` (meaning `P[0..j-1]` already matched `T` right before `i`):
- For `j > 0`, every character in `P[0..lps[j - 1] - 1]` is guaranteed to equal the last `lps[j - 1]` characters just matched in `T`!
- So instead of resetting `i`, we set `j = lps[j - 1]` (or advance `i++` if `j == 0`).
- Similarly, when a full match occurs (`j == m`), record start index `i - m` and set `j = lps[m - 1]` so **overlapping matches** are found without missing a single start position.

Why is KMP strictly `O(n + m)`? In the search loop, each iteration either increments `i` (at most `n` times) or drops `j` via `lps[j - 1]` (`j` can drop at most as many times as it previously incremented alongside `i`). Thus the `while` loop executes at most `2n` times total.

> [!NOTE]
> **KMP** guarantees `O(n + m)` worst-case time for one pattern. **Rabin-Karp** scans for `k` length-`m` patterns in expected `O(n + km)` time plus match verification. The **Z-algorithm** computes longest common prefix lengths directly via `Z[i]`.

### How to spot it

Look for these cues pointing to KMP or linear pattern matching:

- **"Find first or all occurrences of substring `needle` in `haystack`" with `n, m >= 10^4`**: Naive `O(n * m)` risks quadratic timeout on repetitive strings (`"aaaa...ab"`).
- **"Check if string `B` is a rotation of `A`"** (`A` and `B` up to `10^5` chars): Check `len(A) == len(B)` and search `B` inside `A + A` in `O(n)`.
- **"Shortest palindrome by prepending characters"** or **"Repeated Substring Pattern"**: Compute KMP's `lps` array; for repeated blocks, `n % (n - lps[-1]) == 0` when `lps[-1] > 0`!
- **"Longest prefix that is also a suffix (happy prefix)"**: Return the prefix of length `lps[-1]` for a nonempty input.

## Worked example

Let's trace KMP on `text = "ABAABABAB"` (`n = 9`) and `pattern = "ABAB"` (`m = 4`), whose `lps` table is `[0, 0, 1, 2]`:

| Step | `i` (`text[i]`) | `j` (`pat[j]`) | Match? | Action / Update | Matches found |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `0` (`'A'`) | `0` (`'A'`) | Yes | `i = 1, j = 1` | `[]` |
| 2 | `1` (`'B'`) | `1` (`'B'`) | Yes | `i = 2, j = 2` | `[]` |
| 3 | `2` (`'A'`) | `2` (`'A'`) | Yes | `i = 3, j = 3` | `[]` |
| 4 | `3` (`'A'`) | `3` (`'B'`) | No | Fallback `j = lps[2] = 1` (`i` stays `3`) | `[]` |
| 5 | `3` (`'A'`) | `1` (`'B'`) | No | Fallback `j = lps[0] = 0` (`i` stays `3`) | `[]` |
| 6 | `3` (`'A'`) | `0` (`'A'`) | Yes | `i = 4, j = 1` | `[]` |
| 7 | `4..6` (`"BAB"`) | `1..3` (`"BAB"`) | Yes (3 chars) | `i = 7, j = 4 == m` -> match at `3`; `j = lps[3] = 2` | `[3]` |
| 8 | `7` (`'A'`) | `2` (`'A'`) | Yes | `i = 8, j = 3` | `[3]` |
| 9 | `8` (`'B'`) | `3` (`'B'`) | Yes | `i = 9, j = 4 == m` -> match at `5`; `j = lps[3] = 2` | `[3, 5]` |

Notice step 7–9: after finding the match at index `3` (`text[3..6] = "ABAB"`), setting `j = lps[3] = 2` immediately remembers the trailing `"AB"` and discovers the overlapping match at index `5` (`text[5..8] = "ABAB"`) without re-reading indices `5` or `6`.

## Code

These examples return no matches for an empty pattern. Python reports code-point indices and Java reports UTF-16 offsets. The space bounds exclude the returned list.

### Brute force (`O(n * m)` time, `O(1)` extra space)

Slide `pattern` one start index `i` at a time across `text` and compare up to `m` characters from scratch at every offset.

```python
def search_pattern_brute(text: str, pattern: str) -> list[int]:
    n, m = len(text), len(pattern)
    if m == 0 or m > n:
        return []

    matches: list[int] = []
    for i in range(n - m + 1):
        j = 0
        while j < m and text[i + j] == pattern[j]:
            j += 1
        if j == m:
            matches.append(i)
    return matches


if __name__ == "__main__":
    print(search_pattern_brute("ABAABABAB", "ABAB"))         # [3, 5]
    print(search_pattern_brute("AABAACAADAABAABA", "AABA"))  # [0, 9, 12]
```

### Optimal: KMP (`O(n + m)` time, `O(m)` space)

Precompute `lps` on `pattern` in `O(m)` time using the exact same fallback principle, then stream `text` left-to-right in `O(n)` time.

```python
def build_lps(pattern: str) -> list[int]:
    m = len(pattern)
    lps = [0] * m
    length = 0
    i = 1

    while i < m:
        if pattern[i] == pattern[length]:
            length += 1
            lps[i] = length
            i += 1
        elif length > 0:
            length = lps[length - 1]
        else:
            lps[i] = 0
            i += 1

    return lps


def search_pattern_kmp(text: str, pattern: str) -> list[int]:
    n, m = len(text), len(pattern)
    if m == 0 or m > n:
        return []

    lps = build_lps(pattern)
    matches: list[int] = []
    i = 0
    j = 0

    while i < n:
        if text[i] == pattern[j]:
            i += 1
            j += 1
            if j == m:
                matches.append(i - m)
                j = lps[j - 1]
        elif j > 0:
            j = lps[j - 1]
        else:
            i += 1

    return matches


if __name__ == "__main__":
    print(search_pattern_kmp("ABAABABAB", "ABAB"))         # [3, 5]
    print(search_pattern_kmp("AABAACAADAABAABA", "AABA"))  # [0, 9, 12]
    print(search_pattern_kmp("AAAAA", "AAA"))              # [0, 1, 2]
```

```java
import java.util.ArrayList;
import java.util.List;

public class Main {
    private static int[] buildLps(String pattern) {
        int m = pattern.length();
        int[] lps = new int[m];
        int length = 0;
        int i = 1;

        while (i < m) {
            if (pattern.charAt(i) == pattern.charAt(length)) {
                length++;
                lps[i] = length;
                i++;
            } else if (length > 0) {
                length = lps[length - 1];
            } else {
                lps[i] = 0;
                i++;
            }
        }
        return lps;
    }

    public static List<Integer> searchPatternKmp(String text, String pattern) {
        List<Integer> matches = new ArrayList<>();
        int n = text.length();
        int m = pattern.length();
        if (m == 0 || m > n) {
            return matches;
        }

        int[] lps = buildLps(pattern);
        int i = 0;
        int j = 0;

        while (i < n) {
            if (text.charAt(i) == pattern.charAt(j)) {
                i++;
                j++;
                if (j == m) {
                    matches.add(i - m);
                    j = lps[j - 1];
                }
            } else if (j > 0) {
                j = lps[j - 1];
            } else {
                i++;
            }
        }
        return matches;
    }

    public static void main(String[] args) {
        System.out.println(searchPatternKmp("ABAABABAB", "ABAB"));        // [3, 5]
        System.out.println(searchPatternKmp("AABAACAADAABAABA", "AABA")); // [0, 9, 12]
        System.out.println(searchPatternKmp("AAAAA", "AAA"));             // [0, 1, 2]
    }
}
```

Notice the symmetry between `build_lps` and `search_pattern_kmp`: building `lps` literally runs KMP of `pattern` against itself (starting `i = 1` so only *proper* prefixes match). On mismatch, falling back to `lps[length - 1]` rather than resetting `length = 0` is essential for inputs like `"AABAAAB"` (`lps` must fall back from `"AA"` to `"A"`, not `0`).

### Variations

- **First occurrence (`strStr`)**: Return `i - m` immediately the first time `j == m`, avoiding scanning the rest of `text`.
- **Repeated Substring Pattern**: Check if `s` is composed of copies of a shorter period by checking `lps[-1] > 0 and n % (n - lps[-1]) == 0`.
- **Shortest Palindrome by Prepending Characters**: Compute `lps` on `s + separator + reversed(s)` using a separator absent from `s`. The last entry gives the longest palindromic prefix length in `O(n)` time.
- **Multi-Pattern Search (Aho-Corasick)**: Build a [Trie](/dsa/advanced/trie-prefix-tree) of `k` patterns and add KMP-style failure links across trie nodes to find all occurrences of *all* patterns simultaneously in `O(n + sum(m_i) + matches)`.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (sliding comparison) | `O(n * m)` | `O(1)` extra (plus output) | Every start index may compare up to `m` characters before failing |
| Optimal (KMP) | `O(n + m)` | `O(m)` | Builds `lps` in `O(m)` and advances `i` / drops `j` at most `2n` times total |

Precomputing `lps` guarantees `i` never retreats, converting worst-case `O(n * m)` backtracking into strictly bounded linear streaming.

## Common mistakes

- **Resetting `length = 0` inside `build_lps` on mismatch:** Setting `length = 0` instead of `length = lps[length - 1]` misses shorter border overlaps (for `"AAACAAAA"`, at index `7` `'A'` fails `'C'`, yet `"AAA"` still forms a valid border of length `3` by falling back to `lps[2] = 2` and matching the current `A` again). Always walk backward with `lps[length - 1]`.
- **Advancing `i` on mismatch when `j > 0`:** Incrementing `i++` during fallback skips comparing the current `text[i]` against the shorter prefix `pattern[lps[j - 1]]`. Only increment `i` on match or when `j == 0`.
- **Resetting `j = 0` instead of `j = lps[j - 1]` after finding a full match:** Resetting to `0` skips overlapping occurrences such as `"AAA"` inside `"AAAAA"` (returning `[0]` instead of `[0, 1, 2]`).
- **Forgetting empty `pattern` or `len(pattern) > len(text)`:** Checking `lps[j - 1]` or indexing `pattern[0]` crashes when `pattern == ""`; handle empty `pattern` upfront according to the problem spec (`0` for `strStr`, `[]` for empty search).
- **Assuming `KMP` beats `Boyer-Moore` or `in` in real text editors:** Boyer-Moore and related algorithms can skip alignments on favorable text. KMP scans the full text for all occurrences and guarantees linear worst-case time.

## Go deeper

Understanding KMP as a deterministic automaton opens up multi-pattern and streaming engines used in production systems:

- **KMP as a Deterministic Finite Automaton (DFA) vs. streaming:** Because `i` never backtracks, KMP can scan a **network socket or compressed stream** byte-by-byte using only `O(m)` memory without buffering `T`! Moreover, precomputing next-state transitions `dfa[state][char]` eliminates the `while`/`elif` fallback loop during matching (`O(1)` exact worst-case per byte—zero amortization jitter, vital for real-time packet inspection), at the cost of `O(m * |alphabet|)` space.
- **Z-Algorithm (`O(n + m)`) alternative:** Concatenate `P + "$" + T` (using a separator `$` absent from `P` and `T`) and compute `Z[k]` = length of longest substring starting at `k` that matches a prefix of the combined string, keeping a running right-box `[L, R]` just like Manacher's algorithm. Any `k` after `$` with `Z[k] == m` marks a match. Many engineers find Z-boxes more intuitive than `lps` during interviews.
- **Boyer-Moore & Horspool (used by `grep` and text search):** When the last character in a window is absent from the pattern, the next possible start is beyond that character, allowing a shift of `m`. A mismatch earlier in the window does not necessarily allow that shift.
- **Aho-Corasick for virus scanners and DLP:** Combining a [Trie](/dsa/advanced/trie-prefix-tree) with KMP failure links creates a finite automaton matching thousands of signatures simultaneously in `O(n + matches)` time after preprocessing, assuming constant-time transitions and efficient output links.

## Interview questions

**Q:** Why does KMP guarantee `O(n + m)` worst-case time while naive substring search can take `O(n * m)`?
**A:** Naive search resets the text index back to `start + 1` after a partial match, re-comparing up to `m` characters at every position (such as `"AAAA...B"`). KMP never decrements the text pointer `i`; it uses `lps[j - 1]` to jump `j` directly to the longest prefix that still matches the suffix just seen, bounding total loop iterations to at most `2n`.

**Q:** Explain in plain words what `lps[k]` stores.
**A:** `lps[k]` is the length of the longest **proper** prefix of `pattern[0..k]` (strictly shorter than `k + 1`) that is also a suffix of `pattern[0..k]`.

**Q:** What happens in `search_pattern_kmp` if you forget `j = lps[j - 1]` after finding a match and set `j = 0` instead?
**A:** You miss overlapping pattern occurrences. For example, searching `"ABAB"` in `"ABABAB"` would advance past index `3` with `j = 0` and miss the second match starting at index `2`.

**Q:** When would you choose Rabin-Karp over KMP, and vice versa?
**A:** Choose **KMP** for guaranteed `O(n + m)` worst-case single-pattern matching (no hash collisions, works well on streaming data). Choose **Rabin-Karp** ([String Hashing](/dsa/strings/hashing)) for matching multiple patterns of the same length simultaneously, 2D pattern matching, or finding longest duplicate substrings.

**Q:** How can KMP's `lps` array solve *Repeated Substring Pattern* (checking if `s` is made by repeating a substring `k >= 2` times) in `O(n)` time?
**A:** Build `lps` on `s`. If `L = lps[n - 1] > 0`, the shortest repeating block candidate has length `p = n - L`. The string is a repetition of that block if and only if `n % p == 0`.

## Practice

- [String Hashing](/dsa/strings/hashing) — compare KMP against polynomial rolling hashes and Rabin-Karp.
- [Trie (Prefix Tree)](/dsa/advanced/trie-prefix-tree) — see the prefix structure underlying Aho-Corasick multi-pattern search.
- [String Basics](/dsa/strings/basics) — master string slicing, buffers, and comparison costs.
- [Mock Interview](/mock) — practice explaining KMP invariants clearly under interview pressure.

## Key takeaways

- KMP eliminates text-pointer backtracking by storing longest proper prefix-suffix lengths in `lps` (`O(m)` preprocessing, `O(n)` search).
- `build_lps` uses the same fallback rule (`length = lps[length - 1]`) as the search loop itself—never reset blindly to `0`.
- After a full match (`j == m`), fall back with `j = lps[j - 1]` to catch overlapping matches cleanly.
- Understand how KMP relates to the Z-algorithm, Boyer-Moore (fast average skip), Rabin-Karp (multi-pattern / 2D), and Aho-Corasick (Trie + KMP failure links).
