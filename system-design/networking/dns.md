---
title: "DNS (Domain Name System)"
description: "Resolve domain names to IP addresses using recursive resolvers, DNS records, TTL caching, Anycast, and global traffic routing."
difficulty: beginner
---

The Domain Name System (**DNS**) is the distributed directory that translates human-readable domain names like `api.example.com` into numerical IP addresses like `93.184.216.34` so computers can connect over the internet. Beyond simple name translation, DNS is also the first layer of global traffic engineering—steering users toward healthy data centers, nearest CDN edges, or mail servers before a single HTTP packet leaves the browser.

Interviewers expect you to trace the full hierarchical lookup, explain how **TTL** caching creates propagation delays during failover, and know when DNS routing falls short compared to Anycast or L4 load balancers.

## In plain English

Think of the Contacts app on your phone:

1. You want to call **"Maya"**, not dial `+1-555-019-2834` from memory.
2. Your phone looks up `"Maya"` in your local contacts first.
3. If she changed numbers recently and you don't have the new one, you ask a shared family group directory—which checks the central phone book, gives you her updated number, and lets your phone save it for the next few days so you don't have to ask every single call.

DNS is that phone book at global internet scale, answering an enormous volume of lookups every day without relying on any single central server.

## How it works

### The five-step DNS resolution chain

When a user requests `api.example.com`:

1. **Browser & OS cache**: Checks recent local lookups and the local `/etc/hosts` file (`0 ms`).
2. **Recursive Resolver**: Usually provided by your ISP or public services like `1.1.1.1` / `8.8.8.8`. If cached locally, it returns immediately; otherwise, it performs the recursive walk below on your behalf.
3. **Root Nameserver (`.`)**: Tells the resolver which **Top-Level Domain (TLD)** nameserver manages `.com`. (There are 13 logical root server addresses `a.root-servers.net` through `m.root-servers.net`, backed globally by hundreds of Anycast instances.)
4. **TLD Nameserver (`.com`)**: Tells the resolver which **Authoritative Nameserver** owns `example.com` (for instance, Route 53 or Cloudflare DNS).
5. **Authoritative Nameserver**: Holds the actual zone records for `example.com` and returns the final IP address along with a **TTL** (Time To Live—how many seconds resolvers and clients may cache that answer).

### Key DNS record types

| Record | Purpose | Example Value |
| :--- | :--- | :--- |
| `A` | Maps hostname to IPv4 address (32-bit) | `api.example.com -> 93.184.216.34` |
| `AAAA` | Maps hostname to IPv6 address (128-bit) | `api.example.com -> 2606:2800:220:1:...` |
| `CNAME` | Canonical Name alias pointing one domain name to another | `www.example.com -> edge.cdnprovider.net` |
| `MX` | Mail Exchange specifying where to route email (`@example.com`) | `10 mail1.example.com` |
| `TXT` | Arbitrary verified text (SPF/DKIM email auth, domain ownership) | `"v=spf1 include:_spf.mail.com ~all"` |
| `NS` | Delegates a domain/subdomain to authoritative nameservers | `ns1.dnsprovider.com` |

> [!TIP]
> Standard DNS (`RFC 1034`) forbids placing a `CNAME` on the bare **root (apex) domain** (`example.com`) because it conflicts with required `NS` and `SOA` records at the root. To point `example.com` at a cloud load balancer or CDN whose IP changes dynamically, use provider-specific **ALIAS / ANAME** or **CNAME flattening** records.

## Worked example

Trace a user on a fresh laptop opening `https://api.example.com` (`TTL = 300s`) when the Recursive Resolver starts cold, followed 10 seconds later by a neighbor whose queries reach the same resolver (`8.8.8.8` POP):

| Step | Query / Hop | Cache State | Network Cost | Response Returned |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Laptop checks Browser + OS cache | Miss | `0 ms` | Not found locally |
| 2 | Laptop asks Recursive Resolver (`8.8.8.8`) | Miss at resolver | `~10 ms` | Resolver begins iterative walk |
| 3 | Resolver -> Root Nameserver (`.`) | Resolver misses `.com` | `~15 ms` | "Ask `.com` TLD at `192.5.6.30`" |
| 4 | Resolver -> `.com` TLD Nameserver | Resolver misses `example.com` | `~20 ms` | "Ask `ns1.example-dns.net`" |
| 5 | Resolver -> Authoritative (`ns1.example-dns.net`) | Authoritative source of truth | `~25 ms` | **`A: 93.184.216.34, TTL: 300s`** |
| 6 | Resolver caches answer & replies to Laptop | Cached for `300s` | `~10 ms` | Laptop receives `93.184.216.34` (`~80 ms` total) |
| 7 | **10s later**: Neighbor asks `8.8.8.8` | **Resolver HIT (`TTL = 290s` left)** | **`~10 ms`** | Instant cached answer; `0` upstream queries! |

## Design

### Capacity and numbers

Why does DNS handle massive global scale effortlessly while still tripping up failovers? Do the TTL math:

- **Query volume scaling with TTL**: Suppose `200,000` global ISP and public recursive resolver caches serve `50 million` users visiting `example.com` daily.
  - With **`TTL = 300s` (5 minutes)**: At peak usage, each active resolver refreshes at most once every 300 seconds: $200,000 / 300 \approx \mathbf{667\text{ QPS}}$ hitting your authoritative nameservers! At `~150 bytes` per UDP response, that is just `100 KB/s` (`0.8 Mbps`)!
  - Drop **`TTL = 5s`** during an aggressive cutover: Now $200,000 / 5 = \mathbf{40,000\text{ QPS}}$ hits authoritative nameservers (`60x` jump!).
- **UDP vs TCP transport**: Standard DNS runs over **UDP port 53** (`1` packet out, `1` packet back—zero 3-way TCP handshake!), keeping cached lookups around `5–15 ms`. It falls back to **TCP port 53** only when responses exceed packet size limits (e.g., big DNSSEC chains/TXT records >`1,232–4,096` bytes) or for server-to-server zone transfers.

### Architecture

```text
   [Browser / OS Cache]
            | (miss)
            v
  [Recursive Resolver (1.1.1.1)]  <--- Caches result for TTL (300s)
     |          |               |
(1. Ask .)  (2. Ask .com)  (3. Ask example.com)
     v          v               v
  [Root]     [TLD .com]   [Authoritative NS]
```

### Configuration choices

- **Normal production TTLs**: Use `300s` (5 minutes) for `A`/`AAAA`/`CNAME` API endpoints and `3600s–86400s` for rare changes (`NS`, `MX`, `TXT`). Before planned migrations (like moving to a new load balancer), lower `TTL` to `60s` *one day ahead of time*, wait for old long TTLs to expire, flip the IP, then raise `TTL` back to `300s`.
- **Health-checked weighted/latency DNS**: Configure authoritative DNS (such as Route 53 health checks) to probe regional load balancers every `10–30s` and drop dead region IPs from DNS responses automatically.
- **Secondary DNS provider**: For mission-critical uptime, replicate DNS zones across two independent DNS vendors (`NS1 + Route 53`, for example) so an outage at one DNS provider doesn't erase your domain globally.

### Failure modes

- **DNS outage = total site invisibility**: Even if 100 web servers and 20 databases run at 100% health, if authoritative nameservers fail or your domain registration expires, `NXDOMAIN`/`SERVFAIL` takes the entire company offline! *Mitigation*: Multi-provider Anycast DNS + registrar auto-renew lock + long `NS` TTLs.
- **Stale client/runtime caching during failover**: You update the `A` record from dead IP `203.0.113.10` to healthy `198.51.100.20` with `TTL = 60s`, yet traffic keeps failing for 30 minutes! *Why*: Certain ISPs ignore tiny TTLs (clamping minimum to 300s), and older JVMs, Node agents, or Android stacks cache DNS forever unless connection pools re-resolve regularly. *Mitigation*: Prefer **Anycast VIPs** or keep `2+` healthy IPs behind DNS so clients failing TCP on IP #1 quickly retry IP #2!
- **Negative caching (`NXDOMAIN`) trap**: Someone accesses `staging.example.com` 5 minutes *before* you deploy its DNS record; resolvers cache the `"does not exist"` response for the zone's `SOA` minimum TTL (`often 300–900s`), making the new site look broken after launch!

## Trade-offs

| Global Routing Mechanism | Failover Speed | Health Awareness | Cost & Infra Control | Best Fit |
| :--- | :--- | :--- | :--- | :--- |
| Plain DNS Round Robin | Slow (minutes–hours due to TTLs) | None (rotates dead IPs blindly!) | Nearly free, simplest setup | Basic multi-IP distribution only when clients fail over reliably |
| Managed Geo / Latency DNS + Health Checks | Moderate (`30s–5min` depending on TTL) | Good (active probing drops dead regions) | Low cost, cloud-managed | Steering users to nearest AWS/GCP region (`us-east` vs `eu-west`) |
| BGP Anycast VIP (CDN / Edge L4) | **Fastest** (`seconds`, BGP withdraws dead POP) | Instant topological reroute | Expensive (requires own AS number + BGP peering or CDN vendor) | Global CDNs, DNS resolvers (`1.1.1.1`), DDoS-resilient front doors |

## Common mistakes

- **Treating "DNS Propagation" like a push broadcast**: Changing a DNS record does not push updates worldwide—it simply lets existing cached entries across millions of resolvers expire as each old TTL counts down to zero!
- **Using DNS Round Robin without active health checks**: Listing three server IPs in an `A` record doesn't provide high availability on its own—if Server 2 crashes, DNS happily keeps returning Server 2's dead IP to 33% of new visitors!
- **Putting a `CNAME` on the root apex domain (`example.com`)**: Violates DNS specs and silently breaks `MX` email delivery or `NS` delegation unless your provider explicitly supports `ALIAS`/`CNAME flattening`.
- **Setting `TTL = 1s` everywhere hoping for instant failover**: Aggressive ISPs and OS resolvers ignore 1-second TTLs (enforcing minimums), while compliant resolvers hammer your authoritative DNS with `60x–300x` query load.
- **Forgetting client-side DNS caching in backend microservices**: Service A resolves `orders-db.internal` once at startup and caches that IP indefinitely in its connection pool—breaking cleanly only after restarting Service A during a DB failover unless the app/pool respects DNS TTLs or connects via a local VIP/proxy!

