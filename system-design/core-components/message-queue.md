---
title: "Message Queue"
description: "Decouple services, smooth traffic spikes, and process async tasks reliably with queues, delivery guarantees, DLQs, and idempotency."
difficulty: beginner
---

A message queue is an asynchronous communication buffer where **producers** publish tasks or events without waiting for **consumers** to finish executing them. In system design interviews, message queues are your primary weapon for absorbing sudden traffic spikes, isolating slow third-party APIs, and preventing cascading microservice outages.

Simply inserting a queue box on a diagram is not enough—interviewers probe delivery guarantees, consumer scaling limits, duplicate message handling, and what happens when poisoned messages crash workers repeatedly.

## In plain English

Think of ordering a custom iced latte at a busy coffee shop:

1. **Synchronous (no queue)**: The cashier takes your payment, walks over to the espresso machine, steams the milk, hands you the drink, and *only then* turns back to help the next customer in line. One complicated drink stalls the entire store!
2. **Asynchronous (with a queue)**: The cashier takes your payment, prints an order **ticket** (**the message**), clips it onto a metal order rack (**the message queue**), and immediately helps the next customer.
3. Behind the counter, three **baristas** (**consumers**) pull tickets off the rack at their own steady pace. If a morning rush drops 40 orders in 60 seconds, the order rack holds them safely without breaking the espresso machines.

## How it works

### Core components

- **Producer**: Any service emitting work (for example, `Order Service` publishing `OrderCreated`).
- **Broker / Queue**: Durable storage holding messages across memory/disk until consumers confirm processing.
- **Consumer (Worker)**: Independent processes pulling and executing messages.
- **Dead Letter Queue (DLQ)**: A side queue where messages go after failing `N` retries so bad payloads don't block valid traffic forever.

### Point-to-Point Queues vs. Pub/Sub

- **Point-to-Point (Work Queue)**: Each message goes to **one** competing consumer from a worker pool (for example, `10` image-resizer workers sharing one queue). Used to distribute background jobs.
- **Publish-Subscribe (Pub/Sub)**: Each event published to a **Topic** is delivered to **every** interested subscriber group independently (for example, `OrderCreated` goes to Email Service, Analytics Service, and Fraud Service simultaneously).

### Delivery guarantees and idempotency

Because networks drop packets and workers crash mid-task, distributed queues offer three realistic contracts:

- **At-most-once**: Broker deletes message immediately on dispatch (fast, zero duplicates, loses data if worker crashes). Used only for expendable metrics/logs.
- **At-least-once**: Broker keeps the message invisible (`visibility timeout`) until the worker sends an explicit `ACK`. If the worker crashes before `ACK`, the broker redelivers it—never losing messages, yet **duplicates can happen**!
- **Effectively-once**: True global "exactly-once" over an unreliable network is impossible in the general case. Instead, systems combine **at-least-once delivery** with **idempotent consumers** (operations safe to run twice without double side effects, using unique `idempotency_key` deduplication).

> [!TIP]
> Whenever an interviewer asks "How do we guarantee we don't charge a user twice if the queue retries a payment message?", answer: **At-least-once delivery plus an idempotent consumer** keyed by a unique `order_id` or `idempotency_key` enforced in the database.

## Worked example

Trace an `OrderCreated(order_id=901)` task pushed to an Email Queue (`max_retries = 3`, `visibility_timeout = 30s`), where Worker A crashes right after sending the email—*before* sending `ACK`!

| Time | Event | Queue State | Email DB / Log | What prevented a bug? |
| :--- | :--- | :--- | :--- | :--- |
| `00:00` | Checkout pushes `order_id=901` | `[901 (visible, attempts=0)]` | No record | Producer gets `ACK` from broker in `2 ms` |
| `00:01` | Worker A pulls `901` | `[901 (hidden 30s, attempts=1)]` | Checks `sent_emails(901)` -> missing | Visibility timeout hides it from Worker B |
| `00:02` | Worker A sends email & inserts key | `[901 (hidden 30s, attempts=1)]` | `sent_emails(901)` inserted | Email delivered to customer |
| `00:02` | **Worker A crashes** before `ACK`! | `[901 (hidden until 00:31)]` | `sent_emails(901)` exists | Message was NOT lost |
| `00:31` | Visibility timeout expires | `[901 (visible, attempts=1)]` | `sent_emails(901)` exists | Broker makes `901` visible again |
| `00:32` | Worker B pulls `901` | `[901 (hidden 30s, attempts=2)]` | Checks `sent_emails(901)` -> **EXISTS!** | **Idempotency** stops duplicate email! |
| `00:32` | Worker B sends `ACK` | `[]` (empty) | `sent_emails(901)` exists | Cleanly resolved |

If a malformed message (`order_id=bad`) keeps crashing Worker A and Worker B until `attempts == 3`, the broker automatically moves it to `email-dlq` and alerts engineering without blocking `order_id=902`.

