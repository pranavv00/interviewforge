---
title: "Load Balancer"
description: "Distribute traffic across backend servers using L4/L7 routing, health checks, failover pairs, and load-balancing algorithms."
difficulty: beginner
---

A load balancer is a reverse proxy that sits in front of a pool of servers and distributes incoming network or application traffic across healthy instances. Without one, horizontally scaled servers cannot share traffic evenly, and a single crashed machine leaves users hitting dead endpoints.

Interviewers rely on load balancers to test whether you understand fault isolation, Layer 4 versus Layer 7 networking, health check failure modes, and how to eliminate single points of failure at the edge.

## In plain English

Think of a busy restaurant with 10 chefs cooking in the kitchen:

1. If every customer walks up and shouts orders directly at Chef #1, Chef #1 collapses under a pile of tickets while Chefs #2 through #10 stand idle.
2. Instead, a **head waiter** (the load balancer) stands at the kitchen door.
3. Each time an order arrives, the head waiter checks which chefs are healthy and least busy, and hands the ticket to one of them.
4. If Chef #4 steps out on a break (or gets sick), the head waiter immediately stops sending tickets to Chef #4 until they return.

Customers only ever talk to the front door; they never know or care how many chefs are working behind it.

## How it works

### Placement in the architecture

Load balancers appear at multiple tiers—not just at the public internet edge:

- **External (Edge) Load Balancer**: Accepts user traffic from the public internet, terminates TLS (HTTPS encryption), and distributes requests across web/API servers.
- **Internal Load Balancer**: Routes "east-west" traffic inside your private network—for example, from API servers to internal microservices or read replicas.

### Layer 4 vs. Layer 7 load balancing

The OSI network model splits traffic handling by how deeply the load balancer inspects each packet:

- **Layer 4 (Transport Layer)**: Reads only IP addresses and TCP/UDP ports (for example, forwarding TCP packets on port `443` straight to a backend server). Because it does not decrypt TLS or parse HTTP headers, L4 is ultra-fast and handles millions of packets per second.
- **Layer 7 (Application Layer)**: Terminates TCP and TLS, decrypts the HTTP request, and reads URLs, headers, cookies, and methods. This lets it route `/api/videos` to video servers and `/api/users` to user servers, block malformed HTTP, or inject headers—at higher CPU cost.

### Common routing algorithms

| Algorithm | How it chooses a server | Best for | Weakness |
| :--- | :--- | :--- | :--- |
| Round Robin | Cycles `1, 2, 3, 1, 2, 3` sequentially | Identical stateless servers, uniform requests | Overloads slow servers when request costs vary |
| Weighted Round Robin | Sends more requests to stronger weights (e.g., `2:1`) | Mixed instance sizes or canary rollouts | Static weights don't react to real-time slowness |
| Least Connections | Picks server with fewest active open connections | Variable request times (uploads, WebSockets, DB queries) | Newly booted empty servers get flooded briefly without slow-start |
| Least Response Time | Combines active connections with recent server latency | Heterogeneous workloads across zones | Requires continuous latency tracking per node |
| Hash (IP or Key) | Hashes client IP or header (`hash(key) % N` or consistent hash) | Cache affinity (sending same key to same warm cache) | Server crash shifts buckets unless consistent hashing is used |

### Health checks

A load balancer continuously probes backends (for example, `GET /healthz` every `5 seconds`). If a server misses `2` consecutive checks or returns `5xx`, the load balancer pulls it out of rotation (**unhealthy**) until it passes checks again.

> [!TIP]
> When designing any horizontally scaled tier, remember that the load balancer itself can become a single point of failure. Always deploy at least two load balancers in an **Active-Passive** or **Active-Active** pair across Availability Zones.

## Worked example

Suppose an L7 load balancer sits in front of three API servers (`S1`, `S2`, `S3`), configured with **Least Connections** and an active health check every `5 seconds` (`unhealthy_threshold = 2`). Initially `S1` is fast (`10 ms`), `S2` develops a slow downstream stall (`250 ms`), and `S3` crashes before Request 5.

