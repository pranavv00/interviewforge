---
title: "How the Web Works (for Beginners)"
description: "Follow a single browser request from typing a URL to seeing a page—covering DNS, HTTP, servers, databases, and caches in plain English."
difficulty: beginner
---

Every time you type a website address like `interviewforge.com` into your browser and press Enter, a chain of invisible handoffs finishes in less than half a second. System design interviews often skip straight to scaling millions of users, yet every large system is still built out of those same basic pieces.

Understanding how a single request travels from your laptop to a backend server and back gives you a clear mental map for every system design topic that follows.

## The big picture

Before diving into each piece, trace the whole journey from left to right:

```
  [ Browser ] ──(1. What IP is example.com?)──> [ DNS Resolver ]
       │                                                 │
       │<─────────(2. IP address: 93.184.216.34)─────────┘
       │
       ├──(3. HTTPS Request: GET /profile)──> [ Web Server ]
       │                                         │       │
       │                                    (hit)│       │(miss: query disk)
       │                                         ▼       ▼
       │                                    [ Cache ]  [ Database ]
       │                                    (fast RAM)  (durable disk)
       │<─────────(4. Response: 200 OK + HTML/JSON)──────┘
```

Four main actors make this work: **DNS** finds where to send the request, **HTTP/HTTPS** packages the message, the **server** runs your application rules, and a **cache** paired with a **database** remembers data quickly and safely.

## Step 1: Finding the address with DNS

Computers on the internet do not locate each other by readable names like `example.com`. Every machine connected to the network has a numerical address called an **IP address** (Internet Protocol address, such as `93.184.216.34`), much like a phone number or street address.

**DNS** (Domain Name System) is the internet's phonebook. When you type `example.com`:

1. Your browser and operating system check their own short-term memory (**local cache**) to see if they looked up `example.com` recently.
2. If not, your device asks a **DNS resolver** (usually run by your internet provider or a public service like `1.1.1.1` or `8.8.8.8`).
3. The resolver walks a small chain of global directories to fetch the matching IP address and returns it to your browser, along with a **TTL** (Time To Live—how many seconds your device can remember that answer before checking again).

Once your browser has the IP address, it knows exactly which computer on the internet to knock on.

## Step 2: Speaking HTTP and HTTPS

Now your browser opens a network connection to that IP address and sends an **HTTP request**. **HTTP** (Hypertext Transfer Protocol) is simply the shared format that browsers (**clients**) and backend machines (**servers**) use to talk to each other.

In practice, almost every modern site uses **HTTPS** (HTTP Secure). The extra `S` wraps the conversation in **TLS encryption** (Transport Layer Security), scrambling the bytes on the wire so nobody on the same Wi-Fi network or along the route can read passwords or alter the response.

An HTTP request has four simple parts:

- **Method**: What action the client wants—most commonly `GET` (read data), `POST` (create or submit data), `PUT`/`PATCH` (update data), or `DELETE` (remove data).
- **Path**: Which resource you want, such as `/users/42` or `/search?q=trees`.
- **Headers**: Small key-value metadata, like which language you prefer or an authentication token proving who you are.
- **Body** (optional): Payload data sent along with a `POST` or `PUT`, often formatted as **JSON** (JavaScript Object Notation—a lightweight text format for structured data).

When the server finishes handling the request, it sends back an **HTTP response** with a **status code** telling the browser what happened:

| Status range | Meaning | Common examples |
| :--- | :--- | :--- |
| `2xx` | Success | `200 OK`, `201 Created` |
| `3xx` | Redirect (look somewhere else) | `301 Moved Permanently`, `302 Found` |
| `4xx` | Client error (caller made a mistake) | `400 Bad Request`, `401 Unauthorized`, `404 Not Found` |
| `5xx` | Server error (backend failed) | `500 Internal Server Error`, `503 Service Unavailable` |

## Step 3: Servers, databases, and caches

When your request arrives at the destination machine, a **web server** (software running continuously on a computer in a data center) reads the path and headers, checks permissions, and decides what data is needed.

Why doesn't the server just keep all user profiles and posts in normal Python variables in memory? Two reasons:

1. **Servers restart and scale out**: If the server crashes, deploys new code, or runs across ten machines at once, variables inside one process disappear or stay out of sync.
2. **Memory (RAM) is limited and expensive**: Hard drives and SSDs hold far more data safely across reboots.

That is why stateful systems split storage into two layers:

- **Database**: Durable, organized storage on disk (such as PostgreSQL or MongoDB). It keeps data safe even if power fails, though reading from disk and running complex queries takes milliseconds.
- **Cache**: A smaller, ultra-fast lookup store kept in **RAM** (computer memory, such as Redis). Reading from RAM takes microseconds—often tens of times faster than querying a database—so servers store frequently requested items there.

When the cache already holds the answer, that is a **cache hit**. When it does not, that is a **cache miss**, so the server reads from the database and saves a copy in the cache for the next visitor.

Here is a tiny Python simulation of that exact flow inside a backend endpoint:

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
```

Notice how clean that contract is: a hit returns `200` straight from `cache`, a miss populates `cache` from `database` and returns `200`, and a missing record returns `404`.

> [!TIP]
> Whenever an interviewer asks *"How do we make this read endpoint faster?"*, check whether the same data is fetched repeatedly. Putting a cache in front of a database is often the simplest first speed-up—as long as you have a plan to update or expire stale entries when the data changes.

## Step 4: Turning the response into what you see

Once the server sends back the response, the browser inspects the content type:

- If it receives **HTML** (page structure), it parses the document and fires follow-up `GET` requests for **CSS** (styling), **JavaScript** (interactive code), and images. Often those static files sit on a **CDN** (Content Delivery Network—servers placed in cities around the world so files travel a short physical distance instead of crossing an ocean).
- If it receives **JSON** (for example from an API call inside a single-page app), JavaScript updates just the part of the screen that changed without reloading the entire page.

The total time from sending a request to receiving the first answer is called **latency**. Every extra network hop—an uncached DNS lookup, a slow unindexed database query, or fetching assets from halfway across the planet—adds milliseconds to that budget.

## Key takeaways

- **DNS** translates human-friendly domain names like `example.com` into machine IP addresses and caches those answers using a TTL.
- **HTTP/HTTPS** defines the client-server request and response format (methods, paths, headers, bodies, and `2xx`/`4xx`/`5xx` status codes), with TLS encryption protecting HTTPS traffic.
- **Web servers** run application logic and stay stateless so multiple servers can handle traffic safely.
- **Databases** store data durably on disk, while **caches** store hot data in fast RAM to cut latency and database load.
- **Browsers and CDNs** assemble HTML, CSS, JavaScript, and JSON responses while keeping static assets physically close to users.
