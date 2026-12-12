---
title: "URL Shortener Design"
description: "A full 45-minute walkthrough of a Bitly-style shortener: estimates, API, ID generation, caching, redirects, analytics and scaling."
icon: "Link"
category: "Real-world Systems"
order: 1
difficulty: intermediate
---

A URL shortener turns a long link into a short one (`https://sho.rt/3tAdHhD`) and redirects anyone who visits the short link to the original. It is the most common warm-up design question because it is small enough to finish in 45 minutes yet touches everything: estimation, unique ID generation, a read-heavy cache strategy, HTTP semantics and analytics. This lesson walks through it as you would in the interview.

## In plain English

Think of a coat check. You hand over a bulky coat (the long URL) and get a small numbered ticket (the short code). Later, anyone with the ticket gets the coat back. The coat check needs three things: a way to hand out tickets that are never duplicated, a fast way to find the coat for a ticket, and enough staff for the rush when a concert ends. In our system, the rush is a viral link clicked millions of times an hour, and "finding the coat" must take a few milliseconds.

## How to spend the 45 minutes

| Minutes | Phase | Goal |
| --- | --- | --- |
| 0-5 | Clarify and scope | Agree on features and scale |
| 5-10 | Estimate | QPS, storage, key length, cache size |
| 10-15 | API and data model | Endpoints and the core table |
| 15-25 | High-level design | Boxes and arrows, one request end to end |
| 25-40 | Deep dives | ID generation, redirect path and caching, analytics |
| 40-45 | Scale, failures, wrap-up | 10x/100x, failure modes, trade-offs |

## Step 1: Clarifying questions

Ask, then state your assumptions out loud:

- **Who creates links?** Anonymous users and logged-in users; API access for businesses. *Assume both.*
- **Scale?** *Assume 100 million new links per day and a 100:1 read-to-write ratio.*
- **Custom aliases?** (`sho.rt/summer-sale`) *Yes, for logged-in users.*
- **Expiration?** *Optional per link; default never.*
- **Analytics?** *Click counts, by day, country and referrer; near-real-time (minutes) is fine.*
- **Can a link's destination be edited?** *Yes, for its owner.* (This matters for the redirect status code.)
- **Same long URL twice: same short code?** *Not required.* (Deduplication would need an index on the long URL and leaks whether someone else shortened it.)

## Step 2: Requirements

**Functional**

1. Create a short link for a long URL, optionally with a custom alias and expiry.
2. Redirect a short link to its long URL.
3. Owners can view click analytics and edit or delete their links.

**Non-functional**

- **Redirects are the hot path:** highly available (target 99.99%) and fast (p99 under about 50 ms at the server).
- **Short codes are unique forever** and not trivially guessable in sequence.
- **Durable:** a created link must never be lost.
- **Analytics are eventually consistent:** a few minutes of delay is acceptable and must never slow redirects.

## Step 3: Capacity estimation

**Traffic.**

```text
writes: 100,000,000 / 86,400 s        = about 1,160 per second (avg)
        peak at 2x average            = about 2,300 per second
reads:  1,160 x 100                   = about 116,000 per second (avg)
        peak at 2x                    = about 230,000 per second
```

**Storage.** Assume each record averages 500 bytes (long URL up to a few hundred bytes, code, owner, timestamps):

```text
per day:  100,000,000 x 500 B          = 50 GB
per year: 50 GB x 365                  = 18.25 TB
5 years:  18.25 TB x 5                 = 91.25 TB, before replication
with 3 replicas                        = about 274 TB
```

**Key length.** Links over 5 years: 100M x 365 x 5 = 182.5 billion. With a 62-character alphabet (a-z, A-Z, 0-9):

```text
62^6 = 56.8 billion        too small
62^7 = 3.52 trillion       enough, about 19x headroom
```

So codes are 7 characters.

**Cache.** Link popularity is extremely skewed. Assume the hot set is 10% of links created in the last 30 days:

```text
30 days of links: 3 billion; 10% = 300 million x 500 B = 150 GB
```

That requires at least three 64 GB primaries by raw size alone (150 / 64 is about 2.34), plus space for overhead, headroom and replicas.

> [!TIP]
> Say the conclusion of each estimate, not just the number: "230,000 reads per second means the read path must be cached and stateless; 1,160 writes per second is modest, so the hard part of writes is uniqueness, not throughput."

