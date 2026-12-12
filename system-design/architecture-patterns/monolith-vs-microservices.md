---
title: "Monolith vs Microservices"
description: "When one deployable beats many, what microservices really cost, and how to split a monolith without a distributed mess."
difficulty: beginner
---

A monolith ships your whole application as one deployable unit; microservices split it into many small services that deploy independently and talk over the network. Interviewers ask about this to see whether you choose architecture from team size, scaling needs and operational maturity, or from fashion.

## In plain English

A **monolith** is a Swiss Army knife: one tool, everything included, easy to carry. If the blade breaks, the whole knife goes to the repair shop, and you cannot buy a bigger screwdriver without buying a bigger knife.

**Microservices** are a professional toolbox: a separate hammer, drill and saw. If the hammer breaks, the drill still works, and if you need ten drills you buy ten drills, not ten hammers. But now you carry a heavy box, keep track of every tool, and every job needs you to coordinate several tools at once.

Neither is "better". A carpenter on a small job carries a knife. A construction company with 40 crews needs the toolbox, because crews cannot share one knife.

## How it works

### Monolith

One codebase, one build, one process type (you can still run many copies behind a load balancer), usually one database. Modules call each other with in-process function calls without a network hop, though the called code can still block or fail.

### Microservices

Each service owns one business capability (orders, payments, catalog), runs as its own process, is deployed on its own schedule, and owns its own data. Services communicate over the network with HTTP/JSON, gRPC (a binary RPC framework) or asynchronous messages.

```text
       Monolith                        Microservices
 +--------------------+        +--------+   +----------+
 |  orders  payments  |        | orders |-->| payments |
 |  catalog  users    |        +---+----+   +----+-----+
 |   (function calls) |            |             |
 +---------+----------+        +---v----+   +----v-----+
           |                   | ordersDB|  | paymentsDB|
     +-----v------+            +--------+   +----------+
     |  one DB    |         (network calls, separate data)
     +------------+
```

### Side-by-side

| Aspect | Monolith | Microservices |
| --- | --- | --- |
| Deployment | One artifact; one pipeline | Many artifacts; independent pipelines |
| Calls between parts | In-process, no network hop between modules | Network, milliseconds, can time out or half-succeed |
| Data | One database, ACID transactions across modules | Database per service; cross-service consistency via sagas and events |
| Scaling | Scale the whole app | Scale each service to its own load |
| Failure isolation | A memory leak in one module can take down everything | A crashing service is isolated if callers have timeouts and fallbacks |
| Team autonomy | Shared release train, merge contention | Teams own and ship services independently |
| Operational cost | Low: one thing to deploy, monitor, debug | High: service discovery, tracing, many dashboards, versioned APIs |
| Debugging | One stack trace | Distributed tracing across services |

**Service discovery** is how a service finds the current network addresses of another service's instances, for example via DNS or a registry. **Distributed tracing** tags a request with an ID so you can follow it across services.

## Worked example

An online store has a checkout flow: reserve stock, charge the card, create the order. Compare the latency and failure picture.

**Monolith:** three function calls plus one database transaction.

| Step | Cost |
| --- | --- |
| Reserve stock, charge card (external payment provider), insert order, in one DB transaction around the local writes | DB work 10 ms + provider 300 ms = 310 ms |

If the insert fails, the transaction rolls back the stock reservation automatically. It cannot undo the provider charge. Both designs need an idempotent payment request and a durable way to reconcile or refund it. Avoid holding database locks during the provider call in production.

**Microservices:** checkout calls inventory, payments and orders over the network. Assume 5 ms per internal call including serialization.

| Step | Cost |
| --- | --- |
| Checkout to inventory: reserve | 5 ms network + 4 ms work = 9 ms |
| Checkout to payments: charge (calls provider) | 5 ms + 300 ms = 305 ms |
| Checkout to orders: create | 5 ms + 4 ms = 9 ms |
| Total | 9 + 305 + 9 = 323 ms |

Latency barely changed, because the external payment provider dominates. The real change is **failure handling**. Suppose the orders service is down after the card was charged. There is no shared transaction to roll back. You need a **saga**: a sequence of local transactions where each step has a compensating action. Here, checkout must refund the charge and release the stock, and it must do so reliably even if checkout itself crashes midway, which means persisting saga state.

Availability also compounds. If each of the three services independently has 99.9% availability and checkout needs all three, checkout's availability is at most:

```text
0.999 x 0.999 x 0.999 = 0.997002999  (about 99.7%)
```

99.9% allows about 8.8 hours of downtime a year (0.001 x 8,760 h); 99.7% allows about 26 hours (0.003 x 8,760 h). Splitting into services does not make the system more available unless you also add timeouts, retries, fallbacks and asynchronous steps.

## Design: choosing and migrating

### When a monolith is the right call

- A small team (roughly one or two teams) building a product whose domain is still changing.
- You do not yet know where the stable boundaries are. Wrong service boundaries are expensive: every change becomes a coordinated multi-service release.
- You lack the platform: automated deployment, centralized logs, metrics, tracing.

