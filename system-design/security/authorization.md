---
title: "Authorization"
description: "Decide what an authenticated user may do: RBAC, ABAC, ReBAC, object-level checks, least privilege and where to enforce."
difficulty: intermediate
---

Authorization (AuthZ) decides whether an already-identified caller may perform a specific action on a specific resource. Broken authorization is one of the most common and damaging classes of real vulnerabilities, so interviewers look for designs where every request is checked, at the right layer, against rules that scale beyond a hard-coded `if user.is_admin`.

## In plain English

In a hospital, everyone wears an ID badge, which proves who they are (that was authentication). But a badge that says "Doctor" opens the surgery ward, not the payroll office. And even a doctor can only read the charts of their own patients, not every patient in the building.

So authorization has layers: what your **role** allows (doctors enter wards), what your **relationship** to a specific thing allows (this is your patient), and what the **circumstances** allow (it is during your shift, you are on the hospital network). A good system checks all of them, every time someone opens a door.

## How it works

### Vocabulary

- **Subject:** who is asking (a user, a service).
- **Action:** what they want to do (`read`, `edit`, `delete`).
- **Resource:** what they want to do it to (document `d1`).
- **Policy:** the rules that map subject, action, resource and context to allow or deny.

### Models

| Model | Rule looks like | Strengths | Weaknesses |
| --- | --- | --- | --- |
| ACL (access control list) | "Document d1: alice can read, bob can edit" | Simple, per-object precision | Hard to manage at scale; "who can access what" is scattered |
| RBAC (role-based) | "Editors can edit documents" | Easy to reason about and audit | Role explosion when rules depend on context ("editor of project X in region Y") |
| ABAC (attribute-based) | "Allow if user.department == doc.department and time is in business hours" | Very expressive, handles context | Harder to audit and test; policies get complex |
| ReBAC (relationship-based) | "Can view if user is a member of a group that is viewer of the parent folder" | Natural for sharing and hierarchies (Google Docs-style) | Requires a graph of relationships and fast traversal |

Real systems mix them: roles for coarse permissions, relationships for ownership and sharing, attributes for context such as tenant, document state or IP range.

### Principles

- **Default deny.** If no rule explicitly allows the action, deny it.
- **Least privilege.** Give each user and service the minimum permissions needed, for the minimum time.
- **Check every request, server side.** Hiding a button in the UI is not authorization.
- **Check the object, not just the endpoint.** "Can this user call `GET /invoices/{id}`?" is not enough. You must check "can this user read *invoice 1234*?"

Missing that last check is a common failure. It is called **IDOR** (insecure direct object reference) or **BOLA** (broken object level authorization), and it ranked first in the 2023 OWASP API Security Top 10: the attacker changes `/invoices/1234` to `/invoices/1235` and reads another customer's invoice.

> [!WARNING]
> Every endpoint that takes an ID in the path or body needs an object-level check. "The user is logged in" is authentication, not authorization.

### Where to enforce

```text
 request
    |
 API gateway  ----- coarse checks: authenticated? scope allows
    |               this route? (e.g. only admins on /admin/*)
    v
 service ---------- fine-grained checks: may THIS user act on
    |               THIS object, given its owner, tenant, state?
    v
 database --------- defense in depth: tenant filters,
                    row-level security, least-privilege DB users
```

Architecturally, the code that intercepts the request and enforces the result is the **policy enforcement point** (PEP); the component that evaluates the policy is the **policy decision point** (PDP). The PDP can be a library in the service or a separate policy service. Externalizing policy (for example with a policy engine or a relationship-based authorization service) centralizes rules and auditing, at the cost of a network call or a synchronization mechanism.

## Worked example

A multi-tenant document app. Policies:

1. A user may never touch another tenant's documents.
2. Roles grant permissions: viewer reads; editor reads and edits; admin also deletes.
3. Within a tenant, ownership grants read and edit permissions subject to the lock rule.
4. Locked documents cannot be edited by anyone.

Trace five requests through those rules:

| Request | Tenant match | Role grants? | Owner? | Locked? | Result |
| --- | --- | --- | --- | --- | --- |
| alice (viewer, acme) edits d1 (acme, owner alice) | yes | no | yes | no | ALLOW |
| alice edits d2 (acme, owner carol, locked) | yes | no | no | | DENY: no role grants edit |
| bob (editor, acme) edits d2 | yes | yes | | yes | DENY: locked |
| bob deletes d1 | yes | no | no (ownership alone cannot grant delete) | | DENY: no role grants delete |
| eve (admin, globex) reads d1 | no | | | | DENY: different tenant |

Note that eve is an admin, but in a different tenant. Tenant isolation is checked first and no role overrides it.

Now consider cost. The app serves 20,000 requests per second, and each request checks one permission. If every check required a 2 ms call to a remote policy service, that is 20,000 x 0.002 s = 40 seconds of waiting per second, which means 40 requests are waiting on authorization on average, plus a new critical dependency. Options: evaluate policies in-process with a library and push policy updates to services; cache decisions for a few seconds; or batch checks for list pages.

## Design: a policy in code

```python
from dataclasses import dataclass

ROLE_PERMISSIONS = {
    "viewer": {"doc:read"},
    "editor": {"doc:read", "doc:edit"},
    "admin":  {"doc:read", "doc:edit", "doc:delete"},
}

@dataclass
class User:
    id: str
    tenant_id: str
    roles: set

@dataclass
class Document:
    id: str
    tenant_id: str
    owner_id: str
    locked: bool = False

def is_allowed(user, action, doc):
    # 1. Tenant isolation: never cross tenants, whatever the role.
    if user.tenant_id != doc.tenant_id:
        return False, "different tenant"
    # 2. RBAC: does any role grant this permission?
    granted = set().union(*(ROLE_PERMISSIONS.get(r, set()) for r in user.roles))
    if action not in granted:
        # 3. Relationship rule: owners get read and edit subject to the lock below.
        if not (doc.owner_id == user.id and action in {"doc:read", "doc:edit"}):
            return False, f"no role grants {action}"
    # 4. Attribute rule: locked documents cannot be edited by anyone.
    if action == "doc:edit" and doc.locked:
        return False, "document is locked"
    return True, "ok"          # default deny above; allow only if all pass

alice = User("alice", "acme", {"viewer"})
bob = User("bob", "acme", {"editor"})
eve = User("eve", "globex", {"admin"})
d1 = Document("d1", "acme", owner_id="alice")
d2 = Document("d2", "acme", owner_id="carol", locked=True)

checks = [(alice, "doc:edit", d1), (alice, "doc:edit", d2),
          (bob, "doc:edit", d2), (bob, "doc:delete", d1),
          (eve, "doc:read", d1)]
for user, action, doc in checks:
    ok, why = is_allowed(user, action, doc)
    print(f"{user.id:<5} {action:<10} {doc.id}: {'ALLOW' if ok else 'DENY '} ({why})")
```

Output:

```text
alice doc:edit   d1: ALLOW (ok)
alice doc:edit   d2: DENY  (no role grants doc:edit)
bob   doc:edit   d2: DENY  (document is locked)
bob   doc:delete d1: DENY  (no role grants doc:delete)
eve   doc:read   d1: DENY  (different tenant)
```

The function receives the loaded document, so the check is about this specific object, which is what prevents IDOR. For list endpoints, apply the same rules as query filters (`WHERE tenant_id = ? AND ...`) instead of loading everything and filtering in memory, which is both slow and easy to get wrong.

## Trade-offs

| Decision | Option A | Option B |
| --- | --- | --- |
| Model | RBAC: simple, auditable | ABAC/ReBAC: expressive, harder to reason about |
| Policy location | In-service code: fast, scattered | Central policy engine: consistent and auditable, extra dependency or sync |
| Permissions in tokens | Embed roles in JWT: no lookup | Read current roles from an authoritative store, adds latency |
| Caching decisions | Cache: fast, stale for cache TTL after revocation | No cache: freshness depends on the source, extra latency |
| Enforcement layer | Gateway only: one place, misses object checks | Gateway plus service plus DB: defense in depth, more work |

## Common mistakes

