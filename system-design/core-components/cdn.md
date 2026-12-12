---
title: "CDN (Content Delivery Network)"
description: "Deliver static and cacheable content with ultra-low latency using global edge POPs, Pull/Push CDNs, Cache-Control, and Anycast."
difficulty: beginner
---

A Content Delivery Network (CDN) is a globally distributed network of edge proxy servers positioned close to end users to cache and serve files—images, videos, JavaScript, CSS, and even short-lived API responses—without sending every request back to your central data center. In interviews, CDNs are essential whenever latency across continents, heavy media bandwidth, or DDoS protection enters the picture.

Physics limits network speed: even at the speed of light in fiber, crossing an ocean adds 70–150 ms per round trip. Putting copies of your assets in cities near users bypasses that physical bottleneck entirely.

## In plain English

Think of a famous pizza brand whose flagship kitchen is in **Naples, Italy**:

1. If a hungry customer in **New York** orders a pizza and you bake it in Naples and fly it across the Atlantic, it arrives cold 8 hours later (**high latency**), and airfare destroys your profit (**bandwidth cost**).
2. Instead, you open small **neighborhood pickup kitchens** (**CDN Edge POPs**) in New York, London, Tokyo, and São Paulo.
3. The first time a New York customer orders a specific pizza, the New York kitchen gets the recipe/prep from Naples and keeps extra slices warm under a heat lamp (**Pull CDN**).
4. The next 10,000 New Yorkers get piping-hot slices in 10 minutes without ever bothering the Naples kitchen!

## How it works

### Key components

- **Origin Server**: Your core infrastructure (such as an S3 bucket or application servers in Virginia) holding the authoritative source of files.
- **Edge Server / POP (Point of Presence)**: Hundreds of caching server clusters operated by a CDN provider (Cloudflare, CloudFront, Fastly, Akamai) inside local internet exchange points worldwide.
- **Origin Shield**: An optional intermediate regional cache layer sitting between all 200+ global edge POPs and your origin—collapsing misses from multiple continents into one origin fetch.

### How a browser finds the nearest POP

When a user types `cdn.example.com`:

- **Anycast BGP routing**: Every CDN POP worldwide announces the *same* IP address over BGP (Border Gateway Protocol). Internet routers automatically send packets along the shortest topological path to the nearest healthy POP. If a POP goes down, BGP reroutes traffic to the next closest city within seconds!
- **Geo-DNS**: An authoritative DNS server inspects the resolver's location and returns the IP of a nearby regional POP cluster.

### Pull CDN vs. Push CDN

- **Pull CDN (Most common)**: You point `cdn.example.com` at your origin. On the first user request at a POP (cache miss), the POP fetches the file from origin, caches it according to HTTP `Cache-Control` headers, and serves subsequent users from the edge.
- **Push CDN**: You proactively upload files directly to CDN storage whenever assets change. Best for massive multi-gigabyte game patches or static catalogs where even the very first user shouldn't wait for a miss—at the cost of higher storage bills and manual upload pipelines.

> [!TIP]
> Never manually click "Purge All Cache" on deploys if you can avoid it! Use **content-hashed filenames** (such as `bundle.a8f31c.js` with `Cache-Control: public, max-age=31536000, immutable`) so new code gets a new URL while old HTML safely transitions.

## Worked example

Trace an uncached `1.5 MB` product hero image (`hero.82f1a.webp`, TTL 1 year) hosted in an `us-east-1` (Virginia) Origin, requested sequentially by User 1 in Tokyo, User 2 in Tokyo, and User 3 in Frankfurt (with an Origin Shield in Virginia).

| Request | User Location | Path Taken | Edge / Shield Status | Approximate Latency (TTFB) | Origin Bandwidth Used |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Tokyo (User 1) | User -> Tokyo POP -> VA Shield -> VA Origin | Edge MISS, Shield MISS | `~180 ms` (cross-Pacific RTT) | `1.5 MB` sent once |
| 2 | Tokyo (User 2) | User -> Tokyo POP | **Tokyo Edge HIT** | **`~10 ms`** | `0 MB` |
| 3 | Frankfurt (User 3) | User -> Frankfurt POP -> VA Shield | Edge MISS, **Shield HIT** | `~90 ms` (cached at Shield; Origin untouched!) | `0 MB` |
| 4 | Frankfurt (User 4) | User -> Frankfurt POP | **Frankfurt Edge HIT** | **`~12 ms`** | `0 MB` |

After two initial misses across two continents, the **Origin Server served the `1.5 MB` file only once**, and millions of subsequent visitors across Tokyo and Frankfurt download it in `~10 ms`.

## Design

### Capacity and numbers

