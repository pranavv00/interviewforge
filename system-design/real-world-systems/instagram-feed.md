---
title: "Instagram/Twitter Feed Design"
description: "A full 45-minute walkthrough of a news feed: fan-out on write vs read, the celebrity problem, feed caches, media and ranking."
icon: "Camera"
category: "Real-world Systems"
order: 3
difficulty: intermediate
---

A news feed shows each user a stream of recent posts from the accounts they follow. "Design Instagram's feed" or "design Twitter's timeline" is a favorite interview question because one decision dominates everything: do you assemble feeds when posts are written or when feeds are read? Getting that right, and handling accounts with tens of millions of followers, is what the interview is about.

## In plain English

Imagine a small town where everyone wants a daily newsletter of what their friends did. You could hire a mail carrier who, every time someone posts news, runs copies to every friend's mailbox right away (**fan-out on write**). Opening your mailbox is then instant. Or each person could walk to every friend's house each morning and read their notice board (**fan-out on read**). Nobody has to deliver anything, but checking takes a long time if you have 500 friends.

The town's mayor has 10 million followers. Delivering a copy of each of the mayor's posts to 10 million mailboxes takes forever, so for the mayor, followers walk over and read the board themselves. A common design uses this **hybrid**: deliver for normal accounts, pull for celebrities.

## How to spend the 45 minutes

| Minutes | Phase |
| --- | --- |
| 0-5 | Clarify scope: feed type, ranking, media |
| 5-10 | Estimates: feed reads, posts, fan-out volume, storage |
| 10-15 | API and data model |
| 15-22 | High-level design and one request end to end |
| 22-38 | Deep dives: fan-out strategy, feed storage and read path, media pipeline |
| 38-45 | Scaling, failures, trade-offs |

## Step 1: Clarifying questions

- **What content?** Photos and videos with captions. *Assume photos and short videos.*
- **Chronological or ranked?** *Start reverse-chronological; discuss ranking as an extension.*
- **Scale?** *Assume 200 million daily active users, 100 million new posts per day.*
- **How many follows?** *Average user follows 200 accounts; some accounts have over 50 million followers.*
- **Freshness?** *A new post should appear in followers' feeds within a few seconds to a minute.*
- **Private accounts, blocks, deletes?** *Yes; a deleted post must disappear from feeds promptly.*

## Step 2: Requirements

**Functional**

1. Create a post with media and a caption.
2. Follow and unfollow accounts.
3. View a home feed of followed accounts' posts, newest first, with infinite scroll.

**Non-functional**

- Feed load is the hot path: p99 under about 200 ms for the first page (excluding image download).
- High availability; a slightly stale feed is acceptable, an error page is not.
- Eventual consistency for fan-out: seconds of delay are fine.
- Media is durable and served fast worldwide.

## Step 3: Capacity estimation

**Feed reads.** Each DAU opens the feed about 10 times a day:

```text
200,000,000 x 10 = 2 billion feed loads per day
2,000,000,000 / 86,400 = about 23,000 per second
peak at 3x             = about 70,000 per second
```

**Posts.**

```text
100,000,000 / 86,400 = about 1,160 posts per second
peak at 3x           = about 3,500 per second
```

**Fan-out volume if we push every post to every follower** (assume a post-weighted average of 200 followers):

```text
100,000,000 posts x 200 = 20 billion feed inserts per day
20,000,000,000 / 86,400 = about 231,000 inserts per second on average
```

And one celebrity post with 50 million followers alone means 50 million inserts. At a fan-out capacity of 1 million inserts per second, that single post takes 50 seconds of the entire system's capacity. Pure push does not work for them.

> [!TIP]
> Do the fan-out arithmetic out loud before proposing a design. The numbers (231,000 inserts per second on average, 50 million for one celebrity post) make the case for the hybrid model for you.

**Feed cache memory.** Keep the newest 500 entries per active user, each a post ID (8 bytes) plus a timestamp (8 bytes):

```text
500 x 16 B = 8 KB per user
200,000,000 users x 8 KB = 1.6 TB
```

That is raw payload only. Even 40 x 64 GB = 2.56 TB allows just 25.6 bytes per entry across 100 billion entries before headroom. Measure actual Redis sorted-set memory including indexes and allocator overhead, then size shards and replicas.

**Media storage.** Assume each post stores about 1.5 MB including resized variants:

```text
100,000,000 x 1.5 MB = 150 TB per day; about 55 PB per year
```

For example, 70,000 first pages/s x 20 thumbnails x 100 KB each would mean 140 GB/s of peak CDN egress before client caching. Further pages add traffic.

