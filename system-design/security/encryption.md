---
title: "Encryption"
description: "Symmetric vs asymmetric crypto, hashing vs encryption, TLS, authenticated encryption and envelope encryption with a KMS."
difficulty: intermediate
---

Encryption turns readable data (plaintext) into unreadable data (ciphertext) that only holders of the right key can turn back. In system design interviews you are rarely asked to implement cryptography; you are asked to place it correctly: encryption in transit, at rest and end to end, how keys are managed and rotated, and why hashing, signing and encrypting are different tools.

## In plain English

**Symmetric encryption** is a diary with a lock and one key. The same key locks and unlocks it. It is fast and simple, but if you want a friend to read the diary, you somehow have to get a copy of the key to them without anyone else getting it.

**Asymmetric encryption** is a mailbox with a slot. Anyone can drop a letter in through the slot (that is the **public key**, which you can hand out freely). Only you have the key that opens the back of the box (the **private key**). Strangers can send you secrets without ever having met you.

The internet uses both: public-key cryptography helps both parties agree on a shared diary key, and then the fast diary lock is used for everything else.

## How it works

### Symmetric encryption

One secret key encrypts and decrypts. The standard is **AES** (Advanced Encryption Standard), usually with 128- or 256-bit keys; modern CPUs have dedicated AES instructions, making it extremely fast. **ChaCha20-Poly1305** is a common alternative that is fast in software on devices without AES hardware.

Use **authenticated encryption** (AEAD: authenticated encryption with associated data), such as AES-GCM or ChaCha20-Poly1305. It provides confidentiality and integrity together: decryption fails loudly if even one bit of ciphertext was altered. Older modes without authentication (like raw CBC) let attackers tamper with ciphertext in ways that have produced real exploits.

AES-GCM needs a **nonce** (number used once), 96 bits by convention, that must never repeat with the same key. Reusing a nonce in GCM breaks confidentiality for those messages and lets an attacker forge authentication tags.

> [!WARNING]
> Never reuse a nonce with the same AES-GCM key. It is one of the few mistakes that breaks both confidentiality and integrity at once.

### Asymmetric (public-key) cryptography

Each party has a key pair. Three distinct uses:

| Use | Who uses which key | Purpose |
| --- | --- | --- |
| Encryption | Sender uses recipient's public key | Recipient decrypts with the private key |
| Key agreement | Each peer combines its private key and the other's public key | Derive shared key material. Authenticate peers separately |
| Digital signature | Signer uses own private key; anyone verifies with public key | Proves who signed and that data was not altered |

Algorithms: **RSA**, and elliptic-curve schemes such as **ECDHE** (key agreement) and **ECDSA** or **Ed25519** (signatures). Elliptic curves achieve comparable security with much smaller keys: a 256-bit curve is roughly comparable to 3072-bit RSA. Public-key operations are orders of magnitude slower than AES, so they are used for small things: agreeing on keys and signing hashes, never bulk data.

### Hashing, MACs, encoding: not encryption

| Tool | Key? | Reversible? | Use |
| --- | --- | --- | --- |
| Encoding (base64, hex) | No | Yes, by anyone | Representing bytes as text; zero security |
| Hash (SHA-256) | No | No | Fingerprints, integrity checks against accidents, content addressing |
| Password hash (Argon2id, bcrypt) | No (salted) | No | Storing passwords; deliberately slow |
| MAC (HMAC-SHA256) | Shared secret | No | Proves a message came from a key holder and was not altered |
| Signature (Ed25519) | Private/public | No | Like a MAC, but anyone can verify and only one party can sign |
| Encryption (AES-GCM) | Yes | Yes, with key | Confidentiality |

### TLS: hybrid encryption in practice

HTTPS uses TLS. A typical certificate-based TLS 1.3 handshake using ECDHE looks like this.

```text
 Client                                         Server
   | ClientHello: supported ciphers, ECDHE key share  |
   |------------------------------------------------->|
   |  ServerHello: chosen cipher, ECDHE key share     |
   |  [encrypted from here] EncryptedExtensions       |
   |  Certificate (server's public key, signed by CA) |
   |  CertificateVerify (signature over handshake)    |
   |  Finished                                        |
   |<-------------------------------------------------|
   | Finished                                         |
   |------------------------------------------------->|
   | Application data protected with negotiated AEAD   |
```

The **ephemeral Diffie-Hellman** exchange creates fresh shared keys per connection. The client checks the certificate chain, validity, hostname and handshake signature to authenticate the server. Because the session keys are ephemeral, stealing the server's private key later does not decrypt recorded past traffic. That property is **forward secrecy**, which TLS 1.3 provides in this exchange. Pre-shared key (PSK) only mode lacks it, and 0-RTT early data lacks full forward secrecy and can be replayed.

