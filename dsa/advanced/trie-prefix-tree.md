---
title: "Trie (Prefix Tree)"
description: "Build a trie for exact words and prefixes, count completions without listing them, and compare compact storage options."
difficulty: advanced
---

A trie, pronounced “try,” stores strings by sharing their beginnings. Interviewers ask about tries because recognizing a complete word, recognizing a prefix, and returning every completion look similar but require different information and different amounts of work.

## In plain English

Type “hel” into a search box. You might expect “hell,” “hello,” and “help” to appear. The search box can know those suggestions exist even if “hel” itself has never been stored as a word.

Imagine a hallway with doors labeled by letters. Open h, then e, then l. Everyone searching for a word beginning with those letters arrives at the same place. There you can open another l or a p. Put a small sign wherever a complete word ends.

The sign for “hell” can hang beside a door marked o. Reaching a word does not mean the hallway ends. This distinction is what makes one structure useful for both dictionary lookup and autocomplete.

## How it works

A **prefix** is an initial sequence of characters. The empty string is a prefix of every word, and any word is a prefix of itself. A **trie** is a rooted tree whose outgoing edges at each node have distinct labels. Here each edge consumes one lowercase English letter. A node represents the entire sequence of labels from the root to that node.

The root represents the empty prefix. A **terminal flag** records whether the sequence ending at a node is a stored word. A **subtree** contains that node and everything reachable farther down. Add a counter at each node equal to the number of distinct stored words in its subtree.

| Question | Walk | Answer at the destination |
| --- | --- | --- |
| Is this exact word stored? | Follow every character | Terminal flag |
| Does any word begin this way? | Follow the prefix | Count greater than zero |
| How many distinct completions exist? | Follow the prefix | Subtree count |
| What are the completions? | Follow the prefix, then explore below it | Collect terminal paths |

A missing edge gives false or zero immediately. For insertion, start at the root and follow each character, creating a child when its edge is absent. Mark the final node terminal. If the word was already present, leave all counts unchanged. Otherwise increment the root and every node along the word's path.

The **invariant** is that a node's count equals the number of distinct stored words with its prefix. Inserting a new word adds exactly one completion to every prefix of that word and none to unrelated prefixes. The root counts every word. This proves that a single walk can answer the counting query.

### How to spot it

- “As each letter is typed” suggests reusing the node reached after the previous character.
- “How many words start with this text?” suggests a counter on each shared path.
- “Find the longest stored prefix of a string” suggests remembering the last terminal node visited.
- “Search many dictionary words in a grid” suggests abandoning a path as soon as it stops matching any prefix.

## Worked example

Insert `hell`, `hello`, `help`, `he`, and `help` again. Use set semantics, meaning duplicate insertions have no effect. The counters track distinct completions including a word equal to the prefix.

| Insert | Newly terminal word | Root | he | hel | hell | help |
| --- | --- | --- | --- | --- | --- | --- |
| Start | None | 0 | Missing | Missing | Missing | Missing |
| hell | hell | 1 | 1 | 1 | 1 | Missing |
| hello | hello | 2 | 2 | 2 | 2 | Missing |
| help | help | 3 | 3 | 3 | 2 | 1 |
| he | he | 4 | 4 | 3 | 2 | 1 |
| help again | None | 4 | 4 | 3 | 2 | 1 |

The completed trie is below. Each letter labels the incoming edge. An asterisk means the path ending there is a word. Parentheses contain counts.

```text
(root 4)
   |
   h (4)
   |
   e* (4)
   |
   l (3)
  / \
 l*  p* (1)
 (2)
 |
 o* (1)
```

To query `hel`, start at the root and take three edges. Its terminal flag is false. Its count is `2 + 1 = 3` because the next l leads to two words and the p leads to one. For `he`, the terminal flag contributes one more, giving `1 + 3 = 4`. For `hero`, the required r edge is absent after e, so you can stop before reading o.

> [!TIP]
> Test with a longer word inserted before its shorter prefix. Inserting `he` creates no new edge here, yet it must create a new word and increase three counts, one each at the root, h, and e.

