---
title: "HashMap in Java"
description: "Trace HashMap hashing, bucket resizing, Java 8 red-black treeification, and the equals/hashCode contract step by step."
importance: "🔥 High Frequency"
emoji: "🗺️"
difficulty: intermediate
---

`HashMap` is a common topic in Java interviews—both because candidates rely on it to perform lookups in `O(1)` average time and because interviewers love probing its internal bucket array, collision handling, resizing, and `equals`/`hashCode` contract.

## In plain English

Imagine a mailroom with 16 numbered cubbies (`0..15`). When a letter arrives addressed to `"Alice"`, you feed `"Alice"` into a quick formula that spits out a cubby number—say `#5`—and drop the letter straight into cubby `#5`. Looking up `"Alice"` later only requires running that formula again and checking cubby `#5` instead of reading every letter in the building.

If `"Bob"` happens to hash to cubby `#5` too (a **collision**), you staple `"Bob"` behind `"Alice"` in that same cubby. If one cubby gets absurdly crowded (more than 8 letters) and the room is already large enough, you reorganize that cubby into a fast sorted index (a balanced tree) so searching inside the cubby stays fast.

## How it works

Internally, `HashMap<K, V>` stores an array `Node<K, V>[] table` whose length is always a **power of two** (starting lazily at `16` on first `put`, default load factor `0.75`).

```text
table (capacity n = 16, threshold = 16 * 0.75 = 12)
 [0] -> null
 [1] -> Node(k1, v1) -> Node(k2, v2) -> null   (Linked list)
 [2] -> null
 ...
 [5] -> Node(k3, v3) -> null
```

### Key mechanics in Java 8+

1. **Hash perturbation**: `HashMap` does *not* trust raw `key.hashCode()` lower bits alone. It computes `(h = key.hashCode()) ^ (h >>> 16)` so upper hash bits influence low bits when capacity `n` is small.
2. **Fast bucket index**: Instead of modulo `%`, `HashMap` computes **`(n - 1) & hash`**. Because `n` is a power of two (e.g., `16`, binary `10000`), `n - 1` (`15`, binary `01111`) acts as a bitmask.
3. **Collision handling & treeification**:
   - In OpenJDK, `put` appends a new colliding key to the bucket's list. Concurrent mutation still requires synchronization.
   - In OpenJDK, `put` attempts treeification when appending to a list **already holding 8 nodes** (`TREEIFY_THRESHOLD`). On that ninth insertion it resizes instead if capacity is below 64 (`MIN_TREEIFY_CAPACITY`). During a resize, a split tree bin with at most 6 nodes (`UNTREEIFY_THRESHOLD`) becomes a list. Ordinary removal uses a tree-shape check.
4. **Resizing (`2x`)**: Whenever `size > capacity * loadFactor` (default `16 * 0.75 = 12`), `table` doubles (`16 -> 32 -> 64`). Because `n` doubled by 1 power-of-2 bit, every node either stays at the **exact same index `i`** or moves to **`i + oldCap`**—requiring zero `.hashCode()` recomputation!
5. **`equals()` and `hashCode()` contract**:
   - If `a.equals(b)` is `true`, then `a.hashCode() == b.hashCode()` **must** be `true`.
   - Equal hash codes do *not* require `equals` to be `true` (collisions are allowed).

> [!NOTE]
> `HashMap` permits **one `null` key** (always hashed to `0`, placed in bucket `0`) and any number of `null` values. By contrast, `ConcurrentHashMap` forbids both `null` keys and `null` values because `map.get(k) == null` would otherwise be ambiguous under concurrent deletes.

## Worked example

Trace what the JVM runtime executes for three `put` calls on a fresh `HashMap<String, Integer> map = new HashMap<>()`:

```java
import java.util.*;

public class CollisionTrace {
    public static void main(String[] args) {
        HashMap<String, Integer> map = new HashMap<>();
        map.put("Aa", 1);
        map.put("BB", 2); // Deliberate hashCode collision: "Aa".hashCode() == "BB".hashCode() == 2112!
        map.put("Aa", 99);
        System.out.println(map.size() + " " + map.get("Aa"));
    }
}
```

| Step | Call | `key.hashCode()` & spread | Bucket index `(15 & hash)` | Runtime check & heap state |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `put("Aa", 1)` | `h = 2112`; `hash = 2112 ^ 0 = 2112` | `15 & 2112 = 0` | Lazy-allocates `Node[16]`; bucket `[0]` empty -> inserts `Node("Aa", 1)`. `size=1`. |
| 2 | `put("BB", 2)` | `h = 2112`; `hash = 2112` | `15 & 2112 = 0` | Bucket `[0]` occupied! Checks `"BB".equals("Aa")` -> `false`! Appends `Node("BB", 2)` to chain `[0]`. `size=2`. |
| 3 | `put("Aa", 99)` | `h = 2112`; `hash = 2112` | `15 & 2112 = 0` | Bucket `[0]` head matches `hash == 2112` AND identical interned `"Aa"` references! Overwrites value `1 -> 99`, returns old value `1`. `size=2`. |

