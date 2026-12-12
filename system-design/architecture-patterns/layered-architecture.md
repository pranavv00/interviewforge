---
title: "Layered Architecture"
description: "Separate presentation, business logic and data access into layers so each can change and be tested on its own."
difficulty: beginner
---

Layered architecture organizes an application into horizontal slices, typically presentation, business logic and data access, where each layer has one job and talks only to the layer beneath it. It is the default shape of most web backends, and interviewers use it to check whether you can keep business rules out of controllers and SQL out of your domain code.

## In plain English

Think of a restaurant again, but look at the staff. The **waiter** takes orders and brings plates; they do not cook. The **chef** decides how to make each dish; they do not talk to the farmer. The **pantry manager** knows where every ingredient is stored and reorders stock; they do not care what dish it becomes.

Because each person has one job, you can replace the waiter with a tablet ordering system without retraining the chef, or switch suppliers without changing the recipes. That independence is the whole point of layers.

## How it works

### The classic layers

```text
  +--------------------------------------------+
  | Presentation  (HTTP controllers, views)    |  parses requests,
  +--------------------------------------------+  formats responses
                     |
                     v
  +--------------------------------------------+
  | Business / Service (domain rules)          |  "a refund cannot
  +--------------------------------------------+   exceed the charge"
                     |
                     v
  +--------------------------------------------+
  | Data access  (repositories, DAOs)          |  SQL, ORM, cache
  +--------------------------------------------+
                     |
                     v
  +--------------------------------------------+
  | Database                                   |  storage
  +--------------------------------------------+
```

| Layer | Knows about | Must not know about |
| --- | --- | --- |
| Presentation | HTTP, JSON, status codes, input shapes | SQL, table names |
| Business | Domain rules, transactions, workflows | HTTP, JSON, ORM details |
| Data access | Queries, mapping rows to objects | HTTP, UI concerns |

A **repository** (or DAO, data access object) is a class that hides storage behind methods like `find_by_id` and `save`, so the business layer asks for objects rather than writing queries.

### The dependency rule

In a **closed** (strict) layered design, a layer calls only the layer directly below it. The controller never runs SQL. In an **open** design some layers may be skipped, for example a read-only report controller calling a query directly. Open layering trades purity for less boilerplate; be deliberate about where you allow it.

Dependencies point downward only. A lower layer must never import an upper one: if your repository imports a Flask request object, you can no longer call it from a batch job.

> [!TIP]
> A quick test for a healthy layer boundary: could a batch job or CLI reuse the business layer without importing any web framework code? If not, logic has leaked upward.

### Cross-cutting concerns

Some concerns belong to no single layer: authentication, logging, metrics, request tracing, input size limits, transaction handling. Copying them into every controller and service invites drift. Instead, handle them at the boundaries with middleware (code that wraps every HTTP request before it reaches a controller), decorators or framework interceptors. A typical split:

| Concern | Where it usually lives |
| --- | --- |
| Authentication (who is calling) | Presentation middleware |
| Authorization of a specific object | Business layer, because it needs domain data |
| Transactions | Business layer, around a unit of work |
| Retries for transient database errors | At the transaction boundary for failures that abort the transaction |
| Logging and tracing | Middleware at every layer boundary |

The authorization row surprises people: "is this user allowed to refund *this* order?" needs the order's owner and state, which generic authentication middleware does not have.

### Layers versus tiers

A **layer** is a logical separation in code. A **tier** is a physical separation onto different machines or processes. A "three-tier" deployment means browser, application server and database server run separately. You can have four layers inside a single process on one tier. Interviewers often ask this distinction directly.

## Worked example

A user requests a refund of 30.00 on order 812. Follow it through the layers:

| Step | Layer | What happens | Data at this point |
| --- | --- | --- | --- |
| 1 | Presentation | `POST /orders/812/refunds` with body `{"amount": "30.00"}` is parsed and validated for shape | `order_id=812`, `amount=Decimal("30.00")` |
| 2 | Business | `service.refund(812, Decimal("30.00"))` loads the order | calls repository |
| 3 | Data access | `OrderRepository.find_by_id(812)` runs `SELECT ...` | returns `Order(total=45.00, refunded=20.00)` |
| 4 | Business | Applies the rule: refunded + amount must not exceed total; 20 + 30 = 50 > 45 | rule fails |
| 5 | Business | Raises `RefundTooLarge(remaining=25.00)` | 45 - 20 = 25 remaining |
| 6 | Presentation | Maps the domain error to HTTP | `422` with `{"error": "max refundable is 25.00"}` |

Notice where each decision lives. The rule "refunds cannot exceed the charge" is in exactly one place, the service. The HTTP code 422 is chosen only in the controller. The SQL lives only in the repository. If a nightly batch job also issues refunds, it calls the same service and gets the same rule for free.

## Design: the code

Here is the same flow as runnable Python. The repository uses an in-memory dictionary so the example runs without a database; swapping in a real database changes only that class.

```python
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

# ---- Data access layer ----
@dataclass
class Order:
    id: int
    total: Decimal
    refunded: Decimal

class OrderRepository:
    def __init__(self):
        self._rows = {812: Order(812, Decimal("45.00"), Decimal("20.00"))}

    def find_by_id(self, order_id):
        return self._rows.get(order_id)

    def save(self, order):
        self._rows[order.id] = order

# ---- Business layer ----
class RefundTooLarge(Exception):
    def __init__(self, remaining):
        self.remaining = remaining

class RefundService:
    def __init__(self, repo):
        self.repo = repo          # injected, so tests can pass a fake

    def refund(self, order_id, amount):
        if not amount.is_finite() or amount <= 0 or amount.as_tuple().exponent < -2:
            raise ValueError("expected a positive amount with at most two decimal places")
        order = self.repo.find_by_id(order_id)
        if order is None:
            raise LookupError("order not found")
        remaining = order.total - order.refunded
        if amount > remaining:
            raise RefundTooLarge(remaining)
        order.refunded += amount
        self.repo.save(order)
        return order.total - order.refunded

# ---- Presentation layer ----
def refund_endpoint(service, order_id, body):
    try:
        if not isinstance(body, dict) or not isinstance(body.get("amount"), str):
            return 400, {"error": "expected amount as a decimal string"}
        left = service.refund(order_id, Decimal(body["amount"]))
        return 200, {"remaining": str(left)}
    except (InvalidOperation, ValueError):
        return 400, {"error": "invalid amount"}
    except LookupError:
        return 404, {"error": "order not found"}
    except RefundTooLarge as e:
        return 422, {"error": f"max refundable is {e.remaining}"}

service = RefundService(OrderRepository())
print(refund_endpoint(service, 812, {"amount": "30.00"}))
print(refund_endpoint(service, 812, {"amount": "25.00"}))
```

Output:

```text
(422, {'error': 'max refundable is 25.00'})
(200, {'remaining': '0.00'})
```

Two lines deserve attention. `Decimal` is used because binary floating point cannot represent 0.1 exactly, and money math must be exact. And the service receives its repository through the constructor (**dependency injection**), so a unit test can pass a fake repository and test the refund rule with no database at all.

## Trade-offs

| Benefit | Cost |
| --- | --- |
| Clear place for each kind of code; new engineers find things fast | Simple features touch every layer (controller, service, repository) |
| Business rules testable without HTTP or a database | Pass-through methods that add no logic ("sinkhole" layers) |
| Swap a layer's implementation (ORM, web framework) with limited blast radius | Technical slicing scatters one feature across many folders |
| Works inside a monolith or inside each microservice | Strict layering can force awkward calls for read-heavy screens |

## Common mistakes