Media dominates storage and bandwidth by orders of magnitude, which is why it lives in object storage behind a CDN, completely separate from the feed path.

## Step 4: API design

```text
POST /v1/media/upload-url
  -> { "upload_url": "<pre-signed URL>", "media_id": "m_123" }
PUT  <pre-signed URL>   (client uploads bytes to object storage)
POST /v1/posts  { "media_ids": ["m_123"], "caption": "..." }
  -> 201 { "post_id": ... }

POST   /v1/users/{id}/follow
DELETE /v1/users/{id}/follow

GET /v1/feed?cursor=<opaque>&limit=20
  -> { "posts": [ {post, author, media_urls, like_count}, ... ],
       "next_cursor": "..." }
```

Use **cursor pagination** (the cursor encodes the timestamp and post ID of the last item seen), not page numbers: new posts arriving at the top would shift offsets and cause duplicates or gaps.

## Step 5: Data model

```text
users      (user_id PK, name, avatar_url, is_private, follower_count)
posts      (post_id PK, author_id, caption, media_ids,
            created_at, status)
           secondary: posts_by_author
            (author_id, created_at DESC, post_id DESC)
follows    PK (follower_id, followee_id), created_at
           reverse: followers_of (followee_id, follower_id)
feed cache (Redis) feed:{user_id} -> sorted set of post_id by time
```

- `post_id` is a time-ordered 64-bit ID (a Snowflake-style layout: timestamp bits, machine bits, sequence bits), so IDs roughly track creation time. Unique machine IDs, clock rollback handling and sequence overflow checks allow local generation.
- `follows` is stored in both directions because fan-out needs "who follows X?" and the read path needs "whom does Y follow?". Partition each by its leading column.
- Posts and follows fit a wide-column or sharded relational store partitioned by `author_id` and `follower_id` respectively.

## Step 6: High-level design

```text
 client --> CDN (images, video) <-- object storage <-- media workers
   |                                               (resize, transcode)
   v
 API gateway
   |              |                     |
   v              v                     v
 post service   follow service      feed service
   |              |                     | read feed:{uid} (Redis)
   | write post   v                     | + pull celebrity posts
   v           follows DB               | + hydrate posts and users
 posts DB                               v
   |                              post cache, user cache
   | "PostCreated" event
   v
 Kafka --> fan-out workers --> followers --> ZADD feed:{follower}
```

## Worked example: a post and a feed load

**Alice (300 followers) posts a photo.**

| Step | Action | Numbers |
| --- | --- | --- |
| 1 | App requests a pre-signed URL, uploads 3 MB directly to object storage | API servers never touch the bytes |
| 2 | Media service resizes to several widths asynchronously | A few seconds |
| 3 | `POST /v1/posts` commits the ready post and an outbox event for Kafka | About 20 ms, then 201 to Alice |
| 4 | Fan-out worker reads Alice's 300 followers in pages of 1,000 | 1 page |
| 5 | Pipelined `ZADD feed:{follower} <ts> <post_id>` and trim to 500 entries for each active follower | 300 feed updates if all are active, about 10 ms with pipelining |
| 6 | Followers' next feed load includes the post | Seconds after posting |

**Bob opens his feed.** He follows 200 accounts, including 2 celebrities.

| Step | Action | Time |
| --- | --- | --- |
| 1 | `ZREVRANGE feed:bob 0 49` gets the newest 50 post IDs pushed to him | 1 ms |
| 2 | For each followed celebrity, fetch their newest posts from a hot cache of recent celebrity posts | 1-2 ms |
| 3 | Merge by descending (timestamp, post ID), take the top 20 | under 1 ms |
| 4 | Multi-get 20 posts and their authors from the post and user caches | 2-3 ms |
| 5 | Filter deleted posts, blocked authors and unfollowed accounts | under 1 ms |
| 6 | Build media URLs pointing at the CDN; return with a cursor | |

Server time is under about 10 ms; images then load from the CDN in parallel.

## Deep dive 1: fan-out on write, on read, or hybrid

| | Fan-out on write (push) | Fan-out on read (pull) |
| --- | --- | --- |
| Work at post time | O(followers) inserts | One insert |
| Work at read time | One range read | Query every followee, merge |
| Read latency | Very low | Grows with number of followees |
| Celebrity posts | Very expensive | Cheap |
| Users who rarely log in | Wasted work | No waste |

**Hybrid.** Push for accounts below a follower threshold (say 10,000 to 100,000, tuned by measurement); pull for accounts above it. At read time, merge the pushed feed with recent posts from the few celebrities the user follows:

```python
import heapq
from itertools import islice

# Precomputed feed (pushed at write time): (timestamp, post_id), newest first
pushed_feed = [(1700, "p91"), (1650, "p88"), (1500, "p70"), (1200, "p41")]

# Recent posts of followed celebrities (pulled at read time), newest first
celebrity_posts = {
    "celeb_a": [(1680, "c7"), (1300, "c5")],
    "celeb_b": [(1720, "c9"), (1100, "c2")],
}

def read_feed(pushed, celebs_followed, limit):
    sources = [pushed] + [celebrity_posts[c] for c in celebs_followed]
    # Each source uses the same descending (timestamp, post_id) order.
    merged = heapq.merge(*sources, reverse=True)
    return [post for _, post in islice(merged, limit)]

print(read_feed(pushed_feed, ["celeb_a", "celeb_b"], limit=5))
```

Output:

```text
['c9', 'p91', 'c7', 'p88', 'p70']
```

`heapq.merge` lazily merges already-sorted lists in O(s + k log(s + 1)) time for k items from s in-memory sources, including heap setup. Fetching those sources can dominate. Use fixed-width IDs so Redis tie ordering matches the cursor, and fetch more candidates if filtering leaves the page short.

Two more optimizations:

- **Skip inactive users.** Do not push to users who have not opened the app in, say, 30 days. If they return, rebuild their feed by pulling (a one-time cost).
- **Paginate follower lists** and spread a large fan-out across many workers via Kafka partitions, so one big account does not block others.

## Deep dive 2: feed storage and the read path

**Store IDs, not posts.** The feed cache holds post IDs and timestamps. Post content is fetched from a post cache at read time (hydration). This keeps the feed cache small (16 bytes of payload per entry), lets edits and deletes propagate on cache update or invalidation, and lets like counts stay fresh.

**Bounded lists.** Trim each feed to the newest ~500 entries. Users scrolling beyond that fall back to pulling older posts from followees' `posts_by_author` lists, which is slower but rare.

**Deletes and unfollows.** Removing a deleted post from millions of feeds is expensive, so filter at hydration: the post cache marks it deleted and the read path drops it. A background job can clean up lazily. Same for unfollows: filter by the current follow set, and optionally clean up asynchronously.

**Cache misses.** If Redis loses a user's feed (eviction or node failure), rebuild on demand by pulling from followees (fan-out on read for that one request), then store it. That makes the feed cache disposable, which simplifies operations a lot.

## Deep dive 3: media pipeline

- Clients upload directly to object storage via **pre-signed URLs** (time-limited URLs authorizing uploads to a specific key until expiry), so API servers handle only metadata.
- An upload event triggers processing: generate several image widths, transcode video to multiple bitrates for adaptive streaming, strip location metadata if the user chose to, and run safety classifiers.
- The post becomes visible to followers only when processing succeeds; until then the author sees a "processing" state.
- The CDN serves media; URLs include a content hash so they can be cached for a long time without stale-content worries. For private media enforce access at the edge and limit URL lifetimes.

At 150 TB per day of new media, lifecycle policies matter: move rarely viewed originals to colder, cheaper storage classes after some months while keeping popular variants hot.

## Scaling to 10x and 100x

**10x (700,000 feed loads per second at peak, 2.3 million average inserts per second under pure push).** Shard Redis further (about 16 TB of raw feed payload), add fan-out workers and Kafka partitions, lower the celebrity threshold to reduce push volume, and ensure the post and user caches have high hit rates because every feed load hydrates 20 posts (14 million post lookups plus author lookups per second at 10x peak, batched as multi-gets).

**100x.** Go multi-region: each region holds feed caches for users homed there, and posts replicate globally through the event stream, with fan-out running in each region for its own users. Consider precomputing only for users likely to open the app soon (predicted from activity patterns) and pulling for everyone else, trading CPU at read time for a big cut in write amplification.

## Failure modes

| Failure | Impact | Mitigation |
| --- | --- | --- |
| Fan-out workers lag | New posts appear late | Autoscale on Kafka consumer lag; prioritize recent posts; author sees own post immediately (write to own feed synchronously) |
| Redis feed shard lost | Those users' feeds empty | Rebuild on read by pulling; replicas for faster failover |
| Celebrity posts at a big event | Spike in reads of a few posts | Celebrity post cache replicated widely; request coalescing |
| Post cache down | Hydration falls to the DB at millions of reads per second | Replicated cache, degrade to fewer posts per page, shed load |
| Media processing backlog | Posts stuck "processing" | Separate queues by priority and media type; autoscale |

