---
title: "Palindrome Mastery"
description: "Check symmetry with O(1)-space two pointers and find palindromic substrings in O(n^2) using expand-around-center."
difficulty: intermediate
---

A **palindrome** is a sequence that reads identically forward and backward, such as `"racecar"`, `"abba"`, or `"a"`. Palindrome prompts are interview staples because they bridge two-pointer symmetry checks, center expansion (`O(n^2)`), dynamic programming, and linear-time string theory.

## In plain English

Think of a palindrome like a balanced suspension bridge mirrored around its center tower. If you start at the tower and step one cable left and one cable right at the exact same pace, every matching pair must look identical—or you can start at both outer ends of the bridge and walk inward toward the middle comparing pairs as you go.

Notice that a bridge can have either one single **center tower** (`"racecar"`, odd length around `'e'`) or a **gap between two matching middle cables** (`"abba"`, even length between `'b'` and `'b'`). Checking both types of centers catches every palindrome without missing even lengths.

## How it works

Two distinct patterns solve almost every palindrome problem:

1. **Verify if a string is a palindrome (`O(n)` time, `O(1)` space):** Place `left = 0` and `right = n - 1`, stepping inward while `left < right` and `s[left] == s[right]`.
2. **Find or count palindromic substrings (`O(n^2)` time, `O(1)` space):** Rather than testing every `(i, j)` pair from outside in (`O(n^3)`), pick each possible **center** and expand `left--`, `right++` outward while `s[left] == s[right]`.

For a non-empty string of length `n`, there are exactly `2n - 1` centers:
- `n` single-character centers `(i, i)` for **odd-length** palindromes (`"b"`, `"aba"`, `"bab"`).
- `n - 1` gap centers `(i, i + 1)` for **even-length** palindromes (`"bb"`, `"abba"`).

```text
s = "babad"             Center (1, 1) -> 'a'       Center (2, 3)
     01234                <- a ->                  'b' != 'a' -> stop
                         b == b -> "bab" (len 3)
                         out of bounds -> stop
```

Why does **Expand Around Center** beat the classic `O(n^2)` dynamic programming table `dp[i][j]`? Both take `O(n^2)` worst-case time, yet center expansion uses **`O(1)` extra space** instead of allocating an `n x n` matrix—and exits early on non-matching characters, running near `O(n)` on typical non-repetitive text.

> [!TIP]
> When validating a single string with punctuation or mixed case (like `"A man, a plan, a canal: Panama"`), skip non-alphanumeric characters and compare letters case-insensitively on the fly inside the two-pointer loop instead of building a regex-filtered copy—keeping space `O(1)`.

### How to spot it

Look for these cues in palindrome questions:

- **"Check if valid palindrome" (optionally skipping punctuation or deleting at most 1 char)**: Opposite-direction [Two Pointers](/dsa/arrays/two-pointer); on mismatch in *Valid Palindrome II*, branch on skipping `left` OR skipping `right`.
- **"Longest palindromic substring" or "count all palindromic substrings"**: Expand Around Center across `(i, i)` and `(i, i + 1)`.
- **"Minimum insertions/deletions for palindromic subsequence"**: Sequence gaps break contiguous expansion -> 2D Dynamic Programming (`dp[i][j]`, or LCS of `s` and `reverse(s)`).
- **"Split string into all palindromic partitions"**: Precompute palindromic bounds + [Backtracking](/dsa/recursion-backtracking/subsets-permutations).

## Worked example

Consider **Longest Palindromic Substring**: given a string `s`, return the longest contiguous substring of `s` that is a palindrome.

Let's trace Expand Around Center on `s = "babad"` (length `5`, indices `0..4`). Whenever a strictly longer palindrome is found, we record its `[best_start, best_len]` bounds instead of slicing on every step:

| Index `i` | Odd center `(i, i)` expansion | Even center `(i, i+1)` expansion | Best range `[start..end]` after `i` | Best substring |
| :--- | :--- | :--- | :--- | :--- |
| `0` (`'b'`) | `(0, 0)` -> len `1` (`"b"`) | `(0, 1)`: `'b' != 'a'` -> len `0` | `[0..0]` (len `1`) | `"b"` |
| `1` (`'a'`) | `(1, 1)` -> `(0, 2)` `'b'=='b'` -> len `3` | `(1, 2)`: `'a' != 'b'` -> len `0` | `[0..2]` (len `3`) | `"bab"` |
| `2` (`'b'`) | `(2, 2)` -> `(1, 3)` `'a'=='a'` -> len `3` | `(2, 3)`: `'b' != 'a'` -> len `0` | `[0..2]` (len `3`, tie keeps `"bab"`) | `"bab"` |
| `3` (`'a'`) | `(3, 3)` -> `(2, 4)` `'b' != 'd'` -> len `1` | `(3, 4)`: `'a' != 'd'` -> len `0` | `[0..2]` (len `3`) | `"bab"` |
| `4` (`'d'`) | `(4, 4)` -> len `1` | `(4, 5)` out of bounds -> len `0` | `[0..2]` (len `3`) | `"bab"` |

Only one final slice `s[0:3]` (`"bab"`) is ever allocated.

## Code

The examples use English letters. Python compares Unicode code points. Java’s `charAt` compares UTF-16 units, so this version assumes one unit per character. For supplementary characters, use `s.codePoints().toArray()` and account for `O(n)` auxiliary space.

### Brute force (`O(n^3)` time, `O(1)` extra space)

Enumerate candidate substrings longer than the current best `[i..j]` (`O(n^2)` pairs) and run an `O(n)` two-pointer palindrome check on each slice without creating substring copies.

```python
def longest_palindrome_brute(s: str) -> str:
    if not s:
        return ""

    def is_pal(left: int, right: int) -> bool:
        while left < right:
            if s[left] != s[right]:
                return False
            left += 1
            right -= 1
        return True

    best_start, best_len = 0, 1
    n = len(s)
    for i in range(n):
        for j in range(i + best_len, n):
            if is_pal(i, j):
                best_start = i
                best_len = j - i + 1

    return s[best_start : best_start + best_len]


if __name__ == "__main__":
    print(longest_palindrome_brute("babad"))  # bab
    print(longest_palindrome_brute("cbbd"))   # bb
```

### Expand around center (`O(n^2)` time, `O(1)` extra space)

Expand outward from all `2n - 1` odd and even centers, tracking only `(best_start, best_len)` and slicing once at return.

```python
def longest_palindrome(s: str) -> str:
    if not s:
        return ""

    def expand(left: int, right: int) -> tuple[int, int]:
        while left >= 0 and right < len(s) and s[left] == s[right]:
            left -= 1
            right += 1
        # After loop exits, valid bounds are [left + 1 .. right - 1]
        return left + 1, right - left - 1

    best_start, best_len = 0, 1
    for i in range(len(s)):
        for start, length in (expand(i, i), expand(i, i + 1)):
            if length > best_len:
                best_start, best_len = start, length

    return s[best_start : best_start + best_len]


if __name__ == "__main__":
    print(longest_palindrome("babad"))    # bab
    print(longest_palindrome("cbbd"))     # bb
    print(longest_palindrome("racecar"))  # racecar
    print(longest_palindrome("a"))        # a
```

```java
public class Main {
    private static int expandLength(String s, int left, int right) {
        while (left >= 0 && right < s.length() && s.charAt(left) == s.charAt(right)) {
            left--;
            right++;
        }
        return right - left - 1;
    }

    public static String longestPalindrome(String s) {
        if (s == null || s.isEmpty()) {
            return "";
        }

        int bestStart = 0;
        int bestLen = 1;

        for (int i = 0; i < s.length(); i++) {
            int oddLen = expandLength(s, i, i);
            int evenLen = expandLength(s, i, i + 1);
            int maxLen = Math.max(oddLen, evenLen);

            if (maxLen > bestLen) {
                bestLen = maxLen;
                bestStart = i - (maxLen - 1) / 2;
            }
        }
        return s.substring(bestStart, bestStart + bestLen);
    }

    public static void main(String[] args) {
        System.out.println(longestPalindrome("babad"));   // bab
        System.out.println(longestPalindrome("cbbd"));    // bb
        System.out.println(longestPalindrome("racecar")); // racecar
        System.out.println(longestPalindrome("a"));       // a
    }
}
```

