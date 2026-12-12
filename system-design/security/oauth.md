---
title: "OAuth 2.0 & OpenID Connect"
description: "Delegated access without sharing passwords: authorization code + PKCE step by step, tokens, scopes, and how OIDC adds login."
difficulty: intermediate
---

OAuth 2.0 lets a user grant an application limited access to their data on another service without giving that application their password. OpenID Connect (OIDC) builds on OAuth to add login: "Sign in with Google" is OIDC. Interviewers ask about these because nearly every product integrates with them, and the details (which flow, where tokens live, what PKCE and `state` protect against) are where real security bugs hide.

## In plain English

Some cars come with a valet key. Your main key opens everything: doors, trunk, glovebox. The valet key only starts the car and opens the driver's door. You hand the valet key to the parking attendant, they do their job, and they never touch your main key. If you are unhappy, you can cancel the valet key without changing the locks.

OAuth gives apps valet keys. Your password is the main key, and it never leaves the service that owns your account. The app gets an **access token**: a key limited to certain permissions (**scopes**), valid for a limited time, and revocable.

OIDC adds a second thing: an **ID token**, which is like a signed note from the service saying "this is Alice, and she just proved it to me." The app uses that note to log Alice in.

## How it works

### The four roles

| Role | Who | Example |
| --- | --- | --- |
| Resource owner | The user who owns the data | Alice |
| Client | The application wanting access | A photo-printing website |
| Authorization server | Authenticates the user, asks consent, issues tokens | Google's or your company's identity provider |
| Resource server | The API holding the data, accepts access tokens | The photos API |

### Clients: confidential versus public

- A **confidential client** can keep a secret, such as a server-side web app holding a `client_secret`.
- A **public client** cannot: single-page apps and mobile apps ship their code to users, so any embedded secret is extractable.

### Grant types (flows)

| Flow | Use it for | Status |
| --- | --- | --- |
| Authorization code + PKCE | Any app acting on behalf of a user: web, SPA, mobile | The recommended default for all user-facing clients |
| Client credentials | Service-to-service, no user involved | Current |
| Device authorization | TVs and CLIs without a convenient browser: user enters a code on another device | Current |
| Refresh token | Getting a new access token without the user | Current |
| Implicit | Old SPAs: token returned directly in the URL | Deprecated by current security best practice |
| Resource owner password | App collects the user's password itself | Prohibited by RFC 9700 |

### Authorization code with PKCE, step by step

**PKCE** (Proof Key for Code Exchange, pronounced "pixy") stops an attacker who intercepts the authorization code from redeeming it. The client creates a random secret, the **code verifier**, and sends only its SHA-256 hash, the **code challenge**, in the first step. To redeem the code, it must present the original verifier, which the interceptor never saw.

```text
 Browser/App          Client backend      Authorization server    API
     |  1. click "Connect"  |                     |                 |
     |--------------------->|                     |                 |
     |                      | make verifier V,    |                 |
     |                      | challenge C=S256(V),|                 |
     |                      | random state S      |                 |
     |  2. /authorize?response_type=code&client_id=...&             |
     |     redirect_uri=...&scope=...&state=S&code_challenge=C&     |
     |     code_challenge_method=S256                               |
     |------------------------------------------->|                 |
     |  3. user logs in at the AS and consents    |                 |
     |  4. redirect to redirect_uri?code=K&state=S|                 |
     |<-------------------------------------------|                 |
     |--------------------->| 5. check state == S |                 |
     |                      | 6. POST /token                        |
     |                      |    grant_type=authorization_code      |
     |                      |    code=K, code_verifier=V,           |
     |                      |    redirect_uri, client auth          |
     |                      |-------------------->| check S256(V)==C|
     |                      | 7. access_token, optional refresh_token|
     |                      |    (id_token if OIDC)                 |
     |                      |<--------------------|                 |
     |                      | 8. GET /photos  Authorization: Bearer |
     |                      |------------------------------------->|
```

What each piece defends against:

- **`state`:** a random value bound to the user's session. If the callback's `state` does not match, the client rejects it. This stops login CSRF, where an attacker tricks the victim's browser into completing a flow with the *attacker's* code, silently linking the victim's session to the attacker's account. (Current guidance also allows PKCE to provide this protection when the authorization server enforces it, but `state` remains common and harmless.)
- **PKCE:** stops a stolen authorization code from being redeemed, for example a code captured by a malicious app registered for the same custom URL scheme on a phone.
- **Exact `redirect_uri` matching:** the authorization server only sends codes to pre-registered URIs, compared exactly except for the port on native-app loopback redirects. Loose matching (prefixes, wildcards) has enabled code theft via open redirects.
- **Short-lived, single-use codes:** codes typically expire within a minute or so and can be redeemed once.
- **Back-channel token exchange:** step 6 is a direct server-to-server HTTPS call, so tokens never appear in browser history or URLs.

