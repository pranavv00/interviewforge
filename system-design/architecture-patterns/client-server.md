---
title: "Client-Server Architecture"
description: "How clients and servers split work over a network, why servers stay stateless, and what one request actually costs."
difficulty: beginner
---

Client-server is the model behind almost everything on the internet: a client (a browser, phone app or another service) sends a request over the network, and a server does the work and sends back a response. Interviewers care because every system design answer starts here: where the work happens, where the state lives, and what crosses the network decides latency, scale and security.

## In plain English

Think of a restaurant. You, the guest, are the **client**. You know what you want, but you do not have the ingredients or the kitchen. You tell the waiter your order (the **request**). The kitchen, the **server**, has the ingredients (the database) and the recipes (the business logic). It cooks and sends the plate back (the **response**).

Three things about this arrangement matter:

- **The kitchen serves many tables at once.** One server handles thousands of clients, so it must not get confused about which order belongs to whom.
- **The kitchen does not trust the order slip blindly.** If a guest writes "steak, price: 0" on the slip, the kitchen charges the menu price anyway. The server decides what is true, never the client.
- **Walking to the kitchen takes time.** Every trip between client and server costs network time, so good designs avoid unnecessary trips.

## How it works

### Roles

| Role | Does | Examples |
| --- | --- | --- |
| Client | Starts conversations, renders results, holds user input | Browser, mobile app, CLI, another backend service |
| Server | Listens on a port, validates input, runs logic, owns data | Web server, API server, database server |

A single machine can play both roles. Your API server is a server to the browser and a client to the database.

### The request-response cycle

A browser loading `https://shop.example.com/cart` does roughly this:

```text
 Client (browser)                               Server
       |  1. DNS: shop.example.com -> 203.0.113.7    |
       |<--- 2. TCP handshake (SYN/SYN-ACK/ACK) ---->|
       |-------- 3. TLS handshake ------------------>|
       |-------- 4. GET /cart (cookie: sid=...) ---->|
       |                          5. auth, DB query, |
       |                             build JSON      |
       |<------- 6. 200 OK + body -------------------|
       |  7. render                                  |
```

