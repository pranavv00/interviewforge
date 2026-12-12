---
title: "How the Web Works (for Beginners)"
description: "Trace a browser request from URL to rendered page across DNS, TLS, HTTP, web servers, caches, databases, and CDNs."
difficulty: beginner
---

Every time you type a website address like `example.com` into your browser and press Enter, a chain of invisible handoffs finishes in less than half a second. System design interviews often jump straight to scaling millions of users, yet every massive distributed system is built from these exact same building blocks.

Understanding how a single request travels from your laptop to a backend server and back gives you a mental map for every system design topic that follows.

## In plain English

Think of ordering a dish from a new restaurant in another neighborhood:

1. **You look up the street address** in a directory because you only know the restaurant's name (`DNS`).
2. **You speak a shared order format** in a sealed envelope so nobody listening along the way can read your credit card (`HTTPS` over `TLS`).
3. **The front-desk host takes your order** and checks if the kitchen already has a pre-made plate ready on the warm counter (`Web Server` and `Cache`).
4. **If not, the kitchen cooks it fresh** from the pantry (`Database`), hands you a copy, and puts an extra plate on the warm counter for the next customer.

Every web request follows that same four-part sequence: find the address, send a secure formatted request, check fast memory before slow storage, and return the result.

## How it works

Before tracing individual components, look at the end-to-end journey of a single request:

```text
[Browser] --(1. IP for example.com?)--> [DNS Resolver]
    |                                         |
    |<------(2. 93.184.216.34, TTL 300s)------+
    |
    +--(3. HTTPS: GET /profile)-------------> [Web Server]
    |                                          |        |
    |                                    (hit) |        | (miss)
    |                                          v        v
    |                                      [Cache]   [Database]
    |                                     (fast RAM) (durable disk)
    |<-----(4. 200 OK + HTML / JSON)-----------+
```

Four main actors make this exchange work.

### 1. Finding the address with DNS

Computers on the internet do not locate each other by readable names like `example.com`. Every machine on the network has a numerical **IP address** (Internet Protocol address, such as `93.184.216.34`). **DNS** (Domain Name System) translates human-readable domain names into IP addresses:

1. Your browser and operating system check their **local cache** (short-term memory) to see if they looked up `example.com` recently.
2. If not, your device asks a **DNS resolver** (typically run by your internet provider or a public service like `1.1.1.1` or `8.8.8.8`).
3. The resolver queries the DNS hierarchy (root, top-level domain like `.com`, and authoritative nameserver for `example.com`) and caches the answer for its **TTL** (Time To Live—how many seconds the answer stays valid).

### 2. Speaking HTTP and HTTPS

Once your browser knows the IP address, it opens a **TCP** (Transmission Control Protocol) connection and negotiates **TLS** (Transport Layer Security), the encryption protocol that turns plain HTTP into **HTTPS**. TLS guarantees confidentiality (eavesdroppers cannot read passwords), integrity (bytes cannot be altered silently), and authenticity (a signed certificate proves you are talking to `example.com`).

An **HTTP** (Hypertext Transfer Protocol) request has four parts:

- **Method**: The desired action—`GET` (read), `POST` (create or submit), `PUT`/`PATCH` (update), or `DELETE` (remove).
- **Path**: The target resource, such as `/profile` or `/search?q=trees`.
- **Headers**: Key-value metadata such as accepted formats, cookies, or an authorization token.
- **Body** (optional): Data sent with `POST` or `PUT`, typically formatted as **JSON** (JavaScript Object Notation).

The server replies with an HTTP **status code** summarizing the outcome:

| Status range | Meaning | Common examples |
| :--- | :--- | :--- |
| `2xx` | Success | `200 OK`, `201 Created` |
| `3xx` | Redirect (look elsewhere) | `301 Moved Permanently`, `304 Not Modified` |
| `4xx` | Client error (caller mistake) | `400 Bad Request`, `401 Unauthorized`, `404 Not Found` |
| `5xx` | Server error (backend failed) | `500 Internal Server Error`, `503 Service Unavailable` |

### 3. Web servers, caches, and databases

At the destination IP, a **web server** reads the path and headers, enforces permissions, and gathers data. Servers avoid keeping durable user records in ordinary process memory because processes restart during crashes or deployments, and multiple servers run behind a load balancer without sharing local RAM.

Instead, stateful systems split storage into two layers:

- **Database**: Durable storage on SSDs or hard drives (such as PostgreSQL or MongoDB). Data survives reboots, though disk reads and query execution take milliseconds.
- **Cache**: A smaller, ultra-fast key-value store kept in **RAM** (such as Redis). Memory reads complete in under a millisecond—often 10x to 100x faster than database queries.

When the cache holds the item, that is a **cache hit**. When it does not, that is a **cache miss**: the server queries the database and stores a copy in the cache for subsequent callers.

Here is a complete Python simulation of that contract:

```python
cache = {}  # Fast in-memory store (represents Redis)
database = {
    "42": {"id": "42", "name": "Maya", "role": "Backend Engineer"},
}

def handle_get_user(user_id: str) -> tuple[int, dict]:
    # 1. Check fast cache first
    if user_id in cache:
        return 200, {"source": "cache", "user": cache[user_id]}

    # 2. On a cache miss, query the durable database
    user = database.get(user_id)
    if user is None:
        return 404, {"error": "User not found"}

    # 3. Save in cache for future requests, then return 200 OK
    cache[user_id] = user
    return 200, {"source": "database", "user": user}

if __name__ == "__main__":
    print(handle_get_user("42"))  # (200, {'source': 'database', ...})
    print(handle_get_user("42"))  # (200, {'source': 'cache', ...})
    print(handle_get_user("99"))  # (404, {'error': 'User not found'})
```

### 4. Rendering and CDNs

The browser inspects the `Content-Type` header. For HTML, it parses the document and issues follow-up `GET` requests for CSS, JavaScript, and images. Static assets usually live on a **CDN** (Content Delivery Network—edge servers placed in cities worldwide) so bytes travel tens of miles instead of crossing an ocean. For JSON responses, client-side JavaScript updates the screen in place without reloading the page.

> [!TIP]
> Whenever an interviewer asks how to speed up a read endpoint, identify which network hops and disk lookups repeat on every request. Adding a CDN for static files and a cache in front of hot database rows eliminates the slowest steps first.

## Worked example

