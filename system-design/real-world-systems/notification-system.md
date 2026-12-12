---
title: "Notification System Design"
description: "A full 45-minute walkthrough of a multi-channel notification platform: queues, priorities, preferences, dedupe, retries and providers."
icon: "Bell"
category: "Real-world Systems"
order: 4
difficulty: intermediate
---

A notification system sends push notifications, emails and SMS on behalf of many internal services: one-time passcodes, order updates, social activity, marketing campaigns. It looks like plumbing, but interviewers like it because it forces decisions about asynchronous pipelines, priority isolation, third-party failures, delivery guarantees, deduplication and user respect (preferences, quiet hours, frequency caps). This lesson walks through it as a 45-minute interview.

## In plain English

Think of a company mailroom serving every department. Departments drop off letters with a label: "urgent", "normal" or "flyer". The mailroom checks each recipient's wishes (some refuse flyers, some want nothing after 10 p.m.), never sends the same letter twice, and hands letters to the right courier: the phone company for texts, the post office for email, the app stores for push. Couriers sometimes lose letters or close for an hour, so the mailroom keeps a log, retries politely, and makes sure the urgent pile never waits behind a mountain of flyers.

## How to spend the 45 minutes

| Minutes | Phase |
| --- | --- |
| 0-5 | Clarify channels, priorities, scale, guarantees |
| 5-10 | Estimates: average and burst rate, storage |
| 10-15 | API and data model |
| 15-22 | High-level design and one notification end to end |
| 22-38 | Deep dives: pipeline and priority isolation; reliability, dedupe and retries; preferences, caps and aggregation |
| 38-45 | Scaling, failures, trade-offs |

## Step 1: Clarifying questions

- **Channels?** *Mobile push (via Apple and Google push services), email, SMS; in-app inbox as a bonus.*
- **Who triggers?** *Internal services via API or events; marketing campaigns targeting millions.*
- **Scale?** *About 1 billion notifications per day; campaigns can target 50 million users at once.*
- **Latency?** *OTPs and security alerts within seconds; social activity within a minute; marketing within hours.*
- **Guarantees?** *Never lose a critical notification; avoid duplicates; occasional duplicate push is tolerable, duplicate SMS less so (cost, annoyance).*
- **User controls?** *Per-category and per-channel opt-outs, quiet hours, unsubscribe links for email.*

## Step 2: Requirements

**Functional**

1. Accept a notification request for a user (or a segment), category and template.
2. Respect user preferences, quiet hours and frequency caps.
3. Render templates per channel and locale; deliver via providers.
4. Track status (queued, sent, delivered, failed, opened) and expose history.

**Non-functional**

- **Priority isolation:** a marketing blast must never delay an OTP.
- **At-least-once processing** for critical categories, with deduplication to make duplicates rare.
- **Horizontal scalability** to absorb campaign bursts.
- **Resilience to provider outages and rate limits;** easy to add or swap providers.

## Step 3: Capacity estimation

**Average rate.** Count one logical delivery per user and channel, before device fan-out or retries. Assume a daily baseline of 750 million push, 230 million email, 20 million SMS per day.

```text
1,000,000,000 / 86,400 = about 11,600 per second on average
push  750M / 86,400 = about 8,700/s
email 230M / 86,400 = about 2,660/s
sms    20M / 86,400 = about 230/s
```

**Campaign burst.** 50 million users targeted on one channel, to be sent within 1 hour:

```text
50,000,000 / 3,600 = about 13,900 per second, on top of the baseline
```

So the pipeline must handle at least 11,600 + 13,900, about 25,500 per second, with headroom: design for 50,000 per second. If the campaign is scheduled for "9 a.m. local time", spreading by time zone cuts the instantaneous peak substantially.

**Storage.** Assume a logical log record (IDs, channel, status timestamps, template ID, small payload) of about 300 bytes:

```text
1,000,000,000 x 300 B = 300 GB per day
kept for 90 days      = 27 TB at baseline before replication
```

