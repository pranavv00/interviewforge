---
title: "Forward vs Reverse Proxies"
description: "Distinguish Forward and Reverse Proxies—covering client anonymity, egress filtering, TLS offload, caching, WAF, and sidecar meshes."
difficulty: beginner
---

A proxy server is an intermediary node that sits between a network client and a destination server, intercepting, inspecting, or forwarding traffic on behalf of one side. While a **Forward Proxy** sits in front of **clients** to represent them toward the internet, a **Reverse Proxy** sits in front of **servers** to shield, accelerate, and route incoming requests.

Interviewers ask about proxies because reverse proxies form the backbone of load balancers, CDNs, API gateways, and service meshes—while misconfiguring proxy headers or outbound tunnels introduces subtle latency and security vulnerabilities.

## In plain English

Imagine two completely opposite intermediaries:

- **Forward Proxy (Your Personal Buyer / Secret Agent)**: You want rare sneakers without the store knowing who bought them (or your school blocks sneaker sites unless approved). You hire an agent: you hand money to the agent, the agent walks into the store, buys the shoes using *their* face and address, and brings them back to you. The store never knows who you are!
- **Reverse Proxy (The Corporate Front-Desk Receptionist)**: You want to deliver a contract to Acme Corp. You never walk onto Floor 14 looking for Accountant #3's desk; you hand the package to the receptionist in the lobby (**the Reverse Proxy**). The receptionist inspects your badge, stamps the log, and quietly forwards the folder to whichever internal desk is free—keeping the building layout hidden and safe.

## How it works

### Forward Proxy (Client-side intermediary)

A forward proxy is configured on the **client side** (via browser proxy settings, `HTTP_PROXY` environment variables, or transparent corporate gateway rules):

- **What the internet sees**: The forward proxy's IP address, hiding internal client IPs.
- **Core use cases**:
  1. **Outbound access control & DLP**: Corporate/school networks block malicious domains, log outbound URLs, or inspect uploads.
  2. **Static IP allowlisting**: Cloud containers scaling dynamically across random AWS IPs route partner API calls through one forward proxy (or NAT gateway) carrying a fixed IP that a bank partner can allowlist.
  3. **Outbound caching & privacy**: Saves bandwidth by caching common downloads locally or anonymizes client identity.

### Reverse Proxy (Server-side intermediary)

A reverse proxy sits in front of **origin application servers** (`NGINX`, `HAProxy`, `Envoy`, `Caddy`), completely transparent to the client:

- **What the client sees**: The client thinks it is speaking directly to `api.example.com` and never sees internal backend IPs (`10.0.4.12:8080`).
- **Core use cases**:
  1. **TLS Termination (SSL Offloading)**: Terminates HTTPS encryption at the edge so backend apps handle plain HTTP or pooled internal mTLS.
  2. **Load Balancing & Health Checks**: Spreads requests evenly across healthy backends.
  3. **Slow-client buffering**: Absorbs slow 2G/3G uploads in cheap async buffers before sending fast burst requests to expensive application worker threads.
  4. **Caching, Compression & WAF**: Serves static/micro-cached responses, compresses payloads (`gzip`/`brotli`), and filters SQL injection / DDoS floods.

> [!TIP]
> **Load Balancers, API Gateways, and CDN POPs are all specialized Reverse Proxies!** Saying "put NGINX as a reverse proxy in front of our Flask/Node processes" signals clear practical production awareness—even on a single-server deployment.

## Worked example

Trace an internal corporate employee laptop (`10.0.5.14`) behind a **Forward Proxy** (`proxy.corp:3128`, public IP `198.51.100.7`) calling an external SaaS API (`https://api.partner.com/invoices`) hosted behind a **Reverse Proxy** (`Envoy` at `203.0.113.10` fronting private Node servers `172.16.0.21..23`):

