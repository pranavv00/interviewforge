---
title: "TCP vs UDP"
description: "Compare TCP's reliable ordered streams with UDP's fast datagrams—covering handshakes, congestion control, HOL blocking, and QUIC."
difficulty: intermediate
---

**TCP** (Transmission Control Protocol) and **UDP** (User Datagram Protocol) are the two foundational Layer 4 transport protocols powering almost all internet traffic. TCP guarantees reliable, in-order byte delivery through handshakes, acknowledgments, and congestion control; UDP sends independent fire-and-forget packets with minimal overhead so applications prioritize real-time speed or build custom transport logic like **QUIC (HTTP/3)**.

Interviewers use TCP vs. UDP to test whether you match transport guarantees to real workloads—knowing, for example, why Netflix video streaming uses TCP/QUIC while Zoom live calls use UDP, and why TCP stalls during packet loss.

## In plain English

Imagine two ways of delivering an urgent multi-page script across town:

- **TCP (the Registered Certified Courier)**: First, the courier calls to make sure you are home and ready (**Three-Way Handshake**). They number every page (`1, 2, 3, 4`), wait for your signature after each delivery (**ACK**), re-send any page dropped in the rain (**Retransmission**), and refuse to hand you Page 3 until missing Page 2 arrives so you always read in exact order (**Ordering**). Reliable—though one lost page stalls everything behind it!
- **UDP (the Live Radio Announcer)**: The announcer simply speaks straight into the microphone as fast as things happen (`"Player A moved left!"`). If static swallows two words from 0.2 seconds ago, nobody pauses the broadcast to repeat them—listeners care only about where Player A is **right now**!

## How it works

### TCP mechanics

TCP wraps IP packets in a **20-byte** (minimum) header and maintains connection state on both endpoints:

1. **Three-Way Handshake**: `SYN` $\rightarrow$ `SYN-ACK` $\rightarrow$ `ACK` establishes sequence numbers before data flows (`1 RTT` setup penalty, though TCP Fast Open / TLS 1.3 overlap helps).
2. **Reliability & Ordering**: Every byte gets a sequence number; receivers return `ACK`s and hold out-of-order segments until missing gaps retransmit.
3. **Flow Control**: Receiver advertises its available buffer size (**receive window, `rwnd`**) so a fast server never overflows a slow client's memory.
4. **Congestion Control**: Sender adjusts its **congestion window (`cwnd`)**—starting small (**Slow Start**) and ramping up until packet loss or RTT rise signals router congestion, protecting the wider internet from collapse.

### UDP mechanics

UDP adds only an **8-byte** header (`source port`, `destination port`, `length`, `checksum`) and delivers isolated **datagrams**:

- **Zero handshake**: Client fires packets immediately on the first millisecond (`0 RTT` transport setup).
- **Unordered & best-effort**: Packets may arrive duplicated, reordered, or vanish silently; applications handle loss or freshness themselves.
- **No Head-of-Line (HOL) blocking**: Losing Datagram #2 never stalls Datagram #3 from reaching the application immediately.

> [!TIP]
> **Live video calls vs. Recorded streaming (Netflix/YouTube):** Live calls (Zoom, WebRTC) and fast-twitch multiplayer games use **UDP** because re-sending a 150 ms old audio frame makes voices lag and stutter. Recorded video streaming (Netflix, YouTube) actually uses **HTTP over TCP or QUIC**, buffering several seconds ahead so zero frames glitch or drop!

## Worked example

Trace sending `5` sequential packets (`P1..P5`, sent `20 ms` apart) over a network with `40 ms` RTT (`20 ms` one-way transit), where **`P2` gets dropped in transit** (`P1, P3, P4, P5` arrive cleanly):

| Time | Packet Event | TCP Receiver App Sees | UDP Receiver App Sees | Why they differ |
| :--- | :--- | :--- | :--- | :--- |
| `20 ms` | `P1` arrives at receiver | **Delivers `P1`** (`ACK 1`) | **Delivers `P1`** | Both in order |
| `40 ms` | `P2` **DROPPED** in router; `P3` sent | Nothing yet | Nothing yet | `P2` lost on the wire |
| `60 ms` | `P3` arrives at receiver | **Buffered in OS!** (`Dup ACK` for `P1`) | **Delivers `P3` immediately!** | TCP enforces strict byte order (**HOL blocking**!) |
| `80 ms` | `P4` arrives; first `Dup ACK` reaches sender -> **retransmits `P2`** (simplified) | **Still blocked!** (`P3, P4` wait in kernel) | **Delivers `P4` immediately!** | TCP waits 1 RTT for `P2` retransmission |
| `100 ms` | `P5` arrives + retransmitted `P2` finally arrives! | **Delivers `P2, P3, P4, P5` burst!** | **Delivers `P5`** (`P2` skipped cleanly) | TCP paused `40–60 ms`; UDP stayed continuous! |