## Code

Return the number of distinct words beginning with a query prefix. The brute-force dictionary stores unique strings and checks every one for each query. For N distinct words and a prefix of length P, a scan takes O(N(P + 1)) time in the worst case. The trie preprocesses the dictionary and answers repeated queries in O(P + 1) time.

The examples accept only lowercase English letters, including the empty string as a valid sequence. They first check whether the whole word already exists so that the insertion walk can update counts without maintaining a separate path list.

### Python

```python
def brute(dictionary, prefix):
    return sum(word.startswith(prefix) for word in dictionary)


class Trie:
    def __init__(self):
        self.child = [None] * 26
        self.terminal = False
        self.count = 0

    def walk(self, text):
        node = self
        for ch in text:
            node = node.child[ord(ch) - ord('a')]
            if node is None:
                return None
        return node

    def contains(self, word):
        node = self.walk(word)
        return node is not None and node.terminal

    def insert(self, word):
        if self.contains(word):
            return
        node = self
        node.count += 1
        for ch in word:
            i = ord(ch) - ord('a')
            if node.child[i] is None:
                node.child[i] = Trie()
            node = node.child[i]
            node.count += 1
        node.terminal = True

    def completions(self, prefix):
        node = self.walk(prefix)
        return 0 if node is None else node.count


if __name__ == "__main__":
    words = ["hell", "hello", "help", "he", "help"]
    dictionary = set(words)
    trie = Trie()
    for word in words:
        trie.insert(word)
    print(brute(dictionary, "hel"))  # 3
    print(trie.completions("hel"))   # 3
    print(trie.contains("hel"))      # False
```

### Java

```java
import java.util.*;

public class Main {
    static int brute(Set<String> dictionary, String prefix) {
        int count = 0;
        for (String word : dictionary)
            if (word.startsWith(prefix)) count++;
        return count;
    }

    static class Trie {
        Trie[] child = new Trie[26];
        boolean terminal;
        int count;

        Trie walk(String text) {
            Trie node = this;
            for (int j = 0; j < text.length(); j++) {
                node = node.child[text.charAt(j) - 'a'];
                if (node == null) return null;
            }
            return node;
        }

        boolean contains(String word) {
            Trie node = walk(word);
            return node != null && node.terminal;
        }

        void insert(String word) {
            if (contains(word)) return;
            Trie node = this;
            node.count++;
            for (int j = 0; j < word.length(); j++) {
                int i = word.charAt(j) - 'a';
                if (node.child[i] == null) node.child[i] = new Trie();
                node = node.child[i];
                node.count++;
            }
            node.terminal = true;
        }

        int completions(String prefix) {
            Trie node = walk(prefix);
            return node == null ? 0 : node.count;
        }
    }

    public static void main(String[] args) {
        List<String> words = Arrays.asList("hell", "hello", "help", "he", "help");
        Set<String> dictionary = new LinkedHashSet<>();
        for (String word : words) dictionary.add(word);
        Trie trie = new Trie();
        for (String word : words) trie.insert(word);
        System.out.println(brute(dictionary, "hel")); // 3
        System.out.println(trie.completions("hel")); // 3
        System.out.println(trie.contains("hel")); // false
    }
}
```

The expression subtracting the code for a from the current letter maps the alphabet to slots zero through 25. The exact-word check handles the case where a path exists but its terminal flag is false. The root is visited even for a zero-length query. Therefore an empty prefix returns the dictionary size, while an empty dictionary returns zero.

## Complexity

Let S be the sum of all inserted string lengths including repeated input, M the number of insertions, U the number of distinct nonempty prefixes, and L the length of a single word. Assume a fixed alphabet and constant-time child indexing.

| Operation | Scan-based dictionary | Trie with counters |
| --- | --- | --- |
| Build from M entries | O(S + M) expected with hashing | O(S + M) |
| Count prefix matches | O(N(P + 1)) | O(P + 1) |
| Query working memory | O(1) | O(1) |
| Index storage excluding original strings | O(N + 1) references and table entries | O(26 × (U + 1)) child slots |