### Where encryption is applied

- **In transit:** TLS between clients and servers, and increasingly between internal services (mutual TLS, where both sides present certificates).
- **At rest:** encrypting disks, database files, backups and object storage. Protects against stolen disks and misplaced backups, but not against an attacker who compromises the running application, because the application decrypts data to use it.
- **End to end:** only the communicating users hold keys; the service provider relays ciphertext it cannot read (as in secure messengers).
- **Application or field level:** the application encrypts specific sensitive fields (a national ID number) before storing them, so database administrators and database-level breaches see only ciphertext.

## Worked example: envelope encryption

A storage service holds 10 TB of customer files and must encrypt them at rest with keys it can rotate. It uses **envelope encryption**:

1. Each file gets its own random **data encryption key** (DEK), 256 bits.
2. The file is encrypted with its DEK using AES-GCM.
3. The DEK is itself encrypted ("wrapped") by a **key encryption key** (KEK) that lives in a key management service (KMS) or hardware security module and never leaves it.
4. The wrapped DEK is stored next to the file. The plaintext DEK is discarded.

Assume 5 million files averaging 2 MB each (10 TB). For a 4 MB example file, we store a separate 12-byte nonce alongside each AES-GCM ciphertext with its appended 16-byte tag, so the wrapped 32-byte key takes 60 bytes. Trace a read:

| Step | Action | Data moved |
| --- | --- | --- |
| 1 | Fetch file: ciphertext + wrapped DEK | 4 MB + 28 + 60 bytes |
| 2 | Send wrapped DEK to KMS: "unwrap with KEK #7" | 60 bytes |
| 3 | KMS checks the caller is authorized, returns plaintext DEK | 32 bytes |
| 4 | Decrypt 4 MB locally with AES-GCM | |
| 5 | Discard plaintext DEK from memory after use (or cache briefly) | |

Why bother? Compare rotating the master key:

```text
re-encrypt all data:     read 10 TB + write 10 TB
re-wrap all DEKs:        5,000,000 files x 60 B = 300 MB each way
```

Only the small wrapped keys must be re-encrypted, and the KMS can do that without the files ever leaving storage. Envelope encryption also keeps the KEK inside hardened infrastructure, puts every unwrap behind an authorization check and audit log, and lets you destroy one customer's data cryptographically by deleting their keys ("crypto-shredding").

Nonce budget: with random 96-bit nonces, NIST guidance limits a single AES-GCM key to 2^32 (about 4.3 billion) encryptions to keep the collision probability negligible. Each fresh per-file DEK is used once, but the shared wrapping key below has its own nonce budget across all writers. A single key encrypting 100,000 messages per second would reach the limit in:

```text
2^32 / 100,000 per s = 42,950 s, about 12 hours
```

That is a concrete reason to rotate keys or derive per-message keys in high-volume systems.

## Design: authenticated encryption in code

This uses the widely used `cryptography` package for Python (`pip install cryptography`).

```python
import os
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

kek = AESGCM.generate_key(bit_length=256)     # in reality, lives in the KMS

def encrypt_record(plaintext: bytes, record_id: bytes):
    dek = AESGCM.generate_key(bit_length=256)  # fresh key per record
    nonce = os.urandom(12)
    ciphertext = AESGCM(dek).encrypt(nonce, plaintext, record_id)
    wrap_nonce = os.urandom(12)
    wrapped_dek = AESGCM(kek).encrypt(wrap_nonce, dek, record_id)
    return nonce, ciphertext, wrap_nonce, wrapped_dek

def decrypt_record(nonce, ciphertext, wrap_nonce, wrapped_dek, record_id):
    dek = AESGCM(kek).decrypt(wrap_nonce, wrapped_dek, record_id)
    return AESGCM(dek).decrypt(nonce, ciphertext, record_id)

rec = encrypt_record(b"ssn=123-45-6789", b"user:42")
print(decrypt_record(*rec, b"user:42"))
print(len(rec[1]))           # 15 bytes of plaintext + 16-byte auth tag

nonce, ct, wn, wd = rec
tampered = bytes([ct[0] ^ 1]) + ct[1:]
try:
    decrypt_record(nonce, tampered, wn, wd, b"user:42")
except InvalidTag:
    print("tampering detected")
```

Expected output:

```text
b'ssn=123-45-6789'
31
tampering detected
```

The third argument to `encrypt`, `record_id`, is **associated data**: it is authenticated but not encrypted. Binding the ciphertext to `user:42` means an attacker who copies user 42's encrypted field into user 43's row causes decryption to fail, instead of silently revealing it under the wrong account.

## Trade-offs

