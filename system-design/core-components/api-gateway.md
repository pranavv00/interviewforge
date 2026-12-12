---
title: "API Gateway"
description: "Design an API Gateway for routing, authentication, rate limiting, and protocol translation without creating a monolith bottleneck."
difficulty: beginner
---

An API Gateway is a specialized Layer 7 reverse proxy that serves as the single unified entry point for external clients—mobile apps, browsers, and partner integrations—into a suite of backend services. In microservices interviews, it explains how clients authenticate once, get rate-limited cleanly, and talk to dozens of internal services without knowing internal IP addresses or ports.

Used well, an API Gateway keeps cross-cutting concerns out of every service; used poorly, it grows into a bloated, brittle bottleneck that every team fears deploying.

## In plain English

Think of checking into a large modern resort hotel:

1. Inside the building are dozens of specialized teams: the restaurant kitchen, the spa, housekeeping, security, and room billing (**microservices**).
2. You do not let guests walk straight into the kitchen or the electrical room to place orders.
3. Instead, every guest walks up to the **Front Desk** (**the API Gateway**):
   - It checks your photo ID (**authentication**).
   - It checks whether your room tier includes spa access (**authorization**).
   - It prevents one guest from calling room service 500 times a minute (**rate limiting**).
   - It translates your request into internal kitchen tickets (**protocol translation** and **routing**).

The Front Desk coordinates access and rules; it never cooks the food itself.

## How it works

### Core responsibilities

An API Gateway centralizes **cross-cutting edge concerns** so individual product teams don't re-implement security and throttling in five different programming languages:

1. **Path and version routing**: Maps `GET /v1/users/42` to `user-service:8080` and `POST /v1/orders` to `order-service:9000`.
2. **Authentication and authorization**: Validates **JWTs** (JSON Web Tokens—digitally signed identity badges) or API keys at the edge and forwards trusted internal headers like `X-User-Id` downstream.
3. **Rate limiting and quotas**: Enforces per-IP, per-user, or per-API-key limits (for example, `100 requests/minute` on the free tier) and returns `429 Too Many Requests` before abuse touches backend databases.
4. **Protocol translation**: Accepts client-friendly HTTP/JSON (`REST` or `GraphQL`) externally and speaks faster binary **gRPC** (`Protocol Buffers`) internally.
5. **Observability and resilience**: Injects a unique `X-Request-ID` trace header, records latency/error telemetry per route, and applies timeouts or circuit breakers against unhealthy downstreams.

### API Gateway vs. Load Balancer

Candidates often blur these two together because both sit in front of servers:

- A **Load Balancer** spreads traffic across identical instances of *one* service tier to guarantee capacity and availability.
- An **API Gateway** routes requests to *different* backend services by URL/method and enforces application-level policies (authentication, quotas, schema validation, protocol translation). In production, an L4/L7 Load Balancer often sits *in front* of a horizontally scaled pool of API Gateway nodes.

> [!WARNING]
> Never embed domain business logic (such as tax calculation, multi-table SQL joins, or custom order workflows) inside your API Gateway. Every line of product logic added to the gateway creates a tight deployment coupling across all teams.

## Worked example

Trace an authenticated mobile checkout request `POST /v1/orders` (`512 bytes` JSON body) passing through an API Gateway backed by Redis (for rate limits) and internal gRPC services.

| Step | Gateway module | Action & check | Latency added | Outcome |
| :--- | :--- | :--- | :--- | :--- |
| 1 | TLS & HTTP Parser | Terminates TLS, validates header syntax and `<1 MB` body size | `0.4 ms` | Valid HTTP request |
| 2 | Trace Middleware | Generates `X-Request-ID: req_88a12` for downstream logs | `0.05 ms` | Trace context attached |
| 3 | Auth Plugin | Verifies JWT signature locally using cached JWKS public key | `0.3 ms` | `user_id=42` verified (0 DB calls!) |
| 4 | Rate Limiter | Runs atomic Redis Lua token-bucket script for `rl:user:42` | `0.8 ms` | `4/60` tokens used (allowed) |
| 5 | Router & Translator | Matches `/v1/orders`, strips client cookies, converts JSON to gRPC | `0.3 ms` | Calls `order-svc` over internal pool |
| 6 | Downstream + Return | `order-svc` returns gRPC response in `18 ms`; gateway serializes JSON | `18.3 ms` | Returns `201 Created` (`~20.2 ms` total) |

Total gateway overhead across steps 1–5 is roughly `~2 ms`. Notice Step 3: because the gateway caches public signing keys in memory and verifies JWTs locally, authentication needs zero synchronous calls to an Auth database on the critical path!

## Design

### Capacity and numbers

Let's size an API Gateway cluster serving `25,000` peak QPS across `40` internal microservices:

- **Per-request budget**: `~2.2 ms` gateway CPU + Redis check per request (`~0.8 ms` network wait to Redis, `~1.4 ms` CPU work parsing JSON/TLS/JWT).
- **Gateway node capacity**: An `8`-vCPU gateway instance tops out at `8 / 0.0014 s ≈ 5,700 QPS` at `100%` CPU (the Redis wait is non-blocking I/O, so it costs no CPU). At a `60%` target utilization that is `~3,400 QPS`, so size at `~3,500 QPS` per node.
- **Node count**: $25,000 / 3,500 \approx 7.1 \rightarrow 8$ active nodes. Across `3` Availability Zones, `9` nodes (`3` per AZ) is not enough: losing a zone leaves `6 * 3,500 = 21,000 QPS` of capacity. Run **`12` nodes** (`4` per AZ) instead, so losing a full AZ still leaves `8` nodes (`8 * 3,500 = 28,000 QPS`, above the `25,000 QPS` peak).
- **Rate-limit Redis load**: `25,000 QPS` hits Redis with `25,000` tiny Lua commands/sec (`~100 bytes` each = `2.5 MB/s`), easily served by one sharded Redis cluster (`3` shards, `~8,300` ops/sec each) in `<1 ms`.

### Architecture

```text
[Web / Mobile Clients]
          |
          v  HTTPS (JSON)
 [L4 Load Balancer (Multi-AZ)]
          |
          v
+----------------------------------------------------+
| API Gateway Cluster (Stateless, 12 nodes / 3 AZs)  |
|  [TLS] -> [JWT Verify] -> [Rate Limit] -> [Route]  |
+----------------------------------------------------+
       |                  |                    |
       | (Redis 0.8ms)    | (gRPC)             | (HTTP/JSON)
       v                  v                    v
[Redis Rate Limits]  [Order Service]     [User Service]
```

### Configuration choices

- **Cache JWKS signing keys locally**: Fetch identity provider public keys every `5 minutes` (or on unknown `kid` key ID) so Auth checks stay purely in RAM.
- **Per-route timeouts and payload caps**: Enforce strict downstream timeouts (for example, `2s` for read endpoints, `5s` for checkout) and reject huge request bodies (`>1–5 MB`, sending file uploads via pre-signed S3 URLs instead of streaming gigabytes through the gateway!).
- **Fail-open rate limiter fallback**: If the Redis rate-limit cluster times out (`>10 ms`), fall back temporarily to a lightweight local in-memory rate limit per gateway node rather than dropping 100% of legitimate customer traffic.

### Failure modes

- **Bad route config breaks all APIs**: A typo in declarative gateway routing rules accidentally routes `/v1/*` to a dead upstream. *Mitigation*: Validate gateway configs in CI against synthetic smoke tests, separate **control plane** (config publishing) from **data plane** (live request forwarding), and roll out config snapshots to a canary node first.
- **Slow downstream exhausts gateway threads**: One stalled `recommendations-service` holds open `10,000` gateway connections waiting 30 seconds each, starving fast `/login` calls. *Mitigation*: Enforce short per-route timeouts, per-upstream connection caps (**bulkheads**), and circuit breakers that fast-fail `recommendations-service` with `503` or an empty fallback.

## Trade-offs

| Pattern | When it shines | Cost / Limitation |
| :--- | :--- | :--- |
| Dedicated API Gateway (Kong, AWS API GW, Envoy) | Public APIs, mobile/web clients needing unified auth, throttling, and metrics | Adds `1–3 ms` network hop; central config requires governance |
| Backend for Frontend (BFF) | Web, iOS, and third-party APIs need radically different payload aggregation | Duplicate BFF codebases per client surface; extra services to maintain |
| No Gateway (Direct L7 LB routing only) | Simple architectures with 2–5 services sharing uniform auth inside one team | Every service must duplicate rate limiting, auth parsing, and telemetry |
| API Gateway + Service Mesh | Large orgs separating external ingress (**North-South**) from internal service mTLS/retries (**East-West**) | Highest operational complexity (control planes, sidecar memory overhead) |

## Common mistakes

- **Turning the API Gateway into a mini-monolith**: Putting complex cross-service aggregation loops, SQL lookups, or business rules inside gateway plugins makes deploys risky and slow. Keep aggregation in lightweight domain services or dedicated BFFs.
- **Calling an Auth Service over HTTP for every request**: Making a synchronous network hop to `/auth/verify` on every incoming request doubles latency and turns Auth into a critical SPOF. Verify signed JWTs locally or cache opaque token introspections briefly.
- **Routing internal service-to-service traffic back through the public gateway**: Having `Order Service` call `https://api.example.com/users` bounces internal calls out to the edge and back in ("hairpinning"), wasting bandwidth and doubling failure risk. Use internal service discovery or a service mesh for East-West traffic.
- **Streaming large media uploads through the gateway**: Pushing `500 MB` videos through gateway RAM ties up worker connections and triggers out-of-memory crashes. Issue a short-lived pre-signed S3/GCS URL and upload directly from client to object storage.
- **Skipping per-route isolation**: Sharing one global thread pool and timeout across fast endpoints and slow analytics exports lets one slow upstream freeze the entire API.

