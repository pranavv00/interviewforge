---
title: "Event-Driven Architecture (EDA)"
description: "Build systems that react to facts as they happen: events, brokers, idempotent consumers, the outbox, sagas and event sourcing."
difficulty: intermediate
---

In event-driven architecture, services announce facts ("OrderPlaced") to a broker and other services react on their own schedule, instead of calling each other directly and waiting. Interviewers love it because it is how large systems decouple teams and absorb load spikes, and because it hides subtle traps around duplicates, ordering and consistency that separate memorized answers from real experience.

## In plain English

Think of the fire alarm in a school. Someone pulls the handle: that is the **event**. The bells ring, the sprinklers arm and the fire department gets a call. The person who pulled the handle did not walk to the bell, the sprinkler valve and the phone. They announced one fact and every system that cares reacted.

Next year the school adds a system that unlocks the emergency exits. Nobody changes the handle; the new system simply starts listening. That is the payoff of EDA: producers do not need to know who consumes their events, so you can add consumers without touching producers.

## How it works

### Vocabulary

- **Event:** an immutable record of something that already happened, named in the past tense: `OrderPlaced`, `PaymentFailed`. It is a fact, not a request.
- **Command:** a request for something to happen: `ChargeCard`. It can be rejected. Mixing the two up is a common design smell.
- **Producer:** the service that emits an event.
- **Broker (event channel):** infrastructure that stores and delivers events, such as Kafka, RabbitMQ, or a cloud pub/sub service.
- **Consumer:** a service that subscribes and reacts.

```text
                       +--------------------+
  Order service ------>|  broker: "orders"  |
  (OrderPlaced)        +---+--------+-------+
                           |        |       |
                           v        v       v
                      Inventory  Email   Analytics
                      (reserve)  (send)  (count)
```

### Two styles of events

| Style | Payload | Trade-off |
| --- | --- | --- |
| Event notification | Just an ID: `{"orderId": 812}` | Small and decoupled, but consumers call back to the producer for details, recreating coupling and load |
| Event-carried state transfer | The data consumers need: items, totals, customer ID | Consumers are self-sufficient; events are bigger and schema changes need care |

### Delivery guarantees

Brokers and consumers together give one of three guarantees:

- **At-most-once:** acknowledge before processing; a crash loses the event.
- **At-least-once:** process, then acknowledge; a crash after processing but before the acknowledgment causes redelivery, so **duplicates happen**. This is the practical default.
- **Exactly-once:** true end-to-end exactly-once delivery across arbitrary systems is not achievable in general. What systems offer is exactly-once *processing* within a boundary (for example Kafka transactions for read-process-write within Kafka). For effectively-once effects, combine at-least-once delivery with **idempotent consumers**. Handling the same event twice must have the same effect as handling it once, including at external providers. A local processed marker alone cannot guarantee a single email.

> [!WARNING]
> Design every consumer as if each event will arrive at least twice. At-least-once delivery permits duplicates.

### Ordering

Most brokers only order events within a partition (Kafka) or a queue. If you need all events for one order processed in sequence, use the order ID as the **partition key**, so they land in the same partition and one consumer handles them in order. There is no cheap global ordering across all keys.

## Worked example

A customer places order 812 for 2 items totaling 59.98. Trace it with numbers, assuming the order service handles the HTTP request and the broker write takes 5 ms.

| Time | Actor | Action | State |
| --- | --- | --- | --- |
| t=0 ms | Order service | Begins DB transaction: insert order 812, insert outbox row `OrderPlaced{812}` | Not yet visible |
| t=8 ms | Order service | Commits; returns `202 Accepted` to the customer | Order row + outbox row durable |
| t=20 ms | Outbox relay | Reads unsent outbox row, publishes to topic `orders` with key `812` | Publish in flight for key 812 |
| t=25 ms | Relay | Broker acknowledges publication, relay marks row sent | |
| t=30 ms | Inventory | Consumes event, reserves 2 units, records `event_id` as processed, commits | Stock reserved |
| t=31 ms | Email | Consumes, enqueues confirmation email | |
| t=35 ms | Inventory | Crashes before committing its broker offset | Offset not advanced |
| t=5 s | Inventory | Restarts, receives the same event again | Checks processed table: already done, skips |

Two decisions made this safe. The **outbox** made the event durable if and only if the order committed, because both rows were written in one local transaction. The **idempotency check** turned the redelivery at t=5 s into a no-op instead of reserving 4 units.

The customer got a response at 8 ms, not after inventory, email and analytics all finished. The trade-off: for roughly 20 ms the order exists while stock is not yet reserved. That window is **eventual consistency**, and the UI says "Order received" rather than "Order confirmed and shipped".

## Design: an idempotent consumer

This runnable sketch shows the core of a safe consumer. This serial example assumes valid positive quantities and enough stock. In production, insert a unique processed-event ID and conditionally decrement available stock in one transaction. Handle insufficient stock explicitly.

```python
processed_event_ids = set()
stock = {"sku-1": 10}

def handle_order_placed(event):
    if event["event_id"] in processed_event_ids:
        return "duplicate, skipped"
    # In a real system, these two writes share one DB transaction.
    stock[event["sku"]] -= event["qty"]
    processed_event_ids.add(event["event_id"])
    return f"reserved {event['qty']}, stock now {stock[event['sku']]}"

evt = {"event_id": "e-812-1", "sku": "sku-1", "qty": 2}
print(handle_order_placed(evt))
print(handle_order_placed(evt))   # broker redelivers after a crash
```