**Bandwidth.** A redirect response is small, roughly 500 bytes with headers: 230,000 x 500 B = 115 MB/s at peak. Manageable.

## Step 4: API design

```text
POST /api/v1/links
  Authorization: Bearer <token>            (optional for anonymous)
  { "long_url": "https://example.com/very/long/path?x=1",
    "custom_alias": "summer-sale",           (optional)
    "expires_at": "2027-06-30T00:00:00Z" }   (optional)
  -> 201 { "code": "summer-sale", "short_url": "https://sho.rt/summer-sale" }
  -> 409 if the custom alias is taken; 400 if the URL is invalid

GET /{code}
  -> 302 Location: https://example.com/very/long/path?x=1
  -> 404 if unknown, 410 Gone if expired or deleted

GET /api/v1/links/{code}/stats?from=2026-12-01&to=2026-12-07
  -> 200 { "total": 48210, "by_day": [...], "by_country": [...] }

PATCH /api/v1/links/{code}   { "long_url": "..." }   (owner only)
DELETE /api/v1/links/{code}                          (owner only)
```

Rate-limit link creation per user and per IP: shorteners are a favorite tool for hiding phishing and malware links.

## Step 5: Data model

The core access pattern is a key-value lookup by `code`, so the table is keyed by it:

```text
links
  code         varchar(16)  PRIMARY KEY   -- case-sensitive comparison
  long_url     text         NOT NULL
  owner_id     bigint       NULL
  created_at   timestamp    NOT NULL
  expires_at   timestamp    NULL
  status       enum(active, disabled, deleted)

links_by_owner                     -- secondary access: "my links"
  owner_id, created_at, code   PRIMARY KEY (owner_id, created_at, code)

click_counts (analytics store, aggregated)
  code, day, country, referrer_domain, clicks
```

**Which database?** There are no joins on the hot path and the data reaches hundreds of terabytes, so a horizontally scalable key-value or wide-column store (DynamoDB, Cassandra, or sharded MySQL/PostgreSQL keyed by `code`) all work. What matters is partitioning by `code`, which spreads keys when hashed but cannot spread reads of a single viral link, and support for a conditional insert ("insert if not exists") for custom aliases.

## Step 6: High-level design

```text
                          +-------+
         clicks --------->|  CDN  |---- cache hit: 302 at the edge
                          +---+---+
                              | miss
                         +----v-----+
   creators ------------>|   LB /   |
                         | gateway  |  rate limits, auth
                         +--+----+--+
                 writes     |    |   reads
            +---------------+    +-----------------+
            v                                      v
   +-----------------+                    +-----------------+
   | link service    |  ID ranges         | redirect service|
   | (create, edit)  |<------ ID          | (stateless)     |
   +---+--------+----+  allocator         +---+--------+----+
       |        |                             |        |
       |        +----> cache (Redis) <--------+        | click events
       v                                      v        v
   +------------------------------+    +-----------------+
   | links DB (partitioned by     |    | Kafka: clicks   |
   | code, 3 replicas)            |    +--------+--------+
   +------------------------------+             v
                                      stream aggregation -> analytics DB
```

Reads and writes are separate services because they scale differently: redirects are 100x more frequent and must stay fast even if link creation is degraded.

## Worked example: one click, end to end

A user clicks `https://sho.rt/3tAdHhD` at peak.

| Step | Component | Action | Time |
| --- | --- | --- | --- |
| 1 | DNS + CDN edge | Edge has no cached response for this code | 5 ms |
| 2 | Load balancer | Routes to a redirect-service instance | 1 ms |
| 3 | Redirect service | `GET link:3tAdHhD` from Redis: miss | 1 ms |
| 4 | Redirect service | Read from links DB by primary key | 5 ms |
| 5 | Redirect service | Checks status and expiry; writes to Redis with TTL capped at the earlier of 24 h and link expiry | 1 ms |
| 6 | Redirect service | Emits click event (code, time, IP-derived country, referrer) to a local buffer, flushed to Kafka asynchronously | under 1 ms |
| 7 | Response | `302 Location: ...` with `Cache-Control: private, max-age=0` (or a short edge TTL, see deep dive 2) | |