## Go deeper

Senior engineers look closely at how gateways scale operationally across large organizations:

- **Control Plane vs. Data Plane separation**: Production gateways like Envoy/Kong split the **Data Plane** (stateless C++/Rust/Go workers forwarding bytes at wire speed) from the **Control Plane** (the config database/UI pushing validated route graphs via xDS). If the Control Plane database goes down for an hour, Data Plane nodes keep routing seamlessly using their last-known-good config in memory.
- **North-South vs. East-West architectures**: An **API Gateway** governs **North-South** traffic (untrusted external clients entering your datacenter). Once inside, **East-West** traffic (Service A calling Service B) is governed either by smart client libraries or a **Service Mesh** (sidecar proxies like Envoy handling mTLS identity, retries, and circuit breaking without routing through a central hop).
- **The JWT revocation paradox**: Stateless JWT validation at an API Gateway means a stolen or logged-out JWT remains valid until its `exp` claim expires. Production gateways reconcile this with **short-lived access tokens (`5–15 min`) + stateful refresh tokens**, plus a small, fast Redis/bloom-filter revocation list checked only for high-privilege tokens or forced logouts.
- **GraphQL Federation vs. Gateway Aggregation**: Instead of writing custom BFF glue code, teams sometimes run a GraphQL router/gateway that plans sub-queries across subgraphs—bringing powerful client flexibility at the cost of query-complexity rate limiting (cost-based throttling instead of simple QPS limits, because one GraphQL query can trigger 1,000 backend lookups!).

## Interview questions

**Q:** What is the difference between a Load Balancer and an API Gateway?
**A:** A Load Balancer focuses on distributing traffic evenly across identical instances of a service (L4 or basic L7 routing) for availability and scalability. An API Gateway sits at the application boundary and handles API-level concerns: routing across distinct microservices, authentication, per-user rate limiting, request transformation, and protocol translation.

**Q:** How do you prevent an API Gateway from becoming a single point of failure or a bottleneck?
**A:** Deploy stateless gateway nodes horizontally across multiple Availability Zones behind an L4 load balancer, keep logic thin (verify JWTs locally without DB lookups), separate the Control Plane from the Data Plane, and isolate slow upstreams with strict per-route timeouts and circuit breakers.

**Q:** When should you introduce the Backend for Frontend (BFF) pattern instead of putting everything in one API Gateway?
**A:** Introduce BFFs when mobile apps, web dashboards, and external partners require completely different aggregated payloads or rendering shapes. Keeping payload orchestration in thin client-specific BFFs prevents the shared API Gateway from filling up with client-specific business logic.

**Q:** Why shouldn't users upload 100 MB video files directly through your API Gateway?
**A:** Buffering large uploads ties up gateway sockets, memory, and worker timeouts—making the gateway vulnerable to slow-loris attacks and OOM crashes. Instead, let the API Gateway authenticate the user and return a pre-signed object-storage URL so the client uploads straight to S3/GCS.

**Q:** If a user clicks "Log Out" or changes their password, how can an API Gateway that validates stateless JWTs locally block their old token immediately?
**A:** Keep JWT lifetimes short (`5–15 minutes`) so stale tokens expire naturally, or publish revoked token IDs (`jti`) / user invalidation timestamps to an ultra-fast distributed Redis cache (or pushed in-memory bloom filter) that the gateway checks alongside signature verification.

## Practice

- [Load Balancer](/system-design/core-components/load-balancer)
- [Rate Limiting](/system-design/system-reliability/rate-limiting)
- [Authentication](/system-design/security/authentication)
- [Monolith vs Microservices](/system-design/architecture-patterns/monolith-vs-microservices)
- Practice microservice gateway design in [AI Mock Interview](/mock).

## Key takeaways

- An **API Gateway** centralizes edge **routing, authentication, rate limiting, protocol translation, and observability** for external **North-South** traffic.
- Keep the gateway **stateless and thin**—verify JWTs via cached public keys, cap payloads, and move product aggregation into services or BFFs.
- Protect gateway stability with **multi-AZ horizontal scaling, per-route timeouts, circuit breakers, and Control/Data Plane separation**.
- Route internal **East-West** microservice calls directly via service discovery or a service mesh rather than hairpinning back through the edge gateway.