## Design

### Capacity and numbers

Suppose a ticketing site experiences a concert-drop spike of `40,000` purchase requests per second for `120 seconds` while downstream receipt generation + PDF invoicing can only sustain `4,000` jobs/sec:

- **Total burst volume**: $40,000 \text{ msg/s} \times 120\text{ s} = 4,800,000$ messages.
- **Buffer storage size**: At `1 KB` per JSON payload, raw backlog size is $4.8\text{M} \times 1\text{ KB} = 4.8\text{ GB}$. With `3x` broker replication across AZs, peak queue disk footprint is just **`14.4 GB`**—tiny and cheap!
- **Ingress bandwidth**: $40,000 \times 1\text{ KB} = 40\text{ MB/s} = 320\text{ Mbps}$ (plus `2` follower copies at `3x` replication = `640 Mbps` of broker-to-broker replication traffic).
- **Drain time**: Downstream workers process `4,000` messages/sec, while `40,000 - 4,000 = 36,000` excess messages/sec buffer up during the 2-minute spike (`4.32M` queued). Once the spike ends at `t = 120s`, draining `4.32M / 4,000 = 1,080 seconds` (**`18 minutes`**) clears the entire backlog smoothly without dropping a single order or melting the invoice database!

### Architecture

```text
[Checkout API] --(2ms push)--> [Message Broker (3x Replicated)]
                                  |                     |
                        (visible, |                     | (fails > 3x)
                         pull/push)                     v
                                  v                 [Dead Letter]
                     [Worker Pool (Auto-Scale)]     [Queue (DLQ)]
                          |              |
                 (idempotency check)  (side effect)
                          v              v
                     [Dedupe DB]   [SMTP / Storage]
```

### Configuration choices

- **Durability**: Persist messages to replicated broker disk across `>= 3` nodes (`replication_factor = 3`, `acks = all`) for financial, order, or notification queues—never RAM-only unless losing messages on restart is acceptable.
- **Visibility timeout**: Set greater than your worker's P99 runtime (e.g., `60s` for tasks averaging `2s`), or have long-running workers send periodic lease heartbeats so the broker doesn't redeliver a still-running job.
- **Partition count (Kafka)**: If using partitioned logs, choose enough partitions up front (say `32` or `64` keyed by `user_id` or `order_id`) because one partition can only be consumed by **one** worker inside a consumer group at a time!
- **Max retries + DLQ**: Cap retries at `3–5` with exponential backoff before moving messages to a DLQ; attach alerting on `DLQ depth > 0`.

### Failure modes

- **Poison pill crash loop**: A corrupt message throws an unhandled exception, restarting workers continuously until autoscalers thrash. *Mitigation*: Always enforce `max_receive_count` $\rightarrow$ DLQ and catch schema errors cleanly.
- **Consumer lag / backlog growth**: Consumer throughput falls below producer ingress (`lag` climbs monotonically). *Mitigation*: Scale worker instances (up to partition limit in Kafka), optimize batch DB writes inside workers, or shed low-priority traffic before retention windows expire.
- **Broker outage / split brain**: *Mitigation*: Run a 3-node or 5-node quorum cluster across 3 Availability Zones; buffer briefly in local disk or return `503` backpressure cleanly if the broker cluster is unreachable.

## Trade-offs

| Broker Type | Ordering Guarantee | Replayability | Max Throughput | Best Fit |
| :--- | :--- | :--- | :--- | :--- |
| Traditional Queue (RabbitMQ, Amazon SQS) | Best-effort (SQS Standard) or strict FIFO (lower TPS) | None (deleted on `ACK`) | Tens of thousands to `100k+` msg/s (SQS scales elastically) | Background task workers, per-message retries, variable job times |
| Distributed Log (Apache Kafka, Pulsar) | Strict order **per partition** | Yes (retained for days/weeks by offset) | Millions of msg/s (sequential disk I/O + batching) | Event streaming, CDC, analytics pipelines, multiple independent consumer groups |
| In-Memory Broker (Redis Pub/Sub / Streams) | FIFO (Streams) / Fire-and-forget (Pub/Sub) | None in Pub/Sub; short log in Streams | `100k+` msg/s at sub-ms latency | Ephemeral real-time chat fan-out, lightweight job queues where rare loss or small RAM fits |

## Common mistakes

