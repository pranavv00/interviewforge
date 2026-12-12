---
title: "String Hashing"
description: "Convert strings into polynomial rolling hashes to compare substrings in O(1) and power Rabin-Karp and duplicate-substring search."
difficulty: advanced
---

**String hashing** maps a sequence of characters to a compact integer **fingerprint** so two substrings can be checked for potential equality in `O(1)` instead of `O(L)` character-by-character comparison. Paired with a **rolling hash**—updating the fingerprint in `O(1)` as a sliding window moves—it unlocks sub-quadratic solutions for multi-pattern search and longest duplicate substrings.

## In plain English

Imagine comparing two thick books to see whether a 500-word paragraph inside Book A matches a 500-word paragraph inside Book B. Reading both paragraphs side by side word for word every time takes forever.

Instead, assign every word a number and roll a mathematical checksum over each 500-word window. Whenever one word rolls out the left edge and a new word rolls in on the right, you subtract the old word's contribution and mix in the new one in a single calculation. If two paragraphs produce different fingerprints, they are **definitely** different; only when fingerprints match do you inspect the actual words to rule out a rare coincidence.

## How it works

The workhorse of interview string hashing is the **Polynomial Rolling Hash**, treating string `S` of length `L` as a base-`B` number taken modulo a large prime `M`:

```text
H(S) = (S[0]*B^(L-1) + S[1]*B^(L-2) + ... + S[L-1]*B^0) mod M
```

Look at why forward powers (`B^(L-1)` on `S[0]`) make sliding a fixed-length window `[i - L + 1 .. i]` take just `O(1)` arithmetic:

```text
Window "b a n":   h = (b*B^2 + a*B + n) mod M
Slide -> "a n a":
  1. Remove 'b': h = (h - b * B^2) mod M  -> (a*B + n) mod M
  2. Shift:      h = (h * B) mod M        -> (a*B^2 + n*B) mod M
  3. Add 'a':    h = (h + a) mod M        -> (a*B^2 + n*B + a) mod M
```

Precomputing `power = B^(L - 1) mod M` once per window size turns every slide into three constant-time operations regardless of how huge `L` is (`L = 100,000` takes the same `O(1)` slide as `L = 3`).

Because infinitely many strings map into a finite set `0 .. M - 1`, two different strings can occasionally share a hash (**hash collision**). There are two common approaches.
1. **Verify exact equality** (`s[prev:prev+L] == s[start:start+L]`) when a hash hits in a map of start indices. This guarantees correctness.
2. Use **Double Hashing** (two independent `(B1, M1)` and `(B2, M2)` pairs) if a small risk of error is acceptable. Two hashes can still collide.

> [!WARNING]
> In Java and C++, subtracting `(outgoing * power) % MOD` from `h` can produce a negative number! Always normalize negative remainders with `((h - term) % MOD + MOD) % MOD` so matching strings never get different negative vs. positive hashes.

### How to spot it

Reach for rolling string hashing when a prompt combines these clues:

- **"Longest duplicate substring" or "longest common substring across strings"**: Binary search on candidate length `L` (`O(log n)`), using `O(n)` rolling hash updates per length plus verification work.
- **"Find repeated DNA / k-length substrings"**: Slide a fixed `k`-window computing rolling hashes into a `set` (`O(n)` instead of `O(n * k)` substring slicing).
- **"Search for any of `K` equal-length patterns in text"**: Pre-hash all `K` patterns into a set, then roll one hash across the text (`Rabin-Karp`, expected `O(n + K * m)` plus exact checks).
- **"Check many arbitrary substring equality or palindrome queries `[l1..r1] == [l2..r2]`"**: Precompute prefix hashes and `B^k` powers once (`O(n)`) to answer any substring hash in `O(1)`.

## Worked example

Consider **Longest Duplicate Substring**: given a string `s`, return the longest contiguous substring that occurs at least twice in `s` (overlapping occurrences allowed), or `""` if all substrings of length `>= 1` are unique.

Notice **monotonicity** on substring length `L`: if a duplicate substring of length `4` exists (say `"anan"`), then its prefix of length `3` (`"ana"`) also appears twice. So we can binary search `L` in `[1 .. n - 1]`, using `O(n)` hash updates per length plus the cost of checking matches.