| Step | Actor | Action / Packet Flow | Visible Source -> Dest IP | Crucial Proxy Detail |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Laptop -> Forward Proxy | Sends `CONNECT api.partner.com:443 HTTP/1.1` | `10.0.5.14` -> `proxy.corp:3128` | Proxy checks corporate allowlist (`partner.com` allowed!) |
| 2 | Forward Proxy -> Partner Edge | Opens raw TCP tunnel to `203.0.113.10:443` | **`198.51.100.7`** -> `203.0.113.10:443` | Partner sees **ONLY** `198.51.100.7` (laptop IP hidden!) |
| 3 | Laptop <-> Partner Reverse Proxy | End-to-end **TLS 1.3 handshake** passes *inside* the tunnel | Encrypted end-to-end | Forward Proxy cannot read encrypted `/invoices` payload! |
| 4 | Partner Reverse Proxy | Decrypts TLS, checks WAF/rate limit, adds `X-Forwarded-For: 198.51.100.7` | `203.0.113.10` -> `172.16.0.22:8080` | Forwards over pooled HTTP keep-alive to private Node server |
| 5 | Private Node App | Executes query (`8 ms`), returns JSON -> Reverse Proxy gzips & encrypts | `172.16.0.22` -> `203.0.113.10` -> Laptop | App never exposes `172.16.0.22` or handles TLS/gzip CPU! |

Notice Step 1 & Step 3: for HTTPS, a normal Forward Proxy does **not** decrypt your HTTP request—it opens an opaque TCP pipe via `HTTP CONNECT`!

## Design

### Capacity and numbers

Suppose an API tier handles `30,000` external HTTPS QPS (`12 KB` uncompressed JSON per response $\rightarrow$ `3 KB` gzip/brotli compressed = `4x` compression):

- **Bandwidth saved at Reverse Proxy**: Without compression, $30,000 \times 12\text{ KB} = 360\text{ MB/s}$ (`2.88 Gbps`). Compressing at the Reverse Proxy cuts internet egress to $30,000 \times 3\text{ KB} = \mathbf{90\text{ MB/s}}$ (`720 Mbps`), saving `2.16 Gbps` of costly cloud egress!
- **App-tier offload via Micro-Caching + Slow-Client Buffering**:
  - Suppose `35%` of `GET` catalog traffic (`10,500 QPS`) tolerates a **`1-second` micro-cache** (`Cache-Control: max-age=1`). The Reverse Proxy absorbs nearly all of those `10,500 QPS` in RAM (only one miss per distinct URL per second reaches the app), dropping backend app load from `30,000` QPS to roughly `19,500` QPS (about `35%` fewer app servers needed!).
  - Suppose `500` mobile uploads arrive per second, each taking `2 seconds` to send `100 KB` over weak LTE. Without a Reverse Proxy, Little's Law gives `500/s * 2 s = 1,000` synchronous backend worker threads held hostage at any moment (`OOM` or `503`!). An async event-driven Reverse Proxy (`NGINX`/`Envoy` using `epoll`) holds all `1,000` slow sockets cheaply (a few KB of state each, plus up to `1,000 * 100 KB = 100 MB` of body buffers, which NGINX can spill to disk) and feeds completed payloads to backend workers in `<2 ms`!

### Architecture

```text
CLIENT SIDE (Forward Proxy)          SERVER SIDE (Reverse Proxy)

[Laptop 10.0.x]                        [Private App1 172.16.0.21]
       |                                           ^
       v                                           | (Pooled HTTP,
[Forward Proxy] --(Internet HTTPS)--> [Rev Proxy] -+  TLS/Gzip off)
 (NAT / Egress                         (TLS, WAF,  |
  Allowlist)                            LB, Cache) v
                                       [Private App2 172.16.0.22]
```

### Configuration choices

- **Sanitize `X-Forwarded-For` at the edge**: Never blindly append to incoming `X-Forwarded-For` from untrusted internet users—strip or overwrite it using the real TCP remote peer IP at your outermost Reverse Proxy so attackers cannot spoof `X-Forwarded-For: 127.0.0.1` to bypass IP bans or rate limiters!
- **Use `epoll`/async reverse proxies in front of sync workers**: Always place NGINX/Envoy in front of synchronous frameworks (Gunicorn sync workers, Ruby Unicorn, PHP-FPM) so slow internet clients never tie up heavy app processes.
- **Stream large uploads instead of buffering fully**: For `>10 MB` file uploads (or route straight to S3 pre-signed URLs), disable full disk buffering in the reverse proxy so proxy disks don't fill up during bursts.

### Failure modes