**Device tokens and preferences.** 500 million users with 2 devices each at about 200 bytes per token: 500M x 2 x 200 B = 200 GB. Preferences at about 500 bytes per user: 250 GB. Cache preferences for all channels and tokens for push. At two devices per push, 750M x 2 / 86,400 is about 17,400 push requests/s on average before retries. Size provider quotas and per-device logs separately. With one row per target, (1,500M + 230M + 20M) x 300 B = 525 GB/day or 47.25 TB over 90 days at the same assumed row size.

## Step 4: API design

```text
POST /v1/notifications
  Idempotency-Key: order-812-shipped
  { "user_id": 7,
    "category": "order_update",       -> priority and allowed channels
    "template": "order_shipped",
    "params": { "order_id": 812, "eta": "Dec 15" },
    "channels": ["push", "email"],    optional, within allowed set
    "send_at": null }                 optional scheduling
  -> 202 { "notification_id": "n_5521" }

POST /v1/campaigns
  { "segment_id": "s_winter", "template": "...", "send_window": ... }
GET  /v1/notifications/{id}               -> status per channel
GET  /v1/users/{id}/notifications?cursor= -> in-app inbox and history
PUT  /v1/users/{id}/preferences           -> opt-outs, quiet hours
```

The API returns 202 Accepted: the notification is queued, not delivered. The `Idempotency-Key` lets callers retry safely; a repeat returns the original `notification_id`.

## Step 5: Data model

```text
notifications  notification_id PK, user_id, category, template_id,
               params, idempotency_key (unique per caller), created_at
deliveries     (notification_id, channel, target_id) PK, status, provider,
               provider_msg_id, attempts, last_error, updated_at
preferences    user_id PK, opted_out {category -> channels},
               quiet_hours, timezone, locale
devices        (user_id, device_id) PK, platform, push_token, updated_at
templates      (template_id, channel, locale, version) -> subject/body
```

Deliveries are append-and-update heavy and queried by notification or user, so a wide-column store or partitioned relational store keyed by notification ID (with a secondary index or separate table by user for history) works well.

## Step 6: High-level design

```text
 services / campaign scheduler
            |
            v
   notification API      validate, idempotency check,
            |            persist, classify priority
            v
   Kafka topics:  critical | transactional | marketing
            |
            v
   processing workers    preferences, quiet hours, caps,
            |            dedupe, aggregation, rendering
     +------+-----------+-------------+
     v                  v             v
  push queue       email queue     sms queue     (per channel
     |                  |             |           and priority)
  push senders    email senders   sms senders    (rate limits,
     |                  |             |           retries, breakers)
  APNs / FCM     email providers  SMS providers
     |                  |             |
     +--------+---------+-------------+
              | delivery callbacks and webhooks
              v
        status updater --> deliveries DB
```

Caches (Redis) hold preferences, device tokens, dedupe keys and frequency counters.

## Worked example: an order-shipped notification

| Step | Component | Action | Time |
| --- | --- | --- | --- |
| 1 | Order service | `POST /v1/notifications` with `Idempotency-Key: order-812-shipped` | |
| 2 | API | Key is new; commit notification and outbox row together, return 202. Relay publishes to `transactional` | 15 ms |
| 3 | Processing worker | Loads preferences (cache hit): push and email allowed, user is at 11:00 local, no quiet hours | 2 ms |
| 4 | Processing worker | Resolve target IDs, check durable delivery state per target | 1 ms |
| 5 | Processing worker | Renders templates in the user's locale; atomically saves delivery rows and outbox records for push and email | 3 ms |
| 6 | Push sender | Loads 2 device tokens; calls the push provider for each | 50-150 ms |
| 7 | Push sender | One token returns "unregistered": delete it from `devices`; the other succeeds | |
| 8 | Email sender | Provider returns 429 (rate limited): retry with backoff and jitter; succeeds 2 s later | 2 s |
| 9 | Status updater | Records sent/delivered from responses and later webhooks | async |

With negligible queueing, push acceptance takes about 15 + 2 + 1 + 3 + (50 to 150) = 71 to 171 ms for parallel calls. Email acceptance follows the retry. Neither proves delivery to the user.