## Trade-offs

| Decision | Chosen | Alternative | Why |
| --- | --- | --- | --- |
| Fan-out | Hybrid push/pull with threshold | Pure push or pure pull | Fast reads for most users without celebrity write storms |
| Feed contents | Post IDs only | Full posts | No per-feed rewrite for edits or deletes |
| Delete handling | Filter at read time | Remove from every feed | Constant cost per delete |
| Pagination | Cursor | Offset | Stable under new inserts |
| Feed cache durability | Disposable, rebuildable | Durable store | Simpler operations; rebuild cost is acceptable |

## What interviewers look for

| Level | Expected |
| --- | --- |
| Mid-level | Requirements and estimates, a sensible schema, push vs pull explained, a cache for feeds, media in object storage behind a CDN |
| Senior | The hybrid with a justified threshold, fan-out arithmetic, IDs-only feeds with hydration, delete and unfollow handling, cursor pagination, rebuildable caches |
| Staff | Inactive-user optimization, multi-region fan-out, ranking architecture and its cost, back-pressure on fan-out, operational metrics (feed freshness lag, hydration hit rate), cost of media lifecycle |

## Common mistakes

- **Pure fan-out on write.** Ignoring accounts with millions of followers leads to write storms of tens of millions of inserts per post.
- **Storing full post objects in every feed.** Multiplies storage by follower count and makes edits and deletes nearly impossible.
- **Offset pagination.** New posts shift the offset, causing duplicates and skipped posts while scrolling.
- **Routing media through API servers.** Large uploads tie up application servers; use pre-signed direct uploads.
- **Forgetting the author's own view.** If the author's post only appears after async fan-out, they think posting failed. Write it to their own feed synchronously.

## Go deeper

**Ranking.** A ranked feed is usually a two-stage system: candidate generation (the pushed and pulled posts, maybe several hundred) and scoring with a model that predicts engagement from features such as author affinity, post age and media type. Scoring hundreds of candidates per feed load at 70,000 loads per second means tens of millions of model inferences per second, so teams use lightweight models, feature caches and precomputation. Ranking also changes cache semantics: you cache candidates, not final order.

**Fan-out as a stream processing problem.** Fan-out workers are consumers of a partitioned log. Partition by author so posts from one author stay ordered, but a celebrity below the pull threshold can still create a hot partition; split big fan-outs into chunks by follower range and distribute those chunks across partitions.

**Consistency subtleties.** A user who unfollows someone and then refreshes should not see that account's posts; filtering by the current follow set at read time gives read-your-writes for follows. Privacy changes (an account going private) must be enforced on hydration, never trusted to the cached feed.

**Measuring the system.** The key metrics are feed freshness (time from post to appearance in followers' feeds, p50 and p99), feed load latency, hydration cache hit rate and fan-out lag. Staff engineers define SLOs on freshness, not just uptime.

## Interview questions

**Q: Push or pull for the feed?**
Hybrid: push to followers' feed caches for normal accounts, pull for accounts above a follower threshold, and merge at read time.

**Q: Why store only post IDs in the feed cache?**
Small entries (16 bytes before overhead), and edits, deletes and like counts are read fresh from the post cache during hydration.

**Q: How do you handle a deleted post that was pushed to 2 million feeds?**
Mark it deleted in the post store and filter it during hydration; optionally clean feeds lazily.

**Q: How big is the feed cache?**
500 entries x 16 bytes x 200 million users is about 1.6 TB before Redis overhead, headroom and replicas.

**Q: What if Redis loses a user's feed?**
Rebuild it by pulling recent posts from the accounts they follow, then cache it. Treat the feed cache as disposable.

**Q: How would you add ranking?**
Generate a few hundred candidates from push and pull sources, score them with a lightweight model using cached features, and return the top results, caching candidates rather than final order.

## Practice

- Review the message infrastructure behind fan-out in [Pub/Sub Pattern](/system-design/architecture-patterns/pub-sub).
- See how media reaches users in [CDN](/system-design/core-components/cdn).
- Practice this design in a [mock interview](/mock).

## Key takeaways

- The central decision is when to assemble feeds: hybrid push for most, pull for celebrities.
- Do the fan-out arithmetic: 20 billion inserts per day shows why pure push struggles.
- Store post IDs in feeds and hydrate at read time; filter deletes and unfollows on read.
- Keep media completely off the feed path: pre-signed uploads, async processing, CDN delivery.
- Make feed caches rebuildable so failures degrade latency, not correctness.