Suppose a media app serves `20 million` daily active users, each loading an average of `15 MB` of images, thumbnails, JS, and CSS per day:

- **Total daily download volume**: $20,000,000 \times 15\text{ MB} = 300\text{ TB/day}$.
- **Average and peak egress**:
  - Average: $300 \times 10^{12}\text{ bytes} \times 8\text{ bits} / 86,400\text{ s} \approx 27.8\text{ Gbps}$ continuous egress!
  - At `3x` daily peak: **`~83 Gbps`** egress! Serving `83 Gbps` directly out of cloud app servers would demand dozens of huge instances and massive cloud egress fees.
- **With a CDN at `96%` cache hit ratio (`4%` origin miss rate)**:
  - Origin egress drops to $0.04 \times 83\text{ Gbps} = \mathbf{3.3\text{ Gbps}}$—a **25x reduction** in origin bandwidth and server load!
- **TTFB latency win**: Cutting `120 ms` cross-ocean TCP + TLS + HTTP round trips down to `12 ms` at local POPs trims `300+ ms` off initial cold page loads (saving 1 RTT for TCP, 1 RTT for TLS, and 1+ RTTs for asset transfer).

### Architecture

```text
   [Users in Tokyo]              [Users in Berlin]
          |                              |
          v  (Anycast 10ms)              v  (Anycast 12ms)
  [Tokyo Edge POP]               [Berlin Edge POP]
          \                              /
           \---(miss: persistent TLS)---/
                         |
                         v
              [Regional Origin Shield]
                         |
                    (single miss)
                         v
               [Origin: S3 / Web Tier]
```

### Configuration choices

- **Immutable versioned assets**: Serve JS/CSS/images with content hashes in filenames and `Cache-Control: public, max-age=31536000, immutable`.
- **Short TTL + stale-while-revalidate for semi-dynamic pages**: Set `Cache-Control: public, s-maxage=10, stale-while-revalidate=60` on public news homepages or leaderboards—absorbing `10,000+ QPS` spikes at the edge while refreshing in the background!
- **Private endpoints**: Strictly mark user-specific responses with `Cache-Control: private, no-store` so a CDN never accidentally caches Account A's dashboard and serves it to Account B!
- **TLS + HTTP/3 at edge**: Terminate HTTPS and HTTP/3 (QUIC) at the edge POP so mobile users on lossy cellular networks finish handshakes over a `10 ms` link instead of a `150 ms` transoceanic link.

### Failure modes

- **Misconfigured `Vary` / caching personalized responses**: Caching `/api/me` without separating `Authorization` or marking `private` leaks private user data globally! *Mitigation*: Only cache authenticated paths by explicit allowlist, never by default, and keep `Cache-Control: private, no-store` on all user endpoints.
- **Origin outage**: Your origin bucket or backend drops offline for 10 minutes. *Mitigation*: Configure `stale-if-error=86400` so edge POPs keep serving cached pages seamlessly during brief origin downtime.
- **Origin stampede when cache is purged or cold**: `200` POPs simultaneously miss on a viral video release. *Mitigation*: Enable **Origin Shield** + **request collapsing** (only 1 upstream request per file goes to origin while concurrent requests wait for the stream).

## Trade-offs

| Strategy | Origin Load | Freshness Control | Setup & Storage Cost | Ideal Use Case |
| :--- | :--- | :--- | :--- | :--- |
| Pull CDN (TTL + hashed URLs) | Very low after warmup | Instant via new hashed URLs; slow if unhashed | Low (caches only requested objects) | Web apps, JS/CSS, user-uploaded photos, API caching |
| Push CDN | Minimal (manual sync only) | Immediate after push completes | Higher (pay for full global replication even of cold files) | Large software binaries, immutable game updates, pre-staged media |
| Dynamic Edge Acceleration (no cache) | High (passes through) | Real-time (always fresh) | Moderate bandwidth cost | Authenticated APIs benefiting from persistent edge-to-origin TLS & Anycast |

## Common mistakes

- **Assuming CDNs only help static files**: Even uncacheable dynamic APIs get faster behind a CDN because the user completes TCP + TLS handshakes (`2–3` round trips) with a POP `10 ms` away, which then forwards the request over a warm, persistent, congestion-tuned connection to the origin.
- **Forgetting `private` headers on user-specific API routes**: One accidental edge cache rule on `/account` creates a catastrophic security breach where users see other users' profiles.
- **Updating `style.css` in place with a 7-day TTL**: Half the world sees old CSS paired with new HTML (`broken layout`), and purging 200 global POPs still hits browser caches. Always bake file hashes into asset URLs (`style.9a41d.css`).
- **Disabling Origin Shield on global sites**: Without a shield or tiered caching, 200 POPs fetching a newly uploaded viral thumbnail hit your origin 200 separate times instead of once.
- **Overlooking `CORS` headers on CDN fonts/JS**: Serving assets from `cdn.example.com` to `www.example.com` fails font or script checks in browsers unless `Access-Control-Allow-Origin` is passed properly and included in `Vary: Origin`.

