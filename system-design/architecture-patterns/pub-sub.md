---
title: "Pub/Sub Pattern"
description: "Broadcast messages to many independent subscribers through topics, with consumer groups, retention, replay and fan-out math."
difficulty: intermediate
---

Publish-subscribe (pub/sub) is a messaging pattern where publishers send messages to a named **topic** without knowing who will receive them, and every interested subscriber gets its own copy. It is the backbone of event-driven systems, and interviewers probe whether you understand the difference between a topic and a queue, how consumer groups scale, and what happens to messages when a subscriber is offline.

## In plain English

Think of a newspaper. The sports desk writes articles and hands them to the paper's distribution system. It does not know or care who reads them. You subscribe to the sports section, your neighbor subscribes to business and sports, and the delivery service makes sure each of you gets a copy of what you signed up for.

Now imagine your household has three people who all read sports. You do not want three copies; one copy for the house is enough, and whoever is free reads it. That "one copy per household, shared by the people in it" idea is exactly what a **consumer group** is.

## How it works

### Parts

- **Topic:** a named channel for one kind of message, such as `order-events`.
- **Publisher:** sends messages to a topic.
- **Subscription (or consumer group):** a named, independent reader of a topic. Each unfiltered subscription is eligible for every message.
- **Consumer:** a process inside a subscription. Within one subscription, consumers share work. A redelivery may go to another consumer.
- **Broker:** the server that stores and routes messages (Kafka, RabbitMQ with fanout exchanges, Google Cloud Pub/Sub, Amazon SNS, Redis).

```text
                        topic: order-events
  publisher ---> [ m1 m2 m3 m4 m5 m6 ... ]
                    |                  |
        subscription "email"    subscription "analytics"
        (gets every message)    (gets every message)
          /        \                    |
     email-1    email-2            analytics-1
   (m1,m3,m5)  (m2,m4,m6)        (m1..m6)
```

Every subscription sees all six messages. Inside the email subscription, the two consumers split the work.

### Queue versus pub/sub

| Point-to-point queue | Pub/sub topic |
| --- | --- |
| One consumer per delivery attempt | Each message delivered to every subscription |
| Used to distribute work ("resize this image") | Used to broadcast facts ("image uploaded") |
| Adding a consumer adds capacity | Adding a subscription adds a new independent reader |

Modern brokers blur this: a Kafka topic with one consumer group behaves like a queue; with several groups it behaves like pub/sub.

### Three storage models

| Model | Example | Behavior |
| --- | --- | --- |
| Fire-and-forget | Redis Pub/Sub | Messages go only to subscribers connected right now. Nothing is stored; a disconnected subscriber misses messages (at-most-once). |
| Durable subscription | Cloud pub/sub services, RabbitMQ durable queues with persistent messages | Unacknowledged messages are retained subject to configured limits. |
| Retained log | Kafka, Redis Streams | Messages are appended to a log kept for a retention period. Each group tracks its own position (offset), so it can pause, catch up or replay from an earlier point. |

> [!WARNING]
> Redis Pub/Sub keeps nothing. If a subscriber is disconnected for even a second during a deploy, the messages published in that second are gone for it.

### Push versus pull

- **Push:** the broker calls the subscriber (often an HTTP endpoint). Simple for serverless handlers, but the broker must back off when the subscriber is slow.
- **Pull:** the subscriber fetches batches when ready. Natural backpressure (the consumer controls the pace), and it batches well.

## Worked example

An e-commerce site publishes order events at a peak of 1,000 messages per second, average 2 KB each. Four subscriptions read the topic: email, inventory, analytics and fraud.

**Fan-out bandwidth from the broker:**

```text
inbound  = 1,000 msg/s x 2 KB          = 2 MB/s
outbound = 2 MB/s x 4 subscriptions    = 8 MB/s
```

Each new subscription adds another 2 MB/s of reads, which is why fan-out, not inbound rate, often sizes a broker.

**Consumers needed for the fraud subscription.** Each fraud check takes 25 ms of mostly waiting on a model service, and one consumer handles messages one at a time:

```text
per-consumer throughput = 1 / 0.025 s = 40 msg/s
consumers needed        = 1,000 / 40  = 25
```

In a standard Kafka consumer group, a partition is consumed by at most one consumer in a group, so the topic needs at least 25 partitions for 25 parallel consumers. Assuming even partition traffic, choose more, say 50, to leave room for growth, because adding partitions later changes which partition a key maps to.

**Retention for replay.** Keep 7 days so a subscriber with a bug can be fixed and rewound:

```text
1,000 msg/s x 2 KB x 86,400 s/day x 7 days = 1.21 TB
with replication factor 3                  = about 3.6 TB
```

(That assumes peak rate all week, a deliberate overestimate.)

**What happens during a fraud-service outage of 10 minutes?** Messages accumulate for that subscription only:

```text
backlog = 1,000 msg/s x 600 s = 600,000 messages
```

Email, inventory and analytics continue unaffected. When fraud recovers, its 25 consumers process 40 x 25 = 1,000 msg/s, which only matches the arrival rate, so the backlog never shrinks. You must scale out temporarily: with 50 consumers (2,000 msg/s) the backlog drains at 2,000 - 1,000 = 1,000 msg/s, taking 600 seconds. This is why partition counts above the steady-state need are valuable.

## Design: a minimal in-memory broker

This runnable sketch shows the defining semantics: every group gets every message; within a group, consumers share messages round-robin.

