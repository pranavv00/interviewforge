---
title: "Ride-Sharing Design"
description: "A full 45-minute walkthrough of an Uber/Lyft-style system: live locations, geospatial indexing, matching, trip state and surge."
icon: "Car"
category: "Real-world Systems"
order: 5
difficulty: advanced
---

A ride-sharing platform tracks hundreds of thousands of moving drivers in real time, finds the best nearby driver for each ride request within seconds, and runs every trip through a strict lifecycle from request to payment. "Design Uber" is a senior-level favorite because it combines a write-heavy, ephemeral data stream (locations) with a strongly consistent core (no driver may get two rides), plus geospatial indexing that most candidates have never built.

## In plain English

Picture a taxi dispatcher with a huge city map on the wall. Every few seconds, each taxi radios in its position and the dispatcher moves its pin. When a customer calls, the dispatcher looks at the pins in the customer's neighborhood, picks the taxi that can get there fastest, and radios it: "pickup at 5th and Main, do you accept?" If the driver says no or does not answer, the dispatcher tries the next one. Once a driver accepts, that taxi's pin turns red so nobody else gets assigned to it.

Our system automates the dispatcher. The map with moving pins is an in-memory geospatial index. "Looking at the neighborhood" is a query over map cells. Turning the pin red must be an atomic operation, or two customers could be promised the same car.

## How to spend the 45 minutes

| Minutes | Phase |
| --- | --- |
| 0-5 | Clarify: rider and driver flows, matching goals, pricing, regions |
| 5-10 | Estimates: location update rate, ride requests, storage |
| 10-15 | API and data model |
| 15-22 | High-level design and a ride end to end |
| 22-38 | Deep dives: location ingestion and geospatial index; matching and consistency; trip state, ETA and surge |
| 38-45 | Scaling, failures, trade-offs |

## Step 1: Clarifying questions

- **Core flows?** *Rider requests a ride, sees nearby cars and an ETA, gets matched, tracks the driver, rides, pays. Driver goes online, receives offers, accepts or declines, navigates.*
- **Scale?** *1 million drivers online at global peak; 20 million rides per day.*
- **Location update frequency?** *Every 4 seconds from each online driver.*
- **Matching goal?** *Minimize pickup time (by road ETA, not straight-line distance); match within about 10 seconds.*
- **Pricing?** *Upfront fare estimate; surge pricing when demand exceeds supply.*
- **Out of scope?** *Shared rides (pooling), food delivery, driver onboarding. Mention pooling as an extension.*

## Step 2: Requirements

**Functional**

1. Drivers report location continuously while online.
2. Riders see nearby available drivers and get a fare and ETA estimate.
3. Request a ride; the system offers it to suitable drivers until one accepts.
4. Both parties track the trip in real time; trip completes and payment is charged.

**Non-functional**

- **A driver is never assigned two active rides; a ride is never assigned two drivers.** This is the one strongly consistent invariant.
- **Locations may be approximate:** a few seconds stale is fine; losing an update is fine (the next one comes in 4 seconds).
- **Low latency:** nearby-driver queries in tens of milliseconds; match decision in seconds.
- **High availability per city;** an outage in one region must not affect others.

## Step 3: Capacity estimation

**Location updates.**

```text
1,000,000 drivers / 4 s = 250,000 location updates per second at peak
```

Each update is small: driver ID, latitude, longitude, heading, speed, timestamp, about 50 bytes of payload.

```text
ingest bandwidth = 250,000 x 50 B = 12.5 MB/s (before protocol overhead)
```

**Latest-location state.** One record per online driver, about 100 bytes with index overhead:

```text
1,000,000 x 100 B = 100 MB
```

The live index fits in memory many times over. The challenge is the update rate, not the size.

**Location history** (kept for trip replay, fare disputes, analytics), assuming the peak rate for 8 hours a day and a third of that rate otherwise:

```text
peak hours:  250,000 x 50 B x 8 x 3,600   = 360 GB
other hours: (250,000 / 3) x 50 B x 16 x 3,600 = 240 GB
total        about 600 GB per day, about 220 TB per year
```

This goes to a log (Kafka) and then to cheap columnar or object storage, never through the live index.

**Ride requests.**

```text
20,000,000 / 86,400 = about 230 rides per second
peak at 3x          = about 700 rides per second
```

**Nearby-driver queries.** Riders with the app open refresh nearby cars every few seconds. Assume 2 million riders have the app open at peak, refreshing every 5 seconds:

```text
2,000,000 / 5 = 400,000 nearby queries per second
```

That read rate, larger than the write rate, argues for serving "cars on the map" from a coarser, cached view per cell rather than a precise query per rider.

## Step 4: API design

```text
Driver app (persistent stream, e.g. WebSocket or gRPC)
  -> {"type":"location", "lat":37.7760, "lng":-122.4170,
      "heading":90, "ts":...}
  -> {"type":"status", "state":"available" | "offline"}
  <- {"type":"offer", "ride_id":"r_9921", "pickup":{...},
      "offer_version":7, "expires_in_s":15}
  -> {"type":"offer_response", "ride_id":"r_9921",
      "offer_version":7, "accept":true}

Rider app
  GET  /v1/estimate?pickup=..&dropoff=..
       -> fare range, ETA, surge multiplier, quote_id (valid minutes)
  POST /v1/rides  {"quote_id":..., "pickup":..., "dropoff":...}
       Idempotency-Key: <uuid>   -> 202 {"ride_id":"r_9921"}
  GET  /v1/rides/{id}            -> state, driver, live location
  POST /v1/rides/{id}/cancel
```

The idempotency key prevents a double-tap or a retry on a flaky network from requesting two cars.

## Step 5: Data model

```text
drivers          driver_id PK, vehicle, rating, city_id,
                 state (offline|available|offered|en_route|on_trip),
                 current_ride_id, offer_expires_at, version
rides            ride_id PK, rider_id, driver_id, city_id, state,
                 pickup, dropoff, quote_id, fare, created_at, updated_at
ride_events      (ride_id, seq) PK, event type, ts
quotes           quote_id PK, rider_id, price, surge, expires_at
live locations   in-memory geospatial index, sharded by city/region
location log     Kafka topic partitioned by driver_id -> object storage
```

`drivers` and `rides` hold the strongly consistent state and live in a transactional database partitioned by city. Live locations are soft state: they live only in memory and are rebuilt from the update stream within seconds after a restart.

## Step 6: High-level design

```text
 driver apps ==stream==> location gateways --> Kafka (locations)
                               |                  |
                               v                  +--> history store
                    location service              +--> surge aggregator
                    (in-memory geo index,
                     sharded by city/cells)
                               ^
                               | nearby candidates
 rider apps --> API gateway --> ride service --> matching service
                   |                |               | ETA via routing
                   |                v               | atomic claim
                   |            rides DB <----------+
                   |            (per city, strongly consistent)
                   +--> pricing service (quotes, surge)
                   +--> payment service (after trip, async, idempotent)
```

## Worked example: one ride end to end

Rider Maya requests a ride in San Francisco at peak.

| Step | Component | Action | Time |
| --- | --- | --- | --- |
| 1 | Pricing | Maya opens the app, gets a quote: ETA 4 min, surge 1.2x, quote valid 5 min | 80 ms |
| 2 | Ride service | `POST /v1/rides` with quote and idempotency key; ride stored as `requested` | 20 ms |
| 3 | Matching | Asks the location service for available drivers within the pickup cell and its 8 neighbors: 14 candidates | 5 ms |
| 4 | Matching | Gets road ETAs for the 14 from the routing engine; ranks: driver 42 at 3.1 min, driver 17 at 3.4 min | 30 ms |
| 5 | Matching | Atomically claims driver 42 (`available` to `offered`, offer expires in 15 s) | 5 ms |
| 6 | Driver 42 | Receives the offer, declines after 6 s | 6 s |
| 7 | Matching | Releases 42 back to `available`; claims driver 17; sends offer | 10 ms |
| 8 | Driver 17 | Accepts after 3 s; ride `accepted`, driver `en_route` in one transaction | 3 s |
| 9 | Rider app | Shows driver 17 approaching; location updates streamed from the driver's 4-second pings | ongoing |
| 10 | Trip | `driver_arrived`, `on_trip`, `completed`; fare computed from the trip's location trace | |
| 11 | Payment | Charges asynchronously with the ride ID as idempotency key | async |

