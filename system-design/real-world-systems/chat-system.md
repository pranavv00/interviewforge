---
title: "Chat System Design"
description: "A full 45-minute walkthrough of a WhatsApp/Slack-style chat: WebSockets, routing, ordering, delivery guarantees, presence and groups."
icon: "MessageSquare"
category: "Real-world Systems"
order: 2
difficulty: intermediate
---

A chat system delivers messages between users in real time, stores history, and shows who is online. "Design WhatsApp" or "design Slack" tests things a CRUD app never touches: millions of long-lived connections, routing a message to whichever server holds the recipient's connection, ordering, at-least-once delivery without duplicates, and offline sync. This lesson walks through the interview from first question to wrap-up.

## In plain English

Picture a giant switchboard. Every user's phone keeps an open line to one of many operators (the gateway servers). When Alice sends Bob a message, her operator writes it in the company ledger (storage) so it is never lost, gives it the next number in their conversation, and tells Alice "got it". Then the company looks up which operator Bob's line is plugged into and passes the message there. If Bob is offline, the service requests a push notification. Next time he connects he asks: "anything after message number 41?"

Numbering messages per conversation is what keeps everything sane: it puts them in order, spots duplicates and reveals gaps.

## How to spend the 45 minutes

| Minutes | Phase |
| --- | --- |
| 0-5 | Clarify: 1:1 vs groups, group size, receipts, presence, devices, encryption |
| 5-10 | Estimates: message rate, concurrent connections, storage |
| 10-15 | Protocol, API and data model |
| 15-22 | High-level design and one message end to end |
| 22-38 | Deep dives: connections and routing; ordering, delivery and sync; groups and presence |
| 38-45 | Scaling, failures, trade-offs |

## Step 1: Clarifying questions

- **1:1 and groups?** *Both; groups up to 500 members.* (Channels with 100,000 members are a different design; mention it.)
- **Scale?** *100 million daily active users, each sending about 40 messages a day.*
- **Features?** *Text and media, delivery and read receipts, online presence, typing indicators.*
- **Multiple devices per user?** *Yes, phone plus desktop; all devices see all messages.*
- **History?** *Stored server-side indefinitely, synced to new devices.* (If end-to-end encrypted, the server stores ciphertext only; see Go deeper.)
- **Latency target?** *Delivery to an online recipient in under about 500 ms end to end.*

## Step 2: Requirements

**Functional**

1. Send and receive 1:1 and group messages in real time.
2. Persist history; sync missed messages when a device reconnects.
3. Sent, delivered and read receipts; online/last-seen presence.
4. Push notifications to offline users.

**Non-functional**

- **No message loss** once the sender sees "sent" (the server acknowledged it).
- **Per-conversation ordering:** everyone sees a conversation's messages in the same order.
- **No visible duplicates,** even though the network forces retries.
- **Low latency and high availability;** presence can be approximate.

## Step 3: Capacity estimation

**Message rate.**

```text
100,000,000 users x 40 messages = 4 billion messages per day
4,000,000,000 / 86,400 = about 46,000 messages per second
peak at 3x             = about 140,000 messages per second
```

**Deliveries.** Most messages are 1:1, but groups multiply delivery. Assume an average of 3 recipient devices per message (counting multi-device and groups):

```text
140,000 x 3 = about 420,000 deliveries per second at peak
```

**Concurrent connections.** Assume 30% of DAU are connected at peak, with 1.2 devices each:

```text
100,000,000 x 0.30 x 1.2 = 36 million concurrent WebSocket connections
```

If one gateway server holds 100,000 connections (assume about 20 KB of memory per connection, so about 2 GB, well within a typical server), we need 36,000,000 / 100,000 = 360 gateway servers, or about 500 with headroom for failures and deploys.

**Storage.** Assume 200 bytes per message including metadata (media is stored separately in object storage, referenced by URL):

```text
4,000,000,000 x 200 B = 800 GB per day
800 GB x 365 = about 292 TB per year before replication
with 3 replicas = about 876 TB
```