```python
from collections import defaultdict
from itertools import cycle

class Broker:
    def __init__(self):
        self.groups = defaultdict(dict)   # topic -> {group: consumer cycle}

    def subscribe(self, topic, group, consumers):
        self.groups[topic][group] = cycle(consumers)

    def publish(self, topic, message):
        for group, consumers in self.groups[topic].items():
            consumer = next(consumers)     # one consumer per group
            consumer(group, message)

def make_consumer(name):
    return lambda group, msg: print(f"{group}/{name} got {msg}")

b = Broker()
b.subscribe("orders", "email", [make_consumer("e1"), make_consumer("e2")])
b.subscribe("orders", "analytics", [make_consumer("a1")])
for i in range(1, 4):
    b.publish("orders", f"order-{i}")
```

Output:

```text
email/e1 got order-1
analytics/a1 got order-1
email/e2 got order-2
analytics/a1 got order-2
email/e1 got order-3
analytics/a1 got order-3
```

Durable brokers can add persistence, acknowledgments and redelivery. Standard Kafka groups assign whole partitions to consumers. To preserve per-key order, keep the partition mapping stable and process each partition sequentially.

## Trade-offs

| Choice | Pros | Cons |
| --- | --- | --- |
| Fire-and-forget (Redis Pub/Sub) | Sub-millisecond, trivial to run | Offline subscribers lose messages; no replay |
| Durable per-subscription queues | Each subscriber gets reliable delivery | Storage grows with subscriptions; no long-term replay |
| Retained log (Kafka) | Replay, high throughput, per-key ordering | Partition planning, more operational work |
| Push delivery | Simple handlers, low latency | Harder backpressure; endpoint must be reachable |
| Pull delivery | Consumer controls pace, efficient batches | Polling loops and offset management |

## Common mistakes

- **Using Redis Pub/Sub for anything you cannot lose.** If the subscriber restarts during a deploy, messages published in that window are gone. Use a durable broker or Redis Streams.
- **Expecting one consumer group to fan out.** Ten instances of the email service in one group each get roughly a tenth of messages under even assignment and load, not all of them. That is correct for work distribution; if each instance needs every message (for example, to invalidate a local cache), give each its own subscription.
- **More consumers than partitions.** In Kafka, the extra consumers sit idle. Plan partition counts for peak parallelism.
- **Slow subscriber assumptions.** Assuming every subscriber keeps up. A slow subscriber in a retained log lags and can lose data if retention expires; in a push model it can trigger broker backoff or message expiry. Alert on lag per subscription.
- **Hot partition keys.** Keying by tenant when one tenant produces 40% of traffic pins 40% of load on one partition and one consumer. Choose a higher-cardinality key or split hot keys.

## Go deeper

**Ordering, retries and parallelism pull against each other.** Per-key ordering requires that message 2 for a key waits until message 1 succeeds. If message 1 fails repeatedly, the partition stalls (head-of-line blocking). Options: retry in place with a bound, then send to a dead-letter topic and accept that later messages for that key proceed; or park the key's subsequent messages until the failure is resolved. State which you choose and why.

**Rebalancing.** When consumers join or leave a Kafka group, partitions are reassigned. Historically this paused the whole group ("stop the world"); cooperative incremental rebalancing reduces the pause by moving only affected partitions. Long processing that exceeds the maximum poll interval makes the broker think the consumer died, triggering a rebalance and duplicate processing. Keep per-message work bounded or hand it off.

**Delivery semantics end to end.** The broker can only guarantee delivery to the consumer. Whether your side effects happen once depends on committing offsets after processing and making the processing idempotent. See [Event-Driven Architecture](/system-design/architecture-patterns/event-driven-architecture).

**Fan-out at extreme scale.** Mobile push to millions of devices is pub/sub with millions of subscriptions, which can exceed a broker's subscription limits. Real systems map topics to subscriber lists stored in a database and use worker pools to expand the fan-out, as in [Notification System Design](/system-design/real-world-systems/notification-system).

**Filtering.** Some brokers filter by attributes so a subscription only receives matching messages. This saves consumer work but moves logic into broker configuration, where it is less visible. Splitting topics by type is often clearer.

## Interview questions

**Q: What is the difference between a message queue and pub/sub?**
A queue delivers each message to one consumer to distribute work. Pub/sub delivers each message to every subscription to broadcast facts. Consumer groups let one system do both.

**Q: What is a consumer group?**
A set of consumer instances that share one subscription. Every group gets every message; within a group, each message (or Kafka partition) goes to one member, so the group scales horizontally.

**Q: A subscriber was down for an hour. What happens to its messages?**
Depends on the broker: lost with Redis Pub/Sub, waiting in its subscription with durable brokers (until a retention limit), or still in the log with Kafka, where it resumes from its committed offset.

**Q: How many Kafka partitions do you need?**
At least the peak number of parallel consumers in the largest group: peak rate divided by per-consumer throughput, plus headroom, because increasing partitions later remaps keys.

**Q: How do you preserve order for a user's events?**
Key messages by user ID so they share a partition, process each partition sequentially, and handle poison messages so one failure does not stall the user forever.

**Q: Why does adding a subscription cost more than adding a publisher?**
Each subscription multiplies outbound reads and storage (for per-subscription queues). Fan-out drives broker bandwidth.

## Practice

- See the wider pattern in [Event-Driven Architecture](/system-design/architecture-patterns/event-driven-architecture).
- Compare brokers in [Message Queue](/system-design/core-components/message-queue).
- Apply fan-out in [Chat System Design](/system-design/real-world-systems/chat-system).

## Key takeaways

- Each unfiltered subscription gets its own stream. Within a subscription, consumers split the work.
- Storage model decides what offline subscribers miss: nothing, some, or everything.
- Size brokers by fan-out (inbound rate times subscriptions), not just inbound rate.
- In Kafka, partitions cap consumer parallelism and define ordering.
- Monitor lag per subscription; a slow subscriber should not affect the others.
