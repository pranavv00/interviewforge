---
title: "Frequency Counting"
description: "Tally element occurrences in a single pass with hash maps or fixed arrays to compare distributions and spot uniques in O(n)."
difficulty: beginner
---

**Frequency counting** tracks how many times each value appears in an array or string using a hash map (or a fixed-size array when keys fall in a small known range). Replacing repeated scans with one tally pass solves duplicate, anagram, majority, and ordering problems in `O(n)` time.

## In plain English

Suppose someone pours a giant bag of mixed candies onto a table and asks which color appears **only once**. Doing it the hard way means picking up the first candy, scanning the entire pile to count matching colors, setting it aside, and repeating for every single candy.

Instead, you grab a notepad, write each color name as you see it, and add one tally mark `|` per candy as you sweep through the pile **once**. One quick pass down your short notepad immediately reveals every count, mode, and unique color.

## How it works

Frequency counting follows a clean two-step pattern:

1. **Build the tally (`O(n)`):** Sweep the input once, incrementing `counts[x] += 1` in a hash map (or `counts[ord(ch) - ord('a')] += 1` in a fixed 26-slot array for lowercase ASCII).
2. **Query the tally (`O(n)` or `O(k)`):** Either scan the map entries to find top/matching counts, or scan the original input a second time looking up `counts[x]` in `O(1)` when **original order matters**.

```text
Input string:  "s w i s s"
Index:          0 1 2 3 4

Pass 1 (build map):   {'s': 3, 'w': 1, 'i': 1}
Pass 2 (scan string): index 0 ('s') -> count 3 (skip)
                      index 1 ('w') -> count 1 -> return 1!
```

Choosing between a **hash map** and a **fixed-size array** depends on the key domain:

| Key domain | Best container | Lookup time | Space |
| :--- | :--- | :--- | :--- |
| Lowercase `'a'..'z'` or ASCII `0..127` | Fixed array (`int[26]` or `int[128]`) | `O(1)` worst-case (direct index) | `O(1)` (`26` or `128` ints) |
| Arbitrary integers, Unicode, or strings | Hash map (`Counter` / `HashMap`) | `O(1)` average for fixed-cost hashing and equality | `O(k)` (`k <= n` distinct items) |

> [!TIP]
> Notice why two passes over the input beat iterating over the map directly for *"first unique element"*: while Python `dict` preserves insertion order, Java `HashMap` does **not**. Scanning the original array or string on Pass 2 works identically in every language and stays `O(n)`.

### How to spot it

Frequency counting is almost always the core step when a prompt asks:

- **"Check if two strings/arrays are anagrams or permutations"**: Both inputs must produce identical element frequencies.
- **"First non-repeating (unique) character" or "most/k most frequent elements"**: Tally occurrences first, then scan or bucket-sort by frequency.
- **"Majority element" or "find all duplicates / missing numbers"**: Track exact counts per value (or optimize majority to `O(1)` space via Boyer-Moore Voting).
- **"Group strings with identical character counts"**: Convert a 26-element count array into a hashable key for grouping.

## Worked example

Consider **First Unique Character in a String**: given a string `s`, return the index of the first character that appears exactly once, or `-1` if no unique character exists.

Let's trace `s = "swiss"` (using a 26-slot count array for `'a'..'z'`, or equivalently a hash map):

| Pass | Step / Index | Char `ch` | Action | Frequency State / Result |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `0` | `'s'` | Increment `'s'` | `{'s': 1}` |
| 1 | `1` | `'w'` | Increment `'w'` | `{'s': 1, 'w': 1}` |
| 1 | `2` | `'i'` | Increment `'i'` | `{'s': 1, 'w': 1, 'i': 1}` |
| 1 | `3` | `'s'` | Increment `'s'` | `{'s': 2, 'w': 1, 'i': 1}` |
| 1 | `4` | `'s'` | Increment `'s'` | `{'s': 3, 'w': 1, 'i': 1}` |
| 2 | `0` | `'s'` | Check `count['s'] == 3 != 1` | Continue |
| 2 | `1` | `'w'` | Check `count['w'] == 1` | Return `1` |

Notice `'i'` at index `2` also has count `1`, yet Pass 2 stops as soon as it sees `'w'` at index `1` because we want the *first* unique occurrence in `s`.

## Code

### Brute force (`O(n^2)` time, `O(1)` space)

For each index `i`, scan the entire string `j` from `0` to `n - 1` checking whether any other position `j != i` holds the same character.

