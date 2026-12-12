import { ArrowUp, ArrowUpRight } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui";

const queries = [
  "distributed systems", "database internals", "postgres", "how we scaled", "architecture",
  "consensus", "caching", "latency", "LLM inference", "RAG", "AI agents", "performance",
];

/** Keep the feed on engineering craft: require a technical signal, drop news, policy and drama. */
const TECHNICAL = /\b(database|postgres|sqlite|mysql|redis|kafka|queue|distributed|consensus|raft|paxos|cache|caching|latency|throughput|scal(e|ing|able)|architecture|system|index|query|performance|optimi[sz]|inference|llm|rag|retrieval|embedding|vector|agent|compiler|kernel|memory|algorithm|data structure|concurrency|lock|replication|shard|storage|protocol|engineering|how we|lessons|design|internals|deep dive)\b/i;
const OFF_TOPIC = /\b(lawsuit|sued|banned|bans\b|fired|layoff|election|president|congress|senate|regulat|destroy|hit piece|patent|acquir|ipo\b|funding|raises\b|stock|scandal)/i;

interface Story {
  objectID: string;
  title: string;
  url: string;
  discussion: string;
  domain: string;
  points: number;
  comments: number;
  created: number;
}

function parseStory(hit: unknown): Story | null {
  if (!hit || typeof hit !== "object") return null;
  const { objectID, title, url, points, num_comments, created_at_i } = hit as Record<string, unknown>;
  if (
    typeof objectID !== "string" || !/^\d+$/.test(objectID) ||
    typeof title !== "string" || !title.trim() ||
    typeof points !== "number" || !Number.isFinite(points) || points <= 150 ||
    typeof created_at_i !== "number" || !Number.isFinite(new Date(created_at_i * 1000).getTime())
  ) return null;

  const discussion = `https://news.ycombinator.com/item?id=${objectID}`;
  let link = new URL(discussion);
  if (typeof url === "string" && URL.canParse(url)) {
    const candidate = new URL(url);
    if (candidate.protocol === "http:" || candidate.protocol === "https:") link = candidate;
  }
  return {
    objectID, title, discussion, points,
    url: link.href,
    domain: link.hostname.replace(/^www\./, ""),
    comments: typeof num_comments === "number" && Number.isInteger(num_comments) && num_comments > 0 ? num_comments : 0,
    created: created_at_i * 1000,
  };
}

async function search(query: string): Promise<Story[]> {
  try {
    const since = Math.floor(Date.now() / 1000) - 365 * 86400;
    const url = `https://hn.algolia.com/api/v1/search?tags=story&query=${encodeURIComponent(query)}&numericFilters=points>150,created_at_i>${since}`;
    const response = await fetch(url, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return [];
    const { hits } = await response.json();
    return Array.isArray(hits)
      ? hits
          .map(parseStory)
          .filter((story): story is Story => story !== null && TECHNICAL.test(story.title) && !OFF_TOPIC.test(story.title))
      : [];
  } catch {
    // Keep successful queries and the curated list available even during offline builds.
    return [];
  }
}

async function topStories() {
  const groups = await Promise.all(queries.map(search));
  const byId = new Map<string, Story>();
  for (const story of groups.flat()) {
    if ((byId.get(story.objectID)?.points ?? 0) < story.points) byId.set(story.objectID, story);
  }
  return [...byId.values()].sort((a, b) => b.points - a.points).slice(0, 12);
}

function relativeDate(created: number) {
  const seconds = Math.max(0, (Date.now() - created) / 1000);
  const units = [
    ["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60],
  ] as const;
  for (const [name, duration] of units) {
    if (seconds >= duration) {
      const count = Math.floor(seconds / duration);
      return `${count} ${name}${count === 1 ? "" : "s"} ago`;
    }
  }
  return "just now";
}

export default async function HackerNews() {
  const stories = await topStories();
  return (
    <section id="hacker-news" aria-labelledby="hn-title" className="min-w-0 lg:border-l lg:border-line lg:pl-7">
      <h2 id="hn-title" className="text-xl font-semibold tracking-[-0.02em]">Trending on Hacker News</h2>
      <p className="mt-2 mb-5 text-sm leading-relaxed text-fg-muted">
        Live from Hacker News. Links open on their original sites.
      </p>
      {stories.length === 0 ? (
        <EmptyState
          title="No stories available right now"
          description="We check Hacker News every hour. Browse the classics in the meantime."
          className="px-4 py-8"
        />
      ) : (
        <>
          <p className="mb-2 font-mono text-xs text-fg-muted">Top by points · Past year</p>
          <ol className="divide-y divide-line border-y border-line">
            {stories.map((story) => (
              <li key={story.objectID} className="py-4 [overflow-wrap:anywhere]">
                <div className="mb-1.5 flex flex-wrap justify-between gap-x-2 font-mono text-xs text-fg-muted">
                  <span>{story.domain}</span>
                  <time dateTime={new Date(story.created).toISOString()}>{relativeDate(story.created)}</time>
                </div>
                <a href={story.url} target="_blank" rel="noopener noreferrer" className="text-[15px] font-medium leading-snug decoration-accent underline-offset-4 hover:underline">
                  {story.title} <ArrowUpRight size={14} className="inline text-fg-muted" aria-hidden="true" />
                </a>
                <p className="mt-2 text-[13px] text-fg-muted">
                  {story.points} points ·{" "}
                  <a href={story.discussion} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-fg">
                    {story.comments} {story.comments === 1 ? "comment" : "comments"}
                    <span className="sr-only"> on {story.title}</span>
                  </a>
                </p>
              </li>
            ))}
          </ol>
        </>
      )}
      <ButtonLink href="#classics" variant="ghost" size="sm" className="mt-4 lg:hidden">
        Back to classics <ArrowUp size={14} aria-hidden="true" />
      </ButtonLink>
    </section>
  );
}
