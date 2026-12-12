/**
 * Single source of truth for site navigation.
 * Used by the top nav, mobile menu, command palette and footer.
 */
export type NavLink = {
  title: string;
  href: string;
  description: string;
  /** lucide-react icon name, resolved in client components */
  icon: string;
  badge?: string;
};

export type NavGroup = { title: string; links: NavLink[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Learn",
    links: [
      { title: "Start here", href: "/start", description: "Your path, beginner to senior", icon: "Compass" },
      { title: "Roadmaps", href: "/roadmaps", description: "Step-by-step paths by role", icon: "Map" },
      { title: "DSA", href: "/dsa", description: "Patterns, from arrays to DP", icon: "Binary" },
      { title: "System Design", href: "/system-design", description: "Building blocks to real systems", icon: "Network" },
      { title: "AI Engineering", href: "/ai-engineering", description: "LLMs, RAG, agents, evals", icon: "Sparkles", badge: "New" },
      { title: "Languages", href: "/languages", description: "Java, C++, Python, SQL internals", icon: "Code2" },
    ],
  },
  {
    title: "Practice",
    links: [
      { title: "Job Plan", href: "/plan", description: "Paste a job post, get a tailored plan", icon: "BriefcaseBusiness", badge: "AI" },
      { title: "AI Mock Interview", href: "/mock", description: "Live interviewer with a scorecard", icon: "MessagesSquare", badge: "AI" },
      { title: "Design Canvas", href: "/design", description: "Sketch, load-test and critique a system design", icon: "Workflow", badge: "New" },
      { title: "Pattern Trainer", href: "/patterns", description: "Spot the pattern in 30 seconds", icon: "ScanSearch" },
      { title: "Debug Drills", href: "/debug", description: "Find the bug, including AI-written code", icon: "Bug" },
      { title: "Review Queue", href: "/review", description: "Spaced repetition for what you learned", icon: "Repeat" },
      { title: "Arena", href: "/arena", description: "Timed rapid-fire quiz", icon: "Zap" },
      { title: "Code Review", href: "/code-review", description: "Paste a solution, get interviewer feedback", icon: "FileCode2", badge: "AI" },
      { title: "Story Builder", href: "/stories", description: "Behavioral answers in STAR form", icon: "BookUser", badge: "AI" },
    ],
  },
  {
    title: "Resources",
    links: [
      { title: "Interview Guides", href: "/guides", description: "What each round tests", icon: "FileText" },
      { title: "Reading List", href: "/reading", description: "Classic papers + live Hacker News picks", icon: "Library" },
      { title: "Blog", href: "/blogs", description: "Essays and deep dives", icon: "Newspaper" },
    ],
  },
];

/** Top-level sections whose content lives in markdown folders at repo root. */
export const CONTENT_SECTIONS = [
  { dir: "dsa", title: "DSA" },
  { dir: "system-design", title: "System Design" },
  { dir: "ai-engineering", title: "AI Engineering" },
  { dir: "languages", title: "Languages" },
  { dir: "roadmaps", title: "Roadmaps" },
] as const;

export type ContentSectionDir = (typeof CONTENT_SECTIONS)[number]["dir"];