| Request / Event | Active connections before (`S1, S2, S3`) | Target chosen | Reason | State after |
| :--- | :--- | :--- | :--- | :--- |
| Req 1 arrives | `0, 0, 0` | `S1` | All tied; ties are broken round-robin, starting at `S1` | `1, 0, 0` |
| Req 2 arrives | `1, 0, 0` | `S2` | `S2` and `S3` tied at `0`; tie-break picks `S2`, which now stalls for `250 ms` | `1, 1, 0` |
| Req 3 arrives (`+15ms`) | `0, 1, 0` (`S1` finished) | `S3` | `S1` and `S3` tied at `0`; round-robin tie-break moves on to `S3` | `0, 1, 1` |
| Req 4 arrives (`+20ms`) | `0, 1, 0` (`S3` finished) | `S1` | `S1` and `S3` tied at `0`; tie-break moves on to `S1`; `S2` still busy (`1`) | `1, 1, 0` |
| `S3` crashes; 2 checks fail | `0, 1, 0` | `S3` marked `DOWN` | Failed `GET /healthz` twice | Pool = `[S1, S2]` |
| Req 5 arrives | `0, 1` (`S3` removed) | `S1` | `S1` has `0` vs `S2` stuck at `1` | `1, 1` |
| Req 6 arrives (`+15ms`) | `0, 1` (`S1` finished) | `S1` | `S2` still holding slow Req 2; `S1` absorbs load | `1, 1` |

Notice how **Least Connections** automatically protects `S2` from drowning while it runs slowly, whereas plain Round Robin would blindly keep sending 50% of new requests into the stalled `S2`.

## Design

### Capacity and numbers

Suppose you design an edge load balancer layer for `40,000 QPS` with an average response payload of `8 KB`:

- **Bandwidth**: $40,000 \times 8\text{ KB} = 320\text{ MB/s} = 2.56\text{ Gbps}$ outbound traffic (plus TLS framing). Running `10 Gbps` NICs gives plenty of headroom.
- **TLS handshake CPU**: Assume `10%` of requests open fresh TLS connections (`4,000` new handshakes/sec) while `90%` reuse persistent HTTP/2 connections. At `~0.5 ms` CPU per handshake on modern hardware, handshakes consume `4,000 * 0.0005 = 2` full CPU cores, plus `~4–6` cores for L7 HTTP parsing, header manipulation, and forwarding (`~6–8` cores total active load).
- **Instance sizing**: Provision `3` load balancer nodes with `8` vCPUs each across `3` Availability Zones (`24` vCPUs total, running at `~30%` steady load). Losing one entire zone leaves `16` vCPUs at `~45%` utilization—still completely healthy.
- **Ephemeral port limit**: Each TCP connection from a single LB IP to a specific backend `IP:port` consumes one of `~28,000–60,000` ephemeral source ports on Linux (`ip_local_port_range`). If your LB maintains `100,000` persistent connections to one large backend, assign multiple local source IPs to the LB or multiplex requests over fewer pooled HTTP/2 / HTTP/1.1 keep-alive connections.

### Architecture

```text
                        [Client Browsers / Apps]
                                   |
                         (DNS / Anycast VIP)
                                   v
                   +-------------------------------+
                   | L4 Load Balancers (ECMP Pair) |
                   +-------------------------------+
                        /                     \
                       v                       v
            [L7 LB Node A (AZ-1)]     [L7 LB Node B (AZ-2)]
              (TLS termination,         (TLS termination,
               /api routing)             /api routing)
                  /      \                   /      \
                 v        v                 v        v
            [App 1]    [App 2]          [App 3]    [App 4]
                 ^                                   ^
                 +---- (Active Health Checks) -------+
```

### Configuration choices

