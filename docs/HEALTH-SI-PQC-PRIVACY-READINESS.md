# HEALTH SI — PQC Readiness & Privacy-by-Design

**Status:** Staging architecture note. This is not a cryptographic audit, penetration test, compliance certification, or claim that HEALTH SI is quantum-safe.

## 1. Current scope and boundaries

HEALTH SI is a health-literacy and education application. Health journal entries are currently held in the user's browser storage in the prototype; the Worker handles consent-gated questions and approved educational knowledge retrieval when the relevant backend services are configured.

- Do not put identifiable health data, journal entries, symptoms, questions, or medical documents on a public blockchain.
- Do not use a public knowledge table for personal health records.
- Minimize collection; request explicit consent before sending a health question to an AI provider.
- Keep provider API keys, admin tokens and signing secrets out of browser code and Git.
- Keep health data isolated from PORTWAY SI at the application, database, credentials and access-control layers.
- Do not describe HEALTH SI as a medical device or diagnostic service.

## 2. Cryptographic inventory to maintain

Record each item with owner, product/version, environment, algorithm/protocol, purpose, evidence URL, checked date, limitations and next review date.

| Boundary | Current known position | Evidence still required |
|---|---|---|
| Browser journal | Browser-local storage is described in the current prototype documentation | Confirm exact fields, device/browser exposure, retention, export and delete behavior |
| HEALTH SI API | Cloudflare Worker; CORS allowlist and explicit consent are present in code | Confirm deployed staging configuration, TLS settings, rate limits and request-retention behavior |
| Pi identity | Worker calls the Pi Platform identity endpoint; token is sent to backend for verification | Confirm token handling, logs, transport configuration and current Pi API requirements |
| AI provider | Worker AI binding/model configuration is declared | Confirm actual provider, region, retention, training policy, subprocessors and contract |
| D1 knowledge | Code supports approved-record retrieval; staging D1 binding is currently commented out | Confirm dedicated staging database ID, migration state, access policy and backups |
| Signatures / key establishment | No HEALTH SI-owned PQC signing or key-establishment implementation was established by this repository review | Inventory Cloudflare, Pi SDK, TLS, AI provider, browser and other vendor cryptographic dependencies |

A blank or unverified item means **unknown**, not secure and not insecure.

## 3. PQC and crypto-agility requirements

Do not implement custom cryptography. Track standardized mechanisms and vendor support:

- **ML-KEM (FIPS 203):** key establishment.
- **ML-DSA (FIPS 204):** digital signatures.
- **SLH-DSA (FIPS 205):** hash-based digital signatures.

For each dependency, record whether the vendor supports the relevant standard, exact product/version/region, interoperability, validation scope, migration instructions and rollback. Do not infer PQC support from a generic “quantum-safe” claim.

Design for crypto agility:
1. Avoid hard-coding one algorithm into business logic or persisted data formats.
2. Keep cryptographic operations behind maintained platform/vendor interfaces.
3. Record algorithm and key identifiers where application-owned cryptographic artifacts exist.
4. Plan key rotation, certificate replacement, version negotiation, migration and rollback.
5. Re-test interoperability and performance before changing production behavior.

HEALTH SI must not claim PQC readiness merely because its hosting provider may offer platform-level TLS or cryptographic services.

## 4. Privacy-by-design acceptance checks

- Explicit, revocable consent before transmitting a health question to an AI provider.
- No health question, journal content, access token, API key or admin token in application logs.
- Data minimization and bounded request sizes.
- Access restricted to the intended user and authorized roles; no cross-app or cross-tenant data sharing.
- User-visible retention, export and deletion behavior; verify browser storage and any backend copies separately.
- No public-chain storage of health data or reversible identifiers.
- Verify backups, provider retention, subprocessors and incident response before production.
- Emergency guidance must not be delayed by AI interaction.

## 5. Staging gates — do not bypass

Before enabling HEALTH SI D1-backed retrieval on staging:
1. Owner confirms the exact dedicated HEALTH SI staging D1 database and ID in Cloudflare.
2. Apply only the reviewed HEALTH SI migration to that database.
3. Configure the D1 binding and admin secret in the staging Worker environment.
4. Test approved-only retrieval, rejected/unapproved records, tenant/app isolation, consent failure, log redaction and deletion behavior.
5. Record CI and authenticated staging evidence.

No production deployment, production secret change, or production data migration is authorized by this document.