Let's trace `s = "banana"` (`n = 6`), using small readable numbers first in concept (`B = 131, M = 10^9 + 7`):

| Binary Search Step | Range `[low, high]` | Mid `L` | Substrings of length `L` hashed | Duplicate found? | Update |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `[1, 5]` | `3` | `"ban"` (`0`), `"ana"` (`1`), `"nan"` (`2`), `"ana"` (`3`) | Yes! Hash of `"ana"` hits `1`, verified equal | `best = (3, 3)`, `low = 4` |
| 2 | `[4, 5]` | `4` | `"bana"` (`0`), `"anan"` (`1`), `"nana"` (`2`) | No | `high = 3` |
| Done | `low = 4 > high = 3` | — | Return `s[3 : 3 + 3]` | — | `"ana"` |

Only two lengths (`L = 3` and `L = 4`) were checked instead of testing all `n(n + 1) / 2` non-empty substring occurrences.

## Code

The examples use ASCII. Python indexes Unicode code points, while the Java implementation compares UTF-16 code units and can split surrogate pairs. For code-point matching in Java, convert to `s.codePoints().toArray()` and use those indices throughout.

### Brute force (`O(n^3)` time with average-case set operations, `O(n^3)` space)

Generate substrings longer than the best duplicate found so far and store distinct slices in a set.

```python
def longest_dup_substring_brute(s: str) -> str:
    seen: set[str] = set()
    best = ""
    n = len(s)

    for i in range(n):
        for j in range(i + len(best) + 1, n + 1):
            sub = s[i:j]
            if sub in seen:
                best = sub
            else:
                seen.add(sub)
    return best


if __name__ == "__main__":
    print(repr(longest_dup_substring_brute("banana")))  # 'ana'
    print(repr(longest_dup_substring_brute("abcd")))    # ''
```

### Binary search and rolling hash (`O(n log n)` with few collisions, `O(n)` space)

Binary search over length `L`. Inside `find_dup(L)`, compute the rolling hash in `O(n)`, store `{hash: [start_indices]}`, and verify exact character equality on any hash match so false collisions are impossible.

```python
def find_duplicate_of_len(s: str, length: int) -> int:
    base = 131
    mod = 1_000_000_007
    power = pow(base, length - 1, mod)

    h = 0
    for i in range(length):
        h = (h * base + ord(s[i])) % mod

    seen: dict[int, list[int]] = {h: [0]}

    for i in range(length, len(s)):
        h = (h - ord(s[i - length]) * power) % mod
        h = (h * base + ord(s[i])) % mod
        start = i - length + 1

        if h in seen:
            candidate = s[start : start + length]
            for prev in seen[h]:
                if s[prev : prev + length] == candidate:
                    return start
            seen[h].append(start)
        else:
            seen[h] = [start]

    return -1


def longest_dup_substring(s: str) -> str:
    n = len(s)
    if n < 2:
        return ""

    low, high = 1, n - 1
    best_start, best_len = 0, 0

    while low <= high:
        mid = low + (high - low) // 2
        idx = find_duplicate_of_len(s, mid)
        if idx != -1:
            best_start = idx
            best_len = mid
            low = mid + 1
        else:
            high = mid - 1

    return s[best_start : best_start + best_len]


if __name__ == "__main__":
    print(repr(longest_dup_substring("banana")))  # 'ana'
    print(repr(longest_dup_substring("abcd")))    # ''
    print(repr(longest_dup_substring("aaaaa")))   # 'aaaa'
```