- **Shallow health check (`/healthz`)**: Check only whether the app process is alive, listening, and able to allocate memory—do **not** run `SELECT 1` on a shared database inside `/healthz`. Otherwise, a 3-second database hiccup makes *every* app server fail `/healthz`, causing the load balancer to mark the entire fleet `DOWN` at once!
- **Forward client metadata**: Set `X-Forwarded-For`, `X-Forwarded-Proto`, and `X-Request-ID` at the L7 load balancer so backend logs and rate limiters see the user's real IP rather than the load balancer's internal IP.
- **Enable graceful draining**: Before shutting down a backend server during deploys, mark it `draining` so the LB stops sending new requests while letting existing requests complete over `30 seconds`.
- **Fail-open panic threshold**: Configure L7 proxies (like Envoy or HAProxy) so that if more than `50%` of backends fail health checks simultaneously, the LB ignores health status and routes across all backends anyway—preventing a buggy health check from taking down healthy capacity.

### Failure modes

- **Active-Passive LB failover lag**: The primary LB crashes; the standby LB must seize the floating IP via **VRRP** (Virtual Router Redundancy Protocol) and broadcast a gratuitous ARP packet. *Mitigation*: Tune keepalived/health intervals to sub-second failover or use cloud-managed active-active L4 routing (ECMP).
- **Sticky sessions cause hot spots**: Pinning users by cookie or IP hash (`IP Hash`) traps millions of corporate users behind one NAT IP on a single unlucky server and breaks zero-downtime server draining. *Mitigation*: Store sessions in Redis instead of server RAM and keep routing stateless.

## Trade-offs

| Comparison | Option A | Option B | Trade-off summary |
| :--- | :--- | :--- | :--- |
| Network layer | Layer 4 (TCP/UDP) | Layer 7 (HTTP/gRPC) | L4 offers max raw packet speed and lowest latency; L7 unlocks URL routing, TLS offload, header inspection, and smart retries |
| High availability | Active-Passive (Floating IP) | Active-Active (DNS + ECMP) | Active-Passive is simpler on-prem (`1` idle node); Active-Active utilizes all LBs simultaneously and scales horizontally |
| Routing state | Round Robin | Least Connections / P2C | Round Robin is zero-state and predictable; Least Connections handles skewed query costs and slow nodes far better |
| Session persistence | Sticky sessions (Cookie/IP) | Stateless shared store (Redis) | Sticky cookies let legacy stateful apps survive; stateless + Redis enables true even balancing and instant node replacement |

## Common mistakes

- **Running deep dependency checks inside `/healthz`**: Checking Redis, S3, and PostgreSQL inside the load balancer health endpoint turns a partial downstream blip into a 100% outage because the LB ejects every web server from rotation. Put deep checks on `/readyz` or separate monitoring alerts.
- **Assuming Round Robin balances unequal work**: If 10% of endpoints generate PDFs taking `2 seconds` while 90% return cached JSON in `5 ms`, Round Robin queues slow requests unevenly onto random servers. Use Least Connections or separate pools.
- **Forgetting that TLS termination changes backend visibility**: Once an L7 LB terminates HTTPS and opens a new internal connection, backends see the LB's private IP. Without `X-Forwarded-For`, rate limiting by IP blocks your own load balancer!
- **Ignoring slow-start for newly booted servers**: A newly launched server often has cold JIT/JVM compilers and cold local caches. Sending it 100% of Least Connections traffic (since it starts at `0` connections!) crashes it instantly. Enable **slow-start warm-up** (`30–60s` weight ramp).
- **Keeping sticky sessions on modern stateless APIs**: Sticky sessions force uneven load across servers and drop logged-in users whenever an instance scales in or crashes.

## Go deeper

At high scale (tens of gigabits per second or millions of concurrent connections), traditional single-box proxies run out of NIC bandwidth and kernel sockets:

- **Direct Server Return (DSR)**: For asymmetric workloads like video streaming or CDN downloads—where incoming HTTP requests are `500 bytes` but responses are `50 MB`—routing every response packet *back* through the load balancer creates a massive egress bottleneck. With L4 **DSR**, the load balancer rewrites the destination MAC address (L2) and forwards the tiny request to a backend server whose loopback interface also owns the public Virtual IP (VIP). The backend sends the `50 MB` video chunks straight back to the client router, bypassing the load balancer completely on the return path!
- **ECMP + Maglev Consistent Hashing**: Cloud providers and hyperscalers run stateless **ECMP** (Equal-Cost Multi-Path) L3 routers in front of a horizontal fleet of L4 software load balancers (such as Google's **Maglev** or Linux **IPVS/eBPF**). Because ECMP routes packets using a 5-tuple hash (`src IP, src port, dst IP, dst port, protocol`), any router failure shifts flows cleanly, and Maglev uses a compact consistent-hashing lookup table so surviving L4 nodes keep sending existing TCP streams to the exact same backend server without dropping connections.
- **Power of Two Choices (P2C)**: Tracking exact real-time connections across 50 distributed L7 proxies adds synchronization overhead. Instead, each proxy picks **two backends at random** and forwards the request to whichever has fewer active requests locally. Mathematically, P2C reduces worst-case queue depth from $\Theta(\log N / \log \log N)$ (pure random) down to $\Theta(\log \log N)$—nearly matching global Least Connections with zero cross-proxy coordination!

## Interview questions

**Q:** What is the difference between a Layer 4 and a Layer 7 load balancer?
**A:** A Layer 4 load balancer routes packets using only network-layer and transport-layer metadata (IP addresses and TCP/UDP ports) without inspecting the payload. A Layer 7 load balancer terminates the connection, decrypts TLS, and inspects HTTP paths, headers, and cookies to make intelligent application-level routing decisions.

**Q:** When would you choose Least Connections over Round Robin?
**A:** Choose Least Connections whenever request processing times vary widely—such as file uploads, uncached search queries, or long-lived WebSocket connections—because Round Robin blindly sends equal traffic to a server already bogged down by slow requests.

**Q:** How do you prevent the load balancer itself from being a single point of failure?
**A:** Deploy at least two load balancers in an Active-Passive pair (with a floating IP and heartbeat failover) or an Active-Active pool behind DNS/Anycast and ECMP routers across multiple Availability Zones.

**Q:** Why can checking database connectivity inside a load balancer `/healthz` endpoint cause a full outage?
**A:** If the database slows down for a few seconds, every web server fails its health check simultaneously, so the load balancer removes all backends from rotation—turning a temporary database blip into an immediate `503` error for even static or cached pages.

**Q:** How does the Power of Two Choices (P2C) algorithm work, and why do distributed proxies use it?
**A:** Instead of scanning every backend or coordinating global load metrics across proxies, a proxy picks two candidate servers uniformly at random and sends the request to the one with fewer in-flight requests. It avoids thundering herds onto newly started nodes while keeping coordination overhead at zero.

## Practice

- [Forward vs Reverse Proxies](/system-design/networking/proxies)
- [API Gateway](/system-design/core-components/api-gateway)
- [Consistent Hashing](/system-design/scalability-patterns/consistent-hashing)
- [Scalability Basics](/system-design/fundamentals/scalability-basics)
- Practice designing multi-tier traffic routing in [AI Mock Interview](/mock).

## Key takeaways

- **Layer 4** load balancers maximize raw packet throughput; **Layer 7** load balancers decrypt TLS and unlock URL/header routing, retries, and header injection.
- Pair **Least Connections** (or **Power of Two Choices**) with shallow `/healthz` checks, graceful connection draining, and slow-start warm-up for newly booted nodes.
- Eliminate the load balancer SPOF using **Active-Passive pairs** or **Active-Active ECMP/Anycast** fleets across Availability Zones.
- Avoid sticky sessions when stateless externalized state (Redis or signed tokens) allows even distribution and zero-downtime restarts.