- **Checking only the endpoint.** Verifying "user is logged in" on `GET /orders/{id}` without checking the order belongs to them is IDOR. Always authorize the specific object.
- **Trusting client-supplied identity or roles.** A `role=admin` field in the request body or a `userId` parameter must never be the basis for decisions. Derive identity from the authenticated session.
- **Authorization only in the UI.** Hidden buttons do not stop `curl`. Enforce on the server.
- **Stale permissions in long-lived tokens.** If roles are baked into a 24-hour JWT, a demoted or fired employee keeps access for up to a day. Keep tokens short-lived or check critical permissions live.
- **Over-privileged service accounts.** A reporting service with database owner rights turns any bug in it into full compromise. Give each service its own credentials with minimal grants.
- **Role explosion.** Creating `editor_project_17_eu` roles for every combination signals that RBAC alone is the wrong model; add attributes or relationships.

## Go deeper

**The confused deputy.** A confused deputy is a program with legitimate authority that is tricked into using it on behalf of someone who lacks that authority. Example: a file-conversion service has read access to all customer buckets; an attacker submits a job pointing at another customer's file, and the service, acting with its own permissions, reads it. Fixes: have the service act with the *caller's* authority (use scoped, short-lived credentials for the downstream audience), and verify that the caller may access each referenced resource. An AWS role trust policy can require an external ID to prevent exactly this.

**Relationship-based authorization at scale.** Google's published Zanzibar paper describes storing authorization as relationship tuples (`doc:d1#viewer@group:eng#member`) and answering checks by graph traversal, with a consistency token so a check never uses data older than a known write. That last part solves the "new enemy" problem: if you remove someone's access and then add sensitive content, a stale check must not show them the new content. Several open-source systems follow this design.

**Row-level security.** Databases like PostgreSQL can enforce policies per row (`USING (tenant_id = current_setting('app.tenant')::uuid)`). It is a strong backstop for multi-tenant isolation, provided the application sets a trusted tenant context per transaction and runs as a non-owner role without superuser or `BYPASSRLS` privileges.

**Auditing and access reviews.** Mature systems log every authorization decision for sensitive resources (who, what, when, allowed or denied, which policy) and run periodic access reviews. "Why could this person see this?" must be answerable in an incident.

**Service-to-service authorization.** Inside a microservice system, authenticate services with mutual TLS or signed service tokens, then authorize by service identity ("only billing may call `POST /charges`"). Combine with end-user context propagation so downstream services can enforce user-level rules too.

## Interview questions

**Q: What is the difference between RBAC and ABAC?**
RBAC assigns permissions to roles and roles to users. ABAC evaluates rules over attributes of the user, resource and environment. RBAC is simpler to audit; ABAC handles contextual rules without exploding the number of roles.

**Q: What is IDOR and how do you prevent it?**
Insecure direct object reference: accessing another user's object by changing an identifier. Prevent it by authorizing every access against the specific object (owner, tenant, relationships), and by scoping queries to the caller.

**Q: Where should authorization happen in a microservice architecture?**
Coarse checks at the gateway, object-level checks in the service that owns the data, and defense-in-depth controls in the database. Never only at the edge.

**Q: Should you put roles in a JWT?**
Coarse, slowly changing roles are acceptable with short token lifetimes. For sensitive or fast-changing permissions, check live, because embedded claims stay valid until the token expires.

**Q: Explain the principle of least privilege.**
Grant each user and service only the permissions it needs, scoped as narrowly and for as short a time as practical, so a compromise or bug has limited impact.

**Q: What is the confused deputy problem?**
A privileged service is tricked into using its own authority on behalf of an unprivileged caller. Make the service act with the caller's authority and validate access to every referenced resource.

## Practice

- Start with identity in [Authentication](/system-design/security/authentication).
- See delegated, scoped access in [OAuth 2.0 and OpenID Connect](/system-design/security/oauth).
- Hunt for missing object-level checks on the [code review](/code-review) page.

## Key takeaways

- Authorize every request on the server, for the specific object, with default deny.
- Mix models: roles for coarse rights, relationships for ownership, attributes for context.
- Tenant isolation comes first and no role overrides it.
- Permissions embedded in tokens go stale; keep them short-lived or check live.
- Least privilege applies to services and databases, not just users.
