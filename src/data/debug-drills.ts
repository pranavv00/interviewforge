import type { DebugDrill } from "./types";

export const DEBUG_DRILLS: DebugDrill[] = [
  // ======================== PYTHON (10) ========================
  {
    id: "py-mutable-default-bucket",
    title: "Shared Default Bucket Across Calls",
    language: "python",
    intent: "Collect event IDs with high or critical severity into a newly returned list unless the caller passes an existing bucket.",
    code: `def extract_high_severity_ids(events, bucket=[]):
    for event in events:
        if not isinstance(event, dict):
            continue
        severity = event.get("severity", "low")
        event_id = event.get("id")
        if severity in ("high", "critical") and event_id is not None:
            bucket.append(event_id)
    return bucket`,
    bugLines: [1],
    explanation:
      "Python evaluates default function arguments once at definition time, not on each call. Every invocation omitting bucket shares and mutates the same list instance across unrelated batches.",
    fix: `def extract_high_severity_ids(events, bucket=None):
    if bucket is None:
        bucket = []`,
    category: "mutation",
    difficulty: "easy",
  },
  {
    id: "py-binary-search-off-by-one",
    title: "Binary Search Skipping Single Element",
    language: "python",
    intent: "Return the index of target inside a sorted list of version numbers, or -1 if absent.",
    code: `def find_target_version(versions, target):
    low = 0
    high = len(versions) - 1
    while low < high:
        mid = low + (high - low) // 2
        if versions[mid] == target:
            return mid
        elif versions[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1`,
    bugLines: [4],
    explanation:
      "Using strict inequality low < high exits the loop as soon as the search interval narrows to one element (low == high), missing matches on single-item arrays or boundary targets.",
    fix: `    while low <= high:`,
    category: "off-by-one",
    difficulty: "easy",
  },
  {
    id: "py-bfs-list-pop-complexity",
    title: "Quadratic Queue Pop in Graph BFS",
    language: "python",
    intent: "Compute the minimum number of unweighted hops from start to target in an adjacency map.",
    code: `def shortest_hop_count(adj, start, target):
    if start == target:
        return 0
    visited = {start}
    queue = [(start, 0)]
    while queue:
        node, dist = queue.pop(0)
        for neighbor in adj.get(node, ()):
            if neighbor == target:
                return dist + 1
            if neighbor not in visited:
                visited.add(neighbor)
                queue.append((neighbor, dist + 1))
    return -1`,
    bugLines: [5, 7],
    explanation:
      "Calling list.pop(0) shifts all remaining elements left by one slot in O(V) time per dequeue, turning an O(V + E) breadth-first search into O(V^2 + E) on wide graphs.",
    fix: `    queue = deque([(start, 0)])  # from collections import deque
    ...
        node, dist = queue.popleft()`,
    category: "complexity",
    difficulty: "medium",
  },
  {
    id: "py-dict-mutate-during-iter",
    title: "Deleting Dictionary Keys Mid-Iteration",
    language: "python",
    intent: "Remove expired session records from the in-memory dictionary and return how many were pruned.",
    code: `def prune_expired_sessions(sessions, now_ts):
    if not sessions:
        return 0
    pruned = 0
    for session_id, meta in sessions.items():
        expires_at = meta.get("expires_at")
        if expires_at is not None and expires_at <= now_ts:
            del sessions[session_id]
            pruned += 1
    return pruned`,
    bugLines: [5],
    explanation:
      "Deleting entries from a dictionary while iterating over its live view raises RuntimeError: dictionary changed size during iteration as soon as the first expired entry is removed.",
    fix: `    for session_id, meta in list(sessions.items()):`,
    category: "mutation",
    difficulty: "easy",
  },
  {
    id: "py-trimmed-mean-edge-case",
    title: "Zero Division on Short Score Lists",
    language: "python",
    intent: "Compute the average of scores after dropping the single lowest and highest values.",
    code: `def trimmed_mean(scores):
    if not scores:
        return 0.0
    ordered = sorted(scores)
    core = ordered[1:-1]
    total = 0.0
    for value in core:
        total += value
    return total / len(core)`,
    bugLines: [2],
    explanation:
      "Guarding only against an empty list lets 1- or 2-element inputs proceed; slicing ordered[1:-1] then produces an empty list and triggers ZeroDivisionError on division.",
    fix: `    if len(scores) <= 2:
        return sum(scores) / len(scores) if scores else 0.0`,
    category: "edge-case",
    difficulty: "easy",
  },
  {
    id: "py-file-resource-leak",
    title: "Unclosed File Descriptor on Parse Failure",
    language: "python",
    intent: "Read a JSON config file and return its version field, defaulting to 0.0.0 when empty.",
    code: `import json

def load_config_version(path):
    handle = open(path, "r", encoding="utf-8")
    raw = handle.read()
    if not raw.strip():
        return "0.0.0"
    data = json.loads(raw)
    handle.close()
    return data.get("version", "0.0.0")`,
    bugLines: [4, 9],
    explanation:
      "Both the early return on an empty file and any JSONDecodeError raised by json.loads skip handle.close(), leaking file descriptors under repeated invalid reads.",
    fix: `    with open(path, "r", encoding="utf-8") as handle:
        raw = handle.read()`,
    category: "resource-leak",
    difficulty: "medium",
  },
  {
    id: "py-ai-gather-kwarg",
    title: "Hallucinated asyncio.gather Parameter",
    language: "python",
    intent: "Fetch user profiles concurrently and capture per-user failures instead of aborting the whole batch.",
    code: `import asyncio

async def fetch_all_profiles(client, user_ids):
    tasks = [client.get_profile(uid) for uid in user_ids]
    results = await asyncio.gather(*tasks, return_errors=True)
    profiles = []
    for uid, item in zip(user_ids, results):
        if isinstance(item, Exception):
            profiles.append({"id": uid, "error": str(item)})
        else:
            profiles.append(item)
    return profiles`,
    bugLines: [5],
    explanation:
      "The AI-written call passes return_errors=True, which does not exist on asyncio.gather and raises TypeError at runtime; the real parameter name is return_exceptions.",
    fix: `    results = await asyncio.gather(*tasks, return_exceptions=True)`,
    category: "ai-hallucination",
    difficulty: "medium",
  },
  {
    id: "py-ai-resub-positional-flags",
    title: "Positional Flags Misuse in re.sub",
    language: "python",
    intent: "Redact all case-insensitive occurrences of api_key, token, or secret values from a log line.",
    code: `import re

SECRET_PATTERN = r"(api_key|token|secret)=([A-Za-z0-9_-]+)"

def redact_secrets(log_line):
    if not log_line:
        return ""
    redacted = re.sub(
        SECRET_PATTERN,
        r"\\1=[REDACTED]",
        log_line,
        re.IGNORECASE,
    )
    return redacted`,
    bugLines: [12],
    explanation:
      "re.sub's fourth positional parameter is count, not flags. Passing re.IGNORECASE (whose integer value is 2) positionally keeps matching case-sensitive and stops redacting after only 2 matches.",
    fix: `        flags=re.IGNORECASE,`,
    category: "ai-hallucination",
    difficulty: "hard",
  },
  {
    id: "py-thread-local-lock-bug",
    title: "Per-Call Lock Providing Zero Synchronization",
    language: "python",
    intent: "Safely increment named metric counters from multiple worker threads.",
    code: `import threading

class MetricsCounter:
    def __init__(self):
        self.counts = {}

    def increment(self, key, delta=1):
        lock = threading.Lock()
        with lock:
            current = self.counts.get(key, 0)
            self.counts[key] = current + delta

    def snapshot(self):
        return dict(self.counts)`,
    bugLines: [8],
    explanation:
      "Creating a brand-new threading.Lock() inside increment means each thread acquires its own private lock, leaving concurrent read-modify-write updates on self.counts unguarded.",
    fix: `    # In __init__: self._lock = threading.Lock()
    # In increment: with self._lock:`,
    category: "concurrency",
    difficulty: "medium",
  },
  {
    id: "py-interval-merge-shrink",
    title: "Interval Merge Overwriting Longer End",
    language: "python",
    intent: "Sort and merge all overlapping [start, end] time windows into minimal disjoint intervals.",
    code: `def merge_busy_windows(intervals):
    if not intervals:
        return []
    ordered = sorted(intervals, key=lambda pair: pair[0])
    merged = [list(ordered[0])]
    for start, end in ordered[1:]:
        last_end = merged[-1][1]
        if start <= last_end:
            merged[-1][1] = end
        else:
            merged.append([start, end])
    return merged`,
    bugLines: [9],
    explanation:
      "When an interval is completely contained inside the previous merged interval (e.g., [1, 10] followed by [2, 5]), overwriting merged[-1][1] = end shrinks the merged range instead of keeping the greater end.",
    fix: `            merged[-1][1] = max(last_end, end)`,
    category: "logic",
    difficulty: "medium",
  },

  // ======================== JAVASCRIPT (10) ========================
  {
    id: "js-var-closure-retry",
    title: "Loop Variable Capture in Retry Timers",
    language: "javascript",
    intent: "Schedule staggered health pings for every endpoint in the list.",
    code: `function scheduleRetries(endpoints, delayMs, pingFn) {
  const timers = [];
  for (var i = 0; i < endpoints.length; i++) {
    const wait = delayMs * (i + 1);
    const id = setTimeout(function () {
      pingFn(endpoints[i]);
    }, wait);
    timers.push(id);
  }
  return timers;
}`,
    bugLines: [3],
    explanation:
      "Declaring i with var gives it function scope instead of per-iteration block scope. By the time any setTimeout callback runs, i equals endpoints.length and passes undefined to pingFn.",
    fix: `  for (let i = 0; i < endpoints.length; i++) {`,
    category: "logic",
    difficulty: "easy",
  },
  {
    id: "js-numeric-sort-string",
    title: "Lexicographic Sort on Numeric Latencies",
    language: "javascript",
    intent: "Compute the p-th percentile value from an array of numeric request latencies.",
    code: `function computePercentile(latencies, pct) {
  if (!Array.isArray(latencies) || latencies.length === 0) {
    return null;
  }
  const sorted = latencies.slice().sort();
  const clamped = Math.min(100, Math.max(0, pct));
  const idx = Math.ceil((clamped / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}`,
    bugLines: [5],
    explanation:
      "Calling Array.prototype.sort() without a comparator converts numbers to UTF-16 strings and sorts alphabetically, placing 100 before 20 and skewing percentile calculations.",
    fix: `  const sorted = latencies.slice().sort((a, b) => a - b);`,
    category: "logic",
    difficulty: "easy",
  },
  {
    id: "js-async-foreach",
    title: "Unawaited Async Callbacks in forEach",
    language: "javascript",
    intent: "Fetch user profiles for each ID and return the active profiles.",
    code: `async function enrichUsers(userIds, fetchProfile) {
  const profiles = [];
  userIds.forEach(async (id) => {
    const user = await fetchProfile(id);
    if (user && user.active) {
      profiles.push(user);
    }
  });
  return profiles;
}`,
    bugLines: [3],
    explanation:
      "Array.prototype.forEach fires async callbacks without awaiting their returned Promises, so enrichUsers immediately returns an empty array before any fetchProfile call finishes.",
    fix: `  const fetched = await Promise.all(userIds.map((id) => fetchProfile(id)));
  return fetched.filter((user) => user && user.active);`,
    category: "concurrency",
    difficulty: "medium",
  },
  {
    id: "js-shallow-copy-mutation",
    title: "Nested State Mutation Through Shallow Spread",
    language: "javascript",
    intent: "Return a new config object with an updated feature flag without mutating the caller's config.",
    code: `function withFeatureFlag(config, flagName, enabled) {
  if (!config || !config.flags) {
    return { flags: { [flagName]: enabled } };
  }
  const nextConfig = { ...config };
  nextConfig.flags[flagName] = enabled;
  nextConfig.updatedAt = Date.now();
  return nextConfig;
}`,
    bugLines: [5],
    explanation:
      "Object spread copies only top-level properties, so nextConfig.flags still aliases config.flags and line 6 mutates the input object's nested flags map in place.",
    fix: `  const nextConfig = { ...config, flags: { ...config.flags } };`,
    category: "mutation",
    difficulty: "easy",
  },
  {
    id: "js-sliding-window-off-by-one",
    title: "Sliding Window Dropping Final Element",
    language: "javascript",
    intent: "Compute the maximum average across any contiguous subarray of length k.",
    code: `function maxSubarrayAverage(nums, k) {
  if (k <= 0 || k > nums.length) {
    return null;
  }
  let windowSum = 0;
  for (let i = 0; i < k; i++) {
    windowSum += nums[i];
  }
  let bestSum = windowSum;
  for (let i = k; i < nums.length - 1; i++) {
    windowSum += nums[i] - nums[i - k];
    if (windowSum > bestSum) {
      bestSum = windowSum;
    }
  }
  return bestSum / k;
}`,
    bugLines: [10],
    explanation:
      "Stopping the loop at nums.length - 1 prevents the window from ever sliding onto the last element nums[nums.length - 1], missing the rightmost subarray.",
    fix: `  for (let i = k; i < nums.length; i++) {`,
    category: "off-by-one",
    difficulty: "easy",
  },
  {
    id: "js-includes-quadratic",
    title: "Quadratic Intersection via Array.includes",
    language: "javascript",
    intent: "Return deduplicated user IDs present in both listA and listB.",
    code: `function findSharedUserIds(listA, listB) {
  if (!Array.isArray(listA) || !Array.isArray(listB)) {
    return [];
  }
  const shared = [];
  for (const id of listA) {
    if (listB.includes(id) && !shared.includes(id)) {
      shared.push(id);
    }
  }
  return shared;
}`,
    bugLines: [7],
    explanation:
      "Calling Array.prototype.includes inside the loop linearly scans both listB and shared on every element of listA, turning an O(n + m) set intersection into O(n * (m + n)).",
    fix: `  // Pre-build const setB = new Set(listB); const seen = new Set();
  if (setB.has(id) && !seen.has(id)) { seen.add(id); shared.push(id); }`,
    category: "complexity",
    difficulty: "easy",
  },
  {
    id: "js-zero-page-falsy",
    title: "Falsy Guard Rejecting Page Zero",
    language: "javascript",
    intent: "Slice a 0-indexed page of items given pageSize and pageIndex.",
    code: `function paginateItems(items, pageSize, pageIndex) {
  if (!Array.isArray(items) || !pageSize || !pageIndex) {
    return [];
  }
  const start = pageIndex * pageSize;
  if (start >= items.length) {
    return [];
  }
  return items.slice(start, start + pageSize);
}`,
    bugLines: [2],
    explanation:
      "Because pageIndex is 0-based (start = pageIndex * pageSize), checking !pageIndex treats pageIndex === 0 as invalid and always returns an empty array for the first page.",
    fix: `  if (!Array.isArray(items) || pageSize <= 0 || pageIndex < 0) {`,
    category: "edge-case",
    difficulty: "easy",
  },
  {
    id: "js-ai-map-from-object",
    title: "Constructing Map Directly From Plain Object",
    language: "javascript",
    intent: "Clone default header weight mappings and apply non-negative numeric overrides.",
    code: `function mergeHeaderWeights(defaults, overrides) {
  const weights = new Map(defaults);
  if (overrides && typeof overrides === "object") {
    for (const [key, val] of Object.entries(overrides)) {
      if (typeof val === "number" && val >= 0) {
        weights.set(key.toLowerCase(), val);
      }
    }
  }
  return Object.fromEntries(weights);
}`,
    bugLines: [2],
    explanation:
      "AI-generated code often assumes Map accepts a plain object like Python's dict(), but plain objects are not iterable in JS and new Map(defaults) throws TypeError unless wrapped in Object.entries.",
    fix: `  const weights = new Map(Object.entries(defaults || {}));`,
    category: "ai-hallucination",
    difficulty: "medium",
  },
  {
    id: "js-ai-replaceall-non-global",
    title: "RegExp Without Global Flag in replaceAll",
    language: "javascript",
    intent: "Redact Bearer tokens and password query params across a multi-line log dump.",
    code: `function sanitizeAuthHeaders(rawLogs) {
  if (typeof rawLogs !== "string") {
    return "";
  }
  const cleaned = rawLogs
    .trim()
    .replaceAll(/bearer\\s+[A-Za-z0-9._-]+/i, "Bearer [REDACTED]")
    .replaceAll(/password=[^\\s&]+/gi, "password=[REDACTED]");
  return cleaned;
}`,
    bugLines: [7],
    explanation:
      "String.prototype.replaceAll rejects any RegExp literal missing the global (g) flag and throws TypeError at runtime; only /gi (or .replace without g) is accepted.",
    fix: `    .replaceAll(/bearer\\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")`,
    category: "ai-hallucination",
    difficulty: "medium",
  },
  {
    id: "js-timeout-resource-leak",
    title: "Dangling Timeout When Request Rejects",
    language: "javascript",
    intent: "Fetch JSON from a URL while enforcing an abort timeout and cleaning up the timer.",
    code: `async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const response = await fetch(url, { signal: controller.signal });
  if (!response.ok) {
    throw new Error("Upstream HTTP " + response.status);
  }
  const payload = await response.json();
  clearTimeout(timer);
  return payload;
}`,
    bugLines: [9],
    explanation:
      "If fetch rejects, response.ok is false, or response.json() throws, execution exits before clearTimeout(timer), leaking active timers and retaining closures until timeoutMs expires.",
    fix: `  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error("Upstream HTTP " + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }`,
    category: "resource-leak",
    difficulty: "medium",
  },

  // ======================== JAVA (5) ========================
  {
    id: "java-string-equality",
    title: "Reference Comparison on Normalized String",
    language: "java",
    intent: "Allow deletion if the caller is an admin or is the resource owner with the editor role.",
    code: `public class RoleAuthorizer {
    public static boolean canDelete(String role, boolean isOwner) {
        if (role == null) {
            return false;
        }
        String normalized = role.trim().toLowerCase();
        if (normalized == "admin") {
            return true;
        }
        return isOwner && normalized.equals("editor");
    }
}`,
    bugLines: [7],
    explanation:
      "trim() and toLowerCase() produce a non-interned String object, so normalized == \"admin\" compares heap references instead of characters and always evaluates to false.",
    fix: `        if ("admin".equals(normalized)) {`,
    category: "logic",
    difficulty: "easy",
  },
  {
    id: "java-comparator-overflow",
    title: "Signed Overflow in Integer Comparator",
    language: "java",
    intent: "Sort a list of arbitrary 32-bit signed integers in ascending order.",
    code: `import java.util.Comparator;
import java.util.List;

public class ScoreSorter {
    public static void sortAscending(List<Integer> values) {
        if (values == null || values.size() <= 1) {
            return;
        }
        values.sort(new Comparator<Integer>() {
            @Override
            public int compare(Integer a, Integer b) {
                return a - b;
            }
        });
    }
}`,
    bugLines: [12],
    explanation:
      "Subtracting two extreme ints such as Integer.MIN_VALUE - 10 overflows 32-bit signed arithmetic and flips the sign, breaking Comparator's transitivity contract and corrupting the sort.",
    fix: `                return Integer.compare(a, b);`,
    category: "edge-case",
    difficulty: "medium",
  },
  {
    id: "java-concurrent-modification",
    title: "Removing From List Inside Enhanced For-Loop",
    language: "java",
    intent: "Strip all [DEBUG] log lines from a mutable list in place.",
    code: `import java.util.List;

public class LogFilter {
    public static void dropDebugEntries(List<String> lines) {
        if (lines == null) {
            return;
        }
        for (String line : lines) {
            if (line != null && line.startsWith("[DEBUG]")) {
                lines.remove(line);
            }
        }
    }
}`,
    bugLines: [10],
    explanation:
      "Modifying the backing list directly inside an enhanced for-loop invalidates the fail-fast iterator's modification count and throws ConcurrentModificationException on the next step.",
    fix: `        lines.removeIf(line -> line != null && line.startsWith("[DEBUG]"));`,
    category: "mutation",
    difficulty: "easy",
  },
  {
    id: "java-reader-resource-leak",
    title: "BufferedReader Leaked on IOException",
    language: "java",
    intent: "Count the number of lines containing ERROR in a log file.",
    code: `import java.io.BufferedReader;
import java.io.FileReader;
import java.io.IOException;

public class LineCounter {
    public static int countErrors(String filePath) throws IOException {
        BufferedReader reader = new BufferedReader(new FileReader(filePath));
        int errors = 0;
        String line;
        while ((line = reader.readLine()) != null) {
            if (line.contains("ERROR")) {
                errors++;
            }
        }
        reader.close();
        return errors;
    }
}`,
    bugLines: [7, 15],
    explanation:
      "If readLine() throws an IOException mid-file, execution exits the method before reader.close() runs, leaking the underlying OS file descriptor.",
    fix: `        try (BufferedReader reader = new BufferedReader(new FileReader(filePath))) {
            ...
        }`,
    category: "resource-leak",
    difficulty: "medium",
  },
  {
    id: "java-ai-putifabsent-npe",
    title: "Chaining .add() onto Map.putIfAbsent",
    language: "java",
    intent: "Group event IDs by event type into lists inside a HashMap.",
    code: `import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class EventGrouper {
    public static Map<String, List<String>> groupByType(String[][] pairs) {
        Map<String, List<String>> grouped = new HashMap<>();
        for (String[] pair : pairs) {
            String type = pair[0];
            String eventId = pair[1];
            grouped.putIfAbsent(type, new ArrayList<>()).add(eventId);
        }
        return grouped;
    }
}`,
    bugLines: [12],
    explanation:
      "Unlike computeIfAbsent, Map.putIfAbsent returns the *previous* mapped value—which is null the first time a key is inserted—so chaining .add(eventId) immediately throws NullPointerException.",
    fix: `            grouped.computeIfAbsent(type, k -> new ArrayList<>()).add(eventId);`,
    category: "ai-hallucination",
    difficulty: "medium",
  },

  // ======================== C++ (5) ========================
  {
    id: "cpp-unsigned-reverse-loop",
    title: "Unsigned Underflow in Reverse Loop",
    language: "cpp",
    intent: "Scan backwards through a vector to return the index of the last zero, or -1 if none exists.",
    code: `#include <vector>

int findLastZero(const std::vector<int>& nums) {
    if (nums.empty()) {
        return -1;
    }
    for (size_t i = nums.size() - 1; i >= 0; --i) {
        if (nums[i] == 0) {
            return static_cast<int>(i);
        }
    }
    return -1;
}`,
    bugLines: [7],
    explanation:
      "Because size_t is unsigned, i >= 0 is always true. When no zero is found and i decrements past 0, it wraps around to SIZE_MAX and accesses memory out of bounds.",
    fix: `    for (size_t i = nums.size(); i-- > 0;) {`,
    category: "edge-case",
    difficulty: "medium",
  },
  {
    id: "cpp-dfs-copy-by-value",
    title: "Adjacency List Deep-Copied on Every DFS Call",
    language: "cpp",
    intent: "Count the number of reachable nodes from a starting vertex in an unweighted graph.",
    code: `#include <vector>

int dfsCount(int node, std::vector<std::vector<int>> adj, std::vector<bool>& visited) {
    if (visited[node]) {
        return 0;
    }
    visited[node] = true;
    int total = 1;
    for (int next : adj[node]) {
        total += dfsCount(next, adj, visited);
    }
    return total;
}`,
    bugLines: [3],
    explanation:
      "Passing adj by value instead of const reference deep-copies the entire adjacency graph on every recursive call, degrading an O(V + E) traversal to O(E * (V + E)) time (one copy per recursive call, including calls that return at the visited check) and O(V * (V + E)) peak space.",
    fix: `int dfsCount(int node, const std::vector<std::vector<int>>& adj, std::vector<bool>& visited) {`,
    category: "complexity",
    difficulty: "medium",
  },
  {
    id: "cpp-empty-vector-size-minus-one",
    title: "Unsigned Wrap on Empty Vector Bound",
    language: "cpp",
    intent: "Check whether any two adjacent elements in nums are equal.",
    code: `#include <vector>

bool hasAdjacentDuplicate(const std::vector<int>& nums) {
    for (size_t i = 0; i < nums.size() - 1; ++i) {
        if (nums[i] == nums[i + 1]) {
            return true;
        }
    }
    return false;
}`,
    bugLines: [4],
    explanation:
      "When nums is empty, unsigned nums.size() - 1 wraps around to SIZE_MAX instead of -1, causing the loop condition to pass and dereference out-of-bounds memory.",
    fix: `    for (size_t i = 0; i + 1 < nums.size(); ++i) {`,
    category: "off-by-one",
    difficulty: "easy",
  },
  {
    id: "cpp-unnamed-temporary-lock",
    title: "Unnamed Temporary lock_guard Unlocks Immediately",
    language: "cpp",
    intent: "Protect concurrent writes and size reads on an unordered_map with a mutex.",
    code: `#include <mutex>
#include <unordered_map>

class SafeCache {
    std::mutex mtx_;
    std::unordered_map<int, int> data_;
public:
    void put(int key, int val) {
        std::lock_guard<std::mutex>{mtx_};
        data_[key] = val;
    }
    int size() {
        std::lock_guard<std::mutex> lock(mtx_);
        return static_cast<int>(data_.size());
    }
};`,
    bugLines: [9],
    explanation:
      "Omitting a variable name constructs a temporary lock_guard whose destructor runs immediately at the semicolon on line 9, leaving data_[key] = val completely unprotected by the mutex.",
    fix: `        std::lock_guard<std::mutex> lock(mtx_);`,
    category: "concurrency",
    difficulty: "hard",
  },
  {
    id: "cpp-ai-remove-without-erase",
    title: "std::remove_if Called Without Container Erase",
    language: "cpp",
    intent: "Remove all negative integers from the scores vector in place.",
    code: `#include <algorithm>
#include <vector>

void stripNegativeScores(std::vector<int>& scores) {
    if (scores.empty()) {
        return;
    }
    std::remove_if(scores.begin(), scores.end(), [](int s) {
        return s < 0;
    });
}`,
    bugLines: [8, 9, 10],
    explanation:
      "std::remove_if cannot alter a container's size; it only compacts kept items forward and leaves unspecified trailing elements behind unless combined with scores.erase(..., scores.end()).",
    fix: `    scores.erase(std::remove_if(scores.begin(), scores.end(), [](int s) {
        return s < 0;
    }), scores.end());`,
    category: "ai-hallucination",
    difficulty: "medium",
  },
];