Notice the lookup invariant: `HashMap` checks **`(e.hash == hash) && (e.key == k || (k != null && k.equals(e.key)))`**. Checking `hash` and `==` first skips expensive `.equals()` calls on non-matching keys and makes identical String references fast.

## Code

### 1. Java 8+ compute methods (`computeIfAbsent`, `merge`, `getOrDefault`)

Modern `Map` methods prevent null-pointer traps and avoid redundant double lookups.

```java
import java.util.*;

public class HashMapIdiomsDemo {
    public static void main(String[] args) {
        Map<String, Integer> freq = new HashMap<>();
        for (String word : List.of("go", "java", "go")) {
            freq.merge(word, 1, Integer::sum); // Cleaner than getOrDefault + put
        }
        System.out.println("Frequencies: " + new TreeMap<>(freq));

        Map<String, List<String>> groups = new HashMap<>();
        // Use computeIfAbsent (NOT putIfAbsent!) when creating nested collections
        groups.computeIfAbsent("backend", k -> new ArrayList<>()).add("Alice");
        groups.computeIfAbsent("backend", k -> new ArrayList<>()).add("Bob");
        System.out.println("Groups: " + groups);
    }
}
// Output:
// Frequencies: {go=2, java=1}
// Groups: {backend=[Alice, Bob]}
```

Never chain `.add(...)` onto `putIfAbsent(k, new ArrayList<>())`: `putIfAbsent` returns the *previous* value (`null` on first insert!), throwing an immediate `NullPointerException`. `computeIfAbsent` returns the newly inserted list and only allocates `new ArrayList<>()` when the key is absent or mapped to `null`.

### 2. Custom key class obeying the `equals` / `hashCode` contract

Whenever you use your own class as a `HashMap` key, make key fields immutable (`final` alone only prevents reassignment) and override both `equals` and `hashCode`.

```java
import java.util.*;

public class CustomKeyDemo {
    record UserKey(String tenant, long userId) {} // Immutable with generated equals & hashCode!

    public static void main(String[] args) {
        Map<UserKey, String> roles = new HashMap<>();
        roles.put(new UserKey("acme", 42L), "Admin");

        // Lookup with a brand-new UserKey instance carrying the same values
        String role = roles.get(new UserKey("acme", 42L));
        System.out.println("Role: " + role);
    }
}
// Output:
// Role: Admin
```

Using a Java `record` (Java 16+) automatically makes fields `final` and generates consistent `equals`, `hashCode`, and `toString`—eliminating hand-written key bugs.

## Gotchas

| Gotcha | What breaks | Safe fix |
| :--- | :--- | :--- |
| Mutating a key after `put` | Changing a field used in `hashCode()` leaves the node stranded in the old bucket—lookups can miss the entry | Only use **immutable** objects as `HashMap` keys |
| `get(k) == null` ambiguity | Can mean "key not present" OR "key mapped to `null`" | Use `containsKey(k)` or avoid `null` values |
| Bad initial capacity sizing | `new HashMap<>(100)` normally grows beyond its threshold of `128 * 0.75 = 96` on the 97th distinct key, triggering an extra resize if you insert 100 items! | Compute `(int) (expected / 0.75) + 1` or use `HashMap.newHashMap(100)` (Java 19+) |
| Overriding `equals` without `hashCode` | Two logically equal objects can produce different `Object.hashCode()` values, so lookup may miss | Always override both together (or use `record`) |

```java
import java.util.*;

public class MutableKeyTrap {
    static class MutableId {
        int id;
        MutableId(int id) { this.id = id; }
        @Override public int hashCode() { return id; }
        @Override public boolean equals(Object o) {
            return (o instanceof MutableId m) && m.id == id;
        }
    }

    public static void main(String[] args) {
        Map<MutableId, String> map = new HashMap<>();
        MutableId key = new MutableId(5);
        map.put(key, "Secret");

        key.id = 99; // Mutated field changes hashCode AFTER insertion!
        System.out.println("Lookup after key mutation: " + map.get(key));
        System.out.println("Map size (leaked entry!): " + map.size());
    }
}
// Output:
// Lookup after key mutation: null
// Map size (leaked entry!): 1
```

> [!WARNING]
> Once `key.id` changes from `5` to `99`, `map.get(key)` hashes `99` and looks in the wrong bucket, returning `null`—even though the entry is still trapped inside the map consuming memory!

## Common mistakes