- **Fat controllers.** Putting validation rules, pricing and SQL in the HTTP handler means the batch job, the CLI and the message consumer each re-implement them, slightly differently. Keep controllers to parsing, calling a service and formatting.
- **Leaking persistence objects upward.** Returning ORM entities straight to the presentation layer lets lazy-loading queries fire during JSON serialization (the N+1 query problem) and couples your API shape to your table shape. Map to response objects at the boundary.
- **Anemic services that only forward calls.** If 80% of service methods are one-line pass-throughs, the layer adds ceremony without value. Allow an open layer for simple reads or put rules where they belong.
- **Upward imports.** A repository that reads the current HTTP request to find the user cannot be reused by background jobs. Pass the user ID down as a parameter.
- **Confusing layers with tiers.** Saying "we have three layers so we need three servers" is wrong. Layers are code structure; tiers are deployment.

## Go deeper

**Dependency inversion and hexagonal architecture.** In the classic diagram, the business layer depends on the data access layer, which means your most important code imports your least stable code. **Hexagonal** (ports and adapters), **onion** and **clean** architecture invert this: the domain defines interfaces (ports) such as `OrderRepository`, and infrastructure provides adapters that implement them. The dependency arrow now points inward, toward the domain. In the Python example above, the service already only relies on "something with `find_by_id` and `save`", which is the seed of this idea.

**Vertical slices versus horizontal layers.** Organizing folders by layer (`controllers/`, `services/`, `repositories/`) spreads one feature across the codebase. Many large teams organize by feature first (`refunds/`, `checkout/`) and apply layering inside each feature. This aligns code ownership with teams and makes later extraction into a service much easier, because the seams already exist. This is the "modular monolith" that often precedes microservices. See [Monolith vs Microservices](/system-design/architecture-patterns/monolith-vs-microservices).

**Transactions belong in the service layer.** The service knows that "debit account and record refund" is one unit of work, so it owns the transaction boundary. Repositories that each commit independently produce partial writes on failure. For concurrent refunds, lock the order row while checking and updating it, or use an atomic conditional update to enforce the limit.

**Performance pitfalls.** Abstraction can hide cost. A repository method called in a loop issues one query per item. Staff engineers watch query counts per request in tests and add batch methods (`find_by_ids`) rather than bypassing the layer.

**Enforce boundaries mechanically.** Conventions erode. Import-linting tools and module visibility rules in the build fail the build when presentation code imports the database driver. That is how layering survives a team of 200.

## Interview questions

**Q: What is layered architecture and why use it?**
Splitting code into presentation, business and data access layers, each depending only on the one below. It separates concerns so you can test business rules in isolation and change infrastructure with limited impact.

**Q: What is the difference between a layer and a tier?**
A layer is a logical code boundary; a tier is a physical deployment boundary. Several layers can run in one process on one tier.

**Q: Where should validation live?**
Shape validation (is `amount` a number?) at the edge in presentation. Business validation (does the refund exceed the remaining balance?) in the business layer, so every entry point enforces it. The database adds a last line of defense with constraints.

**Q: What is a sinkhole anti-pattern?**
Requests pass through layers that do nothing but forward the call. A few are fine; if most requests are pass-through, consider open layering for those paths.

**Q: How does hexagonal architecture differ from classic layering?**
Classic layering has the domain depend on data access. Hexagonal makes the domain define interfaces that infrastructure implements, so dependencies point inward and the domain has no framework imports.

**Q: How would you migrate a layered monolith toward microservices?**
Reorganize by feature into modules with explicit interfaces and private data, enforce boundaries in the build, then extract the module with the clearest boundary and independent scaling needs first.

## Practice

- Compare with [Client-Server Architecture](/system-design/architecture-patterns/client-server) to see where layers run.
- Continue to [Monolith vs Microservices](/system-design/architecture-patterns/monolith-vs-microservices).
- Spot layering violations in real code on the [code review](/code-review) page.

## Key takeaways

- Each layer has one responsibility and depends only on layers below it.
- Business rules live in exactly one place, the service layer, so every entry point shares them.
- Layers are logical; tiers are physical.
- Dependency injection makes the business layer testable without a database.
- Hexagonal architecture inverts dependencies so the domain owns the interfaces.