1. **DNS** (the internet's phone book) turns the hostname into an IP address. See [DNS](/system-design/networking/dns).
2. **TCP** sets up a reliable connection with a three-way handshake. See [TCP vs UDP](/system-design/networking/tcp-vs-udp).
3. **TLS** negotiates encryption keys so nobody in the middle can read or alter traffic. See [HTTP vs HTTPS](/system-design/networking/http-vs-https).
4. The client sends an **HTTP request**: method, path, headers, maybe a body.
5. The server authenticates, runs logic, talks to its own dependencies.
6. The server returns a **status code** and body.
7. The client renders.

### Statelessness

HTTP is stateless: each request carries everything the server needs to understand it. A **stateless server** keeps no per-user memory between requests; anything that must survive (the session, the cart) lives in a shared store such as a database or Redis, or inside a signed token the client sends back.

This is the property that lets you run 50 identical servers behind a [load balancer](/system-design/core-components/load-balancer). Any server can handle any request, so you can add servers, remove them, or lose one without logging anyone out.

### Thin versus thick clients

- **Thin client:** the server does nearly all the work and sends finished HTML. Simple, works on weak devices, typically a server request per navigation.
- **Thick (rich) client:** the client downloads an application (a single-page React app, a mobile app, a game) and does much of the work locally, asking the server only for data, usually JSON.

Most products sit in between, for example server-rendered first page plus client-side interactivity.

### Ways for the server to talk first

Plain HTTP is client-initiated. When the server needs to push (chat messages, live scores), you choose one of:

| Technique | How it works | Good for |
| --- | --- | --- |
| Short polling | Client asks every N seconds | Simple, low-frequency updates |
| Long polling | Server holds the request open until data arrives or a timeout | Fallback when WebSockets are blocked |
| Server-Sent Events | One long HTTP response streaming events server to client | One-way feeds, notifications |
| WebSocket | Upgraded connection, full duplex | Chat, collaboration, games |

## Worked example

A user opens their cart. Assume the user is 50 ms of round-trip time (RTT, the time for a packet to go there and back) from the server, the server spends 5 ms in its own code, and the database query takes 15 ms.

| Step | Round trips | Time | Running total |
| --- | --- | --- | --- |
| DNS lookup (assume not cached, resolver nearby) | 1 to resolver | 20 ms | 20 ms |
| TCP handshake | 1 | 50 ms | 70 ms |
| TLS 1.3 handshake | 1 | 50 ms | 120 ms |
| HTTP request and response travel | 1 | 50 ms | 170 ms |
| Server logic + DB query | 0 | 5 + 15 = 20 ms | 190 ms |

So the first request costs about 190 ms, and **170 ms is network time** (150 ms to the server plus 20 ms for DNS). The second request on the same connection skips DNS, TCP and TLS: 50 + 20 = 70 ms.

> [!TIP]
> In an interview, when asked "why is it slow?", count round trips before blaming code. Connection setup and sequential calls usually dominate.

Two lessons follow. First, keep connections alive and reuse them (HTTP keep-alive, connection pools). Second, move servers closer to users or cache content at the edge with a [CDN](/system-design/core-components/cdn), because you cannot optimize the speed of light.

Now size the server. Suppose 2,000 requests per second arrive and each spends 70 ms in the server including waiting on the database. **Little's Law** says the average number of requests in flight equals arrival rate times time in system:

```text
in-flight requests = 2,000 req/s x 0.070 s = 140
```

If one server process can comfortably hold 50 concurrent requests, you need at least 140 / 50 = 2.8, so 3 processes, and in practice 4 or more for headroom and for losing one.

## Design: a minimal server and client

This Python server uses only the standard library. It is stateless: the response depends only on the request.

```python
from http.server import BaseHTTPRequestHandler, HTTPServer
import json

PRICES = {"apple": 0.5, "bread": 2.25}

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        item = self.path.strip("/")
        if item in PRICES:
            body = json.dumps({"item": item, "price": PRICES[item]}).encode()
            self.send_response(200)
        else:
            body = json.dumps({"error": "not found"}).encode()
            self.send_response(404)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

if __name__ == "__main__":
    HTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
```

Run it, then from another terminal:

```text
$ curl -s http://127.0.0.1:8000/bread
{"item": "bread", "price": 2.25}
$ curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8000/cake
404
```

Notice that the price comes from the server's table. If the client sent a price, the server should ignore it. `HTTPServer` handles one request at a time; `ThreadingHTTPServer` from the same module handles each request on its own thread, which is the first step toward serving many clients concurrently.

> [!WARNING]
> Client-side validation is a user-experience feature, not a security control. Repeat every check on the server.

## Trade-offs

| Decision | Option A | Option B |
| --- | --- | --- |
| Where logic runs | Server: one source of truth, easy to update, costs server CPU | Client: snappy UI, offline use, but untrusted and slow to update (app store releases) |
| Where session state lives | In server memory: fast, but sticky sessions and lost on restart | Shared store or signed token: any server can serve any user |
| Rendering | Server-rendered HTML: fast first paint, good SEO | Client-rendered SPA: rich interaction, heavier first load |
| Push mechanism | Polling: trivially simple, wasteful | WebSocket: efficient, but long-lived connections complicate load balancing and deploys |
| Topology | Client-server: central control, easy to secure | Peer-to-peer: no central bottleneck, hard to secure and coordinate |

## Common mistakes

- **Trusting client input.** Validating a price, role or user ID only in JavaScript means anyone with `curl` bypasses it. Re-validate everything on the server and derive identity from the authenticated session, not from a `userId` field in the body.
- **Storing sessions in local server memory** and then adding a second server. Users get logged out at random as the load balancer alternates. Move sessions to a shared store or a signed token.
- **Chatty APIs.** A page that makes 30 sequential calls pays 30 round trips: at 50 ms each, that is 1.5 seconds of waiting. Batch calls, run independent calls in parallel, or add an endpoint shaped for the screen.
- **Ignoring connection setup cost.** Opening a new TCP and TLS connection per request to your database or a downstream service adds round trips and CPU. Use connection pools.
- **No timeouts on the client.** A client that waits forever on a hung server holds threads and sockets until it falls over too. Every network call needs a timeout.

## Go deeper

**Connection management is the hidden cost.** HTTP/1.1 typically uses one outstanding request per connection at a time (pipelining exists but is effectively unused), so browsers open several connections per host. HTTP/2 multiplexes many streams over one TCP connection, but a single lost TCP packet stalls every stream (transport-level head-of-line blocking). HTTP/3 runs over QUIC, which is built on UDP and keeps a gap in one stream from blocking delivery on unrelated streams, and it merges the transport and TLS handshakes, so a new connection typically needs one round trip instead of two. Mentioning where these round trips go is a strong signal in interviews.

**Long-lived connections change operations.** With WebSockets, a deploy that restarts servers disconnects every user on them. Teams drain connections gradually, have clients reconnect with randomized delays so they do not all return in the same second, and use load balancers that understand the protocol. A server holding 100,000 idle connections is limited by memory per connection and file descriptors more than CPU.

**Backend-for-frontend (BFF).** Different clients want different data shapes. A thin per-client server layer (one for web, one for mobile) aggregates downstream calls so the device makes one request instead of ten, which matters most on high-latency mobile networks.

**The server is also a client.** In a microservice system, a user request fans out into internal calls. If one request touches 5 services in sequence at 10 ms each, that is 50 ms before any real work. Tail latency compounds: if each of 10 independent parallel calls has a 1% chance of being slow, the chance that at least one is slow is 1 - 0.99^10, about 9.6%. This is why staff engineers watch p99 latency, not averages. See [latency vs throughput](/system-design/fundamentals/latency-vs-throughput).

**Peer-to-peer is the alternative.** In P2P (BitTorrent, many blockchains), a node can be both client and server. It removes the central bottleneck and single point of control but makes trust, discovery and NAT traversal hard. Many "P2P" products still use central servers for discovery and signaling, as WebRTC calls do.

## Interview questions

**Q: What is the difference between a client and a server?**
The client initiates requests and presents results; the server listens, validates, applies business rules and owns the data. Roles are per-conversation: an API server is a client of its database.

**Q: Why should application servers be stateless?**
So any instance can serve any request. That enables horizontal scaling behind a load balancer, painless deploys and survival of instance failures. State moves to a database, cache or signed token.

**Q: A page takes 2 seconds to load but server logs say each request takes 30 ms. Where is the time going?**
Probably round trips: DNS, TCP and TLS setup, many sequential API calls, large payloads, or client-side rendering. Measure with browser dev tools, then reuse connections, parallelize or batch calls, compress and cache at a CDN.

**Q: How would a server push updates to a client?**
Polling for low-frequency updates, Server-Sent Events for one-way streams, WebSockets for two-way real-time traffic. Mention the operational cost of holding many long-lived connections.

**Q: Why must the server never trust the client?**
The client runs on hardware the user controls. Anything it sends, including hidden fields, prices and user IDs, can be forged. The server must authenticate the caller and validate every input.

**Q: How many server processes do you need for 2,000 requests per second at 70 ms each?**
Little's Law gives 2,000 x 0.07 = 140 concurrent requests. Divide by the safe concurrency per process and add headroom for failures and spikes.

## Practice

- Next step: [Layered Architecture](/system-design/architecture-patterns/layered-architecture) for how to organize the server's code.
- See how state moves out of servers in [Horizontal Scaling](/system-design/scalability-patterns/horizontal-scaling).
- Rehearse explaining the request path out loud in a [mock interview](/mock).

## Key takeaways

- Clients initiate and present; servers validate, decide and own the data.
- Keep servers stateless so any instance can handle any request.
- Network round trips usually dominate latency; reuse connections and cut the number of trips.
- Never trust anything the client sends.
- Use Little's Law (in-flight = rate x time) to size concurrency.