Build a **modular monolith**: one deployable, but code organized into modules with explicit interfaces and no reaching into another module's tables.

> [!TIP]
> In interviews, avoid "microservices are better". Say which concrete problem (team contention, divergent scaling, isolation) justifies the operational cost.

### When to extract a service

- A component has very different scaling needs (image processing that needs GPUs, a search index).
- A team is blocked by others' release cycles.
- A component needs stronger isolation (payments for compliance, untrusted code execution).

### Strangler fig migration

Put a routing layer in front of the monolith. Build the new service, route one endpoint to it, verify, then route the next. The monolith shrinks gradually instead of in a risky big-bang rewrite.

```text
 client --> router --+--> /search/*  --> search service (new)
                     |
                     +--> everything else --> monolith
```

## Trade-offs

| Choose | When | You pay with |
| --- | --- | --- |
| Monolith | Small team, early product, strong consistency needs | Coordinated deploys, scale everything together, risk of a "big ball of mud" |
| Modular monolith | Growing team, boundaries emerging | Discipline to enforce module boundaries |
| Microservices | Many teams, clear bounded contexts, mature platform | Network failures, eventual consistency, operational overhead |

## Common mistakes

- **Choosing microservices by default.** For a three-person startup, the overhead of many pipelines, dashboards and network failure modes slows delivery. Say what problem the split solves.
- **The distributed monolith.** Services coupled through shared tables or that must be deployed together give you the costs of both and the benefits of neither. Each service must own its data and be deployable alone.
- **Splitting by technical layer.** A "database service" and a "validation service" force every feature through every service. Split by business capability (bounded context).
- **Synchronous call chains.** A request that calls A, which calls B, which calls C, adds sequential latencies and introduces more ways to fail. Prefer asynchronous events where the user does not need the result immediately.
- **No timeouts, retries or circuit breakers.** One slow service then exhausts threads in every caller. See [Circuit Breaker](/system-design/system-reliability/circuit-breaker).

## Go deeper

**Conway's Law.** Organizations produce systems whose structure mirrors their communication structure. The strongest argument for microservices is organizational: they let many teams ship independently. Staff engineers deliberately align service boundaries with team boundaries (sometimes called the inverse Conway maneuver), and they know that a reorg without an architecture change, or vice versa, creates friction.

**Bounded contexts.** From domain-driven design: a boundary within which a term has one meaning. "Product" means different things to catalog (description, images) and to inventory (SKU, warehouse counts). Good service boundaries follow bounded contexts, which keeps the chatty calls inside a service and the infrequent calls between services.

**Data consistency across services.** Without distributed transactions, you use sagas (orchestrated by a coordinator or choreographed by events), idempotent consumers and the **transactional outbox**: write the business change and an outgoing event to the same local database transaction, then a relay publishes the event. This avoids the dual-write bug where the database commit succeeds but the message publish fails. See [Event-Driven Architecture](/system-design/architecture-patterns/event-driven-architecture).

**Platform cost is per service.** Each service needs CI/CD, dashboards, alerts, on-call, dependency upgrades and security patches. With 200 services, a library vulnerability means 200 upgrades. Mature organizations invest in a platform team, service templates and a service mesh (a sidecar proxy layer that handles retries, mTLS and telemetry) to keep the per-service cost low.

**Testing shifts.** You cannot run the whole system on a laptop. Teams rely on contract tests (each consumer's expectations of an API, verified against the provider), staged rollouts and good observability in production.

## Interview questions

**Q: What is the difference between a monolith and microservices?**
A monolith deploys all functionality as one unit with in-process calls and usually one database. Microservices deploy business capabilities independently, each with its own data, communicating over the network.

**Q: Would you start a new startup on microservices?**
Usually no. Start with a modular monolith, learn the domain, then extract services when there is a concrete reason: team scaling, divergent scaling needs or isolation.

**Q: What is a distributed monolith?**
Services coupled through shared tables or coordinated releases. You pay network and operational costs without gaining independent deployability.

**Q: How do you keep data consistent across services?**
Sagas with compensating actions, idempotent event consumers and the transactional outbox pattern. Accept eventual consistency where the business allows it.

**Q: Three services each have 99.9% availability and a request needs all three. What is the combined availability?**
Assuming independent failures, 0.999^3, roughly 99.7%. Serial dependencies multiply, so reduce synchronous dependencies or add fallbacks.

**Q: How would you migrate a monolith?**
Strangler fig: route traffic through a proxy, extract one well-bounded capability at a time, move its data ownership, and retire the old code path once traffic has shifted.

## Practice

- Understand the in-process structure first: [Layered Architecture](/system-design/architecture-patterns/layered-architecture).
- Learn how services communicate asynchronously in [Message Queue](/system-design/core-components/message-queue).
- Defend your choice under pressure in a [mock interview](/mock).

## Key takeaways

- Microservices solve organizational and scaling problems at the cost of distributed-systems complexity.
- Start with a modular monolith unless you have a concrete reason to split.
- Each service must own its data and deploy independently, or you have a distributed monolith.
- Serial calls add latency. Independent required dependencies multiply their availabilities.
- Migrate incrementally with the strangler fig pattern.
