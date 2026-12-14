export type Activity = "intro" | "twoPointers" | "patterns" | "interviewDate" | "firstMock" | "midMock" | "staffMock"
  | "review" | "patternReview" | "debug" | "stories" | "dynamo";

type Step = {
  title: string;
  why: string;
  minutes: number;
} & (
  | { href: `/${"dsa" | "system-design" | "ai-engineering"}/${string}`; activity?: never }
  | { href: string; activity: Activity }
);

interface Path {
  id: string;
  label: string;
  description: string;
  title: string;
  steps: Step[];
}

export const paths: Path[] = [
  {
    id: "beginner",
    label: "New to this",
    description: "I’m learning data structures or looking for my first job.",
    title: "Your first coding interview",
    steps: [
      {
        title: "See how Interview Forge works",
        why: "Learn what to do after reading a lesson and when to come back.",
        minutes: 1,
        href: "#how-it-works",
        activity: "intro",
      },
      {
        title: "Get started on an unfamiliar problem",
        why: "Restate the question and work through one example before trying to code.",
        minutes: 10,
        href: "/dsa/fundamentals/how-to-approach-a-problem",
      },
      {
        title: "Understand time complexity",
        why: "Predict how much longer a loop takes when the input doubles.",
        minutes: 10,
        href: "/dsa/fundamentals/time-complexity",
      },
      {
        title: "Walk through an array",
        why: "Draw a row of numbers and practice finding one by its position.",
        minutes: 10,
        href: "/dsa/arrays/basics",
      },
      {
        title: "Look things up with a hash map",
        why: "Store a name and a number together so you can skip a long search.",
        minutes: 10,
        href: "/dsa/hashing/hashmap",
      },
      {
        title: "Find a pair with two pointers",
        why: "Start at opposite ends of a sorted list and explain which end to move.",
        minutes: 15,
        href: "/dsa/arrays/two-pointer",
      },
      {
        title: "Try the pattern trainer",
        why: "Choose Easy and look for clues that two pointers will work.",
        minutes: 10,
        href: "/patterns?focus=two-pointers",
        activity: "twoPointers",
      },
      {
        title: "Try your first mock interview",
        why: "Choose Coding and New grad. Talk through a small example before you write code.",
        minutes: 40,
        href: "/mock",
        activity: "firstMock",
      },
      {
        title: "Set your interview date",
        why: "Use the dashboard to plan your week. You can leave the date blank for now.",
        minutes: 3,
        href: "/dashboard",
        activity: "interviewDate",
      },
      {
        title: "Come back tomorrow",
        why: "Recall a pattern from memory before opening the notes again.",
        minutes: 5,
        href: "/review",
        activity: "review",
      },
    ],
  },
  {
    id: "comfortable",
    label: "Comfortable",
    description: "I know the basics and I’m preparing for mid-level roles.",
    title: "From familiar problems to new ones",
    steps: [
      {
        title: "Check your pattern recognition",
        why: "Choose Medium and note two prompts where your first instinct was wrong.",
        minutes: 10,
        href: "/patterns",
        activity: "patterns",
      },
      {
        title: "Trace a sliding window",
        why: "Explain exactly when you can drop the leftmost item from a running total.",
        minutes: 15,
        href: "/dsa/arrays/sliding-window",
      },
      {
        title: "Traverse a tree",
        why: "Draw the same tree twice and compare the order in which you visit nodes.",
        minutes: 15,
        href: "/dsa/trees/traversals",
      },
      {
        title: "Choose a graph search",
        why: "Decide when to explore one branch deeply and when to visit neighbors first.",
        minutes: 20,
        href: "/dsa/graphs/bfs-dfs",
      },
      {
        title: "Work through dynamic programming",
        why: "Identify a repeated calculation and show two ways to reuse its answer.",
        minutes: 25,
        href: "/dsa/dynamic-programming/memoization-vs-tabulation",
      },
      {
        title: "Frame a system design question",
        why: "List the requirements you need before drawing any components.",
        minutes: 15,
        href: "/system-design/fundamentals/what-is-system-design",
      },
      {
        title: "Design a URL shortener",
        why: "Trace one redirect and identify the first bottleneck as traffic grows.",
        minutes: 25,
        href: "/system-design/real-world-systems/url-shortener",
      },
      {
        title: "Debug unfamiliar code",
        why: "Predict the smallest failing input before checking the faulty lines.",
        minutes: 10,
        href: "/debug",
        activity: "debug",
      },
      {
        title: "Run a mid-level mock",
        why: "Choose Coding and Mid-level. Use the scorecard to pick one skill to revisit.",
        minutes: 40,
        href: "/mock",
        activity: "midMock",
      },
      {
        title: "Revisit missed patterns",
        why: "Explain the clue you missed and rule out a competing approach.",
        minutes: 10,
        href: "/review",
        activity: "patternReview",
      },
    ],
  },
  {
    id: "senior",
    label: "Senior",
    description: "I need depth in system design, trade-offs and leadership.",
    title: "Design decisions and leadership",
    steps: [
      {
        title: "Define consistency per operation",
        why: "Decide which reads can be stale and what a user would actually notice.",
        minutes: 15,
        href: "/system-design/databases/consistency-models",
      },
      {
        title: "Stress-test a partition key",
        why: "Model a sudden burst from one tenant and plan how to rebalance live data.",
        minutes: 20,
        href: "/system-design/databases/sharding",
      },
      {
        title: "Challenge a distributed lock",
        why: "Walk through a worker resuming after another worker has acquired the lock.",
        minutes: 20,
        href: "/system-design/advanced/distributed-locking",
      },
      {
        title: "Design a chat service",
        why: "Defend ordering and delivery guarantees when a device reconnects.",
        minutes: 30,
        href: "/system-design/real-world-systems/chat-system",
      },
      {
        title: "Compare two feed designs",
        why: "Estimate when a popular account makes writing to every follower’s feed too costly.",
        minutes: 25,
        href: "/system-design/real-world-systems/instagram-feed",
      },
      {
        title: "Diagnose a RAG failure",
        why: "Separate poor document retrieval from a model misreading good evidence.",
        minutes: 20,
        href: "/ai-engineering/retrieval/rag-failure-modes",
      },
      {
        title: "Set boundaries for a coding agent",
        why: "Define which actions need approval and how the agent should recover from a failed tool call.",
        minutes: 25,
        href: "/ai-engineering/interviews/designing-an-ai-coding-agent",
      },
      {
        title: "Build a leadership story bank",
        why: "Capture a disagreement, the decision you influenced and the outcome you measured.",
        minutes: 20,
        href: "/stories",
        activity: "stories",
      },
      {
        title: "Lead a staff-level mock",
        why: "Choose System design and Staff. Name the riskiest assumption and quantify it.",
        minutes: 45,
        href: "/mock",
        activity: "staffMock",
      },
      {
        title: "Critique a production design",
        why: "Choose Advanced and read Dynamo. Argue for one change under a different workload.",
        minutes: 60,
        href: "/reading",
        activity: "dynamo",
      },
    ],
  },
];