- **Exposed backend ports bypass the Reverse Proxy**: If firewall security groups allow direct public internet access to port `8080` on backend nodes (`172.16.x`), attackers bypass WAF, rate limiting, and TLS completely! *Mitigation*: Keep backend app servers strictly in **private subnets** accepting connections *only* from the Reverse Proxy's security group.
- **Header-spoofing / IP-ban bypass**: Rate limiter checks `req.headers['x-forwarded-for'][0]`, which an attacker manually sets to random IPs on every request if the Reverse Proxy didn't overwrite or validate trusted hops!
- **Open Forward Proxy / SSRF vulnerability**: Leaving a forward proxy reachable without authentication lets outsiders bounce spam/attacks through your company IP—or worse, lets callers access internal cloud metadata (`169.254.169.254`) to steal IAM credentials! *Mitigation*: Strictly deny private/link-local RFC1918/169.254 IP ranges on forward proxies and require mTLS/auth.

## Trade-offs

| Proxy Type | Protects | Traffic Direction | Key Strengths | Common Tools |
| :--- | :--- | :--- | :--- | :--- |
| Forward Proxy | Clients | Outbound (Client $\rightarrow$ Internet) | Client IP privacy, egress filtering/DLP, fixed outbound IP allowlisting | Squid, Privoxy, corporate SWGs |
| Reverse Proxy | Origin Servers | Inbound (Internet $\rightarrow$ Servers) | TLS offload, load balancing, caching, WAF, slow-client buffering | NGINX, HAProxy, Envoy, Caddy |
| L4 NAT Gateway / VPN | Subnets / Clients | Outbound or Tunneled | Operates at IP/TCP packet level; works for *all* protocols, not just HTTP | AWS NAT Gateway, WireGuard, OpenVPN |
| Service Mesh Sidecar (Envoy) | Microservices | East-West (Service $\leftrightarrow$ Service) | Zero-code mTLS, automatic retries, circuit breakers, telemetry per pod | Envoy (Istio), linkerd2-proxy (Linkerd) |

## Common mistakes

