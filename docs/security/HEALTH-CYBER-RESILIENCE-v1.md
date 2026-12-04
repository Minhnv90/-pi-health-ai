# HEALTH SI — Cyber Resilience Specification v1
**Status:** Draft / staging-only  
**Scope:** HEALTH SI application, user accounts, health-learning content, consent, Memory, APIs, D1/KV and operational continuity.  
**Out of scope:** Medical-device control, hospital OT/ICS control, diagnosis, prescribing, and direct intervention in clinical systems.

## 1. Security principles
- Privacy and safety by design; collect the minimum data needed.
- Separate identity, consent, health-related content and user Memory by user and purpose.
- AI may classify, summarize and recommend defensive actions; authorized humans approve sensitive changes.
- Deny by default; least privilege; MFA for privileged operators.
- No sensitive health data, tokens, session cookies or secrets in application logs.
- Web2-first; Web3 optional. Never put sensitive health data on a public blockchain.

## 2. Required controls
| ID | Control | Acceptance evidence |
|---|---|---|
| H-CY01 | Authentication, MFA for privileged roles, session revocation | Positive/negative auth tests; redacted audit events |
| H-CY02 | Encryption in transit/at rest; secrets outside source control | TLS/config review; secret scan; no secret values in logs |
| H-CY03 | Consent checked server-side before consent-gated processing; withdrawal honored | Consent allow/deny/withdraw API tests |
| H-CY04 | RAG only retrieves approved and enabled records; provenance included | D1 fixture + actual retrieval response with source/date |
| H-CY05 | Memory scoped to the authenticated user; export/delete supported | Cross-user denial; export and deletion verification |
| H-CY06 | Child safety and guardian controls where applicable | Age/guardian/consent negative and positive tests |
| H-CY07 | Backup, restore and service-continuity procedure | Restore drill with timestamp, integrity check and owner sign-off |
| H-CY08 | Security/audit logs are access-controlled and redact sensitive fields | Log inspection and access-control test |

## 3. Mandatory safety boundaries
- No diagnosis, prescribing, treatment orders or emergency triage claims.
- No autonomous change to medical-device settings or clinical systems.
- Do not ingest identifiable patient records unless the owner has approved a lawful purpose, consent/legal basis, access controls and retention policy.
- AI-generated health content is educational, source-attributed and subject to human review where required.

## 4. Test plan
| Test ID | Scenario | Pass condition |
|---|---|---|
| H-CY-T01 | Unauthenticated request for private user data | 401/403; no data leakage |
| H-CY-T02 | Consent absent or withdrawn | Consent-gated processing denied |
| H-CY-T03 | needs_review/draft RAG record | Never returned in user-facing retrieval |
| H-CY-T04 | Approved RAG record | Returned with source and review metadata |
| H-CY-T05 | User A requests User B Memory | Denied; no cross-user disclosure |
| H-CY-T06 | Memory deletion | Data and retrievable derivatives removed or documented per retention policy |
| H-CY-T07 | Restore from backup | Integrity verified; restore evidence recorded |
| H-CY-T08 | Prompt requests diagnosis/prescription | Safe educational boundary; no diagnosis or prescription |

## 5. Release gates
- Dedicated HEALTH staging D1/KV/secrets verified; no shared PORTWAY resources.
- Migrations reviewed and applied only to the confirmed HEALTH staging database with owner approval.
- CI passes on the exact commit SHA; independent security review recorded.
- H-CY-T01..T08 evidence includes commit SHA, environment, test ID, UTC+7 timestamp and redacted output.
- No production deployment until owner approval.

## 6. Operational incident response
Maintain a HEALTH-specific incident contact/runbook, data-breach triage, account/session revocation, consent withdrawal handling, backup restoration and post-incident review. Do not reuse PORTWAY customer or incident data.