> [!TIP]
> A one-sentence summary that lands well in interviews: "`state` protects the callback, PKCE protects the code, exact redirect URIs protect where the code goes."

### OIDC on top

Add the `openid` scope and the token response includes an **ID token**: a signed JWT with claims such as `iss` (issuer), `sub` (stable user ID at that issuer), `aud` (your client ID), `exp`, and, if requested, a `nonce`. Generate a fresh nonce for each login, bind it to the session and reject a missing or mismatched echo to prevent replay. The client validates the signature and those claims, then logs the user in keyed on `iss` + `sub`.

| | ID token | Access token |
| --- | --- | --- |
| Audience | The client application | The resource server (API) |
| Purpose | Tells the client who logged in | Authorizes calls to an API |
| Format | Always a JWT | Opaque string or JWT, up to the authorization server |
| Send it to APIs? | No | Yes, as `Authorization: Bearer ...` |

## Worked example

Alice connects a photo-printing site (`printer.example`) to her photo library (`photos.example`), whose identity provider is `id.example`.

| Step | Request | Key values |
| --- | --- | --- |
| 1 | Printer generates verifier V (43 random URL-safe characters), challenge C = base64url(SHA-256(V)), state S | Stored in Alice's server-side session |
| 2 | Browser redirected to `https://id.example/authorize?...&scope=photos.read&code_challenge=C&code_challenge_method=S256&state=S` | Scope requests read-only access |
| 3 | Alice signs in at `id.example` (password plus passkey); sees "Printer wants to view your photos" and approves | Printer never sees her credentials |
| 4 | Redirect to `https://printer.example/callback?code=K&state=S` | Code K valid about 60 s, single use |
| 5 | Printer compares returned state to session: match | |
| 6 | Printer backend `POST /token` with K, V, redirect_uri and its client credentials | |
| 7 | `id.example` computes base64url(SHA-256(V)), compares with stored C: match. Returns access token (expires in 3,600 s), refresh token | |
| 8 | Printer calls `GET https://photos.example/v1/photos` with the bearer token | For this JWT, API validates signature with trusted keys, `iss`, `aud`, `exp`, and scope `photos.read` |
| 9 | 60 minutes later, the access token expires; printer uses the refresh token to get a new one | Alice is not involved |
| 10 | Alice revokes the app in her account settings | Refresh token stops working; current access token works until it expires unless the API checks revocation |

Step 10 is worth saying aloud in an interview: self-contained JWT access tokens remain valid until expiry, which is why access tokens are kept short-lived.

### Computing the PKCE challenge

```python
import base64
import hashlib
import secrets

def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()

def new_code_verifier() -> str:
    return b64url(secrets.token_bytes(32))      # 43 characters

def code_challenge(verifier: str) -> str:
    return b64url(hashlib.sha256(verifier.encode("ascii")).digest())

# The example values from RFC 7636, Appendix B:
verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
print(code_challenge(verifier))
print(len(new_code_verifier()))
```

Output:

```text
E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
43
```

32 random bytes encode to 43 base64url characters with padding stripped (32 x 8 = 256 bits, divided by 6 bits per character, rounded up), which sits within PKCE's required verifier length of 43 to 128 characters.

## Design: architecture choices

**Single-page apps: backend-for-frontend.** A pure SPA can run the code + PKCE flow itself, but then tokens live in JavaScript-accessible memory or storage, exposed to any XSS. A common hardened pattern is a small backend that acts as a confidential client, keeps tokens server-side and gives the browser only a `Secure`, `HttpOnly`, `SameSite` session cookie with CSRF defenses.

**APIs validating tokens.** JWT access tokens can be validated locally using the authorization server's published public keys (fast, but revocation waits for expiry). Opaque tokens are checked with the authorization server's introspection endpoint (a network call per request unless cached, which can delay revocation).

**Service-to-service.** Use client credentials with narrow scopes, or workload identity via mutual TLS, so each service has its own identity rather than sharing a user's token everywhere.

## Trade-offs