(To keep the trace short, the sender here retransmits on the first duplicate ACK. Standard fast retransmit waits for **3** duplicate ACKs, or for a timer to expire, so real-world stalls are usually longer than shown.)

Notice how TCP delayed `P3` and `P4` even though they arrived healthy on time! For a file download (`zip`), pausing `60 ms` to keep every byte intact is mandatory; for live voice chat or player positions, waiting and bursting `P2..P5` together creates robotic audio lag!

## Design

### Capacity and numbers

Why does **TCP Slow Start** plus **Bandwidth-Delay Product (BDP)** matter so much when sizing APIs and transfers?

- **BDP Calculation**: Suppose a user in London downloads from a server in New York over a `100 Mbps` (`12.5 MB/s`) connection with `80 ms` RTT (`0.08 s`):
  $$\text{BDP} = 100\text{ Mbps} \times 0.08\text{ s} = 8\text{ Mbits} = \mathbf{1.0\text{ MB}}$$
  To keep that trans-Atlantic pipe `100%` busy, the sender must keep **`1.0 MB`** of unacknowledged packets in flight simultaneously!
- **Cold TCP Slow Start Penalty**: A fresh TCP connection begins with Initial Congestion Window **`IW10` ($\approx 14.6\text{ KB}$)** and doubles `cwnd` each RTT (assuming zero loss):
  - RTT 1: TCP `SYN / SYN-ACK / ACK` (`0 KB` data)
  - RTT 2: sends `14.6 KB`
  - RTT 3: sends `~29 KB`
  - RTT 4: sends `~58 KB`
  - RTT 5: sends `~116 KB`
  - RTT 6: sends `~232 KB`
  - RTT 7: sends `~464 KB` (cumulative `~913 KB` transferred over `7 * 80 ms = 560 ms`—even though raw bandwidth alone could transfer `913 KB` in `73 ms`!).
- **Design takeaway**: Reusing persistent pooled TCP connections (**HTTP Keep-Alive / gRPC channels**) keeps `cwnd` warm and skips handshake + Slow Start on `95%+` of requests—cutting latency dramatically!

### Architecture: TCP HOL Blocking vs. QUIC/UDP Multiplexing

```text
TCP (HTTP/2): Single Ordered Stream
  [Stream 1: P1] [Stream 2: P2 LOST!] [Stream 1: P3] [Stream 3: P4]
                    ^-- P3 & P4 STALL in kernel until P2 retransmits!

QUIC (HTTP/3 over UDP): Independent Streams
  UDP Datagram 1: [Stream 1: P1]   -> App receives Stream 1 immediately!
  UDP Datagram 2: [Stream 2: P2]   -> LOST (only Stream 2 retries!)
  UDP Datagram 3: [Stream 1: P3]   -> App receives Stream 1 immediately!
  UDP Datagram 4: [Stream 3: P4]   -> App receives Stream 3 immediately!
```

### Configuration choices

