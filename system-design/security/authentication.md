---
title: "Authentication"
description: "Verify who a user is: password hashing, sessions vs JWTs, secure cookies, refresh tokens, MFA and passkeys."
difficulty: beginner
---

Authentication (often shortened to AuthN) answers one question: who is making this request? Every system design that has users needs it, and interviewers use it to test practical security judgment: how passwords are stored, where tokens live, how sessions end and what happens when credentials leak.

## In plain English

At an airport, you hand the agent your passport. They compare the photo with your face and confirm you are the person named on it. You have been **authenticated**. That does not mean you can board any plane; checking your boarding pass for a specific flight is **authorization**, a separate step.

After the check, you do not show your passport at every shop in the terminal. Instead you carry the boarding pass that proves you already passed security. Websites work the same way: you prove your identity once with a password or passkey, and the server gives your browser a **session** (a cookie or token) to present on every later request.

## How it works

### Factors

| Factor | Examples | Weakness |
| --- | --- | --- |
| Something you know | Password, PIN | Phished, guessed, reused across sites |
| Something you have | Phone authenticator app, security key, passkey on a device | Lost or stolen device |
| Something you are | Fingerprint, face | Usually unlocks a local key rather than being sent to the server |

**Multi-factor authentication (MFA)** combines two or more different factors. Their strength varies:

- **SMS codes:** better than nothing, but vulnerable to SIM-swap attacks and phishing.
- **TOTP apps:** time-based one-time passwords (RFC 6238), typically a 6-digit code that changes every 30 seconds, derived from a shared secret and the current time. Still phishable: a fake site can relay the code in real time.
- **WebAuthn security keys and passkeys:** the device signs a challenge with a private key bound to the website's origin. A phishing site on a different domain cannot obtain a valid signature, so these are phishing-resistant.

### Storing passwords

Never store passwords, and never store them encrypted (anyone with the key gets every password). Store a **slow, salted hash**:

- A **hash** is a one-way function: easy to compute from the password, infeasible to reverse.
- A **salt** is a random value, unique per user, mixed into the hash and stored next to it. Identical passwords get different hashes, and precomputed tables (rainbow tables) become useless.
- **Slow** matters. General-purpose hashes like SHA-256 are designed to be fast, so attackers with GPUs can try billions of guesses per second. Password hashing functions (Argon2id, scrypt, bcrypt, or PBKDF2 with a high iteration count) are deliberately expensive, and Argon2id and scrypt are also memory-hard, which blunts GPU and custom-hardware attacks.

### Keeping the user logged in

After login, the server must recognize later requests. Two main approaches:

| | Server-side session | Self-contained token (JWT) |
| --- | --- | --- |
| What the client holds | Random opaque session ID in a cookie | Signed token containing claims (user ID, expiry) |
| What the server checks | Looks up the ID in a session store (Redis, DB) | Verifies the signature and claims; no lookup needed |
| Logout and revocation | Delete the session: instant | Hard: the token stays valid until it expires |
| Scaling | Needs a shared, fast session store | Any service with the verification key can check it |

A signed **JWT** (JSON Web Token) in compact JWS form has three base64url-encoded parts: `header.payload.signature`. The payload is **encoded, not encrypted**: anyone holding the token can read it. Never put secrets in it. The signature only proves it was issued by someone with the signing key and has not been altered.

A common hybrid: a short-lived **access token** (5 to 15 minutes) used on every request, plus a long-lived **refresh token** stored server-side or tracked so it can be revoked. When the access token expires, the client uses the refresh token to get a new one. Revocation then takes effect within one access-token lifetime.

> [!WARNING]
> Anyone holding a signed-only JWT can base64url-decode its payload. Keep secrets and sensitive personal data out of it. JWTs can also be encrypted (JWE).

### Where the browser keeps it

For browser apps, an `HttpOnly`, `Secure`, `SameSite` cookie is usually the safest home:

- `HttpOnly`: JavaScript cannot read it, so an XSS bug (cross-site scripting: attacker-injected script running on your page) cannot steal it.
- `Secure`: only sent over HTTPS.
- `SameSite=Lax` or `Strict`: the browser does not attach it to most cross-site requests, which blocks most CSRF (cross-site request forgery: another site making your browser send an authenticated request).

Storing tokens in `localStorage` exposes them to any XSS. Note that `HttpOnly` stops theft, not misuse: injected script can still make requests from the page while it runs, so preventing XSS remains essential.