Match time from request to acceptance: about 9 seconds (20 + 5 + 30 + 5 ms, plus 6 s, plus 10 ms, plus 3 s), dominated by human response time, not computation. That observation shapes the design: offer timeouts and the number of drivers you offer to at once matter more than shaving milliseconds off queries.

## Deep dive 1: location ingestion and the geospatial index

**Ingestion.** Drivers keep a persistent connection to a location gateway. The gateway writes each update to Kafka (partitioned by driver ID, so one driver's updates stay ordered) and to the location service shard that owns the driver's current area. The location service keeps only the latest position per driver, rejecting stale updates by session and sequence number. The live index can skip durable writes because the next update normally arrives in 4 seconds. Retain and retry trip samples separately for billing.

**Why not a normal database index?** A B-tree on (lat, lng) can range-scan one dimension but not efficiently both; and 250,000 updates per second of index churn in a transactional database is wasteful for data that is stale in 4 seconds.

**Geospatial cells.** Divide the map into cells and bucket drivers by cell. To find drivers near a point, look in its cell and the neighboring cells, then compute exact distances. Choices:

| Scheme | Idea | Notes |
| --- | --- | --- |
| Fixed lat/lng grid | Cells of, say, 0.01 degrees | Simplest; cells shrink in width away from the equator |
| Geohash | Interleave bits of longitude and latitude into a base32 string; shared prefix means nearby (mostly) | Length 6 uses 15 bits per axis, about 1.22 km wide by 0.61 km tall at the equator. Width scales with cosine of latitude; edge cases where neighbors have different prefixes |
| Quadtree | Recursively split dense areas into four | Adapts to density; needs rebalancing as drivers move |
| S2 (Hilbert curve on a cube) | Hierarchical cells with good locality | Cell IDs are 64-bit integers; good for coverings of arbitrary shapes |
| H3 (hexagons) | Hierarchical hexagonal cells | Most cells have six neighbors, useful for smoothing. Distances vary and there are 12 pentagons per resolution |

Redis also offers this out of the box: `GEOADD` stores members in a sorted set scored by a 52-bit geohash, and `GEOSEARCH` finds members within a radius.

Here is a geohash encoder and a minimal grid index:

```python
import math
from collections import defaultdict

BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz"

def geohash(lat, lon, precision):
    """Alternate longitude and latitude bisection bits; 5 bits per character."""
    lat_rng, lon_rng = [-90.0, 90.0], [-180.0, 180.0]
    out, ch, nbits, use_lon = [], 0, 0, True
    while len(out) < precision:
        rng, val = (lon_rng, lon) if use_lon else (lat_rng, lat)
        mid = (rng[0] + rng[1]) / 2
        if val >= mid:
            ch = ch * 2 + 1
            rng[0] = mid                   # keep the upper half
        else:
            ch = ch * 2
            rng[1] = mid                   # keep the lower half
        use_lon = not use_lon
        nbits += 1
        if nbits == 5:
            out.append(BASE32[ch])
            ch, nbits = 0, 0
    return "".join(out)

def haversine_km(a, b):
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = (math.sin((lat2 - lat1) / 2) ** 2
         + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2)
    return 2 * 6371 * math.asin(math.sqrt(min(1.0, h)))

class GridIndex:
    """Drivers bucketed into fixed lat/lon cells; search a cell and its 8 neighbors."""
    def __init__(self, cell_deg=0.01):     # 0.01 deg of latitude is about 1.1 km
        self.cell_deg = cell_deg
        self.cells = defaultdict(dict)     # (row, col) -> {driver_id: (lat, lon)}
        self.where = {}                    # driver_id -> (row, col)

    def _cell(self, lat, lon):
        return (math.floor(lat / self.cell_deg), math.floor(lon / self.cell_deg))

    def update(self, driver_id, lat, lon):
        new = self._cell(lat, lon)
        old = self.where.get(driver_id)
        if old is not None and old != new:
            del self.cells[old][driver_id]
        self.cells[new][driver_id] = (lat, lon)
        self.where[driver_id] = new

    def nearby(self, lat, lon, k):
        r, c = self._cell(lat, lon)
        found = []
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                for d, pos in self.cells.get((r + dr, c + dc), {}).items():
                    found.append((haversine_km((lat, lon), pos), d))
        return [(d, round(km, 2)) for km, d in sorted(found)[:k]]

print(geohash(57.64911, 10.40744, 11))      # known reference value: u4pruydqqvj

idx = GridIndex()
idx.update("d1", 37.7749, -122.4194)
idx.update("d2", 37.7790, -122.4130)
idx.update("d3", 37.7680, -122.4300)
idx.update("d4", 37.8044, -122.2712)        # across the bay, far away
idx.update("d2", 37.7760, -122.4170)        # d2 moves closer
print(idx.nearby(37.7755, -122.4180, k=3))
```

Output:

```text
u4pruydqqvj
[('d2', 0.1), ('d1', 0.14), ('d3', 1.34)]
```

Each update is O(1) on average: move the driver between cell buckets only when it crosses a cell boundary. A query touches 9 cells and sorts m candidates in O(m log m) time. This local search can miss closer drivers outside those cells. If too few drivers are found, widen to the next ring of cells. Straight-line distance only produces candidates; ranking uses road ETA (deep dive 2).

**Sharding the index.** Shard by geography (city, or groups of coarse cells), so a query almost always hits one shard and each shard's update rate is bounded by the drivers in that area. Drivers crossing a shard boundary are handed over: the gateway routes the update to the new owner, which inserts it; the old owner's entry expires. Big cities may need several shards by cell range; a city with 60,000 online drivers produces 15,000 updates per second, comfortably handled in memory by one process, so shards are sized by query load as much as updates.

## Deep dive 2: matching and the consistency invariant

**Ranking candidates.** Straight-line distance misleads: a driver 300 m away across a river or on a one-way street may be 8 minutes out. The matching service sends the top candidates (say 10 to 20) to a routing engine that computes road ETAs from the current traffic-aware road graph. Precomputation techniques such as contraction hierarchies make each query a few milliseconds.

**Offering.** Options:

- **Sequential offers:** offer to the best driver, wait up to about 15 seconds, then the next. Simple and fair, slow when drivers decline.
- **Batched matching:** collect requests and available drivers in a city over a short window (a couple of seconds) and solve an assignment that minimizes total pickup time across all of them. Better global outcomes (two riders do not both get matched to the closest driver of one of them), at the cost of a short wait.

> [!WARNING]
> The live location index is eventually consistent, so its "available" flag is only a hint. The database must guard both the ride and the driver.

**Never double-assign.** The claim on a driver must be atomic. For sequential offers, first conditionally move the ride from `requested` to `offered` with this driver, then claim the driver in the same transaction. Roll back both changes if either update affects zero rows. Here is the driver update for PostgreSQL.

```sql
UPDATE drivers
SET state = 'offered', current_ride_id = 'r_9921',
    version = version + 1,
    offer_expires_at = clock_timestamp() + interval '15 seconds'
WHERE driver_id = 42 AND state = 'available'
RETURNING version;
-- Send this version with the offer only after commit.
-- 0 rows updated: someone else claimed driver 42; try the next candidate.
```

Acceptance is another transition in one transaction: lock both rows, verify the ride and driver point to each other, check the returned offer version and require the database clock to be before `offer_expires_at`. Move the ride from `offered` to `accepted` and the driver from `offered` to `en_route` together. On decline or timeout, conditionally release that same offer and return the ride to `requested`. Partitioning `drivers` and `rides` by city keeps these transactions on one partition. Note that the live location index says "available" only as a hint for candidate search; the database row is the source of truth.

**Trip state machine.**

```text
 requested --> offered --> accepted --> driver_arrived --> on_trip
    ^          |               |               |                |
    +----------+               +--> cancelled <+                v
    | decline or timeout                                    completed
    |
    +--> no_drivers (after N offers or T seconds)
```

Every transition is a conditional update plus an appended `ride_events` row, which gives an audit trail for support and disputes and lets other services (notifications, payments, analytics) subscribe via the outbox pattern.

## Deep dive 3: ETA, pricing and surge

**Quotes.** The fare estimate uses the routed distance and duration, base rates, and the current surge multiplier for the pickup cell. A `quote_id` locks the quoted rates and surge multiplier for a few minutes while the final fare depends on the actual trip.

**Surge.** A stream processor consumes ride requests and driver availability per cell (H3 cells suit this because most cells have six neighbors) over a sliding window of a few minutes and computes a demand-to-supply ratio, smoothed with neighboring cells so prices do not jump block by block. The multiplier is published to the pricing service every minute or so. Surge is a market mechanism: it should raise supply (drivers move toward the area) and cool demand. Interviewers care that you treat it as a feedback loop with smoothing and caps, not just a formula.

**Fare at the end.** The final fare is computed from the trip's recorded location trace (from the history log), with filtering for GPS noise such as jumps through buildings. Payment runs after completion, idempotently keyed by ride ID, with retries; a failed charge does not block the trip from completing.

## Scaling to 10x and 100x

**10x (10 million online drivers, 2.5 million updates per second).** The design is geographically partitioned, so 10x mostly means more shards and gateways. Reduce update volume adaptively: stationary drivers send updates less often, drivers on a trip send more often. The nearby-cars view for riders becomes a per-cell cached snapshot refreshed every couple of seconds, so 4 million rider refreshes per second hit caches rather than the index.

**100x.** Cell-based regional deployments: each region (a set of cities) runs a complete stack with its own databases, and global services (accounts, payments) are called asynchronously or cached. A region failure affects only its cities; failover moves a city to a standby region, where the live index rebuilds from the next round of driver pings within seconds and trip state comes from replicated databases.

## Failure modes

| Failure | Impact | Mitigation |
| --- | --- | --- |
| Location shard crash | Drivers in that area invisible | Standby takes over; index refills as pings arrive (normally every 4 s) |
| Matching service crash mid-offer | Driver stuck in `offered` | `offer_expires_at` plus a sweeper resets expired offers; ride retried from persisted state |
| Routing engine slow | Matching slows | Fall back to straight-line distance with a road-factor estimate; cache ETAs per cell pair |
| Database partition for a city fails | No new rides in that city | Failover to replica; matching pauses briefly; riders see a clear message |
| Phone loses connectivity on a trip | Gaps in trace | Driver app buffers locations and uploads later; fare uses interpolation with sanity checks |
| Big event ends | Demand spike in a few cells | Surge, batched matching, pre-positioning; protect shards with rate limits on nearby queries |

## Trade-offs

| Decision | Chosen | Alternative | Why |
| --- | --- | --- | --- |
| Live locations | In-memory, latest-only, not replicated synchronously | Durable database writes | 250,000 updates per second of data stale in 4 s |
| Spatial index | Cells (geohash, S2 or H3) | Quadtree | Simple O(1) updates for moving points; quadtrees need rebalancing |
| Driver claim | Conditional update in a transactional DB | Distributed lock | Simpler, and the invariant lives with the data |
| Matching | Batched assignment in dense areas, sequential elsewhere | Always greedy nearest | Better global pickup times where it matters |
| Partitioning | By city/region | By driver ID | Queries and transactions stay local to one partition |

## What interviewers look for

| Level | Expected |
| --- | --- |
| Mid-level | Location updates to an in-memory store, some geospatial indexing (geohash or Redis GEO), a matching flow, trip states, basic estimates |
| Senior | Update-rate arithmetic, cell-based index with neighbor search, road ETA ranking, atomic driver claims, offer timeouts, a trip state machine with events, geographic sharding |
| Staff | Batched matching, surge as a smoothed feedback loop, soft state vs hard state, cell-based regional isolation and failover, adaptive update rates, cost and correctness of fares from noisy GPS |

## Common mistakes

- **Writing every location update to a relational database.** It is the wrong store for 250,000 transient writes per second. Keep latest positions in memory and stream history to a log.
- **Matching by straight-line distance.** Rivers, highways and one-way streets make it misleading. Use it only for candidate generation.
- **Forgetting the double-assignment race.** Two matchers can pick the same driver. Use an atomic conditional update and treat the index's "available" flag as a hint.
- **No timeout on offers.** A driver who never responds blocks the ride. Expire offers and move on.
- **One global index.** A single index for the whole world makes every update and query contend on one system. Shard by geography.

## Go deeper

**Soft state versus hard state.** The most useful framing for this design: live locations, nearby-car snapshots and surge values are soft state, which can be lost and regenerated from the next updates, so they get cheap, fast, unreplicated storage. Ride and driver assignment states are hard state: they need transactions, replication and audit. Senior designs draw this line explicitly and spend reliability budget only where it is needed.

**Supply positioning.** Beyond matching, platforms forecast demand per cell and nudge idle drivers toward where riders will be, which reduces future pickup times more than any query optimization. This is a forecasting and incentives problem built on the same cell system.

**Pooling.** Shared rides change matching from "nearest driver" to "insert this rider into an existing route without exceeding detour limits for current passengers", a much harder optimization solved with heuristics under tight latency.

**GPS quality.** Phones report noisy positions, especially among tall buildings. Map-matching (snapping a trace to the most likely road path, often with hidden Markov models) improves ETAs, fares and fraud detection, such as drivers spoofing location.

## Interview questions

**Q: How many location updates per second, and where do they go?**
1 million drivers every 4 seconds is 250,000 per second. Latest positions go to an in-memory geospatial index sharded by area; the full stream goes to Kafka for history and analytics.

**Q: How do you find nearby drivers efficiently?**
Bucket drivers into cells (geohash, S2, H3 or a grid), search the rider's cell and its neighbors, compute exact distances for candidates, and widen the search if too few are found.

**Q: How do you prevent assigning one driver to two riders?**
An atomic conditional update on the driver's state (only from `available`), with offer expiry, in the transactional database that owns the driver record.

**Q: Why rank by ETA rather than distance?**
Road networks, traffic and one-way streets make straight-line distance a poor predictor of pickup time.

**Q: What happens if a location service node crashes?**
Its area's drivers may disappear during failover; a standby takes over and the index refills from the next pings because locations are soft state.

**Q: How does surge pricing work?**
Per-cell demand and supply over a sliding window, smoothed across neighboring cells, capped and updated periodically, used in quotes that lock rates for a few minutes.

## Practice

- Review the sharding behind per-city partitions in [Data Partitioning](/system-design/scalability-patterns/partitioning).
- See why the claim uses a conditional write rather than a lock in [Distributed Locking](/system-design/advanced/distributed-locking).
- Practice this design in a [mock interview](/mock).

## Key takeaways

- Split soft state (live locations, surge) from hard state (ride and driver assignment).
- 250,000 updates per second belong in an in-memory, geographically sharded cell index.
- Candidate search uses cells; ranking uses road ETAs; assignment uses atomic conditional updates.
- Trip lifecycle is an explicit state machine with timeouts and an event log.
- Partition everything by geography so failures and load stay local.