Suppose a user in New York opens `https://example.com/profile` for the first time after restarting their browser. Assume a cold local DNS cache and a warm backend cache (profile `42` is already in Redis, 15 ms away from the user's region).

| Step | Actor | Action | Step latency | Cumulative time |
| :--- | :--- | :--- | :--- | :--- |
| 1 | DNS Resolver | Cache miss locally; recursive lookup gets `93.184.216.34` | 25 ms | 25 ms |
| 2 | Browser + Edge | TCP 3-way handshake (`1 RTT`) + TLS 1.3 (`1 RTT`) at `15 ms` RTT | 30 ms | 55 ms |
| 3 | Web Server | Receives `GET /profile`, validates auth cookie | 2 ms | 57 ms |
| 4 | Redis Cache | `GET user:42` returns cached JSON profile (cache hit) | 1 ms | 58 ms |
| 5 | Network | Request travels out and `200 OK` + 4 KB JSON/HTML travels back (`1 RTT` + transfer) | 16 ms | 74 ms |
| 6 | Browser + CDN | Fetches cached CSS/JS from NYC CDN edge: new TCP + TLS 1.3 + request (`3 RTT` at `5 ms`) | 15 ms | 89 ms |

On the user's *second* page click five seconds later, DNS is cached locally (`0 ms`), the TLS connection is reused (`0 ms` handshake), and the browser already caches CSS/JS (`0 ms`), dropping total wait time from `89 ms` to roughly `18 ms` (one `15 ms` round trip plus a few ms of server work).

## Design and reliability essentials

Even a basic web request reveals capacity and failure concerns worth sizing early:

- **Back-of-the-envelope numbers**: Suppose a site serves `100,000` daily users averaging `20` page/API requests per day (`2,000,000` requests/day). Dividing by `86,400` seconds/day gives an average of `~23` QPS (Queries Per Second), or `~70` QPS at a `3x` daily peak. If an uncached HTML+API response averages `50 KB`, origin egress is `70 * 50 KB = 3.5 MB/s` (`28 Mbps`) before static images. Offloading `500 KB` of images and JS per page load to a CDN prevents `70 * 500 KB = 35 MB/s` (`280 Mbps`) from hitting your origin servers.
- **Configuration choices**: Set DNS TTLs around `60–300` seconds so failover IP updates propagate within minutes without flooding resolvers. Enable HTTP keep-alive and TLS session resumption so browsers reuse open connections instead of paying `30+ ms` of handshake overhead per request.
- **What fails and how to mitigate it**:
  - *DNS resolver or nameserver outage*: Mitigate with multiple Anycast nameservers and reasonable TTLs so clients keep using cached IPs during short outages.
  - *Cache down*: Because `handle_get_user` falls back to the database on a miss, the site survives a cache outage, though database CPU rises sharply—protect the database with connection limits and rate limiting.
  - *Single web server crash*: Place at least two stateless web servers behind a load balancer with active health checks.

## Trade-offs

| Choice | What you gain | What it costs | When to use |
| :--- | :--- | :--- | :--- |
| Long DNS TTL (e.g., 24h) | Fewer DNS queries, faster cold loads | Slow traffic shift during server outage | Stable static endpoints |
| Short DNS TTL (e.g., 60s) | Fast failover and blue-green cutovers | Slightly more resolver lookups | Active services needing quick routing |
| Long CDN `Cache-Control` | Maximum origin offload and low TTFB | Risk of stale assets unless filenames are hashed | Versioned JS/CSS (`app.a8f3c.js`) |
| Dynamic server rendering | Always fresh, personalized responses | Higher server CPU and database load | Auth-gated dashboards, live balances |

## Common mistakes

- **Skipping TLS in diagrams or thinking it is slow**: People leave HTTPS off internal designs or assume encryption ruins latency. Modern hardware AES and TLS 1.3 add minimal overhead and unlock HTTP/2 and HTTP/3 speedups; terminate TLS at the edge load balancer or CDN.
- **Storing user state in web server RAM**: Beginners store login sessions in a global Python dictionary on the web server. As soon as you add a second server behind a load balancer, half the user's requests appear logged out; keep sessions in Redis or signed tokens.
- **Caching mutable responses without an invalidation plan**: Setting a 1-hour CDN cache on `/profile` causes users to update their name and immediately see their old name. Cache static hashed assets aggressively, and use short TTLs or explicit invalidation for mutable API data.
- **Ignoring connection reuse**: Opening a brand-new TCP+TLS connection for every API call doubles or triples latency on mobile networks. Always mention HTTP keep-alive and connection pooling between app servers and databases.

## Go deeper

Once a single request makes sense, production systems optimize the hidden round trips inside that 89 ms budget:

- **TCP slow start and RTT physics**: Even with fast CPUs, the speed of light in fiber (~200,000 km/s) sets a hard floor of ~56 ms round-trip between New York and London (about 5,600 km each way, so 11,200 km / 200,000 km/s); real fiber routes measure closer to 70 ms. On a new TCP connection, the sender limits initial bytes per round trip (typically ~14 KB via `IW10`), so large uncached payloads take multiple round trips before reaching full speed. HTTP/3 runs over QUIC/UDP to combine transport and TLS 1.3 handshakes into 1 RTT (or 0 RTT on repeat visits) and eliminate head-of-line blocking on lossy mobile links.
- **Multiplexing vs connection limits**: HTTP/1.1 forced browsers to open ~6 parallel TCP connections per domain to fetch assets concurrently. HTTP/2 multiplexes dozens of requests over a single TCP connection, saving handshake and slow-start overhead.
- **Layered caching hierarchy**: A single request actually crosses up to five caches in sequence: browser memory/disk cache, OS/ISP DNS cache, CDN edge POP (Point of Presence), reverse-proxy/API cache, and database buffer pool (in-memory disk page cache). Understanding which layer owns which freshness rule is key to debugging stale data.

## Interview questions

**Q:** What happens step by step when a user types a URL and presses Enter?
**A:** The browser checks local DNS caches and queries a recursive DNS resolver to get an IP address. It opens a TCP connection, completes a TLS handshake (for HTTPS), and sends an HTTP `GET` request. The backend server authenticates the request, checks an in-memory cache before hitting the database, and returns an HTTP status code plus HTML or JSON. The browser parses the response and fetches CSS, JS, and media—typically from a nearby CDN.

**Q:** Why do web applications separate the cache (Redis) from the database (PostgreSQL) instead of keeping everything in RAM?
**A:** RAM is much more expensive per gigabyte than SSD storage and loses data when power drops unless persisted to disk. A database provides durable storage, schemas, and complex queries on disk, while a smaller cache in RAM keeps only hot keys in memory for sub-millisecond reads.

**Q:** Why must web servers stay stateless as traffic grows?
**A:** If a web server stores login sessions or uploaded temp files in its own local memory, a second server cannot serve that user's next request. Externalizing state to Redis, a database, or object storage lets a load balancer send any request to any healthy server and allows seamless restarts or auto-scaling.

**Q:** What happens if your Redis cache crashes while your website is live?
**A:** Requests turn into cache misses and fall through to the database. Availability depends on whether the database can absorb the sudden spike in read QPS; without connection pooling, rate limiting, or read replicas, the database can saturate and cause a cascading `503` outage.

**Q:** How does TLS 1.3 reduce page load time compared to older HTTPS setups?
**A:** Older TLS 1.2 handshakes required two full network round trips after TCP setup before sending the HTTP request. TLS 1.3 cuts the handshake to one round trip (and supports 0-RTT resumption for repeat visitors), trimming tens of milliseconds off every new mobile or cross-region connection.

## Practice

- [DNS (Domain Name System)](/system-design/networking/dns)
- [HTTP vs HTTPS](/system-design/networking/http-vs-https)
- [Caching](/system-design/core-components/caching)
- [Load Balancer](/system-design/core-components/load-balancer)
- Test your fundamentals in [Arena](/arena) or run a full round in [AI Mock Interview](/mock).

## Key takeaways

- **DNS** maps domain names to IP addresses using hierarchical lookups and TTL-based caching.
- **HTTPS** pairs HTTP's request/response contract (`GET`/`POST`, headers, `2xx`/`4xx`/`5xx` codes) with TLS encryption and identity verification.
- **Stateless web servers** delegate durable writes to **databases** on disk and accelerate hot reads with **caches** in RAM.
- **CDNs** place static and cacheable assets near users to shrink network round-trip latency and shield origin servers from bandwidth spikes.
