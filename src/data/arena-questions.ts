export interface Question {
  id: number;
  question: string;
  options: string[];
  answer: number; // Index of the correct option
  category: 'DSA' | 'System Design' | 'Languages';
  subCategory?: string;
}

export const ARENA_QUESTIONS: Question[] = [
  // --- DSA (50 Questions) ---
  {
    id: 1,
    category: "DSA",
    question: "What is the time complexity of searching an element in a balanced BST?",
    options: ["O(n)", "O(log n)", "O(1)", "O(n log n)"],
    answer: 1
  },
  {
    id: 2,
    category: "DSA",
    question: "Which data structure is used for BFS of a graph?",
    options: ["Stack", "Queue", "Priority Queue", "Linked List"],
    answer: 1
  },
  {
    id: 3,
    category: "DSA",
    question: "How much call stack space does recursive DFS use on a tree of height h?",
    options: ["O(1)", "O(n)", "O(log n)", "O(h) where h is height"],
    answer: 3
  },
  {
    id: 4,
    category: "DSA",
    question: "What is the time complexity of Merge Sort?",
    options: ["O(n)", "O(n^2)", "O(log n)", "O(n log n)"],
    answer: 3
  },
  {
    id: 5,
    category: "DSA",
    question: "Which data structure is best for implementing a LRU cache?",
    options: ["Hash Map + Doubly Linked List", "Stack + Queue", "Array + BST", "Priority Queue"],
    answer: 0
  },
  {
    id: 6,
    category: "DSA",
    question: "How do you detect a cycle in a directed graph?",
    options: ["BFS only", "DFS with recursion stack", "Union-Find", "Prim's Algorithm"],
    answer: 1
  },
  {
    id: 7,
    category: "DSA",
    question: "What is the time complexity of inserting a node in a heap?",
    options: ["O(1)", "O(n)", "O(log n)", "O(n log n)"],
    answer: 2
  },
  {
    id: 8,
    category: "DSA",
    question: "Which algorithm is used to find the shortest path in a weighted graph without negative edges?",
    options: ["Kruskal's", "Dijkstra's", "Bellman-Ford", "Floyd-Warshall"],
    answer: 1
  },
  {
    id: 9,
    category: "DSA",
    question: "In what order does a post-order traversal visit nodes?",
    options: ["Root, Left, Right", "Left, Root, Right", "Left, Right, Root", "Right, Left, Root"],
    answer: 2
  },
  {
    id: 10,
    category: "DSA",
    question: "What is the worst-case time complexity of Quick Sort?",
    options: ["O(n log n)", "O(n^2)", "O(n)", "O(log n)"],
    answer: 1
  },
  { id: 11, category: "DSA", question: "Which sorting algorithm is stable and runs in O(n) for integer keys in the range 1 to n?", options: ["Counting Sort", "Quick Sort", "Heap Sort", "Selection Sort"], answer: 0 },
  { id: 12, category: "DSA", question: "What is the height of a balanced tree with n nodes?", options: ["O(n)", "O(log n)", "O(sqrt n)", "O(n log n)"], answer: 1 },
  { id: 13, category: "DSA", question: "Which data structure uses LIFO (Last-In-First-Out)?", options: ["Queue", "Stack", "Linked List", "Tree"], answer: 1 },
  { id: 14, category: "DSA", question: "Which algorithm finds the Minimum Spanning Tree?", options: ["Dijkstra's", "Kruskal's", "BFS", "Floyd-Warshall"], answer: 1 },
  { id: 15, category: "DSA", question: "What is the time complexity to find an element in a Hash Map (average case)?", options: ["O(1)", "O(n)", "O(log n)", "O(n^2)"], answer: 0 },
  { id: 16, category: "DSA", question: "A deque is a:", options: ["Single-ended queue", "Double-ended queue", "Priority queue", "Circular linked list"], answer: 1 },
  { id: 17, category: "DSA", question: "The process of building a heap from an array takes:", options: ["O(n log n)", "O(n)", "O(log n)", "O(n^2)"], answer: 1 },
  { id: 18, category: "DSA", question: "An AVL tree is a self-balancing:", options: ["B-Tree", "Binary Search Tree", "Red-Black Tree", "Heap"], answer: 1 },
  { id: 19, category: "DSA", question: "Which of these is not a greedy algorithm?", options: ["Huffman Coding", "Prim's Algorithm", "0/1 Knapsack", "Dijkstra's"], answer: 2 },
  { id: 20, category: "DSA", question: "What is the average stack space for randomized, in-place Quick Sort?", options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"], answer: 1 },
  { id: 21, category: "DSA", question: "Kadane's algorithm is used for:", options: ["Shortest Path", "Maximum Subarray Sum", "String Matching", "Cycle Detection"], answer: 1 },
  { id: 22, category: "DSA", question: "Boyer-Moore is an algorithm for:", options: ["Sorting", "Graph Traversal", "String Searching", "Clustering"], answer: 2 },
  { id: 23, category: "DSA", question: "What is the load factor in a Hash Table?", options: ["Number of entries / Number of slots", "Number of slots / Number of entries", "Search time / Insertion time", "None of these"], answer: 0 },
  { id: 24, category: "DSA", question: "A Binary Search Tree with n nodes has how many leaves?", options: ["n/2", "At least 1", "Exactly n-1", "Always log n"], answer: 1 },
  { id: 25, category: "DSA", question: "Which data structure is used to solve the Tower of Hanoi?", options: ["Queue", "Tree", "Stack", "Graph"], answer: 2 },
  { id: 26, category: "DSA", question: "Fibonacci sequence can be optimized using:", options: ["Backtracking", "Dynamic Programming", "Greedy", "BFS"], answer: 1 },
  { id: 27, category: "DSA", question: "What is the degree of a node in a rooted tree?", options: ["Number of children", "Number of siblings", "Distance from root", "Height of subtree"], answer: 0 },
  { id: 28, category: "DSA", question: "Floyd-Warshall algorithm finds:", options: ["Single source shortest path", "All pairs shortest path", "MST", "Topological Sort"], answer: 1 },
  { id: 29, category: "DSA", question: "Trie data structure is commonly used for:", options: ["Storing numbers", "Prefix matching", "Sorting arrays", "Image processing"], answer: 1 },
  { id: 30, category: "DSA", question: "In a Red-Black Tree, the root is always:", options: ["Red", "Black", "Either", "Null"], answer: 1 },
  { id: 31, category: "DSA", question: "Which algorithm is used for Topological Sorting?", options: ["Kahn's Algorithm", "Bellman-Ford", "A* Search", "Heap Sort"], answer: 0 },
  { id: 32, category: "DSA", question: "A linked list is better than an array for:", options: ["Random access", "Constant time insertions", "Binary search", "Cache locality"], answer: 1 },
  { id: 33, category: "DSA", question: "Which traversal level-by-level visits nodes?", options: ["In-order", "Pre-order", "Breadth-First Search", "Depth-First Search"], answer: 2 },
  { id: 34, category: "DSA", question: "Complexity of searching in a Hash Table with collisions (worst case):", options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"], answer: 2 },
  { id: 35, category: "DSA", question: "A Huffman tree is a:", options: ["Full binary tree", "Complete binary tree", "B+ Tree", "Segment Tree"], answer: 0 },
  { id: 36, category: "DSA", question: "Backtracking uses which paradigm?", options: ["Recursion", "Iterative", "Divide and Conquer", "Greedy"], answer: 0 },
  { id: 37, category: "DSA", question: "Sparse matrices are handled efficiently using:", options: ["Arrays", "Linked Lists", "Stacks", "Heaps"], answer: 1 },
  { id: 38, category: "DSA", question: "What is a 'sink' node in a graph?", options: ["Node with no incoming edges", "Node with no outgoing edges", "Cycle center", "Root node"], answer: 1 },
  { id: 39, category: "DSA", question: "A circular queue is implemented using:", options: ["Modulo arithmetic", "Bitwise OR", "Dynamic arrays", "Stacks"], answer: 0 },
  { id: 40, category: "DSA", question: "In a min-heap, the smallest item is at:", options: ["Leaf", "Root", "Middle", "Random index"], answer: 1 },
  { id: 41, category: "DSA", question: "Algorithm for finding the longest common subsequence?", options: ["Greedy", "Dynamic Programming", "Divide and Conquer", "None"], answer: 1 },
  { id: 42, category: "DSA", question: "What is the time complexity of building a Prefix Sum array?", options: ["O(1)", "O(n)", "O(log n)", "O(n log n)"], answer: 1 },
  { id: 43, category: "DSA", question: "Which sort uses a gap sequence?", options: ["Bubble Sort", "Shell Sort", "Merge Sort", "Quick Sort"], answer: 1 },
  { id: 44, category: "DSA", question: "Bit manipulation 'x & (x-1)' is used to:", options: ["Double x", "Clear the rightmost set bit", "Swap x with x-1", "Check if x is odd"], answer: 1 },
  { id: 45, category: "DSA", question: "Difference between BFS and Dijkstra's for shortest path?", options: ["BFS is for weighted graphs", "Dijkstra's handles weights", "No difference", "BFS is slower"], answer: 1 },
  { id: 46, category: "DSA", question: "Fenwick Tree is also known as:", options: ["Binary Indexed Tree", "Segment Tree", "Interval Tree", "Red-Black Tree"], answer: 0 },
  { id: 47, category: "DSA", question: "Worst case of Binary Search happens when:", options: ["Item is in middle", "Item is not present", "Array is sorted", "Array is large"], answer: 1 },
  { id: 48, category: "DSA", question: "A graph with no cycles is called:", options: ["Acyclic", "Full", "Complete", "Simple"], answer: 0 },
  { id: 49, category: "DSA", question: "How many edges in a tree with n nodes?", options: ["n", "n-1", "n+1", "2n"], answer: 1 },
  { id: 50, category: "DSA", question: "Interpolation search is faster than Binary search if:", options: ["Data is random", "Data is uniformly distributed", "Array is unsorted", "None"], answer: 1 },

  // --- System Design (50 Questions) ---
  {
    id: 51,
    category: "System Design",
    question: "What is horizontal scaling?",
    options: ["Adding RAM to one server", "Adding more servers to the pool", "Improving CPU speed", "Optimizing DB queries"],
    answer: 1
  },
  {
    id: 52,
    category: "System Design",
    question: "What does a Load Balancer do?",
    options: ["Encodes videos", "Distributes traffic across servers", "Backs up data", "Speeds up CPU"],
    answer: 1
  },
  {
    id: 53,
    category: "System Design",
    question: "Which consistency model allows replicas to lag but guarantees convergence once writes stop?",
    options: ["Strong", "Eventual", "Causal", "Sequential"],
    answer: 1
  },
  {
    id: 54,
    category: "System Design",
    question: "What is the purpose of a CDN?",
    options: ["Content Delivery Network to reduce latency", "Database backup", "Firewall", "CPU optimization"],
    answer: 0
  },
  {
    id: 55,
    category: "System Design",
    question: "What does ACID stand for in databases?",
    options: ["Atomicity, Consistency, Independence, Durability", "Atomicity, Consistency, Isolation, Durability", "Access, Control, isolation, Durability", "None"],
    answer: 1
  },
  { id: 56, category: "System Design", question: "What is 'Sharding'?", options: ["Horizontally partitioning data", "Vertically partitioning data", "Database replication", "Caching"], answer: 0 },
  { id: 57, category: "System Design", question: "What is the CAP Theorem?", options: ["Consistency, Availability, Partition Tolerance", "Control, Access, Performance", "Capacity, Availability, Persistence", "None"], answer: 0 },
  { id: 58, category: "System Design", question: "Which protocol is used for real-time bidirectional communication?", options: ["HTTP", "WebSockets", "FTP", "SMTP"], answer: 1 },
  { id: 59, category: "System Design", question: "What is a 'Message Queue' used for?", options: ["Asynchronous processing", "Synchronous DB calls", "Staging code", "CPU scheduling"], answer: 0 },
  { id: 60, category: "System Design", question: "Which DB is best for social network connections?", options: ["Relational", "Key-Value", "Graph", "Document"], answer: 2 },
  { id: 61, category: "System Design", question: "What is 'Microservices Architecture'?", options: ["One big codebase", "Modular, small independent services", "Using small servers", "Tiny databases"], answer: 1 },
  { id: 62, category: "System Design", question: "What is the purpose of 'Reverse Proxy'?", options: ["Hide server identity and cache requests", "Hide client identity", "Database replication", "None"], answer: 0 },
  { id: 63, category: "System Design", question: "What is 'Rate Limiting'?", options: ["Limiting CPU usage", "Limiting the number of requests a user can make", "Slowing down the internet", "DB query optimization"], answer: 1 },
  { id: 64, category: "System Design", question: "What is 'Zookeeper' used for in distributed systems?", options: ["Configuration and synchronization", "Content storage", "Video encoding", "CSS styling"], answer: 0 },
  { id: 65, category: "System Design", question: "What is 'DNS'?", options: ["Domain Name System (converts names to IPs)", "Data Network Storage", "Dynamic Node Server", "None"], answer: 0 },
  { id: 66, category: "System Design", question: "What is 'Cache Invalidation'?", options: ["Compressing cached data", "Marking stale entries invalid", "Turning off cache", "DB backup"], answer: 1 },
  { id: 67, category: "System Design", question: "What is 'Optimistic Locking'?", options: ["Assuming no conflict, check at commit", "Locking all records immediately", "No locking at all", "None"], answer: 0 },
  { id: 68, category: "System Design", question: "What is 'Idempotency' in APIs?", options: ["Multiple identical requests have the same effect as one", "API is always available", "API is fast", "None"], answer: 0 },
  { id: 69, category: "System Design", question: "What is 'Consistent Hashing'?", options: ["Placing keys and nodes on a ring to reduce remapping", "Hashing passwords", "Linear hashing", "None"], answer: 0 },
  { id: 70, category: "System Design", question: "What is 'Stateless Architecture'?", options: ["Server doesn't store user session data", "Server has no database", "Server doesn't have an IP", "None"], answer: 0 },
  { id: 71, category: "System Design", question: "What is 'Gossip Protocol' used for?", options: ["Propagating information in distributed systems", "Social media feeds", "Security check", "None"], answer: 0 },
  { id: 72, category: "System Design", question: "What is 'ETL'?", options: ["Extract, Transform, Load", "Entry, Test, Logout", "External Traffic Link", "None"], answer: 0 },
  { id: 73, category: "System Design", question: "What is 'CQRS'?", options: ["Command Query Responsibility Segregation", "Control Query Response System", "Common Query React Script", "None"], answer: 0 },
  { id: 74, category: "System Design", question: "What is a 'Circuit Breaker' in microservices?", options: ["Stops calls to a failing service", "Turns off power", "Limits network speed", "None"], answer: 0 },
  { id: 75, category: "System Design", question: "What is 'Sticky Session'?", options: ["Directing user to same server for a session", "Session that never expires", "Encrypted session", "None"], answer: 0 },
  { id: 76, category: "System Design", question: "Difference between SQL and NoSQL?", options: ["Relational vs Non-relational", "Fast vs Slow", "Old vs New", "None"], answer: 0 },
  { id: 77, category: "System Design", question: "What is 'Data Redundancy'?", options: ["Storing extra copies of data for safety", "Deleting old data", "Data errors", "None"], answer: 0 },
  { id: 78, category: "System Design", question: "What is 'Throughput'?", options: ["Rate of successful message delivery", "Latency of request", "Server size", "None"], answer: 0 },
  { id: 79, category: "System Design", question: "What is 'Availability' (SLA 99.9%)?", options: ["Uptime of the system", "System speed", "System security", "None"], answer: 0 },
  { id: 80, category: "System Design", question: "What is 'Pub/Sub' model?", options: ["Publisher/Subscriber messaging", "Public/Subnet network", "Published/Submit logs", "None"], answer: 0 },
  { id: 81, category: "System Design", question: "What is 'Bloom Filter'?", options: ["Space-efficient probabilistic data structure", "Image filter", "Search algorithm", "None"], answer: 0 },
  { id: 82, category: "System Design", question: "What is 'Log Aggregation'?", options: ["Collecting logs from various sources into one", "Deleting logs", "Encryption", "None"], answer: 0 },
  { id: 83, category: "System Design", question: "What is 'REST'?", options: ["Representational State Transfer", "Request Send Transfer", "Real Software Tool", "None"], answer: 0 },
  { id: 84, category: "System Design", question: "What is 'gRPC'?", options: ["High-performance RPC framework", "Google RPC", "Graph RPC", "None"], answer: 0 },
  { id: 85, category: "System Design", question: "What is 'Service Discovery'?", options: ["Detecting network addresses of service instances", "Finding bugs", "Finding APIs", "None"], answer: 0 },
  { id: 86, category: "System Design", question: "What is 'Blue-Green Deployment'?", options: ["Two identical production environments", "Changing colors of UI", "Beta testing", "None"], answer: 0 },
  { id: 87, category: "System Design", question: "What is 'Canary Release'?", options: ["Rolling out to small subset of users first", "Releasing bird sounds", "Emergency fix", "None"], answer: 0 },
  { id: 88, category: "System Design", question: "What is 'API Gateway'?", options: ["Single entry point for all clients", "A locked port", "A firewall", "None"], answer: 0 },
  { id: 89, category: "System Design", question: "What is 'Data Warehousing'?", options: ["Large-scale data storage for analysis", "Storing hard drives", "Cloud storage", "None"], answer: 0 },
  { id: 90, category: "System Design", question: "What is 'Heartbeat' mechanism?", options: ["Health check of nodes", "Network speed test", "User logging", "None"], answer: 0 },
  { id: 91, category: "System Design", question: "Difference between TCP and UDP?", options: ["Reliable vs Unreliable connectivity", "Fast vs Slow", "Both same", "None"], answer: 0 },
  { id: 92, category: "System Design", question: "What is 'OAuth 2.0' used for?", options: ["Authorization", "Authentication", "Encryption", "Storage"], answer: 0 },
  { id: 93, category: "System Design", question: "What is 'Hot Standby'?", options: ["Backup server ready to take over immediately", "Server that is overheating", "Fast CPU", "None"], answer: 0 },
  { id: 94, category: "System Design", question: "What is 'Write-Ahead Logging' (WAL)?", options: ["Data is written to log before DB", "Logging user actions", "Daily logs", "None"], answer: 0 },
  { id: 95, category: "System Design", question: "What is 'Auto Scaling'?", options: ["Adjusting resources based on load automatically", "Upgrading hardware", "Scaling images", "None"], answer: 0 },
  { id: 96, category: "System Design", question: "What is 'Batch Processing'?", options: ["Running high volume of jobs non-interactively", "Baking cookies", "Deleting files", "None"], answer: 0 },
  { id: 97, category: "System Design", question: "What is 'Single Point of Failure' (SPOF)?", options: ["Any part whose failure causes whole system to stop", "A bug", "A slow server", "None"], answer: 0 },
  { id: 98, category: "System Design", question: "What is 'Object Storage' (S3)?", options: ["Unstructured data storage", "Relational DB", "RAM storage", "None"], answer: 0 },
  { id: 99, category: "System Design", question: "What is 'Kafka'?", options: ["Distributed streaming platform", "A database", "A web server", "None"], answer: 0 },
  { id: 100, category: "System Design", question: "What is 'Containerization' (Docker)?", options: ["Package app and dependencies into container", "Boxing server", "Using containers for storage", "None"], answer: 0 },

  // --- Languages (50 Questions total) ---

  // JavaScript (17)
  { id: 101, category: "Languages", subCategory: "JavaScript", question: "In obj.method(), what is 'this' inside an ordinary unbound method?", options: ["Refers to obj", "Refers to parent object", "Global variable", "None"], answer: 0 },
  { id: 102, category: "Languages", subCategory: "JavaScript", question: "What is a 'Closure'?", options: ["Function with access to outer scope", "Closing a file", "End of script", "None"], answer: 0 },
  { id: 103, category: "Languages", subCategory: "JavaScript", question: "Difference between '==' and '==='?", options: ["Value check vs Value & Type check", "No difference", "Assignment vs Comparison", "None"], answer: 0 },
  { id: 104, category: "Languages", subCategory: "JavaScript", question: "What is 'Hoisting'?", options: ["Variables/Functions moved to top of scope", "Moving files", "Optimizing code", "None"], answer: 0 },
  { id: 105, category: "Languages", subCategory: "JavaScript", question: "What is 'Event Loop'?", options: ["Handles asynchronous callbacks", "Infinite loop", "Replaces recursion", "None"], answer: 0 },
  { id: 106, category: "Languages", subCategory: "JavaScript", question: "What is 'Prototype' in JS?", options: ["Blueprints for objects", "First draft of code", "A function", "None"], answer: 0 },
  { id: 107, category: "Languages", subCategory: "JavaScript", question: "What does 'Promise.all()' do?", options: ["Fulfills with all results or rejects on the first rejection", "Resolves first promise", "Rejects all", "None"], answer: 0 },
  { id: 108, category: "Languages", subCategory: "JavaScript", question: "What is 'NaN'?", options: ["Not a Number", "New and Normal", "Node and Net", "None"], answer: 0 },
  { id: 109, category: "Languages", subCategory: "JavaScript", question: "What is 'Strict Mode'?", options: ["Enhanced error checking", "Faster execution", "Hides code", "None"], answer: 0 },
  { id: 110, category: "Languages", subCategory: "JavaScript", question: "Which API deep-copies nested arrays of numbers in JavaScript?", options: ["structuredClone()", "Object.assign()", "Spread operator", "None"], answer: 0 },
  { id: 111, category: "Languages", subCategory: "JavaScript", question: "Purpose of 'map()'?", options: ["Create new array from transformation", "Iterate over array", "Filter array", "None"], answer: 0 },
  { id: 112, category: "Languages", subCategory: "JavaScript", question: "JS is a ______ language?", options: ["Single-threaded", "Multi-threaded", "Compiled", "None"], answer: 0 },
  { id: 113, category: "Languages", subCategory: "JavaScript", question: "What is 'Temporal Dead Zone'?", options: ["Period before let/const declaration", "End of script", "Error in loop", "None"], answer: 0 },
  { id: 114, category: "Languages", subCategory: "JavaScript", question: "What is 'Shadow DOM'?", options: ["Encapsulated DOM for components", "Invisible UI", "Backup DOM", "None"], answer: 0 },
  { id: 115, category: "Languages", subCategory: "JavaScript", question: "Arrow functions don't have their own:", options: ["'this' context", "Local variables", "Parameters", "Scope"], answer: 0 },
  { id: 116, category: "Languages", subCategory: "JavaScript", question: "Which of these is not a falsy value?", options: ["0", "''", "null", "[]"], answer: 3 },
  { id: 117, category: "Languages", subCategory: "JavaScript", question: "What is 'Currying'?", options: ["Transforming function with multiple args", "Spicing up code", "Looping", "None"], answer: 0 },

  // Java (17)
  { id: 118, category: "Languages", subCategory: "Java", question: "What is JVM?", options: ["Java Virtual Machine", "Java Video Mode", "Java Variable Manager", "None"], answer: 0 },
  { id: 119, category: "Languages", subCategory: "Java", question: "Which keyword is used to inherit a class?", options: ["implements", "extends", "inherits", "using"], answer: 1 },
  { id: 120, category: "Languages", subCategory: "Java", question: "Which Java list synchronizes individual operations by default?", options: ["LinkedList", "ArrayList", "Both LinkedList and ArrayList", "Vector"], answer: 3 },
  { id: 121, category: "Languages", subCategory: "Java", question: "What is 'Abstaction'?", options: ["Hiding internal details", "Code duplication", "Inheritance", "None"], answer: 0 },
  { id: 122, category: "Languages", subCategory: "Java", question: "What is 'Polymorphism'?", options: ["One task in multiple ways", "Multiple tasks in one way", "Inheritance", "None"], answer: 0 },
  { id: 123, category: "Languages", subCategory: "Java", question: "What is 'Static' keyword?", options: ["Belongs to class, not instance", "Never changes", "Cannot be modified", "None"], answer: 0 },
  { id: 124, category: "Languages", subCategory: "Java", question: "Purpose of 'finally' block?", options: ["Executes always after try-catch", "Only on error", "Ends program", "None"], answer: 0 },
  { id: 125, category: "Languages", subCategory: "Java", question: "What is 'Garbage Collection'?", options: ["Removing unused objects from RAM", "Deleting files", "Formatting code", "None"], answer: 0 },
  { id: 126, category: "Languages", subCategory: "Java", question: "Java is architecture-neutral because of:", options: ["Bytecode", "Speed", "Libraries", "None"], answer: 0 },
  { id: 127, category: "Languages", subCategory: "Java", question: "What is an 'Interface'?", options: ["Reference type, similar to a class", "UI design", "A function", "None"], answer: 0 },
  { id: 128, category: "Languages", subCategory: "Java", question: "Which package is imported by default?", options: ["java.util", "java.io", "java.lang", "java.net"], answer: 2 },
  { id: 129, category: "Languages", subCategory: "Java", question: "Which Java type is immutable?", options: ["StringBuilder", "StringBuffer", "char[]", "String"], answer: 3 },
  { id: 130, category: "Languages", subCategory: "Java", question: "What is 'Method Overloading'?", options: ["Same name, different parameters", "Same name, same parameters", "Overwriting parent method", "None"], answer: 0 },
  { id: 131, category: "Languages", subCategory: "Java", question: "What is 'Encapsulation'?", options: ["Wrapping data and code into single unit", "Hiding code", "Protecting RAM", "None"], answer: 0 },
  { id: 132, category: "Languages", subCategory: "Java", question: "What is 'JIT' compiler?", options: ["Just-In-Time compiler", "Java Internal Tool", "Junior Integration Tool", "None"], answer: 0 },
  { id: 133, category: "Languages", subCategory: "Java", question: "Which method is the entry point?", options: ["start()", "main()", "init()", "run()"], answer: 1 },
  { id: 134, category: "Languages", subCategory: "Java", question: "Java is Pass-by-____?", options: ["Value", "Reference", "Both", "Choice"], answer: 0 },

  // C++ (16)
  { id: 135, category: "Languages", subCategory: "C++", question: "What are 'Pointers' in C++?", options: ["Variables that store address of another", "Arrows in UI", "Markers", "None"], answer: 0 },
  { id: 136, category: "Languages", subCategory: "C++", question: "What is 'STL'?", options: ["Standard Template Library", "Standard Test Link", "String Tool Library", "None"], answer: 0 },
  { id: 137, category: "Languages", subCategory: "C++", question: "Purpose of 'virtual' function?", options: ["Dynamic linkage / Overriding", "Hiding function", "Private function", "None"], answer: 0 },
  { id: 138, category: "Languages", subCategory: "C++", question: "Difference between 'struct' and 'class'?", options: ["Default access modifier (public vs private)", "Size", "Usage", "None"], answer: 0 },
  { id: 139, category: "Languages", subCategory: "C++", question: "What is a 'Destructor'?", options: ["Special member function to delete object", "Function that deletes code", "Error handler", "None"], answer: 0 },
  { id: 140, category: "Languages", subCategory: "C++", question: "What is 'Friend' function?", options: ["Non-member function with private access", "Global function", "Public function", "None"], answer: 0 },
  { id: 141, category: "Languages", subCategory: "C++", question: "Operator overloading is an example of:", options: ["Compile-time polymorphism", "Runtime polymorphism", "Inheritance", "Encapsulation"], answer: 0 },
  { id: 142, category: "Languages", subCategory: "C++", question: "What is 'Namespace'?", options: ["Scope for identifiers", "File name", "RAM section", "None"], answer: 0 },
  { id: 143, category: "Languages", subCategory: "C++", question: "Keyword to release dynamically allocated memory?", options: ["free", "delete", "remove", "clear"], answer: 1 },
  { id: 144, category: "Languages", subCategory: "C++", question: "Which keyword prevents object modification?", options: ["const", "final", "static", "readonly"], answer: 0 },
  { id: 145, category: "Languages", subCategory: "C++", question: "What is 'Multiple Inheritance'?", options: ["Class inheriting from multiple classes", "Class with multiple children", "Code reuse", "None"], answer: 0 },
  { id: 146, category: "Languages", subCategory: "C++", question: "What must a C++ lvalue reference do when defined as a local variable?", options: ["Allocate heap storage", "Start as null", "Copy its target", "Bind to an object or function"], answer: 3 },
  { id: 147, category: "Languages", subCategory: "C++", question: "For a class with a user-defined constructor, what does new T() do that malloc alone does not?", options: ["Return a void pointer", "Free memory", "Return null on constructor failure", "Call the constructor"], answer: 3 },
  { id: 148, category: "Languages", subCategory: "C++", question: "What is 'Inline' function?", options: ["Function expanded at point of call", "Function on one line", "Simple function", "None"], answer: 0 },
  { id: 149, category: "Languages", subCategory: "C++", question: "Template in C++ is used for:", options: ["Generic programming", "UI design", "Blueprints", "Storage"], answer: 0 },
  { id: 150, category: "Languages", subCategory: "C++", question: "Access modifier 'protected' means:", options: ["Accessible in same class & derived class", "Public", "Private", "None"], answer: 0 },
];