```python
def first_uniq_char_brute(s: str) -> int:
    n = len(s)
    for i in range(n):
        unique = True
        for j in range(n):
            if i != j and s[i] == s[j]:
                unique = False
                break
        if unique:
            return i
    return -1


if __name__ == "__main__":
    print(first_uniq_char_brute("swiss"))     # 1
    print(first_uniq_char_brute("aabb"))      # -1
```

### Optimal (`O(n)` time, `O(k)` space)

Count Unicode code points in Pass 1, then return the earliest index whose character count equals `1`.

```python
from collections import Counter


def first_uniq_char(s: str) -> int:
    counts = Counter(s)
    for i, ch in enumerate(s):
        if counts[ch] == 1:
            return i
    return -1


if __name__ == "__main__":
    print(first_uniq_char("swiss"))     # 1
    print(first_uniq_char("leetcode"))  # 0
    print(first_uniq_char("aabb"))      # -1
```

```java
import java.util.HashMap;
import java.util.Map;

public class Main {
    public static int firstUniqChar(String s) {
        Map<Integer, Integer> counts = new HashMap<>();
        for (int i = 0; i < s.length();) {
            int ch = s.codePointAt(i);
            i += Character.charCount(ch);
            counts.put(ch, counts.getOrDefault(ch, 0) + 1);
        }

        for (int i = 0, index = 0; i < s.length(); index++) {
            int ch = s.codePointAt(i);
            if (counts.get(ch) == 1) {
                return index;
            }
            i += Character.charCount(ch);
        }
        return -1;
    }

    public static void main(String[] args) {
        System.out.println(firstUniqChar("swiss"));    // 1
        System.out.println(firstUniqChar("leetcode")); // 0
        System.out.println(firstUniqChar("aabb"));     // -1
    }
}
```

Both solutions return a code-point index. Java advances its UTF-16 offset by one or two code units per code point (`k <= min(n, alphabet)`). When an interviewer guarantees lowercase English letters `'a'..'z'`, replacing the map with `int[] counts = new int[26]` (indexing via `ch - 'a'`) avoids boxing `Integer` objects and guarantees `O(1)` space (`26` ints) with zero hash overhead.

### Variations

- **Valid Anagram**: Increment counts for `s`, decrement counts for `t` (early-exiting if lengths differ or any count goes `< 0`).
- **Top K Frequent Elements**: Build `{val: freq}` in `O(n)`, then use bucket sort (arrays indexed by frequency `1..n`) for `O(n)` time or a size-`k` min-heap for `O(n log k)`.
- **Group Anagrams**: For lowercase ASCII, a 26-count signature gives expected `O(N * L)` time for `N` words of maximum length `L`. Sorting each word instead costs `O(N * L log L)`.
- **Ransom Note / Word Construction**: Tally available characters (`magazine`) and decrement as you consume characters for `note`, failing fast if a needed count is `0`.
- **Find All Anagrams in a String**: Combine a fixed-length frequency array with [Sliding Window](/dsa/arrays/sliding-window), tracking a `matches` counter so each slide takes `O(1)` instead of comparing all 26 buckets.

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (nested scan) | `O(n^2)` | `O(1)` | Compares each character against up to all `n` characters |
| Optimal (frequency map) | `O(n)` average | `O(k)` (`O(1)` for fixed `'a'..'z'`) | Two linear passes over `s`; stores at most `k` distinct characters (`k <= n`) |

Separating counting from ordering eliminates repeated re-scans across `s`, cutting time to `O(n)` using space bounded by the alphabet size `k`.

## Common mistakes

- **Iterating over `HashMap` keys expecting insertion order:** In Java `HashMap` or C++ `std::unordered_map`, iteration order is arbitrary—not input order—so looping over map entries can return a *later* unique character instead of the *first* one. Always perform Pass 2 over the original sequence (or store `{char: first_index}` alongside counts).
- **Skipping `getOrDefault` / `defaultdict(int)` initialization:** Accessing `counts[ch] += 1` on a plain Python `dict` raises `KeyError`, and `counts.get(ch) + 1` in Java throws `NullPointerException` on unseen keys. Always use `Counter`, `defaultdict(int)`, or `getOrDefault(ch, 0)`.
- **Assuming `int[26]` works on mixed case or Unicode:** Indexing `ch - 'a'` throws `ArrayIndexOutOfBoundsException` on spaces, digits, uppercase `'A'`, or emoji. Clarify the character set first, and fall back to `HashMap` if inputs go beyond `'a'..'z'`.
- **Comparing two 26-element maps inside every sliding-window step:** Scanning 26 buckets is already `O(1)` per slide. Tracking a `matches` counter avoids a scan that would grow with a variable alphabet.
- **Forgetting early length checks in anagram comparisons:** Checking `len(s) != len(t)` at the top avoids allocating frequency maps completely on mismatched lengths.

