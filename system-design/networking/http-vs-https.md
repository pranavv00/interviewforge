---
title: "HTTP vs HTTPS"
description: "Understand HTTP semantics, TLS 1.3 handshakes, hybrid encryption, certificate chains, and HTTP/2–HTTP/3 performance in production."
difficulty: beginner
---

**HTTP** (Hypertext Transfer Protocol) is the universal text-and-framing contract browsers and APIs use to exchange data on the web, whereas **HTTPS** wraps that exact protocol inside **TLS** (Transport Layer Security) encryption. Modern production systems run exclusively over HTTPS—not only to protect passwords and tokens from eavesdroppers on public Wi-Fi, but also because browsers lock faster protocols like **HTTP/2** and **HTTP/3** strictly behind HTTPS.

Interviewers probe HTTP vs. HTTPS to test whether you understand how TLS hybrid encryption stays fast, where TLS should terminate in an architecture, and how protocol versions affect connection latency.

## In plain English

Imagine mailing a sensitive letter through the postal system:

- **HTTP (the Postcard)**: You write your bank balance and password on the back of an open postcard. It moves cleanly, yet every mail carrier, coffee-shop router, or sorting clerk along the way can read every word—and even erase and rewrite numbers before delivering it!
- **HTTPS (the Tamper-Proof Locked Briefcase)**: Before sending the letter, you verify the bank's official ID badge (**TLS Certificate**), snap a padlock onto a steel briefcase using a secret combination only you and the bank share (**Symmetric Encryption**), and drop it in the mail. Anyone watching sees only a locked box—they cannot read inside or secretly alter the contents.

## How it works

### HTTP request/response essentials

HTTP is a stateless client-server request/response protocol over port `80` (HTTP) or port `443` (HTTPS):

- **Methods and Idempotency**: `GET` and `HEAD` are **safe** (read-only) and **idempotent** (repeating them leaves state unchanged); `PUT` and `DELETE` are idempotent; `POST` is neither safe nor guaranteed idempotent without an explicit idempotency key!
- **Keep-Alive**: Reuses one open TCP/TLS socket across multiple sequential HTTP calls rather than paying connection handshakes on every asset.

### What TLS actually guarantees

HTTPS relies on **TLS** (modern standard **TLS 1.3**, replacing legacy SSL) for three guarantees:

1. **Confidentiality**: Scrambles bytes on the wire so passive listeners see ciphertext only.
2. **Integrity**: Appends cryptographic authentication tags (`AEAD` ciphers like AES-GCM or ChaCha20-Poly1305) so any altered bit immediately fails verification.
3. **Authentication**: Server presents an **X.509 digital certificate** signed by a trusted **Certificate Authority (CA)** (like Let's Encrypt or DigiCert) proving the server legitimately owns `example.com`.

### Hybrid encryption: why HTTPS is fast

Public-key (**asymmetric**) math like RSA or Elliptic Curve Diffie-Hellman (**ECDHE**) solves key exchange over an untrusted network without pre-shared passwords, yet is ~100–1000x slower per byte than **symmetric** encryption like **AES**. HTTPS gets the best of both via **Hybrid Encryption**:

1. During the **TLS Handshake**, client and server use **asymmetric crypto** once to verify identity and establish a shared ephemeral **symmetric session key**.
2. For all subsequent gigabytes of HTTP headers and JSON/video payloads, both sides switch to ultra-fast hardware-accelerated **symmetric AES-GCM**!

> [!NOTE]
> Modern CPUs include dedicated **AES-NI** hardware instructions capable of encrypting gigabytes per second per core. Claiming "HTTPS slows down API payloads significantly" is an outdated myth—the real cost of HTTPS is *handshake round trips* on cold connections, solved by TLS 1.3 and persistent Keep-Alive reuse.

## Worked example

Trace a browser in Chicago opening a fresh HTTPS connection to a server in Virginia (`RTT = 25 ms`) using **TLS 1.3** vs older **TLS 1.2**, and finally a **repeat connection via HTTP/3 / TLS 1.3 resumption**:

| Step | TLS 1.2 (TCP + 2 RTT TLS) | Cumulative Time | TLS 1.3 (TCP + 1 RTT TLS) | Cumulative Time |
| :--- | :--- | :--- | :--- | :--- |
| 1 | TCP `SYN -> SYN-ACK -> ACK` (`1 RTT`) | `25 ms` | TCP `SYN -> SYN-ACK -> ACK` (`1 RTT`) | `25 ms` |
| 2 | `ClientHello` -> `ServerHello, Cert, KeyShare` (`1 RTT`) | `50 ms` | `ClientHello (+ KeyShare)` -> `ServerHello, Cert, Finished` (`1 RTT`) | `50 ms` |
| 3 | Client verifies, sends `KeyExchange, Finished` (`1 RTT`) | `75 ms` | Client immediately sends **`Finished + HTTP GET /api/feed`**! | **`50 ms` (+ req sent)** |
| 4 | Client sends `HTTP GET /api/feed` (`1 RTT` to get reply) | `100 ms` (reply starts!) | Server replies **`HTTP 200 OK`** (`1 RTT` back from Step 3) | **`75 ms` (reply starts!)** |

TLS 1.3 shaves a full `25 ms` round trip (`25%–33%` faster cold connection setup!) by sending the client's cryptographic key share inside the very first `ClientHello` flight. Better yet, **HTTP/3 (over QUIC)** merges TCP and TLS 1.3 into **one single combined `1 RTT` handshake** (or **`0 RTT`** on resumed connections)!

## Design

### Capacity and numbers

Suppose your edge layer serves `50,000` HTTPS requests/sec averaging `8 KB` JSON responses (`400 MB/s` = `3.2 Gbps` egress):

- **Symmetric payload cost**: Modern x86/ARM server cores encrypt AES-GCM at `~2–5 GB/s` per core. Encrypting `400 MB/s` takes **`< 0.2` CPU cores**—completely invisible!
- **Asymmetric TLS handshake cost**: Performing an ECDHE key exchange + ECDSA signature takes `~0.3–0.5 ms` of CPU per **brand-new** TLS handshake.
  - **Without Keep-Alive / Connection Reuse (`50,000` new TLS handshakes/sec)**: $50,000 \times 0.0005\text{ s} = \mathbf{25\text{ full CPU cores}}$ wasted solely on handshakes—plus `+50 ms` extra handshake delay on every API call!
  - **With HTTP/2 Persistent Connections + Session Resumption (`95%` connection reuse = `2,500` handshakes/sec)**: $2,500 \times 0.0005\text{ s} = \mathbf{1.25\text{ CPU cores}}$!
- **TLS Termination offload**: Placing TLS termination at the **Edge CDN / Load Balancer** strips handshake CPU off application pods, lets backends communicate smoothly over trusted private VPC HTTP or pooled internal mTLS, and centralizes certificate rotation in one control plane.

### Architecture: TLS Termination at the Edge

```text
[Client] --HTTPS (TLS 1.3 + HTTP/2/3)--> [Edge LB / Reverse Proxy]
                                              | (Terminates TLS,
                                              |  X-Forwarded-Proto)
                                              v
                                    [Internal VPC Network]
                                      |                |
                             (Plain HTTP or mTLS)      v
                                      v           [App Pool]
                                 [App Pool]
```

### Configuration choices

- **Enforce TLS 1.2 & TLS 1.3 only**: Disable broken legacy protocols (SSLv3, TLS 1.0, TLS 1.1) and weak ciphers (`RC4`, `3DES`).
- **Enable HSTS**: Send `Strict-Transport-Security: max-age=31536000; includeSubDomains` so browsers automatically upgrade `http://` links locally without risking an unencrypted initial redirect (`SSL stripping`).
- **Enable HTTP/2 + HTTP/3 (QUIC) + OCSP Stapling**: Allow multiplexing over single sockets, fast mobile recovery, and stapled certificate status checks so clients don't stall waiting for external CA lookups (where your CA still offers OCSP; the industry is shifting toward CRLs and shorter-lived certificates).
- **Zero-trust internal mTLS when needed**: In regulated fintech/multi-tenant clusters, terminate public TLS at the edge LB and re-encrypt internally using **mutual TLS (mTLS)** inside a service mesh over pooled long-lived connections (`0` per-request handshake cost!).

### Failure modes

- **Expired TLS Certificate**: One forgotten renewal breaks `100%` of web and mobile app requests worldwide with hard browser error screens! *Mitigation*: Automate certificate lifecycle (`ACME / Let's Encrypt` or cloud ACM), alert aggressively at `30`, `14`, and `7` days prior to expiry, and avoid manual annual cert uploads.
- **Infinite Redirect Loop behind TLS-Terminating LB**: Edge LB terminates HTTPS and forwards plain `HTTP` to app server; app sees plain HTTP and sends `301 Location: https://...` infinitely! *Mitigation*: Configure the app/framework to honor trusted `X-Forwarded-Proto: https` headers from the load balancer IP range.
- **Session Ticket Key Desync**: 4 edge LBs generate independent random TLS session ticket encryption keys; mobile client resumes TLS on LB #2 using LB #1's ticket -> silent fallback to full handshake (`lost 0-RTT/1-RTT savings`). *Mitigation*: Rotate shared TLS ticket keys across all LB nodes via a secrets manager.

## Trade-offs

| Protocol Version | Transport | Multiplexing | Head-of-Line (HOL) Blocking | Typical Handshake (Cold) | Best Fit |
| :--- | :--- | :--- | :--- | :--- | :--- |
| HTTP/1.1 (over TLS) | TCP | No (1 active request per TCP socket -> 6 sockets/origin) | Application + TCP HOL | `2–3 RTT` (TCP + TLS) | Legacy internal backends, simple proxy upstreams |
| HTTP/2 (over TLS) | TCP | **Yes** (dozens of concurrent streams on 1 TCP socket + HPACK) | **TCP HOL** (1 lost packet stalls *all* streams on that socket!) | `2 RTT` (with TLS 1.3) | Modern web APIs, gRPC internal microservices |
| HTTP/3 (over QUIC) | **UDP** | **Yes** (independent streams inside QUIC + QPACK) | **None across streams!** | **`1 RTT`** (`0 RTT` on resume) | Mobile users, lossy Wi-Fi/cellular networks, global CDNs |

## Common mistakes

- **Allowing plain HTTP on APIs ("it's just public cat images")**: Unencrypted HTTP allows ISPs/coffee-shop attackers to inject ads/malware scripts, exposes user browsing cookies/metadata, and blocks HTTP/2 & browser geolocation/service-worker APIs. Redirect `http://` (port 80) permanently (`301`) to `https://` (port 443) and set HSTS.
- **Forgetting TLS Termination breaks protocol detection**: App servers behind an L7 load balancer receive HTTP on port 8080; ignoring `X-Forwarded-Proto` triggers infinite HTTPS redirects or writes broken `http://` links into HTML responses.
- **Using static RSA key exchange instead of ECDHE**: Static RSA lacks **Forward Secrecy**—if an attacker records encrypted traffic today and steals the server's private key five years later, they can decrypt every past session! Modern TLS 1.3 mandates ephemeral key exchange (**ECDHE**).
- **Ignoring TLS connection reuse between microservice proxies**: Re-opening fresh mTLS connections on every single internal RPC burns massive CPU and adds handshakes on every hop. Always maintain persistent pooled HTTP/2 / gRPC channels internally.
- **Relying on `0-RTT` TLS 1.3 for non-idempotent `POST` mutations**: TLS 1.3 `0-RTT` early data can be replayed by a network attacker! Only permit `0-RTT` for safe idempotent `GET` requests, never `POST /transfer`.

## Go deeper

Senior engineers look closely at certificate trust chains, forward secrecy, and zero-trust microservice authentication:

- **Certificate Chain of Trust & OCSP Stapling**: A browser does not trust your domain certificate directly—it trusts a set of roughly 100–150 pre-installed **Root CAs** in the OS/browser trust store. Your server sends your leaf cert + **Intermediate CA cert(s)** (`chain.pem`); missing an intermediate certificate works on desktop browsers that cached it previously while mysteriously failing on fresh `curl`/mobile clients! Also, instead of making clients phone the CA's OCSP responder over the network to check if a cert was revoked (adding `50–200 ms` latency and privacy leaks), **OCSP Stapling** lets your server attach a fresh CA-signed timestamped validity proof directly inside the TLS handshake.
- **Mutual TLS (mTLS) in Microservices**: Standard HTTPS proves only the *server's* identity to the client. In Zero-Trust internal architectures (like Envoy service meshes), **mTLS** requires *both* sides to present signed X.509 certificates during the TLS handshake—proving cryptographically that `checkout-svc` (and not a compromised pod) is calling `payments-svc`, replacing fragile shared API secrets with short-lived automatically rotated SPIFFE/SPIRE identities!
- **Forward Secrecy mechanics**: With ephemeral **ECDHE**, both client and server generate throwaway private/public key pairs *solely for that single connection*, compute the shared AES key via Diffie-Hellman, and erase those ephemeral keys when the connection closes. The long-term certificate key signs the handshake only to prevent Man-in-the-Middle impersonation—never decrypting the session bytes.

## Interview questions

**Q:** How does HTTPS combine symmetric and asymmetric encryption, and why does it use both?
**A:** HTTPS uses **asymmetric encryption** (via certificates and ECDHE key exchange) once at the start during the **TLS handshake** to authenticate the server and safely agree on a shared secret over an untrusted network. It then switches to **symmetric encryption** (like AES-GCM) for actual HTTP data transfer because symmetric encryption is orders of magnitude faster and hardware-accelerated.

**Q:** What are the three security properties TLS provides to HTTP?
**A:** **Confidentiality** (payloads cannot be read by eavesdroppers), **Integrity** (cryptographic authentication tags detect any modified bytes), and **Authentication** (CA-signed X.509 certificates prove the client is talking to the legitimate domain owner).

**Q:** Why is TLS 1.3 noticeably faster on cold connections than TLS 1.2?
**A:** TLS 1.2 required two round trips after TCP setup before sending HTTP data; TLS 1.3 embeds the client's Diffie-Hellman key share directly inside `ClientHello`, cutting the TLS handshake down to **one round trip** (`1 RTT`, plus optional `0 RTT` session resumption).

**Q:** Why do architectures terminate public HTTPS at the Load Balancer or CDN instead of on every application server?
**A:** Edge termination offloads asymmetric handshake CPU from application workers, centralizes certificate storage and automated renewal in one place, lets the edge inspect L7 HTTP paths/headers for WAF and rate limiting, and lets edge-to-backend traffic run efficiently over pooled internal connections.

**Q:** Why does HTTP/3 switch from TCP to QUIC/UDP, even though HTTP/2 already supports multiplexing?
**A:** HTTP/2 multiplexes streams inside a single TCP connection, so if **one TCP packet drops**, the OS kernel stalls *every* HTTP/2 stream on that socket waiting for retransmission (**TCP Head-of-Line blocking**). HTTP/3 runs over QUIC/UDP so each stream recovers independently without blocking unrelated streams, and also combines transport + TLS into 1 RTT.

## Practice

- [How the Web Works (for Beginners)](/system-design/fundamentals/how-the-web-works)
- [TCP vs UDP](/system-design/networking/tcp-vs-udp)
- [Forward vs Reverse Proxies](/system-design/networking/proxies)
- [Encryption](/system-design/security/encryption)
- Test protocol security and caching in [Arena](/arena) or [AI Mock Interview](/mock).

## Key takeaways

- **HTTPS** adds **Confidentiality, Integrity, and CA-backed Authentication** via **TLS**; modern **TLS 1.3** completes setup in `1 RTT` with mandatory **Forward Secrecy** (`ECDHE`).
- **Hybrid encryption** makes HTTPS fast—asymmetric handshakes happen once per connection, while **AES-NI** symmetric encryption handles payload streams at negligible CPU cost.
- Maximize performance with **HTTP/2 or HTTP/3**, persistent **Keep-Alive reuse**, **HSTS**, and **edge TLS termination** (plus automated certificate rotation).
- Watch out for expired certs, missing `X-Forwarded-Proto` headers causing redirect loops, and missing intermediate CA chains.