At peak, message payloads alone need about 140,000 x 200 B = 28 MB/s inbound and 420,000 x 200 B = 84 MB/s outbound, excluding media, receipts and framing.

Write-heavy, append-only, read mostly by "latest messages in a conversation": this shape suits a wide-column store such as Cassandra or ScyllaDB, or a sharded relational database with careful partitioning.

## Step 4: Protocol and API

Clients keep a **WebSocket** (a persistent, full-duplex connection upgraded from HTTP) to a gateway. Polling would mean 36 million clients asking "anything new?" every few seconds, mostly for nothing.

WebSocket frames (JSON shown for readability; production often uses a compact binary format):

```text
client -> server  {"type":"send", "client_msg_id":"c-7f3a",
                   "conv_id":"conv_42", "body":"lunch?"}
server -> client  {"type":"ack", "client_msg_id":"c-7f3a",
                   "msg_id":"m_9001", "seq":42}
server -> client  {"type":"message", "conv_id":"conv_42", "seq":42,
                   "sender":"alice", "body":"lunch?", "sent_at":...}
client -> server  {"type":"receipt", "conv_id":"conv_42",
                   "up_to_seq":42, "kind":"read"}
```

REST endpoints for non-real-time work:

```text
GET  /v1/conversations?updated_after=<ts>
     -> conversation list, each with its last seq
GET  /v1/conversations/{id}/messages?after_seq=41&limit=100
     -> sync and history
POST /v1/media/upload-url
     -> pre-signed media upload
```

`client_msg_id` is an idempotency key generated by the sender's device: if the device retries after a lost ack, the server recognizes the duplicate and returns the original `msg_id` and `seq`.

## Step 5: Data model

```text
messages        PRIMARY KEY ((conv_id, bucket), seq)
                columns: msg_id, sender_id, body or media_ref,
                         sent_at, client_msg_id
                bucket = time window (e.g. month) so huge conversations
                do not create one unbounded partition
conversations   conv_id PK, type (direct/group), last_seq, created_at
members         PRIMARY KEY (conv_id, user_id), role, joined_at
user_convs      PRIMARY KEY (user_id, conv_id), last_read_seq, muted
devices         PRIMARY KEY (user_id, device_id), push_token, last_seen
sessions        (Redis) per-device gateway entries with separate TTLs
presence        (Redis) user_id -> last_heartbeat, with TTL
```

Messages are ordered within each bucket. Reading the latest 50 may require scanning back into earlier buckets.

## Step 6: High-level design

```text
  devices <== WebSocket ==> gateway servers (stateful: hold connections)
                               |        ^
                    send/ack   |        | deliver
                               v        |
                         chat service --+--> session registry (Redis)
                          |    |   |          user -> gateways
              assign seq  |    |   +--> push service --> APNs / FCM
                          v    |                         (offline users)
                   sequencer   v
                         messages DB (partitioned by conv_id)
                               |
                         Kafka (message events) --> search, analytics,
                                                    media scanning
```

Gateways only manage connections; they hold no business logic, so they can be drained and restarted without losing anything but connections, which clients re-establish.

## Worked example: Alice sends Bob "lunch?"

Bob has a phone (online) and a laptop (offline).

| Step | Component | Action | Time |
| --- | --- | --- | --- |
| 1 | Alice's phone | Sends frame with `client_msg_id=c-7f3a` to gateway G7 | 40 ms (mobile uplink) |
| 2 | G7 to chat service | Forwards; chat service checks dedupe table for `c-7f3a`: new | 2 ms |
| 3 | Chat service | Reserves seq 42 for `conv_42` within the pending transaction | 1 ms |
| 4 | Chat service | Commits message, sequence and dedupe record together at quorum | 5 ms |
| 5 | Chat service to G7 to Alice | Ack with `seq=42`; Alice sees one check mark ("sent") | 40 ms |
| 6 | Chat service | Looks up Bob in the session registry: phone on G3, laptop has no session | 1 ms |
| 7 | Chat service to G3 to phone | Delivers message | 2 ms + 40 ms |
| 8 | Bob's phone | Applies it (seq 41 was last seen, so 42 is next), sends a "delivered" receipt | |
| 9 | Push service | Laptop is offline: sends a push notification if the user's settings allow | async |
| 10 | Alice | Receives "delivered" receipt; two check marks | about 80 ms later (two mobile hops) |

