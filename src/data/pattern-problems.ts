import type { PatternProblem } from "./types";

export const PATTERN_PROBLEMS: PatternProblem[] = [
  // 1. two-pointers (3)
  {
    id: "tp-sorted-bandwidth-pair",
    title: "Paired Bandwidth Allocation",
    prompt:
      "You are given a sorted list of available server link capacities in Mbps and a target combined throughput T. Find the 1-based indices of two distinct links whose capacities sum exactly to T, using O(1) extra space.",
    pattern: "two-pointers",
    decoys: ["hashing-frequency", "binary-search", "sliding-window"],
    why: "The input is already sorted and you must find a pair summing to a target in O(1) space—converging left and right pointers from both ends solves this in one pass.",
    difficulty: "easy",
  },
  {
    id: "tp-three-region-latency",
    title: "Zero-Drift Cluster Trio",
    prompt:
      "Given an integer array of clock skew measurements (positive, negative, and zero) from n nodes, return all unique triplets of skew values whose sum is zero without returning duplicate triplets.",
    pattern: "two-pointers",
    decoys: ["hashing-frequency", "dfs-backtracking", "prefix-sum"],
    why: "Sorting the array and fixing one anchor element reduces the triplet search to a sorted two-sum scan with left and right pointers that skip duplicates cleanly.",
    difficulty: "medium",
  },
  {
    id: "tp-reservoir-partition",
    title: "Optimal Floodgate Pair",
    prompt:
      "An array height[i] stores the vertical height of floodgate walls spaced one unit apart. Pick two walls that, together with the ground, trap the maximum possible volume of water between them.",
    pattern: "two-pointers",
    decoys: ["monotonic-stack", "sliding-window", "dp-1d"],
    why: "The water between two outer walls is bounded by the shorter wall, so starting pointers at both ends and always advancing the shorter wall safely explores all candidate maxima in O(n).",
    difficulty: "medium",
  },

  // 2. sliding-window (3)
  {
    id: "sw-fixed-error-spike",
    title: "Peak k-Second Error Window",
    prompt:
      "A telemetry array records the number of HTTP 500 errors logged in each consecutive second. Given an integer k, compute the highest average error count across any contiguous block of k seconds.",
    pattern: "sliding-window",
    decoys: ["prefix-sum", "kadane", "heap-top-k"],
    why: "The cue 'any contiguous block of k seconds' indicates a fixed-size sliding window where you add the entering second and subtract the exiting one in O(1) per step.",
    difficulty: "easy",
  },
  {
    id: "sw-unique-token-span",
    title: "Longest Unique Token Run",
    prompt:
      "Given a stream of token IDs captured as a string, find the length of the longest contiguous substring that contains no repeated characters.",
    pattern: "sliding-window",
    decoys: ["hashing-frequency", "two-pointers", "dp-1d"],
    why: "Finding the longest contiguous substring with a constraint ('no repeated characters') fits a variable-size sliding window that expands right and shrinks left whenever a duplicate enters.",
    difficulty: "medium",
  },
  {
    id: "sw-min-alert-coverage",
    title: "Smallest Incident Log Slice",
    prompt:
      "You have a chronological log string S of event codes and a required checklist string T of alert codes (including multiplicities). Find the shortest contiguous slice of S that contains every alert code in T.",
    pattern: "sliding-window",
    decoys: ["hashing-frequency", "binary-search-on-answer", "two-pointers"],
    why: "Asking for the 'shortest contiguous slice' covering required counts is the classic expand-until-valid, shrink-to-minimize variable sliding window.",
    difficulty: "hard",
  },

  // 3. prefix-sum (3)
  {
    id: "ps-subarray-budget-delta",
    title: "Exact Delta Segments",
    prompt:
      "An array of daily net cashflows contains positive profits, negative refunds, and zeros. Count the total number of contiguous day ranges whose net cashflow equals an exact target k.",
    pattern: "prefix-sum",
    decoys: ["sliding-window", "kadane", "two-pointers"],
    why: "Negative values break the monotonicity needed for sliding window; tracking cumulative prefix sums in a hash map counts how many earlier prefixes equal currentSum - k.",
    difficulty: "medium",
  },
  {
    id: "ps-immutable-range-audit",
    title: "Fast Billing Window Queries",
    prompt:
      "You receive an immutable array of hourly compute charges followed by 100,000 queries asking for the total charge between hour L and hour R inclusive. Answer each query in O(1) time.",
    pattern: "prefix-sum",
    decoys: ["binary-search", "sliding-window", "dp-1d"],
    why: "Repeated static range-sum queries over [L, R] in O(1) time are the canonical cue for precomputing a cumulative prefix-sum array.",
    difficulty: "easy",
  },
  {
    id: "ps-submatrix-heatmap",
    title: "2D Traffic Region Sum",
    prompt:
      "A static 2D grid holds request counts per city block. Implement a query method that returns the sum of requests inside any axis-aligned rectangle (r1, c1) to (r2, c2) in constant time.",
    pattern: "prefix-sum",
    decoys: ["dp-2d-grid-strings", "bfs", "sliding-window"],
    why: "Constant-time rectangle sum queries on an unchanging matrix rely on a 2D prefix-sum table with inclusion-exclusion.",
    difficulty: "medium",
  },

  // 4. kadane (2)
  {
    id: "kd-max-uptime-gain",
    title: "Best Net Performance Streak",
    prompt:
      "A sequence of integers records hourly gain or loss in throughput (both positive and negative values). Find the non-empty contiguous interval of hours that yields the highest total net gain.",
    pattern: "kadane",
    decoys: ["prefix-sum", "sliding-window", "greedy"],
    why: "Maximizing the sum of a non-empty contiguous subarray with negative values is Kadane's single-pass decision: either extend the current streak or restart at the current hour.",
    difficulty: "medium",
  },
  {
    id: "kd-circular-burst",
    title: "Ring-Buffer Peak Load",
    prompt:
      "Traffic deltas (positive and negative) sit in a circular buffer where the last slot wraps immediately back to index 0. Find the maximum possible sum of any non-empty contiguous segment, allowing wrap-around without reusing any slot twice.",
    pattern: "kadane",
    decoys: ["sliding-window", "prefix-sum", "dp-1d"],
    why: "A wrap-around maximum subarray equals either the standard Kadane maximum or totalSum minus the minimum subarray sum (Kadane inverted), handled in O(n) time and O(1) space.",
    difficulty: "medium",
  },

  // 5. binary-search (3)
  {
    id: "bs-rotated-release-id",
    title: "Lookup in Shifted Snapshot",
    prompt:
      "A strictly increasing list of release IDs was rotated at an unknown pivot index before being persisted. Determine the index of a target release ID in O(log n) time, or return -1 if missing.",
    pattern: "binary-search",
    decoys: ["two-pointers", "binary-search-on-answer", "hashing-frequency"],
    why: "Even after rotation, at least one half of the array around mid remains strictly sorted, letting standard binary search discard half the search space each step.",
    difficulty: "medium",
  },
  {
    id: "bs-first-last-incident",
    title: "Timestamp Boundary Finder",
    prompt:
      "In a sorted log of duplicate integer timestamps, find both the first and last index where a specific timestamp t occurs. Your solution must run in O(log n) worst-case time.",
    pattern: "binary-search",
    decoys: ["two-pointers", "sliding-window", "hashing-frequency"],
    why: "Sorted input with an O(log n) requirement for boundary indices calls for two lower-bound/upper-bound binary searches.",
    difficulty: "medium",
  },
  {
    id: "bs-unimodal-peak",
    title: "Signal Tower Crest",
    prompt:
      "An array of antenna signal strengths strictly increases up to a single peak index and then strictly decreases afterward. Locate any peak index in O(log n) probes.",
    pattern: "binary-search",
    decoys: ["kadane", "monotonic-stack", "two-pointers"],
    why: "Comparing mid against mid + 1 tells you whether you sit on the rising or falling slope of the unimodal curve, halving the interval in O(log n).",
    difficulty: "easy",
  },

  // 6. binary-search-on-answer (3)
  {
    id: "bsa-gpu-batch-speed",
    title: "Minimum Inference Rate",
    prompt:
      "You have n queued prompt batches of various sizes and H hours before a hard SLA deadline. Every hour a worker processes up to R tokens from one batch (never splitting across two batches in the same hour); find the minimum integer rate R needed to finish all batches within H hours.",
    pattern: "binary-search-on-answer",
    decoys: ["greedy", "heap-top-k", "binary-search"],
    why: "Feasibility is monotonic in the answer R ('minimum integer rate' where any higher rate also meets deadline H), so binary searching the range [1, maxBatch] and checking in O(n) is optimal.",
    difficulty: "medium",
  },
  {
    id: "bsa-rack-spacing",
    title: "Maximize Minimum Rack Gap",
    prompt:
      "There are n candidate floor positions along a corridor and k server racks to install. Place all k racks so that the minimum distance between any two adjacent racks is as large as possible.",
    pattern: "binary-search-on-answer",
    decoys: ["dp-1d", "greedy", "merge-intervals"],
    why: "The phrase 'maximize the minimum distance' paired with an easy greedy spacing check signals binary search over the distance space.",
    difficulty: "medium",
  },
  {
    id: "bsa-split-workload",
    title: "Balanced Shard Partition",
    prompt:
      "Divide an array of positive job durations into k non-empty contiguous partitions so that the largest partition sum is minimized. Return that minimized largest sum.",
    pattern: "binary-search-on-answer",
    decoys: ["dp-1d", "knapsack", "prefix-sum"],
    why: "Minimizing the maximum contiguous partition sum has a monotonic threshold: for a guessed cap C, a single greedy pass checks whether at most k partitions are needed.",
    difficulty: "hard",
  },

  // 7. hashing-frequency (3)
  {
    id: "hf-group-anagram-signatures",
    title: "Cluster Equivalent Permutations",
    prompt:
      "Given an array of lowercase feature flags, group together all flags that are anagrams of one another in any order.",
    pattern: "hashing-frequency",
    decoys: ["trie", "two-pointers", "union-find"],
    why: "Anagrams share an identical 26-letter frequency signature, allowing O(1) average grouping in a hash map keyed by character counts.",
    difficulty: "medium",
  },
  {
    id: "hf-unsorted-pair-sum",
    title: "Complement Invoice Lookup",
    prompt:
      "Given an unsorted array of invoice amounts and a reconciliation total T, return the indices of two distinct invoices whose amounts sum to T in O(n) average time.",
    pattern: "hashing-frequency",
    decoys: ["two-pointers", "binary-search", "prefix-sum"],
    why: "Because the array is unsorted and O(n) time is required, storing seen values and checking for the complement (T - x) in a hash map avoids O(n log n) sorting.",
    difficulty: "easy",
  },
  {
    id: "hf-longest-consecutive-ids",
    title: "Longest Contiguous Build Sequence",
    prompt:
      "Given an unsorted integer array of build numbers, return the length of the longest sequence of consecutive integers (e.g., 41, 42, 43, 44) in O(n) time without sorting.",
    pattern: "hashing-frequency",
    decoys: ["union-find", "sliding-window", "dp-1d"],
    why: "Putting all IDs into a hash set lets you start counting upward only from sequence heads (where x - 1 is absent), visiting each value at most twice in O(n).",
    difficulty: "medium",
  },

  // 8. monotonic-stack (3)
  {
    id: "ms-warmer-cpu-wait",
    title: "Wait Until Higher Load",
    prompt:
      "Given an array of daily peak CPU temperatures, compute for each day how many days you must wait until a strictly warmer temperature arrives (0 if none ever occurs).",
    pattern: "monotonic-stack",
    decoys: ["sliding-window", "heap-top-k", "dp-1d"],
    why: "Each day asks for the nearest future element greater than itself; maintaining a decreasing stack of unresolved indices resolves each element in O(n) total time.",
    difficulty: "medium",
  },
  {
    id: "ms-histogram-sla-area",
    title: "Widest Latency Bar Rectangle",
    prompt:
      "An array of bar heights represents throughput capacities across consecutive time buckets of width 1. Find the area of the largest axis-aligned rectangle that fits inside the histogram.",
    pattern: "monotonic-stack",
    decoys: ["two-pointers", "dp-1d", "sliding-window"],
    why: "Each bar's maximum rectangle extends until the first shorter bar on its left and right, which an increasing monotonic stack computes in a single O(n) pass.",
    difficulty: "hard",
  },
  {
    id: "ms-minimize-digit-string",
    title: "Smallest ID After k Removals",
    prompt:
      "Given a non-negative integer represented as a numeric string and an integer k, delete exactly k digits so that the remaining digits form the numerically smallest possible string.",
    pattern: "monotonic-stack",
    decoys: ["greedy", "dp-1d", "heap-top-k"],
    why: "To make the number minimal from left to right, you pop larger preceding digits whenever a smaller digit arrives while removals remain—a classic monotonic increasing stack.",
    difficulty: "medium",
  },

  // 9. stack-parsing (3)
  {
    id: "sp-nested-tag-validator",
    title: "Balanced Scope Checker",
    prompt:
      "A config expression contains round (), square [], and curly {} brackets interspersed with identifiers. Verify that every opening bracket is closed by the matching type in proper nested order.",
    pattern: "stack-parsing",
    decoys: ["two-pointers", "monotonic-stack", "dfs-backtracking"],
    why: "The most recently opened delimiter must be the first one closed (LIFO), which maps directly to pushing expected closers onto a stack.",
    difficulty: "easy",
  },
  {
    id: "sp-decode-nested-payload",
    title: "Expand Nested Run-Length Strings",
    prompt:
      "Decode a compressed template string formatted with nested k[pattern] blocks, such as '2[a3[bc]]', where k indicates how many times the bracketed substring repeats.",
    pattern: "stack-parsing",
    decoys: ["dfs-backtracking", "dp-1d", "trie"],
    why: "Arbitrary nesting of multipliers and partial strings requires saving the outer multiplier and prefix string onto a stack on '[' and popping to combine on ']'.",
    difficulty: "medium",
  },
  {
    id: "sp-infix-calculator",
    title: "Parenthesized Arithmetic Evaluator",
    prompt:
      "Evaluate an arithmetic string containing non-negative integers, '+', '-', '*', '/', and nested parentheses without calling built-in eval functions.",
    pattern: "stack-parsing",
    decoys: ["tree-dfs", "monotonic-stack", "greedy"],
    why: "Handling operator precedence and nested parenthesis scopes linearly relies on pushing operands or outer signs/results onto a stack.",
    difficulty: "hard",
  },

  // 10. fast-slow-pointers (3)
  {
    id: "fs-redirect-cycle-entry",
    title: "First Node in Redirect Loop",
    prompt:
      "Given the head of a singly linked list of HTTP redirects, determine if a cycle exists and return the exact node where the cycle begins, using O(1) auxiliary memory.",
    pattern: "fast-slow-pointers",
    decoys: ["hashing-frequency", "linked-list-reversal", "union-find"],
    why: "The O(1) memory constraint forbids a visited hash set; advancing fast by 2 and slow by 1 detects the meeting point, then resetting one pointer to head finds the cycle entry.",
    difficulty: "medium",
  },
  {
    id: "fs-middle-trace-hop",
    title: "Midpoint of Request Chain",
    prompt:
      "Given the head of a singly linked list with an unknown number of nodes, return the middle node (or second middle if even length) in a single pass with O(1) extra space.",
    pattern: "fast-slow-pointers",
    decoys: ["two-pointers", "linked-list-reversal", "stack-parsing"],
    why: "Because random indexing is unavailable in a linked list, moving a fast pointer twice as fast as a slow pointer places slow at the midpoint right as fast hits null.",
    difficulty: "easy",
  },
  {
    id: "fs-array-duplicate-cycle",
    title: "Repeated Sensor ID in Read-Only Array",
    prompt:
      "An immutable array of length n + 1 holds integers strictly in the range [1, n], guaranteeing at least one repeated value. Find one repeated integer without modifying the array and using O(1) extra space.",
    pattern: "fast-slow-pointers",
    decoys: ["bit-manipulation", "hashing-frequency", "binary-search"],
    why: "Treating index -> nums[index] as a functional linked list turns a duplicate value into a cycle entry, which Floyd's fast-slow algorithm finds in O(n) time and O(1) space.",
    difficulty: "medium",
  },

  // 11. linked-list-reversal (3)
  {
    id: "llr-sublist-flip",
    title: "Reverse Trace Subrange",
    prompt:
      "Given the head of a singly linked list and two 1-based positions left and right, reverse only the nodes from position left through position right in a single pass.",
    pattern: "linked-list-reversal",
    decoys: ["fast-slow-pointers", "stack-parsing", "two-pointers"],
    why: "Rewiring next pointers in-place between two bounded positions preserves O(1) extra space while keeping the outer segments connected via a dummy pre-head.",
    difficulty: "medium",
  },
  {
    id: "llr-k-group-flip",
    title: "Batch Reverse Every k Hops",
    prompt:
      "Given a singly linked list of job nodes and an integer k, reverse nodes k at a time in-place; if fewer than k nodes remain at the tail, leave those trailing nodes untouched.",
    pattern: "linked-list-reversal",
    decoys: ["stack-parsing", "fast-slow-pointers", "dfs-backtracking"],
    why: "Iteratively checking for k remaining nodes and reversing each k-node segment in-place with prev/curr/next pointers satisfies O(1) space.",
    difficulty: "hard",
  },
  {
    id: "llr-fold-linked-queue",
    title: "Interleave Front and Back Halves",
    prompt:
      "Reorder a singly linked list L0 -> L1 -> ... -> Ln-1 -> Ln into L0 -> Ln -> L1 -> Ln-1 -> ... in-place without allocating new node values or arrays.",
    pattern: "linked-list-reversal",
    decoys: ["two-pointers", "stack-parsing", "fast-slow-pointers"],
    why: "After locating the midpoint, reversing the second half in-place enables simple head-by-head zipping in O(n) time and O(1) space.",
    difficulty: "medium",
  },

  // 12. merge-intervals (3)
  {
    id: "mi-consolidate-maintenance",
    title: "Consolidate Downtime Windows",
    prompt:
      "Given an unsorted list of scheduled maintenance intervals [start, end], merge all overlapping or touching intervals and return the minimal non-overlapping coverage.",
    pattern: "merge-intervals",
    decoys: ["greedy", "two-pointers", "heap-top-k"],
    why: "Sorting intervals by start time lets you sweep once and extend the active interval whenever next.start <= current.end.",
    difficulty: "medium",
  },
  {
    id: "mi-peak-concurrent-workers",
    title: "Minimum Compute Workers Needed",
    prompt:
      "You are given start and end timestamps for n batch jobs. Compute the minimum number of worker nodes required so that every job executes during its exact interval without waiting.",
    pattern: "merge-intervals",
    decoys: ["heap-top-k", "greedy", "prefix-sum"],
    why: "Finding peak simultaneous active intervals uses either a sorted sweep-line over start/end events or tracking active end times as intervals are scanned in start order.",
    difficulty: "medium",
  },
  {
    id: "mi-calendar-overlap",
    title: "Shared On-Call Slots",
    prompt:
      "Two engineers each provide a sorted, pairwise-disjoint list of available [start, end] time slots. Return all intersecting intervals where both engineers are simultaneously available.",
    pattern: "two-pointers",
    decoys: ["merge-intervals", "binary-search", "greedy"],
    why: "Advancing one pointer per sorted interval list while computing [max(s1, s2), min(e1, e2)] and stepping past whichever interval ends earlier solves interval intersection in O(m + n).",
    difficulty: "medium",
  },

  // 13. heap-top-k (3)
  {
    id: "htk-merge-sorted-shards",
    title: "Merge k Sorted Audit Streams",
    prompt:
      "You have k individually sorted event streams from database shards. Combine them into a single globally sorted stream in O(N log k) time where N is the total number of events.",
    pattern: "heap-top-k",
    decoys: ["two-heaps", "merge-intervals", "two-pointers"],
    why: "Maintaining a min-heap of size k holding the current head of each non-empty stream yields the next smallest event in O(log k) per element.",
    difficulty: "hard",
  },
  {
    id: "htk-top-k-endpoints",
    title: "k Most Frequent API Routes",
    prompt:
      "Given a large list of logged API endpoint strings and an integer k, return the k endpoints that appear most often in better than O(n log n) time.",
    pattern: "heap-top-k",
    decoys: ["hashing-frequency", "two-heaps", "trie"],
    why: "After tallying counts, keeping a bounded min-heap of size k discards lower frequencies on the fly in O(n log k) time rather than sorting all distinct keys.",
    difficulty: "medium",
  },
  {
    id: "htk-cooldown-scheduler",
    title: "Task Queue with Cooldown",
    prompt:
      "A single CPU executes labeled tasks where identical task labels must be separated by at least n idle or other-task slots. Find the minimum total time units needed to finish all tasks.",
    pattern: "heap-top-k",
    decoys: ["greedy", "dp-1d", "topological-sort"],
    why: "Always scheduling the available task with the highest remaining count maximizes future spacing—implemented cleanly with a max-heap plus a cooldown queue.",
    difficulty: "medium",
  },

  // 14. two-heaps (3)
  {
    id: "th-live-stream-median",
    title: "Streaming p50 Latency Tracker",
    prompt:
      "Design a data structure that accepts a continuous stream of integer response times via add(ms) and returns the exact running median at any point in O(1) query time.",
    pattern: "two-heaps",
    decoys: ["heap-top-k", "binary-search", "sliding-window"],
    why: "Splitting the stream into a max-heap for the smaller half and a min-heap for the larger half keeps the middle element(s) exposed at the heap roots in O(1).",
    difficulty: "hard",
  },
  {
    id: "th-window-median",
    title: "Rolling Window Median",
    prompt:
      "Given a stream array of sensor readings and a window width k, slide the window one step at a time and output the median of the k numbers inside each window.",
    pattern: "two-heaps",
    decoys: ["sliding-window", "heap-top-k", "two-pointers"],
    why: "To avoid O(k log k) re-sorting per step, two balanced heaps (with lazy deletion) maintain the lower and upper halves of the active window in O(log k) amortized per slide.",
    difficulty: "hard",
  },
  {
    id: "th-grant-capital-max",
    title: "Max Capital After k Projects",
    prompt:
      "You start with capital W and can complete at most k projects. Project i requires at least capital[i] to start and adds profit[i] to your capital; maximize final capital.",
    pattern: "two-heaps",
    decoys: ["knapsack", "greedy", "heap-top-k"],
    why: "A min-heap orders locked projects by required capital so affordable ones unlock as W grows, while a max-heap always picks the unlocked project with the highest profit.",
    difficulty: "hard",
  },

  // 15. bfs (3)
  {
    id: "bfs-shortest-word-bridge",
    title: "Minimum Token Mutations",
    prompt:
      "Given a start string, an end string, and a dictionary of valid intermediate strings, find the minimum number of single-character edits needed to transform start into end.",
    pattern: "bfs",
    decoys: ["dfs-backtracking", "dijkstra", "dp-2d-grid-strings"],
    why: "Each valid single-character edit has unit weight 1, so breadth-first search guarantees the first time end is reached uses the minimum number of edits.",
    difficulty: "hard",
  },
  {
    id: "bfs-multi-source-outage",
    title: "Multi-Source Alert Spread",
    prompt:
      "A server rack grid marks offline nodes (2), healthy nodes (1), and empty slots (0). Every minute, each offline node infects its 4-directional healthy neighbors; compute the minutes until no healthy nodes remain, or -1 if unreachable.",
    pattern: "bfs",
    decoys: ["dfs-backtracking", "union-find", "dp-2d-grid-strings"],
    why: "Simulating simultaneous wave propagation from multiple initial sources minute-by-minute requires seeding a BFS queue with all initially offline nodes.",
    difficulty: "medium",
  },
  {
    id: "bfs-shortest-maze-exit",
    title: "Fewest Steps Around Obstacles",
    prompt:
      "In an m x n binary grid where 0 is open and 1 is blocked, find the shortest path length from the top-left cell to the bottom-right cell moving in 8 directions.",
    pattern: "bfs",
    decoys: ["dijkstra", "dp-2d-grid-strings", "dfs-backtracking"],
    why: "Because movement is permitted in 8 directions (including backwards/upwards) and every step costs 1, unweighted BFS finds the true shortest path unlike grid DP.",
    difficulty: "medium",
  },

  // 16. dfs-backtracking (3)
  {
    id: "db-feature-flag-subsets",
    title: "Enumerate Flag Combinations",
    prompt:
      "Given an array of distinct integers representing experiment IDs, generate and return every possible subset (the power set) without duplicates.",
    pattern: "dfs-backtracking",
    decoys: ["bit-manipulation", "dp-1d", "bfs"],
    why: "Exhaustively generating all 2^n subsets is driven by a recursive include/exclude decision tree that collects every valid state.",
    difficulty: "medium",
  },
  {
    id: "db-board-phrase-trace",
    title: "Trace Keyword on Tile Grid",
    prompt:
      "Given an m x n grid of letters and a target word, determine if the word can be traced along horizontally or vertically adjacent cells without reusing the same cell in a single path.",
    pattern: "dfs-backtracking",
    decoys: ["bfs", "trie", "dp-2d-grid-strings"],
    why: "Because paths cannot revisit cells along the same branch, depth-first search with in-place visited marking and rollback (backtracking) explores every candidate path cleanly.",
    difficulty: "medium",
  },
  {
    id: "db-palindrome-splits",
    title: "All Palindromic Segmentations",
    prompt:
      "Given a string s, return every possible way to partition s into substrings such that every substring in the partition is a palindrome.",
    pattern: "dfs-backtracking",
    decoys: ["dp-1d", "dp-2d-grid-strings", "trie"],
    why: "The prompt asks to return *every* valid segmentation rather than just a count or minimum cuts, requiring recursive prefix slicing and backtracking.",
    difficulty: "medium",
  },

  // 17. topological-sort (3)
  {
    id: "ts-build-target-order",
    title: "Valid Build Execution Plan",
    prompt:
      "A monorepo defines n build targets and directed pairs [a, b] meaning target b must compile before target a. Output a valid compilation order for all targets, or an empty array if impossible.",
    pattern: "topological-sort",
    decoys: ["union-find", "bfs", "dijkstra"],
    why: "Directed prerequisite pairs ask for a linear ordering respecting dependencies (or cycle detection if none exists), solved by Kahn's in-degree BFS or DFS post-order.",
    difficulty: "medium",
  },
  {
    id: "ts-inferred-alphabet",
    title: "Reconstruct Custom Sort Order",
    prompt:
      "You receive a list of words sorted lexicographically according to an unknown alien alphabet. Derive a valid character ordering consistent with the sorted word list, or return empty if contradictory.",
    pattern: "topological-sort",
    decoys: ["trie", "union-find", "greedy"],
    why: "Comparing adjacent words reveals directed character precedence edges u -> v; extracting a valid ordering across those directed constraints is topological sorting.",
    difficulty: "hard",
  },
  {
    id: "ts-parallel-semester-dag",
    title: "Minimum Phases for Task DAG",
    prompt:
      "Given n tasks with directed prerequisite edges where any number of prerequisite-free tasks may run simultaneously each phase, determine the minimum number of phases to finish all tasks (or -1 on a cycle).",
    pattern: "topological-sort",
    decoys: ["bfs", "dp-1d", "greedy"],
    why: "Layer-by-layer Kahn's topological sort naturally groups all zero-in-degree tasks into simultaneous execution phases and detects cycles if processed nodes < n.",
    difficulty: "medium",
  },

  // 18. union-find (3)
  {
    id: "uf-merge-duplicate-accounts",
    title: "Unify Shared-Email Profiles",
    prompt:
      "Each user record contains a display name and a list of email addresses. Two records belong to the same person if they share any email; merge all connected records and return consolidated email lists.",
    pattern: "union-find",
    decoys: ["hashing-frequency", "bfs", "trie"],
    why: "Transitively grouping records that share common attributes is dynamic equivalence-class merging—Union-Find connects records via shared email keys in near-O(1) per edge.",
    difficulty: "medium",
  },
  {
    id: "uf-redundant-mesh-cable",
    title: "Redundant Undirected Link",
    prompt:
      "An undirected network started as a tree of n routers before one extra cable was added, creating a cycle. Given the edges in order, return the last edge that can be removed to restore a tree.",
    pattern: "union-find",
    decoys: ["topological-sort", "bfs", "dijkstra"],
    why: "Scanning undirected edges sequentially and uniting endpoints catches the exact edge whose two endpoints already share the same root.",
    difficulty: "medium",
  },
  {
    id: "uf-dynamic-island-count",
    title: "Live Connectivity After Landfills",
    prompt:
      "Start with an empty m x n ocean grid and process a sequence of positions turned into land one at a time. After each addition, report the current count of distinct 4-connected land components.",
    pattern: "union-find",
    decoys: ["bfs", "dfs-backtracking", "dp-2d-grid-strings"],
    why: "Incremental edge/cell additions requiring component counts after every update avoid repeated full-grid traversals by uniting adjacent land cells via Union-Find.",
    difficulty: "hard",
  },

  // 19. dijkstra (3)
  {
    id: "dk-network-delay-time",
    title: "Time for Packet Broadcast",
    prompt:
      "A directed network has n nodes and weighted edges (u, v, ms) representing positive signal transmission delays. Starting from node k, find the minimum time until all n nodes receive the packet, or -1 if unreachable.",
    pattern: "dijkstra",
    decoys: ["bfs", "topological-sort", "union-find"],
    why: "Single-source shortest paths over directed edges with positive integer weights require a min-heap priority queue (Dijkstra's algorithm) rather than plain unweighted BFS.",
    difficulty: "medium",
  },
  {
    id: "dk-min-elevation-effort",
    title: "Minimum Steepness Terrain Route",
    prompt:
      "Given a 2D elevation grid, find a path from top-left to bottom-right that minimizes the maximum absolute height difference between any two consecutive cells along the route.",
    pattern: "dijkstra",
    decoys: ["dp-2d-grid-strings", "bfs", "dfs-backtracking"],
    why: "Modeling each step's edge cost as abs(h1 - h2) and tracking path effort as max(currentEffort, edgeCost) satisfies Dijkstra's non-negative monotonic relaxation.",
    difficulty: "medium",
  },
  {
    id: "dk-max-reliability-route",
    title: "Highest-Reliability Network Path",
    prompt:
      "Each undirected fiber link carries a transmission success probability in (0, 1]. Find the path from source A to destination B whose multiplied link probabilities are maximized.",
    pattern: "dijkstra",
    decoys: ["bfs", "dp-1d", "greedy"],
    why: "Since probabilities lie in (0, 1], multiplying along a path monotonically decreases reliability (equivalent to summing positive -log(p) weights), allowing a max-heap variant of Dijkstra.",
    difficulty: "medium",
  },

  // 20. dp-1d (3)
  {
    id: "dp1-exact-voucher-coins",
    title: "Fewest Credit Vouchers",
    prompt:
      "Given unlimited supplies of integer credit denominations and a target balance amount, compute the fewest vouchers required to total exactly amount, or -1 if impossible.",
    pattern: "dp-1d",
    decoys: ["greedy", "knapsack", "bfs"],
    why: "Greedy fails on arbitrary denominations (e.g., [1, 3, 4] for target 6); minimizing count over sub-amounts dp[x] = 1 + min(dp[x - c]) is classic 1D DP.",
    difficulty: "medium",
  },
  {
    id: "dp1-non-adjacent-racks",
    title: "Max Power Without Adjacent Nodes",
    prompt:
      "Server nodes sit along a single row, each generating known compute value. Selecting two directly adjacent nodes trips a breaker; find the maximum total compute value you can activate.",
    pattern: "dp-1d",
    decoys: ["greedy", "kadane", "knapsack"],
    why: "At index i, the choice is take (val[i] + dp[i-2]) or skip (dp[i-1]), forming a linear recurrence with overlapping subproblems.",
    difficulty: "medium",
  },
  {
    id: "dp1-longest-increasing-subseq",
    title: "Longest Strictly Rising Metric",
    prompt:
      "Given an unsorted array of benchmark scores, find the length of the longest subsequence (not necessarily contiguous) whose values strictly increase from left to right.",
    pattern: "dp-1d",
    decoys: ["sliding-window", "monotonic-stack", "kadane"],
    why: "Notice 'subsequence (not necessarily contiguous)': each index extends the best earlier increasing subsequence ending at a smaller value (O(n^2) DP or O(n log n) patience tails).",
    difficulty: "medium",
  },

  // 21. dp-2d-grid-strings (3)
  {
    id: "dp2-query-edit-distance",
    title: "Minimum Query Alignment Edits",
    prompt:
      "Given two search query strings A and B, calculate the minimum number of single-character insertions, deletions, or substitutions required to transform A into B.",
    pattern: "dp-2d-grid-strings",
    decoys: ["greedy", "two-pointers", "dp-1d"],
    why: "Aligning two strings of lengths m and n with insert/delete/replace transitions over prefixes A[:i] and B[:j] is the signature 2D string DP.",
    difficulty: "medium",
  },
  {
    id: "dp2-warehouse-robot-paths",
    title: "Blocked Grid Path Count",
    prompt:
      "An autonomous cart starts at the top-left of an m x n warehouse grid containing blocked obstacle cells and may only move down or right. Count the distinct valid paths to the bottom-right corner.",
    pattern: "dp-2d-grid-strings",
    decoys: ["bfs", "dfs-backtracking", "dijkstra"],
    why: "Movement restricted to down and right guarantees a DAG across coordinates (r, c), so paths[r][c] = paths[r-1][c] + paths[r][c-1] counts all paths in O(m * n).",
    difficulty: "medium",
  },
  {
    id: "dp2-common-gene-subseq",
    title: "Longest Shared Sequence",
    prompt:
      "Given two log sequences text1 and text2, compute the length of their longest common subsequence (characters appearing in the same relative order without needing to be contiguous).",
    pattern: "dp-2d-grid-strings",
    decoys: ["sliding-window", "hashing-frequency", "dp-1d"],
    why: "Comparing two sequences element-by-element via dp[i][j] (match extends dp[i-1][j-1] + 1, mismatch takes max of skipping either side) defines 2D sequence DP.",
    difficulty: "medium",
  },

  // 22. knapsack (3)
  {
    id: "ks-equal-cpu-split",
    title: "Two Balanced Cluster Halves",
    prompt:
      "Given a non-empty array of positive task weights, determine whether the tasks can be partitioned into two subsets whose total weights are identical.",
    pattern: "knapsack",
    decoys: ["greedy", "two-pointers", "prefix-sum"],
    why: "Determining whether any subset sums to totalWeight / 2 is the classic 0/1 subset-sum decision problem solved with boolean knapsack DP.",
    difficulty: "medium",
  },
  {
    id: "ks-sign-assignment-target",
    title: "Checksum Sign Assignments",
    prompt:
      "You are given an integer array nums and an integer target. Count how many distinct ways you can place '+' or '-' before every element in nums so the resulting expression evaluates to target.",
    pattern: "knapsack",
    decoys: ["dfs-backtracking", "dp-1d", "prefix-sum"],
    why: "Assigning +/- partitions the array into P and N where sum(P) - sum(N) = target, transforming directly into counting subsets summing to (total + target) / 2.",
    difficulty: "medium",
  },
  {
    id: "ks-budget-feature-pack",
    title: "Maximize Value Under Memory Cap",
    prompt:
      "Each candidate module has a memory footprint w[i] and a latency benefit v[i] and can be included at most once. Choose modules fitting within memory limit M to maximize total latency benefit.",
    pattern: "knapsack",
    decoys: ["greedy", "dp-1d", "binary-search-on-answer"],
    why: "Items cannot be fractionally split and must fit under a discrete capacity constraint M, making greedy value/weight suboptimal and requiring 0/1 knapsack DP.",
    difficulty: "medium",
  },

  // 23. greedy (3)
  {
    id: "gr-relay-jump-reach",
    title: "End-to-End Relay Reachability",
    prompt:
      "Each cell in an integer array states the maximum forward hop distance from that station. Starting at station 0, return true if you can reach the last station.",
    pattern: "greedy",
    decoys: ["dp-1d", "bfs", "two-pointers"],
    why: "Tracking only the single furthest reachable index as you scan left-to-right works in O(n) time and O(1) space without storing DP states or exploring all jump branches.",
    difficulty: "medium",
  },
  {
    id: "gr-circular-fuel-tour",
    title: "Circular Charge Station Loop",
    prompt:
      "Around a circular route of n stops, stop i grants charge[i] battery and driving to stop i+1 consumes cost[i]. Find the unique starting stop index that lets an initially empty shuttle complete the full loop, or -1 if impossible.",
    pattern: "greedy",
    decoys: ["kadane", "prefix-sum", "sliding-window"],
    why: "If total charge >= total cost, a solution exists, and whenever the running tank dips below 0 at index j, no station from start..j can succeed—so greedily resetting start to j + 1 finishes in one pass.",
    difficulty: "medium",
  },
  {
    id: "gr-non-overlapping-removals",
    title: "Minimum Canceled Bookings",
    prompt:
      "Given a collection of [start, end] booking intervals, compute the minimum number of intervals you must drop so that no two remaining bookings overlap.",
    pattern: "greedy",
    decoys: ["merge-intervals", "dp-1d", "heap-top-k"],
    why: "Sorting by earliest end time and greedily keeping every compatible interval leaves maximum room for subsequent intervals, minimizing drops in O(n log n).",
    difficulty: "medium",
  },

  // 24. trie (3)
  {
    id: "tr-autocomplete-dictionary",
    title: "Prefix Lookup Dictionary",
    prompt:
      "Implement a word index supporting insert(word), exactMatch(word), and startsWith(prefix) over tens of thousands of lowercase identifiers.",
    pattern: "trie",
    decoys: ["hashing-frequency", "binary-search", "dfs-backtracking"],
    why: "Explicitly supporting fast shared-prefix queries ('startsWith(prefix)') in O(L) time proportional only to query length is the core purpose of a Trie.",
    difficulty: "medium",
  },
  {
    id: "tr-wildcard-matcher",
    title: "Dot-Wildcard Word Search",
    prompt:
      "Design an indexed lexicon supporting addWord(w) and search(pattern) where pattern may contain '.' dots that match any single character.",
    pattern: "trie",
    decoys: ["hashing-frequency", "dp-2d-grid-strings", "dfs-backtracking"],
    why: "Storing words in a character Trie lets search branch only over existing child edges whenever encountering '.', outperforming scanning every word in a hash set.",
    difficulty: "medium",
  },
  {
    id: "tr-max-xor-pair",
    title: "Maximum Bitwise XOR Pair",
    prompt:
      "Given an array of integers where 0 ≤ nums[i] < 2^31, find the maximum possible result of (nums[i] XOR nums[j]) across any two indices in O(n) time.",
    pattern: "trie",
    decoys: ["bit-manipulation", "two-pointers", "hashing-frequency"],
    why: "Inserting every number's 31-bit MSB-to-LSB representation into a binary Trie allows greedily taking the opposite bit at each depth for any query number in O(32) time.",
    difficulty: "hard",
  },

  // 25. bit-manipulation (3)
  {
    id: "bm-lone-unpaired-id",
    title: "Find Unpaired Hardware Tag",
    prompt:
      "In a non-empty array of integers, every hardware tag appears exactly twice except for one faulty tag that appears once. Identify that single tag in O(n) time and O(1) space.",
    pattern: "bit-manipulation",
    decoys: ["hashing-frequency", "binary-search", "two-pointers"],
    why: "The O(1) space constraint rules out hash maps and sorting; XORing all tags cancels every pair (a ^ a = 0) and leaves only the unpaired tag.",
    difficulty: "easy",
  },
  {
    id: "bm-count-bits-range",
    title: "Popcount Table from 0 to n",
    prompt:
      "Given an integer n, return an array ans of length n + 1 where ans[i] equals the count of 1-bits in the binary representation of i, computed in O(n) total time.",
    pattern: "bit-manipulation",
    decoys: ["dp-1d", "greedy", "prefix-sum"],
    why: "Using the bit identity i & (i - 1) (clears lowest set bit) or i >> 1 gives ans[i] = ans[i >> 1] + (i & 1) in O(1) per integer.",
    difficulty: "easy",
  },
  {
    id: "bm-compact-visited-mask",
    title: "Minimum Cost Visiting All Checkpoints",
    prompt:
      "An unweighted graph has at most 12 nodes, and you may start at any node and revisit nodes and edges freely. Find the shortest walk length that visits every node at least once.",
    pattern: "bit-manipulation",
    decoys: ["bfs", "dijkstra", "dfs-backtracking"],
    why: "With n <= 12, encoding the set of already-visited nodes as a 12-bit bitmask makes (currentNode, visitedMask) a compact BFS state of at most 12 * 2^12 states.",
    difficulty: "hard",
  },

  // 26. tree-dfs (3)
  {
    id: "tdfs-binary-tree-diameter",
    title: "Longest Relay Tree Path",
    prompt:
      "Given the root of a binary tree, find the length (in edges) of the longest path between any two nodes in the tree; the path does not need to pass through the root.",
    pattern: "tree-dfs",
    decoys: ["tree-bfs", "bfs", "dp-1d"],
    why: "At each node, the longest path turning at that node equals leftHeight + rightHeight while returning 1 + max(leftHeight, rightHeight) to its parent—a bottom-up post-order Tree DFS.",
    difficulty: "easy",
  },
  {
    id: "tdfs-validate-bst-bounds",
    title: "Verify Binary Search Tree Ordering",
    prompt:
      "Given the root of a binary tree, confirm whether every node satisfies strict BST ordering: all descendants in its left subtree are strictly smaller and all in its right subtree are strictly greater.",
    pattern: "tree-dfs",
    decoys: ["tree-bfs", "binary-search", "monotonic-stack"],
    why: "Checking only immediate children fails on deep subtrees; passing valid (min, max) bounds down a pre-order DFS (or verifying strictly increasing in-order traversal) validates global BST invariants.",
    difficulty: "medium",
  },
  {
    id: "tdfs-lowest-common-ancestor",
    title: "Nearest Shared Service Ancestor",
    prompt:
      "Given the root of a binary tree and two distinct nodes p and q known to exist in the tree, find their lowest common ancestor (deepest node that has both p and q as descendants).",
    pattern: "tree-dfs",
    decoys: ["tree-bfs", "union-find", "bfs"],
    why: "Post-order Tree DFS checks whether p or q exists in left and right subtrees: the first node receiving non-null matches from both sides is the LCA.",
    difficulty: "medium",
  },

  // 27. tree-bfs (3)
  {
    id: "tbfs-right-side-profile",
    title: "Rightmost Node at Each Depth",
    prompt:
      "Given the root of a binary tree, imagine standing to its right and return the values of the nodes visible at each depth from top to bottom.",
    pattern: "tree-bfs",
    decoys: ["tree-dfs", "bfs", "monotonic-stack"],
    why: "Processing the tree level by level with a queue sized to queue.length at each depth naturally exposes the final node of every level.",
    difficulty: "medium",
  },
  {
    id: "tbfs-zigzag-level-buckets",
    title: "Alternating Direction Levels",
    prompt:
      "Return the node values of a binary tree grouped by depth, where depth 0 reads left-to-right, depth 1 reads right-to-left, and direction alternates on each subsequent depth.",
    pattern: "tree-bfs",
    decoys: ["tree-dfs", "stack-parsing", "bfs"],
    why: "Explicitly grouping output by depth level maps directly to level-order Tree BFS with a queue and an alternating reversal/index fill.",
    difficulty: "medium",
  },
  {
    id: "tbfs-nearest-leaf-depth",
    title: "Shallowest Leaf Depth",
    prompt:
      "Given a potentially very skewed binary tree, find the minimum number of nodes along the shortest path from the root node down to the nearest leaf node.",
    pattern: "tree-bfs",
    decoys: ["tree-dfs", "bfs", "greedy"],
    why: "Tree BFS explores depth 1, then depth 2, halting immediately upon seeing the very first leaf rather than traversing deep unbalanced branches first.",
    difficulty: "easy",
  },
];