## Go deeper

Frequency counting connects directly to `O(1)`-space voting algorithms, streaming approximation sketches, and cache-friendly data structures:

- **Single-pass streaming variant of First Unique Character:** What if `s` is an endless stream where you cannot make a second pass, yet must return the *current* first non-repeating character at any time? Maintain a frequency map `{char: count}`, a queue/DLL of candidate nodes, and `{char: node}` pointers: when count goes `0 -> 1`, append to tail; when count goes `1 -> 2`, unlink that node in `O(1)` from the [Doubly Linked List](/dsa/linked-list/doubly-linked-list). The head of the list is always the earliest unique character in `O(1)` query time!
- **Boyer-Moore Majority Voting (`O(n)` time, `O(1)` space):** To find an element appearing strictly more than `n / 2` times without an `O(n)` frequency map, keep just `(candidate, count)`: when the count is zero, choose the current item as candidate. Then increment for a match or decrement otherwise. Every pair of *distinct* elements cancels out, so any true majority (`> n / 2`) cannot be completely cancelled. Misra-Gries with `k - 1` counters retains all values occurring more than `n / k` times among its candidates. Verify their counts in a second pass.
- **Count-Min Sketch for massive streams:** When tracking exact frequencies across billions of distinct user IDs or IP addresses exceeds RAM, a **Count-Min Sketch** uses `d` independent hash functions into a tiny 2D `d x w` counter matrix, with no undercounts for nonnegative updates and counters that do not overflow. The additive overcount bound holds with high probability for a fixed key, depending on width and depth.
- **Bucket Sort via Frequency (`O(n)` Top-K):** Because any element's frequency lies in `1..n`, creating `n + 1` buckets indexed by frequency avoids `O(n log k)` heap comparisons entirely and yields exact Top-K elements in `O(n)` time after counting (expected linear time overall with a hash map).

## Interview questions

**Q:** When should you choose a fixed `int[26]` array over a `HashMap` for frequency counting?
**A:** Whenever the problem guarantees lowercase English ASCII `'a'..'z'`. Direct array indexing avoids hashing, object boxing (`Character`, `Integer`), and dynamic resizing while keeping extra space strictly `O(1)` (`26` ints).

**Q:** How can you find the first non-repeating character in a single pass over a very large stream where re-reading the input is impossible?
**A:** Combine a frequency map with a doubly linked list of unique characters (plus a `{char: node}` pointer map), or store `{char: first_index}` (marking repeated chars with a sentinel like `-1`) and scan the bounded 26-char map at the end to find the minimum non-negative index.

**Q:** Why can comparing two frequency maps in `isAnagram` still take `O(n)` space in the worst case?
**A:** On lowercase ASCII, the map holds at most 26 entries (`O(1)` space). On unrestricted Unicode strings, every character in a length-`n` input can be distinct, so the map grows up to `O(n)` entries.

**Q:** How does Top K Frequent Elements improve from `O(n log n)` sorting to `O(n)`?
**A:** After building `{val: freq}` in `O(n)`, allocate an array `buckets` of length `n + 1` where `buckets[f]` lists all numbers appearing `f` times, then walk `buckets` backward from `n` down to `1` collecting `k` items in `O(n)` total time.

**Q:** Can Boyer-Moore Majority Voting detect if *no* majority element exists (`> n / 2`)?
**A:** Only if you add a second `O(n)` verification pass counting occurrences of the surviving `candidate`. Without that check, an array like `[1, 2, 3]` finishes with `candidate = 3`, which is not a majority.

## Practice

- [HashMaps & Dictionaries](/dsa/hashing/hashmap) — learn bucket hashing and collision resolution behind maps.
- [String Basics](/dsa/strings/basics) — combine character arrays and ASCII indexing with frequency counts.
- [Sliding Window](/dsa/arrays/sliding-window) — track live substring frequencies dynamically as windows move.
- [Pattern Trainer](/patterns) — spot frequency-map problems immediately from problem cues.

## Key takeaways

- Frequency counting collapses `O(n^2)` count-and-compare loops into `O(n)` by tallying occurrences in a single sweep.
- Prefer a fixed array (`int[26]` or `int[128]`) for bounded ASCII characters and a hash map (`Counter` / `HashMap`) for arbitrary integers or Unicode.
- When output depends on original order (like first unique element), run Pass 2 over the original sequence instead of relying on hash map iteration order.
- Frequency maps compose cleanly with bucket sort (`O(n)` Top-K), sliding windows (anagrams), and prefix sums (exact subarray counts).