The sender ack and recipient delivery run in parallel after commit. End to end from Alice pressing send to Bob's phone showing it: about 40 + 2 + 1 + 5 + 1 + 2 + 40, roughly 90 ms of which roughly 80 ms is the two mobile hops. The laptop catches up later with `GET ...?after_seq=41`.

## Deep dive 1: connections and routing

**Stateful gateways.** Each gateway holds tens of thousands of connections. When a connection opens, the gateway authenticates it and writes `user -> {device, gateway}` to the session registry with a TTL refreshed by heartbeats. To deliver, the chat service looks up the recipient's gateways and sends the message to each over an internal channel (direct RPC or a per-gateway queue).

**Load balancing long-lived connections.** Round-robin at connect time can leave old servers overloaded and new ones empty after a scale-out, because connections do not move on their own. Balance on current connection count, and during deploys drain gradually: stop accepting new connections, then close existing ones in batches over several minutes.

**Reconnect storms.** If a gateway with 100,000 connections dies, all its clients reconnect at once. Clients must reconnect with exponential backoff and jitter (see [Retries and Exponential Backoff](/system-design/system-reliability/retries-backoff)), and gateways should rate-limit handshakes, which are CPU-expensive because of TLS.

**Stale sessions.** The registry may still list a gateway for a user whose connection just died. Delivery to it fails or times out; the chat service then treats the device as offline (push notification) and the device will sync on reconnect. Because history is the source of truth, a missed real-time delivery is recoverable, which is exactly why we persist before delivering.

## Deep dive 2: ordering, delivery guarantees and sync

**Ordering.** Timestamps from devices are useless for ordering (clocks differ), and server timestamps from different machines can disagree too. Instead, assign a **per-conversation sequence number** at a single point of serialization: the conversation's owner. Commit the sender-scoped idempotency key, message and `last_seq` advance atomically, for example in one transaction on the conversation shard or as one replicated log entry. If wide-column history is populated asynchronously, sync must also read the committed log tail or wait for history to catch up. A separate `INCR` can leave a permanent gap if the writer crashes before storing the message. Preserve deleted sequence positions with tombstones so clients can advance. Per-conversation ordering is all users need; there is no global order across conversations, which is what makes this scale.

**At-least-once plus dedupe gives effectively-once.**

- Sender side: the device retries until it gets an ack; the server dedupes by `client_msg_id`.
- Receiver side: the server may deliver a message twice (a retry after a lost delivery ack); the client ignores any `seq` it has already applied.
- Gaps: if a device receives seq 44 after 42, it knows 43 is missing and fetches it.

```python
class ConversationView:
    """Client-side state for one conversation: apply messages in seq order."""
    def __init__(self):
        self.last_seq = 0          # highest contiguous seq applied
        self.pending = {}          # out-of-order messages waiting for a gap to fill
        self.shown = []

    def on_message(self, seq, text):
        if seq <= self.last_seq or seq in self.pending:
            return f"seq {seq}: duplicate, ignored"
        self.pending[seq] = text
        while self.last_seq + 1 in self.pending:      # apply any contiguous run
            self.last_seq += 1
            self.shown.append(self.pending.pop(self.last_seq))
        if seq in self.pending:
            return f"seq {seq}: buffered, gap after {self.last_seq} -> fetch history"
        return f"seq {seq}: shown, last_seq={self.last_seq}"

view = ConversationView()
for seq, text in [(1, "hi"), (2, "lunch?"), (4, "at noon"), (2, "lunch?"), (3, "sure")]:
    print(view.on_message(seq, text))
print(view.shown)
```

Output:

```text
seq 1: shown, last_seq=1
seq 2: shown, last_seq=2
seq 4: buffered, gap after 2 -> fetch history
seq 2: duplicate, ignored
seq 3: shown, last_seq=4
['hi', 'lunch?', 'sure', 'at noon']
```

> [!NOTE]
> Real-time delivery is an optimization; sync is the guarantee. Any design where a missed WebSocket push means a lost message is wrong.

**Sync on reconnect.** Each device stores the last seq it has per conversation. On reconnect it fetches the conversation list (with each conversation's `last_seq`), compares, and pulls only what is missing. Also reconcile periodically while connected so a missed final push does not go undetected until the next reconnect.

## Deep dive 3: groups and presence

**Small groups (up to a few hundred).** Fan out on write: after persisting once, deliver to each member's online devices and enqueue pushes for offline ones. A message to a 500-member group with 40% online means about 200 online members and 300 offline members before counting devices. Store the message once, not per member.

**Large channels (tens of thousands of members).** Per-member fan-out of every message becomes expensive and mostly wasted. Switch to fan-out on read: members' clients subscribe to the channel while it is open on screen and fetch new messages by seq; unread counts are computed from `last_read_seq` versus the channel's `last_seq`.

**Presence.** Each device heartbeats every 30 seconds; presence is "online" while the last heartbeat is under about 60 to 90 seconds old (stored in Redis with a TTL). The expensive part is broadcasting changes: a user with 500 contacts going online would push 500 updates, and with 36 million connected devices (36 million / 30 = 1.2 million heartbeats per second) flapping on flaky networks, that becomes enormous. Mitigations: only push presence for conversations currently open on screen, fetch others lazily when the conversation list renders, and debounce flapping (do not announce "offline" until the TTL truly expires).

**Typing indicators** are ephemeral: send them through gateways without storage, drop them under load, and expire them on the client after a few seconds.

## Scaling to 10x and 100x

**10x (1.4 million messages per second at peak, 360 million connections).** About 3,600 to 5,000 gateways; the session registry becomes a large sharded cluster (it is updated on every connect and disconnect, so its write rate matters as much as reads). Message storage grows to about 2.9 PB per year before replication, so add tiered storage: recent months on fast storage, older history on cheaper storage, fetched on demand.

**100x.** Multi-region: users connect to the nearest region; each conversation has a home region where its sequence numbers are assigned. Routing via the home region can add multiple inter-region hops. Regional failure requires re-homing conversations, with care to avoid two regions assigning the same seq (fencing by epoch).

## Failure modes

| Failure | Impact | Mitigation |
| --- | --- | --- |
| Gateway crash | 100,000 devices disconnect | Jittered reconnect, handshake rate limits, sync on reconnect fills gaps |
| Session registry stale or down | Real-time delivery misses | Fall back to push plus sync; registry replicated |
| Messages DB partition slow | Sends for some conversations stall | Sender shows "sending" and retries with same `client_msg_id`; quorum writes tolerate one slow replica |
| Hot group conversation | One partition overloaded | Time buckets bound size but leave current writes hot. Rate-limit very chatty groups; large channels use read fan-out |
| Push provider outage | Offline users not notified | Queue and retry pushes; messages still sync when app opens |

## Trade-offs

| Decision | Chosen | Alternative | Why |
| --- | --- | --- | --- |
| Transport | WebSocket | Long polling | Lower overhead and latency at 36M connections |
| Ordering | Per-conversation seq from one owner | Timestamps | Correct and simple; no global order needed |
| Delivery | Persist first, then push with dedupe and history sync | Deliver then persist | No loss once acked; sync repairs gaps |
| Storage | Replicated log per conversation shard, wide-column history by conversation and time bucket | Single relational DB | Append-heavy, hundreds of TB per year |
| Large groups | Fan-out on read | Fan-out on write | Avoids writing to tens of thousands of inboxes per message |
| Presence | Lazy, approximate | Exact, broadcast | Broadcast cost explodes with contacts and flapping |

## What interviewers look for

| Level | Expected |
| --- | --- |
| Mid-level | WebSockets, a chat service and storage, offline push, a reasonable schema, basic estimates |
| Senior | Session registry routing across gateways, per-conversation sequence numbers, idempotent sends, sync by last seq, presence cost awareness, connection count arithmetic |
| Staff | Delivery semantics stated precisely, reconnect storms and deploy draining, small-group vs large-channel strategies, multi-region homing with fencing, end-to-end encryption trade-offs, storage tiering costs |

## Common mistakes

- **Delivering before persisting.** If the server crashes after delivering but before storing, history and devices disagree. Persist before acknowledging or delivering.
- **Ordering by client timestamps.** Device clocks are wrong all the time. Assign server-side per-conversation sequence numbers.
- **Assuming the WebSocket guarantees delivery.** TCP delivers bytes while the connection lives; connections die mid-message. Acks, idempotency keys and sync are still required.
- **Broadcasting every presence change.** It dwarfs message traffic at scale. Make presence lazy and approximate.
- **One unbounded partition per conversation.** A busy group accumulates millions of messages in one partition. Bucket by time.

## Go deeper

**End-to-end encryption.** With end-to-end encryption (for example, protocols in the family of the Signal protocol), devices encrypt messages with keys the server never sees; the server stores and routes ciphertext. Consequences for design: multi-device means encrypting to each recipient device (or using per-group sender keys), new devices cannot read old history without key or history recovery, the server cannot search or filter plaintext, and clients can report abuse while the server can still use metadata. Mention these trade-offs if the interviewer asks about privacy.

**Read receipts at scale.** Sending a receipt for every message in a busy group multiplies traffic. Send cumulative receipts ("read up to seq 120"), batch them, and in large groups show aggregate read counts rather than per-member status.

**Exactly-once illusions.** The user experiences exactly-once because of three mechanisms working together: sender idempotency keys, receiver dedupe by seq, and sync by last seq. Remove any one and duplicates or gaps appear. Being able to explain that interplay is a strong senior signal.

**Notification correctness.** Push notifications should not be sent for messages already read on another device. Track per-user read state and recheck it before sending. Collapse keys can coalesce pending pushes but cannot recall alerts already shown.

## Interview questions

**Q: Why WebSockets instead of HTTP polling?**
Server-initiated delivery with one long-lived connection per device; polling at this scale would waste enormous bandwidth and add latency.

**Q: How does a message find the recipient's server?**
A session registry maps users to the gateway servers holding their connections; the chat service looks it up and forwards to those gateways.

**Q: How do you guarantee ordering?**
A single owner per conversation assigns increasing sequence numbers; clients display by seq and detect gaps.

**Q: How do you avoid duplicate messages when clients retry?**
The client attaches an idempotency key (`client_msg_id`); the server stores it and returns the original ack for repeats. Receivers ignore seqs they have already applied.

**Q: A user's phone was offline for two days. How does it catch up?**
On reconnect it compares its last seq per conversation with the server's and fetches the missing ranges via the history API.

**Q: How many gateway servers do you need?**
36 million concurrent connections at about 100,000 per server is 360, so roughly 500 with headroom.

**Q: How would you handle a channel with 200,000 members?**
Store messages once and fan out on read: clients fetch by seq when the channel is open, with unread counts from last-read seq; notify only members who opted in.

## Practice

- Review the transport choices in [TCP vs UDP](/system-design/networking/tcp-vs-udp) and [Client-Server Architecture](/system-design/architecture-patterns/client-server).
- See offline delivery in [Notification System Design](/system-design/real-world-systems/notification-system).
- Practice this design in a [mock interview](/mock).

## Key takeaways

- Stateful gateways hold WebSockets; a session registry routes messages to them.
- Persist before acknowledging or delivering; history plus sync is the real guarantee.
- Per-conversation sequence numbers provide ordering, dedupe and gap detection.
- Idempotency keys on send plus seq-based dedupe on receive make retries invisible.
- Presence and large groups are where naive designs explode; make them lazy.
