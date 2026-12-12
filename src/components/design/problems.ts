/**
 * Practice prompts for the design canvas. Pure data, shared by the client
 * (brief panel) and the critique route (so the model judges against the same
 * requirements the candidate saw).
 */

export interface DesignProblem {
  id: string;
  title: string;
  summary: string;
  functional: string[];
  nonFunctional: string[];
  scale: string[];
  probes: string[];
  /** Suggested peak requests/s from all clients, used as the load model's 1x. */
  baseRps: number;
}

export const PROBLEMS: DesignProblem[] = [
  {
    id: "url-shortener",
    title: "URL shortener",
    summary: "Turn long URLs into short links and redirect visitors fast.",
    functional: ["Create a short link for a long URL, optionally with a custom alias", "Redirect short links to the original URL", "Links can expire", "Basic click counts per link"],
    nonFunctional: ["Redirects are on the hot path: p99 under 50 ms", "Highly available reads; a short outage on creation is acceptable", "Short codes must not be guessable in sequence"],
    scale: ["100M new links per month", "Read:write ratio about 100:1", "Peak about 40k redirects/s", "Keep links for 5 years"],
    probes: ["How do you generate unique codes without a single coordinator?", "What happens when one link goes viral?", "How do click counts avoid slowing redirects?"],
    baseRps: 4_000,
  },
  {
    id: "chat",
    title: "Chat system",
    summary: "One-to-one and small-group messaging with delivery receipts and presence.",
    functional: ["Send and receive messages in 1:1 and groups up to 100 people", "Delivered and read receipts", "Online presence", "Message history across devices"],
    nonFunctional: ["Delivery under 200 ms when both users are online", "No lost messages; ordering per conversation", "Works on flaky mobile networks"],
    scale: ["50M daily active users", "About 40 messages per user per day", "Peak about 100k messages/s", "Millions of concurrent connections"],
    probes: ["How do you route a message to the server holding the recipient's connection?", "How do you order messages and handle retries without duplicates?", "Where does presence live and how stale can it be?"],
    baseRps: 10_000,
  },
  {
    id: "news-feed",
    title: "News feed",
    summary: "A home timeline built from the accounts a user follows.",
    functional: ["Publish posts with text and images", "Home feed of followed accounts, newest or ranked", "Like and comment counts on posts"],
    nonFunctional: ["Feed loads in under 300 ms", "A new post can take a few seconds to appear", "Celebrities with 50M followers must not melt the system"],
    scale: ["300M daily active users", "Feed reads about 50x more often than posts", "Peak about 150k feed reads/s", "Average 300 follows per user"],
    probes: ["Fan-out on write, on read, or a hybrid? Where is the cutover?", "How do you store and paginate a feed?", "What breaks when a celebrity posts?"],
    baseRps: 15_000,
  },
  {
    id: "rate-limiter",
    title: "Distributed rate limiter",
    summary: "Limit requests per user and per API key across a fleet of servers.",
    functional: ["Configurable limits per user, API key and endpoint", "Return 429 with retry-after when over the limit", "Limits change without a deploy"],
    nonFunctional: ["Adds under 5 ms to each request", "Approximate counts are fine; never block all traffic if the limiter fails", "Works across many regions"],
    scale: ["1M requests/s across the fleet", "10M distinct keys", "Hundreds of gateway instances"],
    probes: ["Token bucket, sliding window log, or sliding window counter? Why?", "Fail open or fail closed when the counter store is down?", "How do you handle a hot key from one abusive client?"],
    baseRps: 20_000,
  },
  {
    id: "notifications",
    title: "Notification service",
    summary: "Send push, email and SMS on behalf of other teams, reliably and without spamming.",
    functional: ["Other services submit notification requests", "Channels: push, email, SMS", "User preferences and quiet hours", "Templates and per-user rate limits"],
    nonFunctional: ["At-least-once delivery with no visible duplicates", "Time-sensitive alerts within 5 s", "Third-party providers fail and throttle"],
    scale: ["1B notifications per day", "Bursts of 10x during campaigns", "Peak about 50k sends/s"],
    probes: ["How do you dedupe across retries?", "What happens when the SMS provider is down for an hour?", "How do you keep a marketing blast from delaying a password reset?"],
    baseRps: 5_000,
  },
  {
    id: "ride-sharing",
    title: "Ride sharing",
    summary: "Match riders with nearby drivers and track trips live.",
    functional: ["Riders request a ride and see nearby drivers", "Drivers send location every 4 seconds", "Match a rider to a driver", "Live trip tracking and fare at the end"],
    nonFunctional: ["Matching within a few seconds", "A driver is never matched to two riders", "Location data is high volume and short-lived"],
    scale: ["5M active drivers at peak", "Location updates about 1.25M/s", "20k ride requests/s at peak"],
    probes: ["How do you index driver locations for nearby search?", "How do you avoid double-matching a driver?", "What do you persist versus keep in memory?"],
    baseRps: 25_000,
  },
  {
    id: "llm-support",
    title: "LLM support assistant",
    summary: "A customer-support chatbot that answers from the company's help docs and escalates to humans.",
    functional: ["Answer customer questions grounded in help-center docs", "Cite the source article", "Escalate to a human with the conversation attached", "Docs update daily"],
    nonFunctional: ["First token in under 2 s", "No answers invented outside the docs", "Cost per conversation is tracked and capped", "Tenant data never leaks across customers"],
    scale: ["2M conversations per day", "About 6 turns per conversation", "Peak about 400 model calls/s", "50k help articles"],
    probes: ["How do you chunk, embed and refresh the docs?", "What happens when the model provider is slow or down?", "How do you evaluate answer quality and catch hallucinations?"],
    baseRps: 400,
  },
];

export function getProblem(id: string | null | undefined) {
  return id ? PROBLEMS.find((p) => p.id === id) ?? null : null;
}