| Decision | Option A | Option B |
| --- | --- | --- |
| Disk or database encryption | Transparent, no code changes | Does not protect against application-level compromise |
| Field-level encryption | Protects specific data even from DB admins | Encrypted fields cannot be indexed or range-queried normally |
| End-to-end encryption | Provider cannot read content | No server-side search, spam filtering or easy account recovery |
| Key per tenant or object | Small blast radius, crypto-shredding | More keys to manage, more KMS calls (cache DEKs briefly) |
| Internal mutual TLS | Protects against network attackers inside the perimeter | Certificate issuance and rotation infrastructure |

## Common mistakes

- **Calling base64 or hashing "encryption".** Base64 is reversible by anyone; hashing is not reversible by anyone. Neither provides confidentiality with a key.
- **Rolling your own crypto.** Inventing schemes, or assembling primitives by hand (encrypting without authentication, comparing MACs with `==`), produces subtle breaks. Use high-level, reviewed APIs.
- **Reusing nonces or IVs.** Hard-coding a nonce or using a counter that resets on restart is catastrophic for AES-GCM. Use random 96-bit nonces within the usage limit, or a library that manages nonces.
- **Keys next to the data.** An encryption key in the same database, repository or config file as the ciphertext provides little protection. Keep keys in a KMS or secrets manager with access controls and audit logs.
- **Encrypting passwords instead of hashing them.** Anyone with the key recovers every password. Use a slow password hash.
- **Assuming at-rest encryption stops breaches.** Most breaches go through the application or stolen credentials, which see decrypted data. Combine with access control and least privilege.

## Go deeper

**Key rotation semantics.** Rotation means new data is encrypted with a new key version, while old versions remain available for decryption until data is re-encrypted or expires. Systems record the key version with each ciphertext. "Rotating" without re-encrypting old data limits future exposure but not past exposure; decide which threat you are addressing.

**Searchable encryption trade-offs.** Deterministic encryption (same plaintext gives same ciphertext) allows equality lookups but leaks which records share a value. A common compromise for lookup is storing a keyed hash (HMAC) of the value in a separate indexed column, with the same leakage. Range queries over encrypted data require specialized schemes with larger leakage. Be explicit about what an attacker learns.

**Certificate management.** TLS outages are often caused by expired certificates, not cryptographic breaks. Automate issuance and renewal (for example with the ACME protocol), monitor expiry, and keep lifetimes short so compromise windows are small.

**Post-quantum migration.** A large enough quantum computer would break RSA and elliptic-curve cryptography, but not symmetric ciphers with large keys (Grover's algorithm roughly halves effective key strength, so AES-256 retains a large margin). Standards bodies have published post-quantum algorithms, and TLS deployments have begun using hybrid key exchanges that combine classical and post-quantum methods, partly because adversaries could record traffic today and decrypt it later.

**Hardware security modules.** HSMs perform key operations inside tamper-resistant hardware, and can enforce non-exportable keys. Cloud KMS services are typically backed by HSMs. The design principle is that application servers request operations ("unwrap this DEK") rather than holding master keys.

## Interview questions

**Q: What is the difference between symmetric and asymmetric encryption?**
Symmetric uses one shared key and is fast; the challenge is distributing the key. Asymmetric uses a public/private key pair, enabling key exchange and signatures with strangers, but is much slower.

**Q: How does HTTPS stay fast if public-key crypto is slow?**
It uses public-key cryptography only during the handshake (ECDHE key agreement plus a certificate signature), then encrypts all data with fast symmetric AEAD ciphers.

**Q: What is forward secrecy?**
Compromise of a server's long-term private key does not expose past sessions, because each session used ephemeral key-exchange keys that were discarded.

**Q: Hashing versus encryption?**
Encryption is reversible with a key and provides confidentiality. Hashing is one-way, used for integrity and, with slow salted algorithms, password storage.

**Q: What is envelope encryption and why use it?**
Encrypt data with per-object data keys, and encrypt those keys with a master key held in a KMS. Rotation re-wraps small keys instead of re-encrypting all data, and every unwrap is authorized and audited.

**Q: Does encrypting the database at rest protect against SQL injection?**
No. The application queries data through its decrypted view, so an injection returns plaintext. At-rest encryption protects stolen disks and backups.

## Practice

- See how TLS fits into requests in [HTTP vs HTTPS](/system-design/networking/http-vs-https).
- Store credentials correctly in [Authentication](/system-design/security/authentication).
- Spot crypto misuse on the [code review](/code-review) page.

## Key takeaways

- Symmetric for bulk data, asymmetric for key agreement and signatures, combined in TLS.
- Use authenticated encryption (AES-GCM, ChaCha20-Poly1305) and never reuse nonces.
- Encoding, hashing, MACs, signatures and encryption solve different problems.
- Envelope encryption with a KMS makes rotation, auditing and crypto-shredding practical.
- At-rest encryption does not protect against application-level compromise.