```java
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class Main {
    private static final long BASE = 131L;
    private static final long MOD = 1_000_000_007L;

    private static int findDuplicateOfLen(String s, int length) {
        long power = 1;
        for (int i = 0; i < length - 1; i++) {
            power = (power * BASE) % MOD;
        }

        long h = 0;
        for (int i = 0; i < length; i++) {
            h = (h * BASE + s.charAt(i)) % MOD;
        }

        Map<Long, List<Integer>> seen = new HashMap<>();
        seen.computeIfAbsent(h, k -> new ArrayList<>()).add(0);

        for (int i = length; i < s.length(); i++) {
            long outgoing = (s.charAt(i - length) * power) % MOD;
            h = (h - outgoing + MOD) % MOD;
            h = (h * BASE + s.charAt(i)) % MOD;

            int start = i - length + 1;
            List<Integer> matches = seen.get(h);
            if (matches != null) {
                for (int prev : matches) {
                    if (s.regionMatches(prev, s, start, length)) {
                        return start;
                    }
                }
                matches.add(start);
            } else {
                List<Integer> list = new ArrayList<>();
                list.add(start);
                seen.put(h, list);
            }
        }
        return -1;
    }

    public static String longestDupSubstring(String s) {
        int n = s.length();
        if (n < 2) {
            return "";
        }

        int low = 1;
        int high = n - 1;
        int bestStart = 0;
        int bestLen = 0;

        while (low <= high) {
            int mid = low + (high - low) / 2;
            int idx = findDuplicateOfLen(s, mid);
            if (idx != -1) {
                bestStart = idx;
                bestLen = mid;
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return s.substring(bestStart, bestStart + bestLen);
    }

    public static void main(String[] args) {
        System.out.println("'" + longestDupSubstring("banana") + "'"); // 'ana'
        System.out.println("'" + longestDupSubstring("abcd") + "'");   // ''
        System.out.println("'" + longestDupSubstring("aaaaa") + "'");  // 'aaaa'
    }
}
```

In Java, `s.regionMatches(prev, s, start, length)` compares the two slices directly without allocating intermediate `String` copies, and `long` keeps `MOD * BASE` (`~1.31 * 10^11`) well below `Long.MAX_VALUE` (`~9.22 * 10^18`).

### Variations

- **Rabin-Karp Pattern Search**: Compute the hash of pattern `P` (length `m`), slide a rolling hash across text `T`, and verify character equality only on hash hits (`O(n + m)` for the hash scan plus up to `O(m)` per verification).
- **Repeated DNA Sequences (`L = 10`, 4 letters)**: Encode `'A','C','G','T'` into 2 bits each inside a 20-bit integer mask (`mask = ((mask << 2) | code) & ((1 << 20) - 1)`) for collision-free `O(1)` bitmask rolling!
- **Distinct Substrings Count**: A suffix automaton counts distinct substrings in deterministic `O(n)` time for a fixed alphabet. Counting distinct hashes alone can undercount.
- **2D Grid / Submatrix Pattern Matching**: Compute column-wise hashes first, then run a second rolling hash horizontally across rows (2D Rabin-Karp).

## Complexity

| Approach | Time Complexity | Space Complexity | Why |
| :--- | :--- | :--- | :--- |
| Brute force (store slices) | `O(n^3)` with average-case set operations | `O(n^3)` | Up to `O(n^2)` distinct strings, each holding up to `n` characters |
| Binary search + rolling hash | `O(n log n)` with few collisions | `O(n)` | Each length takes `O(n)` hash updates plus exact comparisons |

These bounds assume average-case dictionary operations. With only a constant number of candidate comparisons per length, verification adds at most `O(n)` per pass. A single bucket can require `O(n²)` comparisons of up to `L` characters each, giving a conservative `O(n³ log n)` upper bound overall. The fixed base and modulus give no distribution-independent performance guarantee.

## Common mistakes

- **Skipping exact collision verification (or double hashing) with a 32-bit prime:** Even one false positive can send the binary search in the wrong direction. Verify every candidate in a matching bucket until you find an exact match.
- **Mapping `'a' -> 0` instead of `'a' -> 1`:** If `'a'` equals `0`, then `"a"`, `"aa"`, and `"aaa"` all hash to `0`, and `"ab"` hashes identically to `"b"`! Use nonzero codes or include the length in the key for mixed-length comparisons.
- **Integer overflow in Java/C++ before taking `% MOD`:** Widen before multiplication. For these constants use Java `long` or C++ `int64_t`. Signed overflow wraps in Java and is undefined in C++.
- **Negative modulo after subtraction in Java/C++:** Writing `(h - outgoing) % MOD` leaves a negative hash whenever `h < outgoing`; add `+ MOD` before `% MOD`.
- **Choosing a base too small for the character codes:** If `BASE = 10` on ASCII letters `1..26`, different characters carry over into neighboring digits and cause artificial collisions. To avoid carries, use codes in `0..BASE-1`, for example base `131` for ASCII or `31` for letters mapped to `1..26`. Primality of the base is optional.