1. **Chaining `.add()` onto `putIfAbsent`**: `putIfAbsent` returns `null` when inserting a brand-new key, crashing with `NullPointerException`. Use `computeIfAbsent(key, k -> new ArrayList<>())`.
2. **Overriding only `equals()` on a key class**: Breaks the `equals`/`hashCode` contract so `map.get(new MyKey(...))` misses existing entries.
3. **Using `HashMap` across multiple threads without synchronization**: Concurrent `put()` calls lose updates, corrupt internal `size` counters, or throw errors; use `ConcurrentHashMap`.
4. **Assuming `new HashMap<>(100)` holds 100 entries before resizing**: `100` rounds up to power-of-two capacity `128`, whose `0.75` threshold is `96`—so the 97th key triggers an unexpected resize! (Java 19 introduced `HashMap.newHashMap(int numMappings)` to compute the right capacity automatically.)
5. **Relying on `HashMap` iteration order**: Use `LinkedHashMap` for insertion order (or LRU caches via `accessOrder = true`) and `TreeMap` for sorted key order.

## Go deeper

Why did Java 8 introduce Red-Black treeification at threshold `8`? Because under **hash-flooding DoS attacks** (crafting HTTP parameter names or JSON keys that intentionally collide to the same hash bucket—just like `"Aa"` and `"BB"` both hashing to `2112`!), inserting `n` keys could take `O(n^2)` total time instead of expected `O(n)`. A balanced tree gives `O(log k)` lookup in a bucket of `k` keys when hashes or a consistent comparison distinguish them. With identical hashes and no usable comparison, lookup may search both subtrees and still take `O(k)`. Identity tie-breaking helps place nodes but cannot direct a search for an equal, distinct key.

Why choose `8` and `6` (with a gap of `2` for hysteresis) instead of converting immediately at `2`? Well-distributed hashes rarely produce long chains, so most buckets avoid the extra memory of tree nodes. Separate thresholds reduce repeated conversions as bucket sizes fluctuate.

## Interview questions

**Q:** How does `HashMap` work internally in Java?
`HashMap` stores key-value pairs in a power-of-two `Node[]` bucket array. On `put(k, v)` with a non-null key, it spreads `k.hashCode()` via `h ^ (h >>> 16)`, masks with `(n - 1) & hash` to pick the bucket, and appends to a linked list on collision (replacing value if `equals` matches). With default settings, if size exceeds `capacity * 0.75`, the array doubles; if `put` appends a ninth node and capacity is at least 64, that bucket converts to a Red-Black tree.

**Q:** What is the contract between `equals()` and `hashCode()`, and what happens if you violate it?
Two objects that are `.equals()` **must** return the same `.hashCode()`. Violating this puts equal keys into different buckets, making `HashMap.get` return `null` even though an equal key exists in the map. (By contrast, two unequal objects *can* return the same `hashCode()`—that is just a hash collision.)

**Q:** Why did Java 8 change `HashMap` collision chains to convert into Red-Black trees?
To defend against worst-case `O(n)` bucket chains (including deliberate hash-collision DoS attacks), reducing lookup for consistently ordered keys to `O(log n)` once a bucket exceeds 8 items and table capacity is at least 64.

**Q:** Why does `HashMap` always keep its internal array capacity as a power of two?
A power-of-two length `n` lets `HashMap` map hash codes to indices via fast bitwise `(n - 1) & hash` instead of integer modulo `%`, and during `2x` resizing every entry either stays at index `i` or shifts by `oldCapacity` based on one single bit.

**Q:** What happens if you mutate a key object after inserting it into a `HashMap`?
Its `hashCode()` changes while the entry remains parked in the old bucket. Subsequent `get()`, `containsKey()`, or `remove()` calls compute the new bucket and miss the entry, effectively losing it while leaking memory.

**Q:** How does `HashMap` differ from `ConcurrentHashMap`, `LinkedHashMap`, and `TreeMap`?
`HashMap` is unordered and not thread-safe (`O(1)` avg, allows 1 `null` key). `LinkedHashMap` adds a doubly linked list across entries to preserve insertion or access order (great for LRU caches). `TreeMap` stores keys in a Red-Black tree sorted by key (`O(log n)`). `ConcurrentHashMap` is thread-safe using CAS + bucket-level locks and forbids `null` keys/values.

## Practice

- Review hash map algorithm patterns in [HashMaps & Dictionaries](/dsa/hashing/hashmap) and [Frequency Counting](/dsa/hashing/frequency-count).
- See how `HashSet` builds directly on `HashMap` in [HashSet in Java](/languages/java/collections/set-hashset).
- Catch `putIfAbsent` and equality bugs in [Debug Drills](/debug) or practice live in [AI Mock Interview](/mock).

## Key takeaways

- `HashMap` achieves `O(1)` average lookup via `(h ^ (h >>> 16))` and `(n - 1) & hash` on a power-of-two bucket array.
- OpenJDK `put` attempts treeification on adding a ninth node at capacity 64 or greater. Equal hashes without a usable ordering can still require a linear search.
- Always override `equals()` and `hashCode()` together using **immutable** key fields (`record` works cleanly).
- Use `computeIfAbsent` and `merge` instead of `putIfAbsent` chaining, and use `ConcurrentHashMap` whenever threads share a map.