Origin time is 8 to 9 ms on a Redis miss. A hit skips the DB read and cache fill but still checks status and expiry, for about 3 ms. Assuming no edge hits and a 95% Redis hit rate at 230,000 reads per second, the database sees 230,000 x 0.05 = 11,500 reads per second, spread across partitions.

## Deep dive 1: generating short codes

This is the part interviewers care about most. Options:

| Approach | How | Problems |
| --- | --- | --- |
| Hash the URL | MD5 or SHA-256 of the long URL, take 7 base62 chars | Collisions (must check and retry); same URL always gives same code unless salted |
| Random code | Generate 7 random base62 chars, insert-if-not-exists | Collision checks; probability grows as the space fills |
| Global counter + base62 | Increment a counter, encode it | A single counter is a bottleneck and single point of failure; codes are sequential and enumerable |
| Range allocation + base62 | Each server leases a block of IDs (say 1 million) from a coordinator and hands them out locally | Unused IDs are lost on a crash (harmless); needs a scrambling step to avoid sequential codes |
| Pre-generated key service | A service fills a table of unused random codes; servers take batches | Extra component and storage; same batching idea |

**Collision math for random codes.** After 182.5 billion links out of 3.52 trillion codes, the space is 182.5 / 3,521 = 5.2% full, so a new random code collides about 5% of the time near the end of year five. That is workable with retry, but each create costs a conditional write that may fail.

**Recommended: range allocation.** A coordinator (a database row updated with a transaction, or a small consensus-backed service such as etcd) hands out ranges: server 17 gets IDs 4,000,000,000 to 4,000,999,999. At 2,300 writes per second across, say, 20 link-service instances, each instance uses about 115 IDs per second, so a 1-million-ID range lasts about 8,700 seconds (2.4 hours). The coordinator receives about one request every 7 minutes in total, so it is never a bottleneck, and if it is down, servers keep working until their current ranges run out.

To make consecutive codes look less similar, pass each ID through a **bijection** (a one-to-one mapping) over the code space before encoding. Multiplying by a constant that shares no factors with 62^7, modulo 62^7, is the simplest:

```python
ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
BASE = len(ALPHABET)                    # 62
CODE_LEN = 7
SPACE = BASE ** CODE_LEN                # 3,521,614,606,208
MULTIPLIER = 1_580_030_173              # odd, not divisible by 31, so coprime with 62^7

def encode(n: int) -> str:
    if not 0 <= n < SPACE:
        raise ValueError("ID outside the seven-character code space")
    chars = []
    while n:
        n, r = divmod(n, BASE)
        chars.append(ALPHABET[r])
    return "".join(reversed(chars)).rjust(CODE_LEN, "0")

def decode(code: str) -> int:
    n = 0
    for ch in code:
        n = n * BASE + ALPHABET.index(ch)
    return n

def scramble(n: int) -> int:
    """Bijective on [0, 62^7): consecutive IDs give unrelated-looking codes."""
    if not 0 <= n < SPACE:
        raise ValueError("ID outside the seven-character code space")
    return (n * MULTIPLIER) % SPACE

for id_ in [125, 1_000_000, 1_000_001]:
    plain = encode(id_)
    mixed = encode(scramble(id_))
    print(f"id={id_:<9} plain={plain}  scrambled={mixed}")
print(decode("0000021"), SPACE)
```

Output:

```text
id=125       plain=0000021  scrambled=3tAdHhD
id=1000000   plain=0004c92  scrambled=FjFv4Ig
id=1000001   plain=0004c93  scrambled=FloqIJT
125 3521614606208
```

Because 62^7 = 2^7 x 31^7, any multiplier that is odd and not divisible by 31 is coprime with it, so the mapping never produces a duplicate for distinct IDs below `SPACE`. Never reissue allocated ranges or wrap the counter. This is obfuscation, not security: someone who collects enough pairs can recover the constant. If links must be unguessable (private documents), use cryptographically random tokens with ample entropy and enforce authorization for private content.

**Custom aliases** bypass the generator: insert with "if not exists" and return 409 on conflict. Reserve words such as `api`, `login` and `admin`, and keep aliases in a namespace that generated codes cannot collide with, for example by requiring at least one character outside the generator's output pattern or a minimum length of 9 if generated codes may grow to 8 characters.

## Deep dive 2: the redirect path and caching

**301 or 302?**