## Go deeper

Rolling hashes bridge string algorithms, randomized data structures, and systems engineering:

- **Birthday Paradox math & Double Hashing:** Under an independent uniform model, `k` distinct inputs give `λ = k(k - 1) / (2M)` expected colliding pairs. The probability of at least one collision is about `1 - exp(-λ)`. With `k = 50,000` and `M ≈ 10^9`, `λ ≈ 1.25` and the probability is about 71%. Two independent uniform hashes with about `10^9` values each give `λ ≈ 5 × 10^-9` for `10^5` inputs. Fixed polynomial hashes need not follow this model.
- **`O(1)` arbitrary substring hashing via prefix hashes:** Instead of re-rolling for a fixed length `L`, precompute one array `P[i + 1] = (P[i] * BASE + s[i]) % MOD` and powers `POW[i] = BASE^i % MOD` in `O(n)`. Then the hash of **any** substring `s[l..r]` (inclusive) is computed in `O(1)`:
  `hash(l, r) = (P[r + 1] - P[l] * POW[r - l + 1] % MOD + MOD) % MOD`.
  Binary search on these hashes estimates the Longest Common Prefix in `O(log n)`. Collisions can overstate it.
- **Content-defined chunking.** Some backup systems split data when a rolling fingerprint matches a bit pattern. Boundaries can realign after an insertion, allowing unchanged chunks to be reused.
- **Deterministic alternatives.** A suffix array built by prefix doubling with radix sorting takes `O(n log n)` time. Kasai’s algorithm then finds the longest common prefix of adjacent suffixes in `O(n)` time. A suffix automaton with a fixed alphabet and occurrence counts also solves the problem in linear time.

## Interview questions

**Q:** When is a zero character code problematic?
**A:** Leading zeros vanish. For example, if `a` maps to zero, `"a"` and `"aa"` share a hash, as do `"aab"` and `"b"`. Comparing equal lengths avoids this specific ambiguity.

**Q:** How risky is trusting a single hash for `10^5` distinct substrings?
**A:** With independent uniform hashes and `M ≈ 10^9`, the expected number of colliding pairs is about `5`, giving probability `1 - exp(-5) ≈ 99.3%` of at least one collision. Verify matches for an exact answer.

**Q:** What happens in worst-case time complexity if an adversary forces every substring in `Longest Duplicate Substring` to hash to the same bucket?
**A:** For `w = n - L + 1` windows, up to `w(w - 1)/2` pairs may be checked. Each check costs up to `O(L)`, giving `O(w²L)` time for that length. Randomization can reduce the risk without eliminating it.

**Q:** How do you compute the hash of an arbitrary substring `s[l..r]` in `O(1)` after `O(n)` preprocessing?
**A:** Maintain a prefix hash array `P` where `P[k]` hashes `s[0..k-1]` and a power array `POW[k] = BASE^k % MOD`. Subtract the shifted prefix: `(P[r + 1] - P[l] * POW[r - l + 1]) % MOD`.

**Q:** How are rolling hashes used outside coding interviews, such as in file synchronization tools?
**A:** Tools like `rsync` and deduplicating backup systems slide a cheap rolling checksum (Rabin fingerprint / Adler-style window) across files to locate matching byte chunks across a network without sending full files or missing shifted blocks after edits.

## Practice

- [Pattern Matching](/dsa/strings/pattern-matching) — compare Rabin-Karp hashing against deterministic KMP.
- [Binary Search](/dsa/searching/binary-search) — practice the binary-search-on-answer framework used above.
- [HashMaps & Dictionaries](/dsa/hashing/hashmap) — review collision handling and hashing fundamentals.
- [Arena](/arena) — test string-hashing and sliding-window intuition against the clock.

## Key takeaways

- Polynomial rolling hash updates a sliding window hash in `O(1)` by subtracting `outgoing * BASE^(L-1)`, multiplying by `BASE`, and adding `incoming`.
- Double hashing reduces collision risk. Exact checks guarantee correctness.
- Compare lengths as well as hashes when zero is a valid character code.
- After preprocessing, compare fingerprints in `O(1)`. Binary search for a longest duplicate takes `O(n log n)` time when collisions are rare.