- **Confusing Forward vs. Reverse Proxies by direction**: Remember who configured it and whose identity is hidden: a **Forward** proxy stands for the *client* (client knows it's using a proxy; destination server doesn't know the real client); a **Reverse** proxy stands for the *server* (client thinks it's talking directly to the server; real backend servers stay hidden).
- **Exposing backend workers directly to the internet**: Exposing Node/Python/Go servers directly on port 443 without an NGINX/Envoy/ALB reverse proxy forces app workers to suffer slow-loris socket attacks, TLS handshakes, and lack of connection buffering.
- **Trusting `X-Forwarded-For` blindly**: Taking the *leftmost* IP in `X-Forwarded-For` without counting trusted proxy hops lets any attacker send `X-Forwarded-For: 8.8.8.8` and completely defeat per-IP rate limiting!
- **Assuming a Forward Proxy automatically sees inside HTTPS traffic**: Standard HTTPS uses `HTTP CONNECT` tunneling, keeping payload bytes encrypted end-to-end—only explicit corporate TLS-inspecting proxies with an installed custom root CA can inspect HTTPS URLs and bodies.
- **Running only one Reverse Proxy instance**: Placing a single NGINX VM in front of 20 app servers turns that single NGINX box into a complete Single Point of Failure! Always deploy redundant pairs across AZs.

## Go deeper

Senior engineers work with proxies both at the internet edge and inside microservice clusters:

- **How NGINX/Envoy solves the "Slow Client / C10K" problem**: Traditional thread-per-connection servers allocate megabytes of stack memory per active socket; 10,000 slow mobile clients overwhelm RAM immediately. Event-driven reverse proxies (`NGINX`, `Envoy`, `HAProxy`) use non-blocking **`epoll`/`kqueue`** OS event loops, holding `100,000+` concurrent slow TLS connections inside a tiny memory footprint (`~a few KB` per socket!). Once an entire HTTP request finishes trickling over the mobile link, the proxy fires a crisp `1 ms` local HTTP call to an upstream worker pool—multiplying backend capacity dramatically!
- **Service Mesh Sidecar Pattern (Dual-Direction Proxies)**: In Kubernetes/microservice clusters using **Istio** or **Linkerd**, every microservice pod runs a **proxy container ("sidecar")**, Envoy in Istio or Linkerd's own lightweight proxy, in the same network namespace (`iptables`/eBPF intercepts all traffic!). On outbound calls from Service A, the sidecar acts as a smart **Forward Proxy** (discovering healthy Service B endpoints, applying timeouts/retries, wrapping in mTLS); on inbound calls into Service B, Service B's sidecar acts as a **Reverse Proxy** (verifying Service A's mTLS cert, enforcing RBAC authorization, recording Prometheus latency metrics!).
- **The `PROXY` Protocol (L4 IP Preservation)**: When an L4 TCP Load Balancer forwards raw TCP connections to a Reverse Proxy (`NGINX`), TCP packets carry the L4 LB's IP instead of the client's IP—and because L4 doesn't parse HTTP, it can't add `X-Forwarded-For`! HAProxy's **`PROXY` protocol** prepends a tiny header line (`PROXY TCP4 203.0.113.5 10.0.0.2 54321 443\r\n`) at the very start of the TCP stream so the downstream Reverse Proxy learns the real client IP even behind an L4 load balancer!

## Interview questions

**Q:** Explain the fundamental difference between a Forward Proxy and a Reverse Proxy.
**A:** A **Forward Proxy** sits in front of clients, sending outbound requests on their behalf—hiding client identities from internet servers and enforcing outbound rules or caching. A **Reverse Proxy** sits in front of backend servers, accepting inbound client requests and forwarding them internally—hiding server topology while handling TLS termination, load balancing, caching, and security filtering.

**Q:** Why do production deployments put NGINX or Envoy in front of Python/Node/Ruby backend workers even on a single server?
**A:** Event-driven proxies handle thousands of slow external TLS connections, gzip compression, static file serving, and slow-client buffering cheaply using `epoll`—protecting synchronous or single-threaded app workers from being tied up waiting on slow client networks.

**Q:** How does HTTPS work when passing through a standard Forward Proxy?
**A:** The client sends a plaintext `HTTP CONNECT host:443` request asking the Forward Proxy to open a raw TCP pipe to the destination host and port. Once connected, the client performs an end-to-end TLS handshake straight with the destination server through that tunnel, so the Forward Proxy sees the domain (`SNI`/host) without seeing the encrypted HTTP headers or payload.

**Q:** What security flaw arises if an API rate limiter reads `X-Forwarded-For` without stripping untrusted values at the Reverse Proxy?
**A:** Clients can forge an `X-Forwarded-For: 1.2.3.4` header in their raw request. Unless the outermost trusted Reverse Proxy strips external values (or the backend reads strictly the right-most IP appended by trusted proxies), attackers can rotate fake `X-Forwarded-For` headers on every request to bypass rate limits and IP bans.

**Q:** How does a Service Mesh sidecar like Envoy combine both proxy roles?
**A:** Deployed alongside each microservice instance, the sidecar acts as an outbound **Forward Proxy** when the service calls peers (handling service discovery, client-side load balancing, retries, and circuit breaking) and as an inbound **Reverse Proxy** for incoming traffic (enforcing mTLS verification, rate limits, and observability) transparently without modifying application code.

## Practice

- [Load Balancer](/system-design/core-components/load-balancer)
- [API Gateway](/system-design/core-components/api-gateway)
- [HTTP vs HTTPS](/system-design/networking/http-vs-https)
- [CDN (Content Delivery Network)](/system-design/core-components/cdn)
- Practice edge and microservice traffic flows in [AI Mock Interview](/mock) or [Arena](/arena).

## Key takeaways

- **Forward Proxies** act for **clients** (privacy, corporate filtering, fixed outbound IPs); **Reverse Proxies** act for **servers** (TLS offload, load balancing, caching, WAF, slow-client buffering).
- Load Balancers, API Gateways, and CDN POPs are specialized **Reverse Proxies**; Service Mesh sidecars combine both forward and reverse proxy duties per pod.
- Isolate backend app nodes inside **private subnets**, sanitize **`X-Forwarded-For`** at trusted edges, and restrict forward proxies from probing internal cloud metadata IPs (**SSRF** defense).
- Event-driven reverse proxies protect application worker threads from slow networks and boost throughput via micro-caching, pooling, and compression.