| Code | Meaning | Effect |
| --- | --- | --- |
| 301 Moved Permanently | Browsers may cache it indefinitely | Fewer requests, but later clicks bypass you: lost analytics, and edits or deletions do not take effect for those users |
| 302 Found (or 307) | Temporary | With browser reuse disabled, requests reach you or your CDN for counting and edits |

Since links are editable and analytics matter, use **302**. If a customer wants maximum performance and no analytics, 301 is defensible.

**Cache layers.**

1. **CDN edge:** cache the 302 response for a short TTL (say 60 seconds) with `Cache-Control: public, max-age=0, s-maxage=60, must-revalidate` (reduce the shared TTL to respect link expiry). For a viral link receiving 50,000 clicks per second, the edge absorbs almost all of them. To keep analytics, the CDN's access logs are shipped into the click pipeline rather than relying on origin hits. Update or invalidate Redis on edits and deletes so edge refills do not extend staleness. Purge the edge for urgent changes and count each request only once across edge and origin logs.
2. **Redis (cache-aside):** keyed by code, value is the long URL plus status and expiry. LRU eviction suits the skewed popularity.
3. **Negative caching:** cache "not found" for unknown codes for a short time, to absorb repeated misses. Invalidate on creation and rate-limit scans of distinct codes.

**Cache stampede.** When a hot key expires, thousands of concurrent requests miss at once. Use request coalescing (one request fetches, others wait for it) and add jitter to TTLs.

## Deep dive 3: analytics without slowing redirects

The redirect must never wait for analytics. Redirect servers append click events to an in-memory buffer flushed to Kafka every few hundred milliseconds. At 230,000 clicks per second and about 200 bytes per event:

```text
230,000 x 200 B = 46 MB/s into Kafka
per day at the 116,000/s average:
    116,000 x 86,400 x 200 B = about 2 TB raw
```

A stream processor aggregates by (code, minute, country, referrer) and writes counts to an analytics store; raw events go to cheap object storage for reprocessing. The trade-off: a redirect server crash can lose its unflushed buffer (a fraction of a second of clicks). That is acceptable for analytics and should be stated. If billing depends on clicks, write to a durable local log first.

## Scaling to 10x and 100x

**10x (2.3 million redirects per second at peak, 23,000 creates per second).**

- The CDN carries most redirects; origin capacity scales horizontally since redirect servers are stateless.
- Cache cluster grows and is sharded by code.
- ID ranges get larger; the coordinator is still idle most of the time.
- Storage grows to roughly 900 TB over 5 years before replication: more partitions, and a tiering policy (links not clicked in 2 years move to a cheaper store and are cached on access).

**100x.** Five years of growth now requires 18.25 trillion IDs. Expand before exhaustion, for example to eight base62 characters (62^8 = 218.34 trillion) with a reserved namespace distinct from custom aliases.

- Multi-region active-active for redirects: every region has a full read replica of the links table and its own cache. Writes go to the link's home region; replication lag of a second or two means a brand-new link might briefly 404 in a far region, so the create response can include the long URL for immediate client use, or the redirect service can fall back to the home region on a miss for very recent codes.
- ID ranges are allocated per region from disjoint blocks so regions never coordinate per write.
- Analytics moves fully to the edge: CDN logs are the source of truth.

## Failure modes

| Failure | Impact | Mitigation |
| --- | --- | --- |
| Cache cluster down | All reads hit the DB: 230,000 per second instead of 11,500 | Replicated cache, request coalescing, DB sized for degraded mode, load shedding |
| ID coordinator down | New ranges unavailable | Servers hold current ranges for hours; alert well before exhaustion |
| DB partition unavailable | Links on it fail to redirect | Replicas with automatic failover; serve only still-valid cached entries where stale edits are acceptable |
| Kafka down | Click events back up | Local disk buffer with bounded size; drop analytics before ever blocking redirects |
| Abuse: phishing links | Domain gets blocklisted by browsers and email providers | Check URLs against threat feeds on create and asynchronously re-scan; disable links quickly |
| Code enumeration | Scraping of private links | Scrambled IDs, rate limits on 404s, long random codes for private links |

## Trade-offs