Look closely at the Java offset formula `bestStart = i - (maxLen - 1) / 2`: for odd `len = 3` centered at `i = 1`, `(3 - 1) / 2 = 1`, so `1 - 1 = 0`; for even `len = 2` centered at `(1, 2)` (`i = 1`), `(2 - 1) / 2 = 0`, so `1 - 0 = 1`. Both odd and even lengths compute the exact starting index cleanly!

### Variations

- **Palindromic Substrings Count**: Count one palindrome per successful expansion from each `(i, i)` and `(i, i + 1)` center (`O(n^2)` time, `O(1)` space).
- **Valid Palindrome II (at most one deletion)**: Check inward until `s[left] != s[right]`, then return `is_pal(left + 1, right) or is_pal(left, right - 1)` (`O(n)` time, `O(1)` space).
- **Palindrome Linked List**: Locate the midpoint with [Fast & Slow Pointers](/dsa/linked-list/fast-slow-pointer), reverse the second half in place, and compare node values (`O(n)` time, `O(1)` space).
- **Longest Palindromic Subsequence**: Compute the length of the longest common subsequence between `s` and `reversed(s)` via 2D DP (`O(n^2)` time, `O(n)` rolling space).

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (all pairs + check) | `O(n^3)` | `O(1)` | Checks `O(n^2)` substrings with up to `O(n)` work per substring |
| Expand around center | `O(n^2)` | `O(1)` | Expands at most `ceil(n / 2)` steps around each of `2n - 1` centers using indices only |

Sharing center expansions reuses inner symmetry checks instead of re-verifying every substring from scratch, dropping cubic time to quadratic while keeping extra memory constant.

## Common mistakes

- **Checking only odd-length centers `(i, i)`:** Misses even palindromes like `"bb"` or `"abba"`, failing inputs such as `"cbbd"`. Always test both `(i, i)` and `(i, i + 1)`.
- **Off-by-one bounds after the expansion `while` loop exits:** When `while left >= 0 and right < n and s[left] == s[right]` terminates, `left` and `right` have stepped one position *past* the valid palindrome, so the true valid substring is `[left + 1 .. right - 1]` of length `right - left - 1` (not `right - left + 1`).
- **Allocating substring slices inside inner loops:** Calling `s[left + 1 : right]` on every match wastes `O(n)` time and memory repeatedly; track integer bounds `(best_start, best_len)` and slice only once at the end.
- **Forgetting empty string `""` or single-character `"a"`:** Return `""` immediately on empty input. Java’s `substring(0, 1)` would throw, though Python’s `s[:1]` safely returns `""`.
- **Confusing palindrome *substring* with palindrome *subsequence*:** A substring must be contiguous (`"babad"` -> `"bab"`), whereas a subsequence can skip characters (`"bbbab"` -> `"bbbb"`).

## Go deeper

When `n` reaches `10^5` or `10^6` (where `O(n^2)` expand-around-center times out on `"aaaa...aaaa"`), two advanced tools drop palindrome search to linear or near-linear time:

- **Manacher's Algorithm (`O(n)` worst-case time, `O(n)` space):**
  1. Use separators and two distinct outer sentinels absent from the input (`"abba"` -> `"^#a#b#b#a#$"`) so every palindrome—odd or even—becomes odd-length around a single center, eliminating boundary checks.
  2. Maintain the rightmost palindrome reached so far `[C - P[C], C + P[C]]` with center `C` and right edge `R = C + P[C]`.
  3. For any `i < R`, its mirror image across `C` is `mirror = 2 * C - i`. By symmetry, `P[i]` can immediately initialize to `min(R - i, P[mirror])` instead of `0`!
  4. Try extending the initial radius while the next characters match. Update `C` and `R` if `i + P[i] > R`. Each successful extension reaches beyond the old right edge, and there is at most one failed comparison per center.