## Deep dive 1: the pipeline and priority isolation

**Why queues.** The API must not call providers synchronously: providers are slow (tens to hundreds of milliseconds), rate-limited and sometimes down, and callers should not care. A durable log such as Kafka absorbs bursts and lets workers scale independently.

**Isolation.** Separate topics and worker pools per priority, and separate queues per channel. If the email provider slows down, email queues grow but push keeps flowing. If a 50-million-user campaign floods the marketing topic, the critical topic needs reserved consumers, shared infrastructure capacity and provider quota. Within a channel, senders pull from critical first (strict priority) or with weighted fairness so marketing still progresses.

**Provider rate limits.** Each sender pool enforces a token bucket per provider account (see [Rate Limiting](/system-design/system-reliability/rate-limiting)), sized to the contracted throughput, and wraps calls in a circuit breaker. With multiple providers per channel, a router fails over (for example, SMS provider B when A's breaker is open) and can split traffic by cost and region.

**Campaigns.** A campaign service expands a segment into user IDs in batches (say 10,000 at a time), spreading sends across the allowed window and by time zone rather than dumping 50 million messages into the queue at once.

## Deep dive 2: reliability, deduplication and retries

**At-least-once inside the pipeline.** Each stage commits its Kafka offset only after its output is durably written (to the next topic or the deliveries table). A crash means reprocessing, not loss. Reprocessing means duplicates are possible, so each stage is idempotent: use unique delivery rows per notification, channel and target. Claim pending work with a recoverable lease, record outcomes and resume unfinished work after crashes. A Redis `SET NX` alone could suppress a retry after a crash before sending.

**The unavoidable ambiguity.** If a provider call times out, we do not know whether the SMS was sent. Retrying may send a duplicate; not retrying may lose it. Some providers accept an idempotency key that deduplicates retries within a documented window. A tracking reference alone gives no such guarantee. Otherwise choose per category: retry OTPs and security alerts (a duplicate is better than none), but for marketing, do not retry ambiguous timeouts.

> [!WARNING]
> A provider timeout is an unknown outcome, not a failure. Decide per category whether a possible duplicate or a possible loss is worse, and write that policy down.

**Retries.** Classify provider responses: retry 429 and transient 5xx when safe, and ambiguous failures only under the category policy, with exponential backoff and jitter, honoring `Retry-After`; do not retry permanent errors (invalid phone number, hard email bounce, unregistered device token), and instead clean up the bad address. After N attempts or once the notification is past its usefulness (an OTP older than its validity, typically a few minutes), stop and mark failed. Exhausted messages go to a dead-letter queue for inspection.

**Feedback loops.** Providers report delivery, bounces and complaints asynchronously via webhooks. Process them to update status, suppress addresses that hard-bounce or mark mail as spam (repeated sends to them damage sender reputation and deliverability for everyone), and remove dead device tokens.

## Deep dive 3: preferences, caps and aggregation

The processing worker decides, per notification and channel: send, drop or delay.

```python
from datetime import datetime, timedelta, timezone

sent_keys = set()                      # demo assumes each send decision succeeds
recent_marketing = {}                  # user_id -> list of send times

def decide(n, prefs, now_utc):
    """Return ('send' | 'drop' | 'delay', reason) for one notification."""
    key = (n["event_id"], n["user_id"], n["channel"])
    if key in sent_keys:
        return "drop", "duplicate event"
    if n["channel"] in prefs["opted_out_channels"]:
        return "drop", f"user opted out of {n['channel']}"
    if n["priority"] == "critical":            # OTPs, security alerts skip the rest
        sent_keys.add(key)
        return "send", "critical bypasses quiet hours and caps"
    local = now_utc + timedelta(hours=prefs["utc_offset_hours"])
    if local.hour >= 22 or local.hour < 8:
        return "delay", "quiet hours, retry at 08:00 local"
    if n["priority"] == "marketing":
        day_ago = now_utc - timedelta(days=1)
        recent = [t for t in recent_marketing.get(n["user_id"], []) if t > day_ago]
        if len(recent) >= 2:
            return "drop", "marketing cap of 2 per day reached"
        recent_marketing[n["user_id"]] = recent + [now_utc]
    sent_keys.add(key)
    return "send", "ok"

prefs = {"opted_out_channels": {"sms"}, "utc_offset_hours": -5}   # user in UTC-5
now = datetime(2026, 12, 13, 16, 0, tzinfo=timezone.utc)          # 11:00 local
tests = [
    {"event_id": "e1", "user_id": 7, "channel": "push", "priority": "marketing"},
    {"event_id": "e1", "user_id": 7, "channel": "push", "priority": "marketing"},
    {"event_id": "e2", "user_id": 7, "channel": "push", "priority": "marketing"},
    {"event_id": "e3", "user_id": 7, "channel": "push", "priority": "marketing"},
    {"event_id": "e4", "user_id": 7, "channel": "sms", "priority": "transactional"},
]
for n in tests:
    print(n["event_id"], n["channel"], decide(n, prefs, now))
late = datetime(2026, 12, 14, 4, 0, tzinfo=timezone.utc)          # 23:00 local
print("e5 push", decide({"event_id": "e5", "user_id": 7, "channel": "push",
                          "priority": "transactional"}, prefs, late))
print("e6 push", decide({"event_id": "e6", "user_id": 7, "channel": "push",
                          "priority": "critical"}, prefs, late))
```

Output:

```text
e1 push ('send', 'ok')
e1 push ('drop', 'duplicate event')
e2 push ('send', 'ok')
e3 push ('drop', 'marketing cap of 2 per day reached')
e4 sms ('drop', 'user opted out of sms')
e5 push ('delay', 'quiet hours, retry at 08:00 local')
e6 push ('send', 'critical bypasses quiet hours and caps')
```

A production version stores time zones by name to handle daylight saving time, updates caps atomically and treats opt-outs carefully: a user who opted out of SMS marketing may still need SMS for OTPs they explicitly requested, so opt-outs are per category and channel, not per channel alone.

**Aggregation.** Likes from ten distinct people in a minute should become "Alex and 9 others liked your photo". Hold social notifications in a short window (say 30 to 60 seconds) keyed by (user, category, object), then send one aggregated message. This trades a little latency for far less noise.

## Scaling to 10x and 100x

**10x (10 billion per day, about 116,000 per second average, bursts of several hundred thousand).** Kafka partitions and worker pools scale horizontally; the constraints become provider throughput and cost. Negotiate higher limits, add providers per region, and make campaign pacing mandatory. The baseline logical log grows to 3 TB per day (5.25 TB/day for the separate per-target estimate), so keep only recent detail hot and roll older data into aggregates and cold storage.

**100x.** Regionalize: process and send from the region nearest the user and provider endpoints, with preferences replicated. Push to devices directly over the app's own persistent connections when the app is open (in-app delivery), reserving platform push for backgrounded apps, which cuts provider load.

## Failure modes

| Failure | Impact | Mitigation |
| --- | --- | --- |
| Push or email provider outage | Channel backs up | Circuit breaker, queue buffering, failover to secondary provider, expire stale messages |
| Campaign floods pipeline | Risk of delaying OTPs | Separate priority topics and reserved consumers; campaign pacing |
| Redis dedupe store lost | Duplicate sends after reprocessing | Persisted delivery state as second check; accept rare duplicates for non-critical |
| Worker bug sends wrong template | Mass incorrect messages | Template versioning, staged rollout, kill switch per campaign and category |
| Retry storm against a struggling provider | Provider blocks us | Retry budgets, backoff with jitter, honor `Retry-After` |

## Trade-offs

| Decision | Chosen | Alternative | Why |
| --- | --- | --- | --- |
| API semantics | Async 202 + status endpoint | Synchronous send | Providers are slow and flaky; callers should not wait |
| Guarantee | At-least-once with dedupe | At-most-once | Losing OTPs is worse than rare duplicates |
| Isolation | Topics per priority, queues per channel | One shared queue | Marketing bursts and provider issues stay contained |
| Ambiguous timeouts | Retry only critical categories | Always retry | Balances loss against duplicate cost (SMS is paid and intrusive) |
| Social notifications | Aggregate in short windows | Send each event | Less noise, fewer sends, small latency cost |

## What interviewers look for

| Level | Expected |
| --- | --- |
| Mid-level | Async queue between API and senders, per-channel workers, preferences, retries with backoff, a status table |
| Senior | Priority isolation, idempotency keys and dedupe, provider rate limits and breakers, classification of retryable errors, campaign pacing, token cleanup from feedback |
| Staff | Delivery semantics under ambiguous timeouts per category, multi-provider routing on cost and health, sender reputation and compliance (unsubscribe, consent), kill switches, cost modeling (SMS spend), regionalization |

## Common mistakes

- **Calling providers synchronously in the API.** Caller latency then depends on the slowest provider, and an outage cascades into every service that sends notifications.
- **One queue for everything.** A marketing blast delays password-reset codes. Isolate by priority.
- **Retrying everything.** Retrying invalid numbers or hard bounces wastes money and harms deliverability. Classify errors.
- **No deduplication.** At-least-once pipelines reprocess on crashes; without dedupe, users get two or three copies.
- **Ignoring user time and attention.** No quiet hours, caps or aggregation means users disable notifications entirely, which defeats the system's purpose.

## Go deeper

**Exactly-once is not available end to end.** The provider and the user's device are outside your transaction. The best you can do is at-least-once with idempotent stages, provider-side idempotency keys where available, and category-specific policies for ambiguous outcomes. State this plainly.

**Measuring effectiveness.** Opens and clicks feed back into frequency caps and ranking of which notifications to send at all. Mature platforms let a model decide whether a non-critical notification is worth sending, optimizing long-term engagement rather than immediate clicks, because over-notifying leads to opt-outs and uninstalls.

**Compliance.** Email requires unsubscribe handling and honoring opt-outs promptly; SMS has consent and sender-registration rules that vary by country; marketing messages may need quiet hours by law in some places. These requirements shape the preference model and audit logs, so mention them as constraints rather than details.

**In-app inbox consistency.** If the product has an in-app notification center, the same notification must appear there and in push, with read state synchronized: reading it in the app should clear the push badge. That is a small chat-like sync problem; see [Chat System Design](/system-design/real-world-systems/chat-system).

## Interview questions

**Q: Why put a queue between the API and the providers?**
To decouple callers from slow, rate-limited, sometimes-down providers, absorb bursts like campaigns, and allow retries without blocking anyone.

**Q: How do you make sure an OTP is never stuck behind a marketing blast?**
Separate topics and worker pools per priority, with reserved capacity for critical traffic and per-channel queues.

**Q: How do you avoid sending duplicates?**
Idempotency keys at the API, durable per-target delivery state, idempotent pipeline stages and provider idempotency keys when available.

**Q: The SMS provider timed out. Retry?**
For OTPs and security alerts, yes: a duplicate is better than none. For marketing, usually no. If the provider supports an idempotency key, reuse it on any retries before expiry.

**Q: How do you handle a 50-million-user campaign?**
Expand the segment in batches, pace sends over the window and by time zone, use the marketing priority lane, and respect caps and preferences.

**Q: What do you do with provider feedback?**
Update delivery status, delete unregistered device tokens, and suppress hard-bounced or complaining addresses to protect deliverability.

## Practice

- Review the queueing foundation in [Message Queue](/system-design/core-components/message-queue).
- Apply backoff correctly with [Retries and Exponential Backoff](/system-design/system-reliability/retries-backoff).
- Practice this design in a [mock interview](/mock).

## Key takeaways

- The API accepts and queues; senders deliver asynchronously with retries.
- Isolate priorities and channels so bursts and outages stay contained.
- At-least-once plus dedupe is the practical guarantee; decide ambiguous timeouts per category.
- Respect users: preferences, quiet hours, caps and aggregation are core features.
- Treat providers as unreliable: rate limits, breakers, failover and feedback processing.