## Worked example

A user logs in to a web app. Follow the request and the numbers.

| Step | What happens | Detail |
| --- | --- | --- |
| 1 | Browser sends `POST /login` over HTTPS with email and password | TLS protects it in transit |
| 2 | Server applies rate limits on this account and IP | For example, 5 failures per 15 minutes per account |
| 3 | Server loads the user row: salt, cost parameters, hash | |
| 4 | Server hashes the submitted password with the same salt and parameters | Tuned to take roughly 50 to 250 ms |
| 5 | Constant-time comparison of the hashes | Avoids leaking timing information |
| 6 | Hashes match; server checks MFA requirement and verifies TOTP | Code valid for the current 30-second step, plus or minus one step for clock drift |
| 7 | Server creates a session: random 128-bit ID stored in Redis with user ID and 30-day expiry | |
| 8 | Response sets `Set-Cookie: sid=...; HttpOnly; Secure; SameSite=Lax; Path=/` | |
| 9 | Later requests carry the cookie; server looks up `sid` in Redis (sub-millisecond) | |

Why is step 4 deliberately slow? Suppose the database leaks and an attacker tries the 100 million most common passwords against one user:

```text
fast hash, GPU at an assumed 10 billion guesses/s:
    10^8 / 10^10 = 0.01 s per user
slow hash, assumed 10 guesses/s per core, attacker has 1,000 cores:
    10^8 / (10 x 1,000) = 10,000 s, about 2.8 h per user
```

Because every user has a different salt, that work repeats per user. Across 1 million users:

```text
fast hash: 0.01 s x 1,000,000 users = 10,000 s, about 2.8 hours in total
slow hash: 10,000 s x 1,000,000 users = 10 billion seconds, about 317 years
           on the same 1,000 cores
```

A slow hash raises the cost of each guess. Common passwords can still fall on the first few guesses, which is why MFA and breached-password checks matter.

## Design: hashing passwords in code

This runnable example uses scrypt from Python's standard library. Prefer Argon2id for new systems, with scrypt as a fallback. Reserve bcrypt for legacy systems, use cost 10 or higher and handle its typical 72-byte input limit without silent truncation. Benchmark costs under concurrent load.

```python
import hashlib
import hmac
import os

# Main scrypt working array per lane: 128 * r * n bytes = 16 MiB here
N, R, P = 2**14, 8, 5

def hash_password(password: str) -> str:
    salt = os.urandom(16)                       # unique per password
    digest = hashlib.scrypt(password.encode(), salt=salt,
                            n=N, r=R, p=P, dklen=32)
    return f"scrypt${N}${R}${P}${salt.hex()}${digest.hex()}"

def verify_password(password: str, stored: str) -> bool:
    _, n, r, p, salt_hex, digest_hex = stored.split("$")
    candidate = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex),
                               n=int(n), r=int(r), p=int(p), dklen=32)
    return hmac.compare_digest(candidate, bytes.fromhex(digest_hex))

a = hash_password("correct horse battery staple")
b = hash_password("correct horse battery staple")
print(a == b)                                            # different salts
print(verify_password("correct horse battery staple", a))
print(verify_password("Correct horse battery staple", a))
```

Output:

```text
False
True
False
```

Storing the parameters inside the hash string matters: when you raise the cost later, old hashes still verify with their old parameters, and you can rehash with the new cost the next time each user logs in successfully. `hmac.compare_digest` compares in constant time so response timing does not reveal how many bytes matched.

## Trade-offs

| Decision | Option A | Option B |
| --- | --- | --- |
| Session model | Server-side sessions: instant revocation, needs a session store | JWTs: no lookup, hard to revoke before expiry |
| Access token lifetime | Short (minutes): leaks expire fast, more refreshes | Long (hours): fewer refreshes, stolen tokens stay useful |
| Browser storage | `HttpOnly` cookie: XSS cannot read it, needs CSRF defenses | `localStorage`: simple for SPAs, readable by any XSS |
| MFA method | TOTP or SMS: familiar, phishable | Passkeys or security keys: phishing-resistant, newer UX |
| Hash cost | Higher: stronger against cracking | More CPU per login; can become a denial-of-service vector |

## Common mistakes

