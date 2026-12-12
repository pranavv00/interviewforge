export interface GlossaryTerm {
  term: string;
  definition: string;
  href?: string;
  level: "beginner" | "intermediate" | "advanced";
}

export const GLOSSARY: GlossaryTerm[] = [
  // ======================== DSA (25) ========================
  {
    term: "Amortized complexity",
    definition:
      "The average cost per operation over a long sequence of calls, even if an occasional step is expensive. For example, appending to a dynamic array is O(1) amortized because rare resizing copies get spread across many cheap inserts.",
    level: "intermediate",
  },
  {
    term: "Array",
    definition:
      "A list of items stored side by side in memory so you can jump to any item instantly by its numbered position (index). Great for fast reads, while inserting in the middle requires shifting later items.",
    href: "/dsa/arrays/basics",
    level: "beginner",
  },
  {
    term: "Backtracking",
    definition:
      "A trial-and-error search technique that builds a candidate answer step by step and undoes the last choice as soon as it hits a dead end. Commonly used to list all valid subsets, permutations, or puzzle placements.",
    href: "/dsa/recursion-backtracking/subsets-permutations",
    level: "intermediate",
  },
  {
    term: "BFS (Breadth-First Search)",
    definition:
      "A graph and tree traversal that explores all neighbors one step away before moving two steps away, using a queue. Because it expands in rings, it guarantees the shortest path when every step costs the same.",
    href: "/dsa/graphs/bfs-dfs",
    level: "intermediate",
  },
  {
    term: "Big-O notation",
    definition:
      "A shorthand for how an algorithm's work or memory grows as the input size gets larger. It focuses on growth shape—such as constant O(1), linear O(n), or quadratic O(n^2)—rather than exact clock seconds.",
    href: "/dsa/fundamentals/reading-big-o",
    level: "beginner",
  },
  {
    term: "Binary search",
    definition:
      "A fast search method on sorted data that checks the middle element and throws away half the remaining options on every step. Finding one item among a million takes roughly twenty checks instead of a million.",
    href: "/dsa/searching/binary-search",
    level: "beginner",
  },
  {
    term: "Binary search tree (BST)",
    definition:
      "A tree where every node's left subtree holds smaller values and its right subtree holds larger values. When balanced, searching, inserting, and deleting all take O(log n) time.",
    href: "/dsa/trees/binary-search-tree",
    level: "intermediate",
  },
  {
    term: "DFS (Depth-First Search)",
    definition:
      "A graph and tree traversal that follows one path as deep as possible before backing up to try another branch. Often written cleanly with recursion or an explicit stack.",
    href: "/dsa/graphs/bfs-dfs",
    level: "intermediate",
  },
  {
    term: "Dynamic programming",
    definition:
      "A problem-solving technique that breaks a hard task into overlapping subproblems and saves each sub-answer so it is never computed twice. Works when a global answer can be built from optimal answers to smaller pieces.",
    href: "/dsa/dynamic-programming/memoization-vs-tabulation",
    level: "intermediate",
  },
  {
    term: "Greedy algorithm",
    definition:
      "An approach that picks whichever option looks best right now without reconsidering earlier choices. Fast and simple when a local best choice always leads to the best overall answer.",
    href: "/dsa/greedy/basics",
    level: "intermediate",
  },
  {
    term: "Hash map",
    definition:
      "A key-value lookup table (like a Python dict or JavaScript Map) that turns each key into an array slot using a hash function. Gives O(1) average time to insert, look up, or delete items.",
    href: "/dsa/hashing/hashmap",
    level: "beginner",
  },
  {
    term: "Heap",
    definition:
      "A tree-like structure kept inside an array that always places the smallest item (min-heap) or largest item (max-heap) at the top. Lets you peek at the extreme item in O(1) and add or remove in O(log n).",
    href: "/dsa/heaps/basics",
    level: "intermediate",
  },
  {
    term: "Linked list",
    definition:
      "A chain of nodes where each node holds a value and a link to the next node instead of sitting next to each other in memory. Makes inserting at the ends fast, though jumping to the k-th item requires walking from the front.",
    href: "/dsa/linked-list/singly-linked-list",
    level: "beginner",
  },
  {
    term: "Memoization",
    definition:
      "Saving the return value of a recursive function by its inputs (top-down caching) so repeated calls return immediately instead of recomputing the same work.",
    href: "/dsa/dynamic-programming/memoization-vs-tabulation",
    level: "intermediate",
  },
  {
    term: "Monotonic stack",
    definition:
      "A stack kept strictly increasing or decreasing by popping elements whenever a new value breaks the order. Used to find the next greater or next smaller element for every item in a single O(n) pass.",
    href: "/dsa/stack-queue/monotonic-stack",
    level: "intermediate",
  },
  {
    term: "Pointer",
    definition:
      "Either a variable that stores a memory address (in languages like C++) or an index variable tracking a current position inside an array or linked list during traversal.",
    href: "/dsa/arrays/two-pointer",
    level: "beginner",
  },
  {
    term: "Prefix sum",
    definition:
      "A precomputed array where each slot stores the running total of all earlier elements. Lets you calculate the sum of any contiguous range [L, R] with one subtraction in O(1) time.",
    href: "/dsa/arrays/prefix-sum",
    level: "intermediate",
  },
  {
    term: "Queue",
    definition:
      "A first-in, first-out (FIFO) waiting line where new items join the back and items leave from the front. Essential for breadth-first search and buffering tasks in arrival order.",
    href: "/dsa/stack-queue/queue",
    level: "beginner",
  },
  {
    term: "Recursion",
    definition:
      "A function solving a problem by calling itself on a smaller version of the same input until it hits a simple stopping condition called the base case.",
    href: "/dsa/fundamentals/recursion-basics",
    level: "beginner",
  },
  {
    term: "Sliding window",
    definition:
      "A two-pointer pattern that maintains a contiguous slice of an array or string and slides its edges forward instead of recalculating from scratch. Turns nested loops into a single O(n) scan.",
    href: "/dsa/arrays/sliding-window",
    level: "intermediate",
  },
  {
    term: "Space complexity",
    definition:
      "How much extra memory an algorithm needs as input size grows, including temporary data structures and the recursive call stack.",
    href: "/dsa/fundamentals/space-complexity",
    level: "beginner",
  },
  {
    term: "Stack",
    definition:
      "A last-in, first-out (LIFO) container where items are added to and removed from the top, like a pile of plates. Used for matching brackets, undo history, and tracking active function calls.",
    href: "/dsa/stack-queue/stack",
    level: "beginner",
  },
  {
    term: "Topological sort",
    definition:
      "A linear ordering of tasks in a directed graph with no cycles so that every prerequisite appears before the tasks that depend on it.",
    level: "intermediate",
  },
  {
    term: "Trie (prefix tree)",
    definition:
      "A character-by-character tree that stores a dictionary of strings so words sharing a prefix share the same path from the root. Enables autocomplete and prefix lookups in time proportional only to word length.",
    href: "/dsa/advanced/trie-prefix-tree",
    level: "advanced",
  },
  {
    term: "Union-Find (Disjoint Set)",
    definition:
      "A data structure that tracks groups of connected items and supports merging two groups or checking whether two items belong to the same group in near-constant time.",
    href: "/dsa/advanced/disjoint-set-union",
    level: "advanced",
  },

  // ======================== SYSTEM DESIGN (25) ========================
  {
    term: "ACID",
    definition:
      "Four guarantees relational databases offer for transactions: Atomicity (all or nothing), Consistency (valid rules preserved), Isolation (concurrent work stays safe), and Durability (committed writes survive crashes).",
    href: "/system-design/core-components/database-basics",
    level: "beginner",
  },
  {
    term: "API gateway",
    definition:
      "A single front door in front of backend services that routes incoming requests, checks authentication, enforces rate limits, and logs traffic in one place.",
    href: "/system-design/core-components/api-gateway",
    level: "beginner",
  },
  {
    term: "Backpressure",
    definition:
      "A signal or mechanism that slows down upstream producers when a downstream service or queue is falling behind, preventing memory exhaustion and cascading crashes.",
    level: "advanced",
  },
  {
    term: "Cache invalidation",
    definition:
      "Removing or updating stale entries in a cache after the underlying database changes so users do not keep reading outdated data.",
    href: "/system-design/caching-strategies/cache-aside",
    level: "intermediate",
  },
  {
    term: "Caching",
    definition:
      "Storing copies of frequently read data in fast memory (RAM) instead of querying slower disk storage every time. Cuts response latency and reduces load on databases.",
    href: "/system-design/core-components/caching",
    level: "beginner",
  },
  {
    term: "CAP theorem",
    definition:
      "A distributed systems rule stating that when a network split (partition) breaks communication between servers, a data store must choose between returning consistent latest data or staying available with possibly stale data.",
    href: "/system-design/advanced/cap-theorem",
    level: "intermediate",
  },
  {
    term: "CDN (Content Delivery Network)",
    definition:
      "A global network of edge servers that caches images, videos, and web assets physically close to users so pages load quickly without crossing an ocean for every file.",
    href: "/system-design/core-components/cdn",
    level: "beginner",
  },
  {
    term: "Circuit breaker",
    definition:
      "A safety switch that stops calling a failing downstream dependency for a cooldown period after repeated errors, failing fast or serving a fallback so the caller does not lock up too.",
    href: "/system-design/system-reliability/circuit-breaker",
    level: "intermediate",
  },
  {
    term: "Consistency",
    definition:
      "How quickly and strictly all database copies agree on the latest value after a write—ranging from strong consistency (every read sees the newest write) to eventual consistency (copies catch up shortly after).",
    href: "/system-design/databases/consistency-models",
    level: "advanced",
  },
  {
    term: "Consistent hashing",
    definition:
      "A way of placing servers and keys on a virtual ring so adding or removing a server only moves a small fraction of keys instead of reshuffling the whole cache or database cluster.",
    href: "/system-design/scalability-patterns/consistent-hashing",
    level: "advanced",
  },
  {
    term: "DNS (Domain Name System)",
    definition:
      "The internet's address book that translates human-readable names like example.com into numerical IP addresses that computers use to route packets.",
    href: "/system-design/networking/dns",
    level: "beginner",
  },
  {
    term: "Event sourcing",
    definition:
      "Storing every state change as an append-only log of immutable events (such as money deposited or withdrawn) rather than overwriting only the latest row, allowing you to replay or audit history.",
    href: "/system-design/architecture-patterns/event-driven-architecture",
    level: "advanced",
  },
  {
    term: "Horizontal scaling",
    definition:
      "Adding more machines to share traffic instead of upgrading a single machine with bigger hardware. Requires keeping application servers stateless so any server can handle any request.",
    href: "/system-design/scalability-patterns/horizontal-scaling",
    level: "beginner",
  },
  {
    term: "HTTP / HTTPS",
    definition:
      "The standard request-and-response protocol browsers and APIs use to exchange data over the web. HTTPS adds TLS encryption so traffic cannot be read or altered in transit.",
    href: "/system-design/networking/http-vs-https",
    level: "beginner",
  },
  {
    term: "Idempotency",
    definition:
      "A property where performing the same request multiple times produces the exact same outcome as running it once. Vital for safely retrying payments or writes after network timeouts.",
    href: "/system-design/system-reliability/retries-backoff",
    level: "intermediate",
  },
  {
    term: "Latency",
    definition:
      "How long a single request takes from the moment it is sent until a response comes back, usually measured in milliseconds.",
    href: "/system-design/fundamentals/latency-vs-throughput",
    level: "beginner",
  },
  {
    term: "Load balancer",
    definition:
      "A traffic router sitting in front of a pool of servers that spreads incoming requests across healthy machines and stops sending work to any server that stops responding.",
    href: "/system-design/core-components/load-balancer",
    level: "beginner",
  },
  {
    term: "Message queue",
    definition:
      "A buffer that holds tasks sent by one service until background workers are ready to process them. Smooths out traffic spikes and keeps slow jobs like sending emails from blocking user requests.",
    href: "/system-design/core-components/message-queue",
    level: "beginner",
  },
  {
    term: "p99 latency",
    definition:
      "The response time at the 99th percentile—meaning 99% of requests finish faster than this number and the slowest 1% take longer. Used instead of averages because rare slow requests hurt real users.",
    level: "intermediate",
  },
  {
    term: "Pub/Sub (Publish-Subscribe)",
    definition:
      "A messaging pattern where senders publish events to a named topic without knowing who is listening, and any number of independent subscriber services receive copies.",
    href: "/system-design/architecture-patterns/pub-sub",
    level: "intermediate",
  },
  {
    term: "Rate limiting",
    definition:
      "Capping how many requests a user, IP, or API key can send within a time window to stop abuse, protect downstream databases, and keep traffic fair.",
    href: "/system-design/system-reliability/rate-limiting",
    level: "intermediate",
  },
  {
    term: "Replication",
    definition:
      "Keeping live copies of a database on multiple machines so reads can scale across replicas and a backup can take over if the primary machine fails.",
    href: "/system-design/databases/replication",
    level: "intermediate",
  },
  {
    term: "Sharding",
    definition:
      "Splitting one large database across multiple separate servers by a shard key (such as user ID) so no single machine has to hold all rows or handle every write.",
    href: "/system-design/databases/sharding",
    level: "intermediate",
  },
  {
    term: "SQL vs NoSQL",
    definition:
      "Relational databases (SQL) organize data into strict tables with joins and strong ACID transactions, while non-relational stores (NoSQL) trade strict schemas or joins for flexible records and easier horizontal sharding.",
    href: "/system-design/databases/sql-vs-nosql",
    level: "beginner",
  },
  {
    term: "Throughput",
    definition:
      "How much total work a system finishes per second—often measured in queries per second (QPS) or messages processed per second.",
    href: "/system-design/fundamentals/latency-vs-throughput",
    level: "beginner",
  },

  // ======================== AI ENGINEERING (23) ========================
  {
    term: "Agent",
    definition:
      "An LLM system running in a loop that plans steps, calls external tools, reads the results, and decides what to do next until the task is complete or a step limit is reached.",
    href: "/ai-engineering/agents/what-is-an-agent",
    level: "beginner",
  },
  {
    term: "Chunking",
    definition:
      "Splitting long documents into smaller, self-contained pieces before indexing them for retrieval so a search system returns focused passages rather than overwhelming the prompt.",
    href: "/ai-engineering/retrieval/chunking-and-retrieval-quality",
    level: "intermediate",
  },
  {
    term: "Context window",
    definition:
      "The maximum number of tokens (input prompt plus generated output) a language model can hold and attend to in a single request.",
    href: "/ai-engineering/foundations/how-llms-work",
    level: "beginner",
  },
  {
    term: "Embedding",
    definition:
      "A list of numbers (a dense vector) produced by a model to capture the meaning of text so semantically similar passages sit close together in vector space.",
    href: "/ai-engineering/retrieval/embeddings-and-vector-search",
    level: "intermediate",
  },
  {
    term: "Eval (evaluation)",
    definition:
      "An automated test suite of realistic inputs and scoring rubrics used to measure AI quality and catch regressions whenever prompts, models, or retrieval settings change.",
    href: "/ai-engineering/production/evals",
    level: "intermediate",
  },
  {
    term: "Few-shot prompting",
    definition:
      "Including two to five concrete input-and-output examples inside a prompt to show the model your exact formatting, edge-case rules, or classification boundaries.",
    href: "/ai-engineering/foundations/prompting-for-engineers",
    level: "beginner",
  },
  {
    term: "Guardrails",
    definition:
      "Input and output checks placed around an LLM—such as schema validation, PII redaction, permission checks, and safety filters—to block harmful or invalid actions before they reach users or tools.",
    href: "/ai-engineering/production/guardrails-and-safety",
    level: "intermediate",
  },
  {
    term: "Hallucination",
    definition:
      "When a language model states false, unsupported, or made-up facts, citations, or API parameters with high confidence because it predicts plausible text rather than verifying truth.",
    href: "/ai-engineering/retrieval/rag-failure-modes",
    level: "beginner",
  },
  {
    term: "KV cache",
    definition:
      "GPU memory that saves previously computed attention Keys and Values for earlier tokens in a prompt so the model does not recompute the entire conversation on every new output token.",
    href: "/ai-engineering/foundations/how-llms-work",
    level: "advanced",
  },
  {
    term: "LLM (Large Language Model)",
    definition:
      "A neural network trained on massive text corpora to predict the next token in a sequence, enabling it to answer questions, summarize text, write code, and call tools.",
    href: "/ai-engineering/foundations/how-llms-work",
    level: "beginner",
  },
  {
    term: "MCP (Model Context Protocol)",
    definition:
      "An open standard that lets AI host applications connect to external tools, data resources, and prompts through a consistent client-server interface instead of custom one-off glue code.",
    href: "/ai-engineering/agents/model-context-protocol",
    level: "intermediate",
  },
  {
    term: "Observability (AI tracing)",
    definition:
      "Recording every step of an AI request—prompts, retrieved documents, tool calls, token counts, and latencies—so engineers can debug failures and track cost per feature.",
    href: "/ai-engineering/production/observability-and-cost",
    level: "intermediate",
  },
  {
    term: "Prompt injection",
    definition:
      "An attack where untrusted user text or retrieved documents sneak hidden instructions into a prompt to trick the model into ignoring system rules or misusing tools.",
    href: "/ai-engineering/production/guardrails-and-safety",
    level: "intermediate",
  },
  {
    term: "RAG (Retrieval-Augmented Generation)",
    definition:
      "A pattern that searches your own documents for relevant passages at query time and injects them into the prompt so the LLM answers using up-to-date, verifiable facts.",
    href: "/ai-engineering/retrieval/rag-fundamentals",
    level: "beginner",
  },
  {
    term: "Reranking",
    definition:
      "A second-stage scoring pass in search that takes the top candidate passages from a fast initial retrieval and scores each query-document pair carefully for higher relevance.",
    href: "/ai-engineering/retrieval/chunking-and-retrieval-quality",
    level: "intermediate",
  },
  {
    term: "Semantic caching",
    definition:
      "Caching LLM responses keyed by the meaning (embedding similarity) of the question rather than exact character matches, saving cost and latency when different users ask the same thing differently.",
    href: "/ai-engineering/production/observability-and-cost",
    level: "advanced",
  },
  {
    term: "Structured output",
    definition:
      "Constraining an LLM to emit JSON matching a strict schema so downstream code can parse fields reliably without brittle string matching.",
    href: "/ai-engineering/foundations/prompting-for-engineers",
    level: "beginner",
  },
  {
    term: "System prompt",
    definition:
      "High-priority instructions sent separately from user messages to define the model's rules, role, refusal boundaries, and output format.",
    href: "/ai-engineering/foundations/prompting-for-engineers",
    level: "beginner",
  },
  {
    term: "Temperature",
    definition:
      "A sampling setting that controls randomness when picking the next token: near 0 produces steady, repeatable answers for extraction or code, while higher values increase variety.",
    href: "/ai-engineering/foundations/how-llms-work",
    level: "beginner",
  },
  {
    term: "Token",
    definition:
      "A small chunk of text—roughly three-quarters of an English word on average—that language models use as their basic unit for reading input, generating output, and billing cost.",
    href: "/ai-engineering/foundations/tokens-cost-and-latency",
    level: "beginner",
  },
  {
    term: "Tool calling (function calling)",
    definition:
      "Allowing an LLM to request structured calls to functions you define (such as querying a database or running a search), which your application executes safely and feeds back into the conversation.",
    href: "/ai-engineering/agents/tool-use-and-function-calling",
    level: "intermediate",
  },
  {
    term: "TTFT (Time to First Token)",
    definition:
      "How long a user waits after sending a prompt before the very first response token appears on screen, driven mainly by prompt processing (prefill) and network overhead.",
    href: "/ai-engineering/production/latency-optimization",
    level: "intermediate",
  },
  {
    term: "Vector search",
    definition:
      "Finding stored items whose embedding vectors are closest to a query vector, letting search match meaning and concepts even when exact keywords differ.",
    href: "/ai-engineering/retrieval/embeddings-and-vector-search",
    level: "intermediate",
  },
];