The Java driver inserts words individually into a linked hash set. Its iteration visits each distinct word once, and repeated input does not require reserving an entry per occurrence. Hashing computes a lookup code from each string, with expected constant table probes under ordinary hashing assumptions. The trie performs at most two walks of length L per insertion. Every nonempty distinct prefix creates one node. Our example has six such prefixes, `h, he, hel, hell, hello, help`, so the root and six nodes allocate `7 × 26 = 182` child slots for six actual edges. Only a small fraction of those slots are occupied.

## Common mistakes

- Treating any existing path as a complete word accepts `hel` incorrectly. Check the terminal flag.
- Assuming only leaves can be words misses `he` and `hell`. Store terminal status independently.
- Incrementing counts before recognizing a duplicate inflates every shared prefix. Check membership first.
- Deleting an entire path for one word can erase other completions. Remove only branches with zero remaining count.
- Quoting prefix lookup time for listing suggestions ignores the cost of visiting and writing results. Include that work separately.

## Go deeper

### Compress sparse paths

A fixed child array trades memory for predictable indexing. A map from character to child stores only occupied links with expected constant-time lookup under typical hashing assumptions. Small sorted lists of children can also be attractive when most nodes have only one or two outgoing edges.

A **radix tree** compresses a chain of nodes with one child and no intervening word ending into a single edge labeled by several characters. In this example the first edge could carry `he`. Searching for just `h` ends partway through that edge. It is a valid prefix with the destination's count, although it cannot be an exact word without a terminal boundary. Inserting a word that diverges inside an edge requires splitting the label at the first mismatch.

### Count, enumerate, or rank

Counting completions reads one integer after the prefix walk. Enumerating them visits the matching subtree. With a fixed alphabet and a mutable character buffer, the time is proportional to the prefix length, visited nodes, and total characters written into answers. A popular short prefix may have a huge result set even when lookup is cheap.

For ranked autocomplete, store a small list of the best suggestions per node. Lookups become cheaper, but each insertion or popularity change can affect every prefix on its path. Deleting a top suggestion may require finding a replacement outside the stored list. Decide whether reads or updates dominate before maintaining that extra state.

### Variations

- **Longest prefix routing** walks address bits and remembers the deepest matching stored route.
- **Replace words** stops at the first terminal prefix to find the shortest dictionary root.
- **Grid word search** combines neighboring cell choices with child transitions and marks cells already used on the current path.
- **Directory lookup** uses path components as edge labels so a shared filename fragment alone does not imply a shared directory.

## Interview questions

**Q: Can a node represent more than one word?**

Its root path represents one exact string, but its subtree may contain many completions.

**Q: Why store a count at the root?**

Every word shares the empty prefix. The root therefore answers a dictionary-size query directly.

**Q: How would you delete a word safely?**

Verify it is terminal, clear that flag, decrement counts on the path, and remove links only to subtrees with count zero.

**Q: When might a hash set suffice?**

If every request asks for exact membership, a hash set avoids maintaining a separate node for every prefix.

**Q: What changes for words outside the English alphabet?**

Choose a consistent representation and normalization policy for stored words and queries. Use child maps when a dense alphabet array would be impractical.

**Q: How can you return suggestions in dictionary order?**

Emit a terminal prefix before its extensions, then explore children in increasing letter order.

## Practice

- [Tree traversals](/dsa/trees/traversals) explains how to enumerate a subtree.
- [Backtracking](/dsa/recursion-backtracking/subsets-permutations) shows how to restore a shared path while exploring alternatives.
- [Debug prefix queries](/debug) using duplicate inserts and an empty prefix.

## Key takeaways

- A path identifies a prefix and a terminal flag identifies a stored word.
- Subtree counters make repeated prefix counts independent of dictionary size.
- Duplicate policy determines when counters change.
- Storage and output costs matter as much as lookup time.