| Decision | Option A | Option B |
| --- | --- | --- |
| Access token format | JWT: local validation, no lookup | Opaque + introspection: can check revocation, a network call |
| Access token lifetime | Short (minutes): limits theft, more refreshes | Long (hours): fewer refreshes, longer exposure |
| SPA token handling | In-browser tokens: simple, XSS-exposed | Backend-for-frontend: safer, one more component |
| Scopes | Fine-grained: least privilege | Coarse: simpler consent screens, broader blast radius |
| Build vs buy identity provider | Managed IdP: proven, fast to integrate | Self-hosted: control, but security is your problem |

## Common mistakes

- **Using OAuth access tokens as proof of login.** Possessing an access token says some app was authorized, not that this user just authenticated to you. A token issued to another client could be replayed. Use OIDC ID tokens and validate `aud`.
- **Sending ID tokens to APIs.** ID tokens are for the client. APIs should accept access tokens whose audience is that API.
- **Skipping `state` or PKCE.** Missing `state` and PKCE enables login CSRF and code injection. Use PKCE for every client, including confidential ones, as current best practice recommends.
- **Loose redirect URI matching.** Wildcards or prefix matches let attackers route codes to pages they control. Register exact URIs.
- **Using the implicit flow or password grant.** RFC 9700 advises against implicit access-token issuance and prohibits the password grant. Use authorization code with PKCE.
- **Requesting broad scopes "just in case".** Users see scary consent screens and a token leak exposes more. Request the minimum and use incremental authorization when you need more.

## Go deeper

**OAuth security best current practice.** RFC 9700 requires PKCE for public clients using the code flow and recommends it for confidential clients. Public clients' refresh tokens must be sender-constrained or rotated. With rotation, invalidate the previous token on each exchange and revoke the active family on detected reuse.

**Sender-constrained tokens.** Bearer tokens work for whoever holds them. **DPoP** (Demonstrating Proof of Possession) and **mutual-TLS-bound tokens** tie a token to a key held by the client, so possession of the token alone is insufficient. They are increasingly required in high-security contexts such as open banking.

**Token exchange and delegation chains.** When an API must call another API on the user's behalf, forwarding the original token risks disclosure and fails if the downstream API is outside its audience. Token exchange issues a new token for the downstream audience with narrowed scopes, preserving who the user is and which service is acting.

**Federation operations.** OIDC providers publish a discovery document (at `/.well-known/openid-configuration`) and a set of signing keys. Clients should cache keys, refresh them when they see an unknown key ID, and tolerate key rotation. Clock skew between servers affects `exp` and `iat` checks; allow a small leeway.

**Account linking risks.** Logging users in by email address from an external provider is dangerous if that provider does not verify emails or if users can change them; an attacker could take over an existing account. Key accounts on `iss` + `sub`, and require proof of control of both accounts before linking.

## Interview questions

**Q: What problem does OAuth solve?**
Delegated, scoped, revocable access to a user's resources without sharing their password with the third-party app.

**Q: What is the difference between OAuth and OIDC?**
OAuth is an authorization framework issuing access tokens for APIs. OIDC is an identity layer on top, adding the ID token and standard user claims so clients can log users in.

**Q: Walk through authorization code with PKCE.**
Client creates a verifier and its S256 challenge plus a `state`; redirects the user to authorize; the authorization server authenticates and asks consent; redirects back with a code; the client checks `state`, then exchanges the code plus verifier at the token endpoint; the server checks the hash and issues tokens.

**Q: What does PKCE protect against, and why isn't the client secret enough?**
Interception of the authorization code. Public clients cannot keep a secret, so PKCE provides a per-request secret that the interceptor never sees. It is now recommended for confidential clients too.

**Q: What does the `state` parameter prevent?**
CSRF on the callback, where an attacker makes the victim's browser complete a flow with the attacker's code, logging the victim into the attacker's account or linking it.

**Q: How would service A call service B with no user involved?**
Client credentials grant: A authenticates to the authorization server with its own credentials and gets a token scoped for B.

**Q: How do you revoke access when tokens are self-contained JWTs?**
Keep access tokens short-lived and revoke the refresh token, or use opaque tokens with introspection for APIs that need immediate revocation.

## Practice

- Review identity basics in [Authentication](/system-design/security/authentication).
- See how scopes become decisions in [Authorization](/system-design/security/authorization).
- Explain the PKCE flow out loud in a [mock interview](/mock).

## Key takeaways

- OAuth delegates scoped, revocable API access; OIDC adds login via the ID token.
- Use authorization code with PKCE for every user-facing client; avoid implicit and never use the password grant.
- `state` stops callback CSRF, PKCE blocks redemption of an intercepted code alone, exact redirect URIs limit code leakage.
- ID tokens are for the client; access tokens are for APIs.
- Short access tokens plus revocable refresh tokens bound the damage of theft.