## Go deeper

Senior engineers leverage edge networks for far more than caching `.png` files:

- **How BGP Anycast fails over silently**: With Geo-DNS, if a London POP goes offline, users stuck on a `300s` DNS TTL keep hammering the dead IP for up to 5 minutes. With **Anycast**, every POP broadcasts the identical `/24` IPv4 (or `/48` IPv6) prefix via BGP. The moment a POP loses health and withdraws its BGP route announcement, adjacent routers automatically swing all packets to the nearest surviving POP (say Amsterdam or Paris) in seconds without waiting on DNS TTLs!
- **Request collapsing and chunked streaming**: For huge video segments (`4K HLS/DASH` chunks), edge POPs don't wait to download an entire file from origin before streaming byte 1 to the waiting viewer—and if 5,000 viewers ask for segment `42.ts` simultaneously on a miss, **request collapsing** opens one upstream stream to origin and fans chunks out in real time to all 5,000 edge sockets.
- **Edge Compute (Serverless at the POP)**: Modern CDNs run lightweight V8 isolates or WebAssembly directly inside POPs (`<5 ms` cold start). Teams verify JWT signatures, rewrite URLs, run A/B experiment splits, or assemble personalized HTML fragments right at the edge—eliminating an origin round trip altogether.
- **Cache Key Normalization and Cache Poisoning**: Attackers try exploiting unkeyed HTTP headers (like `X-Forwarded-Host`) to trick a CDN into caching a malicious redirect under `/home.html`. Production CDNs enforce strict normalized cache keys (scheme + host + path + allowlisted query params only) and ignore arbitrary headers during caching.

## Interview questions

**Q:** How does a CDN physically reduce latency for users across the globe?
**A:** A CDN caches copies of assets on edge servers (POPs) distributed worldwide. Instead of crossing oceans to reach a single origin server (`100–250 ms` RTT), users finish TCP/TLS handshakes and receive cached content from a local POP miles away (`5–25 ms` RTT).

**Q:** What is the difference between a Pull CDN and a Push CDN, and when do you use each?
**A:** A Pull CDN fetches content from the origin lazily on the first miss and caches it for a TTL—ideal for web assets and large catalogs where only a subset of files is hot. A Push CDN requires pre-uploading files directly to edge nodes—best for huge static files (like software installers) where even the first request must be instant.

**Q:** Why should you version static asset filenames (`app.8b2f1.js`) instead of relying on CDN cache purges?
**A:** Purging global CDN POPs takes seconds to minutes and cannot reach assets already cached inside users' browsers (`max-age`). Content-hashed filenames let you cache assets permanently (`immutable`, 1 year) while rolling out new deployments atomically with zero stale-mismatch bugs.

**Q:** How does an Origin Shield protect your backend servers?
**A:** Without an Origin Shield, a cache miss for a new item across 200 global POPs triggers 200 simultaneous requests back to your origin. Placing a regional Origin Shield layer between edge POPs and the origin collapses those 200 regional misses into a single origin fetch.

**Q:** How can a CDN help mitigate a DDoS attack?
**A:** Because a CDN has massive distributed network capacity (terabits per second across hundreds of POPs) and terminates connections at the edge, it absorbs volumetric SYN/UDP floods, drops malformed HTTP traffic, enforces WAF/rate limits, and hides your origin server's real IP address behind edge proxies.

## Practice

- [How the Web Works (for Beginners)](/system-design/fundamentals/how-the-web-works)
- [Caching](/system-design/core-components/caching)
- [DNS (Domain Name System)](/system-design/networking/dns)
- [HTTP vs HTTPS](/system-design/networking/http-vs-https)
- Test your architecture instincts in [Arena](/arena) or [AI Mock Interview](/mock).

## Key takeaways

- **CDNs** shrink Time To First Byte (TTFB) via geographic proximity (`Anycast` / Geo-DNS) and reduce origin bandwidth/CPU by `90–99%`.
- Pair **Pull CDNs** with **content-hashed URLs**, long `immutable` TTLs, **Origin Shielding**, and edge **request collapsing** to prevent origin stampedes.
- Strictly enforce `Cache-Control: private, no-store` on authenticated/personalized endpoints so private user responses are never cached globally.
- Beyond static files, CDNs provide **DDoS absorption**, edge **TLS/HTTP3 termination**, and **stale-if-error** resilience during brief origin outages.