- **Fast or unsalted hashes.** MD5 or SHA-256 of the password, even salted, is cracked quickly on GPUs. Prefer Argon2id or scrypt. Use appropriately tuned PBKDF2 where required.
- **Treating JWT payloads as secret.** They are only base64url-encoded. Anyone can decode them. Put only non-sensitive claims inside.
- **Not validating JWTs fully.** Verify the signature with an allow-listed algorithm (never accept `alg: none`, never let the token choose), use trusted keys for the expected issuer, check `exp`, `iss`, `aud` and any `nbf`, and enforce the expected token type. A token issued for another service should be rejected.
- **Account enumeration.** "No account with that email" versus "wrong password" tells attackers which emails exist. Return the same message and similar timing for both.
- **No brute-force protection.** Without per-account and per-IP rate limits, credential stuffing (trying leaked username-password pairs from other sites) succeeds at scale. Add limits, breached-password checks and MFA.
- **Sessions that never end.** No idle timeout, no absolute expiry and no "log out everywhere" means a stolen cookie works forever. Rotate the session ID at login and privilege changes.

## Go deeper

**Refresh token rotation and reuse detection.** Each time a refresh token is used, issue a new one and invalidate the old. If an old refresh token is ever presented again, treat it as potential theft (a racing client or lost response can also cause reuse). Revoke the whole token family and force re-login. This limits the damage of a stolen refresh token.

**Revoking JWTs.** Options include short lifetimes, a denylist of revoked token IDs (`jti`) checked on each request (which reintroduces a lookup, though a small one), or a per-user "tokens issued before time T are invalid" timestamp. Pick based on how fast revocation must take effect.

**Key rotation.** Sign tokens with keys identified by a `kid` header and publish current public keys (for example at a JWKS endpoint). Rotate by adding a new key, signing with it, and removing the old key after all tokens it signed have expired.

**Asymmetric versus symmetric signing.** HS256 uses one shared secret for signing and verifying, so every verifier can also mint tokens. RS256 or ES256 use a private key to sign and a public key to verify, so many services can verify without being able to forge. For multi-service systems, asymmetric signing is usually the better fit.

**Passkeys change the threat model.** With WebAuthn, the server stores only a public key per credential, so a database breach reveals nothing reusable, and the origin binding defeats phishing. The hard parts move to account recovery: if a user loses all devices, recovery flows become the weakest link and the most attacked path.

**Session fixation.** If the server keeps the same session ID before and after login, an attacker who planted a known ID in the victim's browser inherits the logged-in session. Always issue a new session ID on login.

## Interview questions

**Q: What is the difference between authentication and authorization?**
Authentication verifies identity ("who are you?"). Authorization decides what that identity may do ("are you allowed?"). Authentication happens first.

**Q: How should passwords be stored?**
As slow, salted hashes using Argon2id or scrypt, with parameters stored alongside so they can be upgraded. Never plaintext, never reversible encryption.

**Q: Sessions or JWTs?**
Server-side sessions for most web apps: simple and instantly revocable. JWTs where many services must verify identity without a shared store, with short lifetimes and refresh tokens to bound revocation delay.

**Q: Where should a browser app store its token?**
An `HttpOnly`, `Secure`, `SameSite` cookie, so script cannot read it and cross-site sends are restricted. `Lax` still allows top-level safe navigations. Keep GET read-only and protect state-changing requests against CSRF.

**Q: Why are passkeys phishing-resistant but TOTP codes are not?**
A TOTP code is a value the user can type into any site, including a fake one that relays it. A passkey signature is bound to the real site's origin by the browser, so a look-alike domain cannot get a usable signature.

**Q: A JWT signing key leaked. What do you do?**
Rotate immediately: publish a new key, stop accepting tokens signed with the old `kid`, force refresh or re-login, and investigate what was minted with it.

## Practice

- Continue with [Authorization](/system-design/security/authorization).
- See delegated login in [OAuth 2.0 and OpenID Connect](/system-design/security/oauth).
- Review transport security in [HTTP vs HTTPS](/system-design/networking/http-vs-https).

## Key takeaways

- Authentication proves identity; authorization is a separate decision.
- Store passwords with slow, salted, parameterized hashes.
- Signed-only JWTs are readable and hard to revoke; keep them short-lived.
- Prefer `HttpOnly`, `Secure`, `SameSite` cookies in browsers.
- Phishing-resistant MFA (passkeys, security keys) beats SMS and TOTP.