- **String Hashing + Binary Search (`O(n log n)`):** Precompute forward and reverse [String Hashing](/dsa/strings/hashing) prefix arrays in `O(n)` to compare a substring with its reverse in `O(1)`. This is probabilistic because hashes can collide. Because palindrome lengths split into odd and even monotonic families (if a palindrome of length `L` exists, one of length `L - 2` exists inside it), binary searching odd and even lengths separately finds the longest palindromic substring in `O(n log n)`.
- **Palindromic Tree (Eertree):** With a fixed alphabet, it stores all distinct palindromes in `O(n)` time and space. Edges extend a palindrome by the same character at both ends. Suffix links point to shorter palindromic suffixes.

## Interview questions

**Q:** Why does Expand Around Center beat 2D Dynamic Programming (`dp[i][j]`) in practice even though both are `O(n^2)`?
**A:** Both have `O(n^2)` worst-case time (e.g., all identical characters), yet DP allocates an `O(n^2)` boolean matrix in the full-table version (`5,000² = 25,000,000` cells for `n = 5,000`), whereas center expansion uses `O(1)` memory, stays cache-local, and exits immediately on mismatched neighbors on typical strings.

**Q:** Why are there `2n - 1` centers instead of `n` in a string of length `n`?
**A:** Odd-length palindromes center on one of the `n` characters (`(i, i)`), while even-length palindromes center on one of the `n - 1` gaps between adjacent characters (`(i, i + 1)`), giving `n + (n - 1) = 2n - 1` centers.

**Q:** Why can't you run a single standard binary search directly over lengths `1..n` for Longest Palindromic Substring?
**A:** Feasibility is not globally monotonic across parity: `"abba"` has a palindrome of length `4` and length `2` (`"bb"`), yet *no* palindrome of length `3`! You must binary-search odd lengths and even lengths independently because removing one char from each end preserves parity (`L -> L - 2`).

**Q:** How does Valid Palindrome II handle deleting at most one character in `O(n)` time and `O(1)` space?
**A:** Advance `left` and `right` inward while `s[left] == s[right]`. At the *first* mismatch, you only need to check two remaining options—is `s[left+1..right]` a palindrome or is `s[left..right-1]` a palindrome—each taking a single linear `O(n)` check with no branching afterward.

**Q:** How does Manacher's algorithm guarantee `O(n)` worst-case time even on `"aaaaa..."`?
**A:** By reusing the mirror radius `min(R - i, P[2*C - i])` inside the current rightmost palindrome `[L..R]`, every explicit character comparison that succeeds advances the global boundary `R` by 1. The transformed string has `2n + 3` positions, so the right edge advances only `O(n)` times. Each center also costs at most one failed comparison.

## Practice

- [String Basics](/dsa/strings/basics) — review immutability, slicing costs, and index bounds.
- [Two Pointer Technique](/dsa/arrays/two-pointer) — generalize inward symmetry scanning to array problems.
- [String Hashing](/dsa/strings/hashing) — check arbitrary substrings for palindromic equality in `O(1)`.
- [Pattern Trainer](/patterns) — distinguish center-expansion cues from DP subsequence cues.

## Key takeaways

- Two pointers check palindromic symmetry in `O(n)` time and `O(1)` space by scanning inward from both ends.
- Expand Around Center checks all `2n - 1` odd and even centers, solving Longest Palindromic Substring in `O(n^2)` time and `O(1)` space.
- Track `(best_start, best_len)` integer indices during expansion and allocate the substring slice only once at the end.
- Manacher's algorithm removes redundant work via mirror symmetry across `[C - P[C], C + P[C]]` to hit `O(n)` worst-case time.