- **Skipping idempotency on at-least-once queues**: Assuming "my worker won't crash right before ACK" guarantees duplicate emails, duplicate notifications, or double charges in production. Always track processed `message_id` or `idempotency_key` atomically alongside your side effect.
- **Using Pub/Sub without persistence (like basic Redis Pub/Sub) for critical jobs**: In fire-and-forget Pub/Sub, if every subscriber restarts for 5 seconds, all messages sent during those 5 seconds vanish permanently.
- **Forgetting the partition-to-consumer cap in Kafka**: Provisioning a topic with `4` partitions and spinning up `20` consumer pods leaves `16` pods sitting completely idle! Max active workers in a consumer group equals the partition count.
- **Enforcing strict global FIFO ordering unnecessarily**: Strict global single-lane ordering forces throughput down to 1 worker at a time. Partition ordering by entity key (`order_id` or `user_id`) instead so thousands of independent users run in parallel.
- **Putting multi-megabyte blobs directly inside queue messages**: Passing `20 MB` video files through Kafka or SQS chokes broker RAM and network bandwidth. Store the blob in S3 and push a lightweight `200-byte` claim-check message containing the S3 URI!

## Go deeper

Senior engineers deal with two tricky distributed-systems problems around queues: **dual writes** and **broker storage internals**:

- **The Dual-Write Problem and the Transactional Outbox Pattern**: Suppose your Checkout API executes `INSERT INTO orders ...` in PostgreSQL and then calls `kafka.publish(OrderCreated)`. What happens if PostgreSQL commits, and **5 milliseconds later** the Checkout server crashes (or Kafka hiccups) before `publish()` succeeds? You now have a committed order with **no event**—billing and shipping never run! The clean solution is the **Transactional Outbox Pattern**: inside the *exact same* PostgreSQL ACID transaction, write the order row AND insert the event row into an `outbox` table. A separate relay process (or **CDC / Change Data Capture** tool like Debezium tailing PostgreSQL's WAL) reliably publishes `outbox` rows to Kafka and marks them sent—guaranteeing atomic consistency between database state and queue events without fragile two-phase commits!
- **Why Kafka achieves millions of messages/sec on spinning/SSD disks**: Unlike traditional queues that track per-message ACK state in random-access memory trees, Kafka appends messages sequentially to immutable disk segments and tracks only one integer **offset** per consumer group. It writes using OS page cache and reads via zero-copy `sendfile()`, transferring bytes directly from disk page cache to the network card without copying data into user-space JVM memory!
- **Claim-Check Pattern**: When payloads exceed broker limits (roughly `1 MB` by default in both SQS and Kafka), store the heavy payload in object storage (S3) and pass only a pointer (`{"s3_key": "..."}`) through the queue.

## Interview questions

**Q:** When should you introduce a message queue instead of making a direct synchronous HTTP/gRPC call?
**A:** Use a queue when the caller doesn't need the result immediately to respond (emails, video transcoding, analytics), when traffic spikes dramatically faster than downstream services can process (**load leveling**), or when multiple independent services need to react asynchronously to the same domain event.

**Q:** What is the difference between a Point-to-Point Queue and Pub/Sub?
**A:** In a Point-to-Point queue, each message is processed by exactly one worker from a competing pool (task distribution). In Pub/Sub, each message published to a topic is delivered independently to every subscribed consumer group (event broadcast).

**Q:** Why can't distributed queues magically eliminate duplicates on their own without application idempotency?
**A:** If a worker executes a side effect (such as charging a card) and crashes or loses network connectivity right before its `ACK` reaches the broker, the broker cannot distinguish "failed before running" from "succeeded but ACK lost"—so at-least-once delivery must redeliver the message. Consumers must check an `idempotency_key` to ensure duplicates are harmless.

**Q:** What is a Dead Letter Queue (DLQ), and why is it mandatory in production?
**A:** A DLQ holds messages that repeatedly failed processing after `N` retries. Without one, a single malformed "poison pill" message would consume worker threads or stall a FIFO partition indefinitely. Moving it to a DLQ preserves the data for debugging while keeping healthy messages flowing.

**Q:** How does the Transactional Outbox Pattern solve the dual-write bug?
**A:** Writing to a database and publishing to a message queue are two separate systems that cannot share a single atomic commit. By writing the event into an `outbox` table inside the *same* database transaction as the business record, and having a background CDC/poller publish from the `outbox`, either both the data and event commit together or neither does.

## Practice

- [Pub/Sub Pattern](/system-design/architecture-patterns/pub-sub)
- [Event-Driven Architecture (EDA)](/system-design/architecture-patterns/event-driven-architecture)
- [Retries and Exponential Backoff](/system-design/system-reliability/retries-backoff)
- [Latency vs Throughput](/system-design/fundamentals/latency-vs-throughput)
- Practice async system design in [Pattern Trainer](/patterns) or [AI Mock Interview](/mock).

## Key takeaways

- **Message queues** decouple slow work from user-facing APIs, smooth massive traffic bursts (**load leveling**), and isolate downstream outages.
- Production reliability requires **at-least-once delivery + idempotent consumers** plus a **Dead Letter Queue (DLQ)** for poison pills.
- Choose **task queues (SQS/RabbitMQ)** for independent background jobs and **partitioned logs (Kafka)** for high-throughput event streams, multi-consumer fan-out, and replayability.
- Use the **Transactional Outbox (or CDC)** to keep database commits and published queue events consistent without dual-write bugs.