## Go deeper

Senior engineers look closely at DNS security, privacy, and geographic accuracy quirks:

- **EDNS Client Subnet (ECS) & Public Resolver Skew**: Historically, Geo-DNS looked at the IP address of whoever queried the authoritative nameserver. When millions of users switched from local ISP resolvers to centralized resolvers like `8.8.8.8` or `1.1.1.1`, a user in Buenos Aires might hit a Google resolver POP in Miami—causing Geo-DNS to mistakenly route that user to Miami servers! **ECS (RFC 7871)** solves this (with privacy truncation) by passing a masked `/24` IPv4 prefix of the end user's network to supported authoritative Geo-DNS servers so routing reflects the *user's* city rather than the resolver's city.
- **DNS Cache Poisoning & DNSSEC**: Classic UDP port 53 traffic is unencrypted and unauthenticated—if an on-path attacker or off-path race floods forged answers matching a 16-bit Transaction ID and source port, a resolver could cache a malicious IP (`spoofed bank.com`) for hours! **DNSSEC** fixes integrity/authenticity (not encryption) by cryptographically signing zone records (`RRSIG`) chained all the way up to the Root `.` trust anchor.
- **DoH (DNS over HTTPS) & DoT (DNS over TLS)**: Classic plaintext DNS lets anyone on public Wi-Fi or an ISP log every website you visit! **DoT** (port 853) and **DoH** (HTTPS port 443) encrypt queries between client and recursive resolver, preventing local eavesdropping and tampering (while shifting trust toward the chosen recursive resolver).

## Interview questions

**Q:** Walk through what happens when a browser resolves a domain name that isn't in any cache yet.
**A:** The browser checks its own cache and OS stub cache/hosts file, then asks its configured **recursive resolver**. The recursive resolver queries a **Root nameserver** (to find the `.com` TLD server), then queries the **TLD nameserver** (to find the domain's **authoritative nameserver**), and finally queries the authoritative nameserver to obtain the `A`/`AAAA` IP address and **TTL**, caching the answer locally before replying to the browser.

**Q:** Why can't DNS alone guarantee instant failover if a data center crashes?
**A:** DNS responses are cached across recursive resolvers, ISPs, operating systems, and browsers up to their **TTL** duration (and some clients/JVM pools ignore short TTLs altogether). Even after health checks swap the IP, users holding cached answers continue hitting the dead IP until their cache expires—unlike BGP Anycast or an in-region load balancer failover, which shifts traffic within seconds.

**Q:** What is the difference between an `A` record, a `CNAME` record, and an `ALIAS` (flattened CNAME)?
**A:** An `A` record maps a domain directly to an IPv4 address. A `CNAME` maps one domain alias to another domain name (adding an extra lookup if not co-located) and cannot sit at the root apex (`example.com`) alongside `NS`/`MX` records. An `ALIAS` / `ANAME` lets an authoritative provider dynamically resolve a target hostname behind the scenes and serve a clean `A` record at the apex.

**Q:** Why does DNS primarily use UDP instead of TCP, and when does it switch to TCP?
**A:** DNS queries and answers are tiny (typically one packet), so UDP avoids TCP's extra `SYN/SYN-ACK/ACK` round trip and state overhead. DNS switches to TCP when answers exceed UDP payload limits (such as large DNSSEC signatures or oversized `TXT` records) or for full zone transfers between nameservers.

**Q:** What is "negative caching" in DNS, and how can it surprise teams during a launch?
**A:** If a client queries a subdomain before its DNS record exists, resolvers cache the `NXDOMAIN` ("non-existent domain") error for up to the zone's `SOA` minimum TTL. Even after engineers create the record 30 seconds later, affected users keep seeing errors until that negative cache expires.

## Practice

- [How the Web Works (for Beginners)](/system-design/fundamentals/how-the-web-works)
- [CDN (Content Delivery Network)](/system-design/core-components/cdn)
- [Load Balancer](/system-design/core-components/load-balancer)
- [HTTP vs HTTPS](/system-design/networking/http-vs-https)
- Test networking fundamentals in [Arena](/arena) or [AI Mock Interview](/mock).

## Key takeaways

- **DNS** resolves domain names hierarchically (`Root -> TLD -> Authoritative`) over fast **UDP port 53** and caches results according to each record's **TTL**.
- **TTL** trades freshness against authoritative query volume (`QPS = active_resolvers / TTL`); lower TTLs *ahead* of planned migrations rather than waiting during an outage.
- DNS health checks steer regional traffic cleanly, yet **client/resolver caching** prevents instant DNS failover compared to **BGP Anycast** or **Load Balancers**.
- Watch out for root-apex `CNAME` conflicts (`use ALIAS/flattening`), negative `NXDOMAIN` caching, and application runtime DNS cache immortality.