- **Set `TCP_NODELAY = 1` on interactive services & databases**: Disables **Nagle's Algorithm**, preventing `40–200 ms` stalls when combining small consecutive writes with OS delayed ACKs.
- **Reuse connections via pools**: Avoid opening/closing thousands of short-lived TCP sockets/sec (`TIME_WAIT` port exhaustion caps single-IP outbound pairs around `~500–1,000` new connections/sec if `60s TIME_WAIT` holds `~28k–60k` ephemeral ports!).
- **Tune TCP buffer sizes (`rmem`/`wmem`)** for high-BDP cross-region replication links (`>= 2–16 MB` max window so `rwnd` doesn't cap throughput below BDP!).
- **Rate-limit and authenticate UDP protocols**: Protect UDP endpoints against reflection/amplification attacks by validating tokens/cookies before sending large replies.

### Failure modes

- **Nagle's Algorithm + Delayed ACK latency cliff**: Client sends small header write (`100 B`), immediately sends small body write (`200 B`), then waits for server reply. Nagle delays body waiting for ACK; server waits `40–200 ms` hoping to piggyback ACK on its reply—deadlocking every request for `40–200 ms`! *Mitigation*: Always set `TCP_NODELAY` on RPC/HTTP/DB sockets and write header+body together (`writev`).
- **`TIME_WAIT` Ephemeral Port Exhaustion**: An API server opens a fresh TCP connection to Redis on every request (`5,000` req/s), closing it immediately. Closed sockets sit in `TIME_WAIT` for `60s` (`5,000 * 60 = 300,000` ports needed > `~28,000` Linux ephemeral ports!), failing new calls with `EADDRNOTAVAIL` in `6 seconds`! *Mitigation*: Persistent connection pools.
- **Corporate firewall blocks raw UDP**: Many enterprise Wi-Fi proxies block arbitrary UDP traffic while allowing port `443` TCP/QUIC. *Mitigation*: Always implement graceful fallback (`QUIC/UDP -> HTTP/2 over TCP`, or `WebRTC UDP -> TURN over TCP/443`).

## Trade-offs

| Feature | TCP | UDP | QUIC (Built on UDP) |
| :--- | :--- | :--- | :--- |
| Handshake latency | `1 RTT` (`SYN/SYN-ACK/ACK`) | **`0 RTT`** (connectionless) | `1 RTT` combined with TLS 1.3 (`0 RTT` resume) |
| Header overhead | `20–60 bytes` | **`8 bytes`** | `~20–40 bytes` (encrypted user-space header) |
| Delivery & Ordering | Guaranteed reliable & strictly ordered | Unreliable & unordered | Guaranteed reliable **per stream** (no cross-stream HOL!) |
| Flow & Congestion Control | Kernel-managed (`CUBIC`, `BBR`) | None built-in (app responsibility) | User-space `CUBIC` / `BBR` (evolves without OS kernel updates) |
| Network mobility (Wi-Fi $\rightarrow$ 5G) | Drops connection (bound to `IP:port` 4-tuple) | Stateless (if app tracks IDs) | **Seamless migration** via Connection ID! |
| Typical Workload | Web/REST, SQL, Kafka, file transfers, VoD streaming | Live voice/video (WebRTC), fast-twitch gaming, DNS | HTTP/3 web/mobile APIs, edge CDNs |

## Common mistakes

- **Claiming "all video uses UDP"**: Only **real-time interactive video/audio** (Zoom, FaceTime, WebRTC) uses UDP because waiting `200 ms` destroys conversation. **On-demand streaming** (Netflix, YouTube, HLS/DASH) runs over **HTTP/TCP or QUIC** with multi-second playback buffers!
- **Using UDP without congestion control**: Sending unthrottled UDP floods under packet loss causes catastrophic **congestion collapse** on shared links and drops *more* packets. Always implement rate adaptation (or use QUIC/WebRTC TFRC/GCC).
- **Creating a new TCP connection per RPC**: Paying `SYN/SYN-ACK`, TLS, `IW10` Slow Start, and leaving `TIME_WAIT` corpses on every request limits throughput and balloons tail latency. Pool persistent connections!
- **Leaving Nagle's algorithm enabled on Redis/DB/microservice sockets**: Causes mysterious `40 ms` or `200 ms` spikes in production traces even when CPU is 2%.
- **Forgetting NAT traversal / firewall realities for custom UDP**: Plain UDP fails behind strict corporate firewalls unless paired with STUN/TURN or TCP fallback on port 443.

## Go deeper

Senior engineers look into transport congestion algorithms and kernel-bypass evolutions:

- **Loss-Based (`CUBIC`) vs. Bottleneck-Based (`BBR`) Congestion Control**: Classic TCP (`Reno`, `CUBIC`) detects congestion **only when packets drop**—meaning it deliberately keeps ramping up sending rate until intermediate router queues overflow (**bufferbloat**, inflating RTT by `200+ ms`!), then slashes `cwnd` sharply! On lossy wireless or high-BDP transoceanic links, even `0.1%` random non-congestion Wi-Fi loss tricks CUBIC into starving throughput. Google's **BBR** measures actual delivery bandwidth and minimum baseline RTT continuously, pacing packets right at the bottleneck bandwidth without overfilling router buffers—maintaining low latency *and* dramatic throughput gains on mobile/WAN links!
- **Why QUIC moved transport into User-Space over UDP**: Changing TCP inside Linux/Windows/iOS kernels takes 5–10 years of OS upgrades, and middleboxes (firewalls/NATs) often drop unfamiliar TCP options ("ossification"). By running **QUIC** inside encrypted UDP packets in user-space libraries (browsers, Envoy, Nginx), engineers deployed stream-independent multiplexing, `1-RTT` crypto+transport setup, **Connection IDs** (surviving Wi-Fi to 5G IP changes mid-video call!), and rapid congestion-control iteration within months!
- **Kernel TCP Tuning for High-Scale Gateways**: At `100k+` concurrent connections, engineers tune `somaxconn` (accept queue depth so `SYN` bursts don't silently drop), enable `SYN cookies` against SYN-flood DDoS, size `tcp_rmem`/`tcp_wmem` to match target BDP, and consider `SO_REUSEPORT` so multiple proxy worker threads accept sockets concurrently without lock contention.

## Interview questions

**Q:** Why do multiplayer fast-paced games and live Zoom calls prefer UDP over TCP?
**A:** In live calls or games, old lost packets (from 150 ms ago) are useless once newer state arrives. TCP enforces strict byte ordering and halts delivery of newer packets until missing old packets retransmit (**Head-of-Line blocking**), causing freezes and lag spikes. UDP delivers fresh datagrams immediately with zero handshake overhead.

**Q:** Why does Netflix or YouTube streaming work great over TCP (or HTTP/3) even though it's video?
**A:** Recorded streaming is not live real-time interaction—the player maintains a multi-second playback buffer ahead of what you're watching. That buffer easily absorbs 100 ms TCP retransmissions while guaranteeing complete, glitch-free video chunks and clean HTTP CDN caching.

**Q:** What is TCP Head-of-Line (HOL) blocking, and how does HTTP/3 (QUIC) fix it?
**A:** Over a single TCP socket (as in HTTP/2), multiple logical requests share one ordered TCP byte stream. If a single packet from Stream A drops, the OS kernel stalls delivering already-arrived packets for Stream B and Stream C until Stream A's missing packet retransmits. QUIC implements independent logical streams over UDP datagrams, so a lost packet in Stream A pauses *only* Stream A.

**Q:** Why can opening and closing a brand-new TCP connection per API request crash an application server under load?
**A:** Each closed connection sits in **`TIME_WAIT`** for ~60 seconds to catch stray delayed packets, consuming one of roughly `28,000` available ephemeral source ports per destination IP:port. At >`500` new connections/sec to a backend DB/Redis, ports exhaust within a minute—and every call also pays `SYN` + TLS + TCP Slow Start latency.

**Q:** What is the Nagle + Delayed ACK stall, and how do you avoid it?
**A:** Nagle buffers tiny unacknowledged writes waiting for a prior ACK (`~40–200 ms` if the peer uses Delayed ACK hoping to piggyback on a reply). If an app performs two small `write()` calls before reading a response, it freezes unnecessarily. Set `TCP_NODELAY = 1` on low-latency sockets and coalesce writes in user-space buffers.

## Practice

- [HTTP vs HTTPS](/system-design/networking/http-vs-https)
- [DNS (Domain Name System)](/system-design/networking/dns)
- [Load Balancer](/system-design/core-components/load-balancer)
- [Latency vs Throughput](/system-design/fundamentals/latency-vs-throughput)
- Test transport trade-offs in [Arena](/arena) or [AI Mock Interview](/mock).

## Key takeaways

- **TCP** guarantees ordered, reliable, congestion-controlled streams—ideal for APIs, databases, files, and buffered VoD streaming—while suffering handshake, Slow Start, and **Head-of-Line blocking** penalties.
- **UDP** provides minimal `8-byte` datagrams with zero handshakes or HOL blocking—ideal for live audio/video (`WebRTC`), real-time games, DNS, and **QUIC**.
- **QUIC (HTTP/3)** builds independent encrypted multiplexed streams on top of UDP, combining TLS 1.3 into `1 RTT` (`0 RTT` resume) and eliminating cross-stream HOL blocking plus Wi-Fi/5G IP-change drops.
- Always pool persistent TCP connections (`TIME_WAIT` safety + warm `cwnd`) and set **`TCP_NODELAY`** on interactive RPCs and database clients.