| Decision | Chosen | Alternative | Why |
| --- | --- | --- | --- |
| Code generation | Range allocation + bijective scramble | Random with collision checks | No per-create collision check, no hot coordinator |
| Redirect status | 302 | 301 | Editable links and analytics |
| Database | Partitioned key-value store | Single relational DB | Hundreds of TB, pure key lookups |
| Analytics | Async via Kafka | Synchronous counter increment | Keeps the hot path fast; a hot counter row would not survive viral links |
| Edge caching | Short TTL | No CDN | Absorbs viral spikes; costs up to TTL staleness on edits |

## What interviewers look for

| Level | Expected |
| --- | --- |
| Mid-level | Clear requirements, correct estimates, working API and schema, base62 encoding, a cache in front of the DB, 301 vs 302 |
| Senior | Thoughtful ID generation with collision and enumeration analysis, separation of read and write paths, async analytics, cache stampede and negative caching, sized failure modes |
| Staff | Edge-first architecture for viral traffic, multi-region consistency for new links, abuse and trust-and-safety as a first-class requirement, cost and data lifecycle (tiering), clear statements of what is deliberately lossy |

## Common mistakes

- **Skipping the math on code length.** Saying "6 characters" without checking: 62^6 = 56.8 billion is less than 182.5 billion links. Do the arithmetic.
- **A single auto-increment counter in one database.** It caps write throughput and is a single point of failure. Use ranges.
- **Writing analytics synchronously.** Incrementing a counter row per click turns a viral link into a hot row that slows every redirect for it.
- **Choosing 301 without noticing it breaks analytics and edits.** Explain the choice.
- **Forgetting abuse.** A public shortener without rate limits and URL scanning becomes a phishing tool and gets its domain blocked.

## Go deeper

**Consistency for new links.** A link created in one region and clicked a second later in another region may not have replicated yet. Options: read-your-writes routing for the creator, fallback reads to the home region on cache miss for codes allocated recently (the ID range reveals the home region and approximate creation time), or synchronous replication for the small links table at the cost of create latency.

**Storage economics.** At 91 TB of primary data, most of it cold, the cost driver is replicated storage. Compressing long URLs (they share prefixes like `https://www.`), tiering cold links to object storage, and expiring anonymous links after inactivity can cut cost substantially. These are product decisions as much as technical ones.

**HTTP details.** 307 and 308 preserve the request method, unlike 301 and 302 which historically allowed clients to change POST to GET; for GET-only redirects the difference rarely matters. HSTS on the short domain keeps clicks on HTTPS. Some clients prefetch links (chat apps generating previews), inflating click counts; filter known bots in analytics.

## Interview questions

**Q: How many characters do the codes need?**
With 182.5 billion links over 5 years and base62, 7 characters (3.52 trillion codes); 6 characters (56.8 billion) is not enough.

**Q: How do you guarantee uniqueness without a hot counter?**
Lease ID ranges to servers from a coordinator, scramble each ID with a bijection, then encode with base62 so codes look random. Custom aliases use conditional inserts.

**Q: 301 or 302?**
302 (or 307) with browser reuse disabled so clicks keep reaching you for analytics and edits; 301 only if you accept losing both.

**Q: What happens when a link goes viral?**
The CDN serves cached redirects with a short TTL, Redis absorbs origin misses with request coalescing, and analytics stay asynchronous so no hot row forms.

**Q: The cache cluster fails. What happens?**
Database load jumps from about 11,500 to 230,000 reads per second. Mitigate with a replicated cache, request coalescing, load shedding and a database sized for a degraded mode.

**Q: How do you stop people enumerating links?**
Use rate limits and long, cryptographically random codes for sensitive links. The multiplier alone is predictable. Check permissions for private content.

## Practice

- Review the caching pattern used here in [Cache-Aside](/system-design/caching-strategies/cache-aside).
- Strengthen estimation skills with [Scalability Basics](/system-design/fundamentals/scalability-basics).
- Run this exact question in a [mock interview](/mock).

## Key takeaways

- Estimate first: 7 base62 characters, about 230,000 peak redirects per second, about 91 TB over five years.
- Range-allocated IDs plus a bijective scramble give unique, non-sequential codes without hot coordination.
- Use 302 with explicit cache controls to keep edits and analytics; cache at the edge and in Redis.
- Keep analytics asynchronous and explicitly lossy-tolerant.
- Plan for abuse, viral spikes and cache failure from the start.