Output:

```text
reserved 2, stock now 8
duplicate, skipped
```

If the processed marker and the stock change were in separate transactions, a crash between them would either lose the reservation or double it. Atomicity between "did the work" and "remember I did it" is what makes the consumer idempotent.

### Sagas: multi-step workflows

When a business process spans services (reserve stock, charge card, ship), use a **saga**: each step is a local transaction, and reversible steps have compensating actions if a later step fails. Irreversible effects may need retries or manual reconciliation.

- **Choreography:** each service reacts to the previous service's event. No central coordinator, but the overall flow is implicit and hard to see.
- **Orchestration:** a coordinator sends commands and tracks state. The flow is explicit and easier to monitor, at the cost of a central component.

## Trade-offs

| Benefit | Cost |
| --- | --- |
| Producers and consumers deploy and scale independently | Flow is implicit; you need tracing to see what happened |
| Broker absorbs traffic spikes; consumers work at their own pace | Eventual consistency visible to users |
| Add new consumers without touching the producer | Duplicates and reordering must be handled in every consumer |
| Failure of one consumer does not block the producer | Poison messages, backlogs and dead-letter queues to operate |
| Natural audit trail of facts | Schema evolution is a cross-team contract |

## Common mistakes

- **The dual write.** Committing before publishing risks losing events on a crash. Publishing first risks events for rolled-back writes. Use the transactional outbox or change data capture.
- **Assuming exactly-once delivery.** Consumers that are not idempotent double-charge or double-count on redelivery. Deduplicate by event ID or make operations naturally idempotent (set a value instead of incrementing it).
- **Expecting global ordering.** Events for different keys arrive in any order, and retries can reorder even within some brokers. Partition by the entity that needs ordering and include a version number so consumers can drop stale updates.
- **Disguising commands as events.** `SendWelcomeEmail` published to a topic is a command with an unknown number of receivers. Publish the fact (`UserRegistered`) and let the email service decide.
- **No dead-letter queue.** One malformed event that always throws blocks its partition forever. After N failed attempts, move it to a dead-letter queue, alert, and continue.
- **Breaking schemas.** Renaming a field breaks consumers you did not know existed. Version schemas and make only backward-compatible changes (add optional fields), ideally enforced by a schema registry.

## Go deeper

**Event sourcing.** Instead of storing current state, store the sequence of events and derive state by replaying them. A bank account is the sum of its deposits and withdrawals. Benefits: perfect audit trail, ability to rebuild new read models from history, temporal queries ("balance on March 1"). Costs: replay time (mitigated with snapshots), schema evolution of old events forever, and the difficulty of deleting personal data from an immutable log (often handled by encrypting per-user data and deleting the key, sometimes called crypto-shredding).

**CQRS.** Command Query Responsibility Segregation separates the write model from one or more read models, kept in sync by events. It lets you shape reads for each screen (a denormalized search index, a cache) without contorting the write model. It is often paired with event sourcing but does not require it. Expect read-your-own-writes issues: a user who just saved may not see the change in the read model yet, so return the new state from the command or read from the write side for that user briefly.

**Backpressure and lag.** Consumer lag (how far behind the newest event a consumer is) is the key health metric. In Kafka, the number of active partition readers per standard consumer group is capped by the partition count, because each partition is consumed by at most one member of the group at a time. Choose partition counts with growth in mind; increasing them later changes the key-to-partition mapping and breaks per-key ordering during the transition.

**Choreography at scale becomes a maze.** With dozens of services reacting to each other, nobody can answer "what happens when an order is placed?" Staff engineers mitigate with event catalogs, ownership metadata, distributed tracing that propagates context through message headers, and orchestration for critical business flows.

## Interview questions

**Q: What is an event and how does it differ from a command?**
An event is an immutable fact in the past tense, broadcast to any interested consumers. A command is a request directed at one handler that may refuse it.

**Q: Why can duplicate events occur, and how do you handle them?**
At-least-once delivery redelivers when a consumer crashes after processing but before acknowledging. Make consumers idempotent by recording processed event IDs in the same transaction as the side effect, or by using naturally idempotent operations.

**Q: What is the transactional outbox?**
Write the business change and the outgoing event to the same database in one transaction; a relay or change-data-capture process publishes outbox rows to the broker. It guarantees an event exists if and only if the change committed.

**Q: How do you guarantee ordering for one customer's events?**
Use the customer ID as the partition key so all their events go to one partition and are consumed sequentially, and include a version to discard stale updates.

**Q: Choreography or orchestration for a checkout saga?**
Orchestration, usually: checkout is critical, has compensations and needs visibility. Choreography fits loosely related reactions like analytics and notifications.

**Q: What are the downsides of event sourcing?**
Replay cost, permanent schema evolution of historical events, complex debugging and difficult deletion of personal data. Use it where history is the product, such as ledgers, not by default.

## Practice

- Learn the broadcast mechanics in [Pub/Sub Pattern](/system-design/architecture-patterns/pub-sub).
- Review brokers in [Message Queue](/system-design/core-components/message-queue).
- See events power a real design in [Notification System Design](/system-design/real-world-systems/notification-system).
- Practice recognizing the pattern on the [patterns](/patterns) page.

## Key takeaways

- Events are immutable facts; producers do not know their consumers.
- Assume at-least-once delivery and make every consumer idempotent.
- Use the transactional outbox to avoid dual-write bugs.
- Kafka orders records per partition. Keep each key on a stable partition and process it in order.
- Sagas replace distributed transactions with local steps plus compensations.
