# HEALTH SI — Future Identity & Access Roadmap

**Status:** FUTURE DESIGN / NOT IMPLEMENTED  
**Governance:** Documentation only. No authorization to change application code, authentication flows, database schemas, migrations, D1/KV, secrets, infrastructure, or Production deployment.  
**Architecture principle:** Independent application; **Web2 First — Web3 Optional**.

## 1. Purpose and scope

Define a privacy-preserving identity and access model for individuals, families, and (where explicitly approved) community health/education workflows. Identity services must support safe account access without turning HEALTH SI into a medical identity authority or replacing professional/provider verification.

## 2. Separate the concepts

- **Identity:** the account/person or family relationship being represented.
- **Authentication:** evidence that the current actor controls an account or authenticator.
- **Authorization:** what that actor may view or do in a specific workspace/resource.
- **Consent:** the recorded, purpose-specific permission for processing or sharing data.
- **KYC:** an optional identity-verification process where a lawful, necessary use case exists; it is not a login requirement by default and does not grant access by itself.

KYC status must never substitute for role checks, family membership, guardian authority, consent, or resource-level authorization.

## 3. Future capability areas

### 3.1 Account and authentication
- Web2 account as the default entry point.
- Device-bound Passkeys using WebAuthn/FIDO2 as a preferred stronger authentication option.
- Recovery and re-enrolment for lost, replaced, or compromised devices.
- Step-up authentication for sensitive actions (export, account recovery, permission changes, or sharing sensitive records).
- Session expiry, device/session management, suspicious-activity handling, and revocation.

### 3.2 Individual and family identity
- Separate account identity from family membership and guardian/child relationships.
- Explicit invitation, acceptance, guardian authority checks, and revocation.
- Child-safe defaults and age-appropriate consent/guardian workflows, subject to applicable law.
- No assumption that a family member, caregiver, or account holder automatically has access to another person's records.

### 3.3 Optional KYC and biometrics
- Evaluate KYC only for a documented purpose, legal basis, proportionality, and owner approval.
- Prefer data minimization and a verification result/attestation over retaining identity-document copies.
- Do not centrally store raw biometric templates by default. Prefer device-local biometric unlock mediated by the platform authenticator.
- A biometric match on a device is an authentication signal, not proof of legal identity.
- Define provider, jurisdiction, retention, deletion, appeal, outage, and revocation requirements before any integration.

### 3.4 Consent and privacy
- Record purpose, data category, actor, scope, timestamp, policy/version, and withdrawal.
- Consent withdrawal must stop future processing/sharing where applicable; define lawful retention exceptions transparently.
- Provide access, export, correction, and deletion workflows subject to legal and safety requirements.
- Keep health records, learning records, family relationships, and identity evidence purpose-separated.

## 4. Authorization model

Use explicit, least-privilege roles and resource checks. Candidate roles include account owner, guardian, dependent/child, invited caregiver, educator, and support operator. These are design examples, not active permissions.

Every request must verify:
1. authenticated principal;
2. active account and session;
3. current family/workspace membership;
4. role and resource-level permission;
5. consent/purpose constraints;
6. record status and audit requirements.

Support access must be time-limited, justified, auditable, and unavailable by default.

## 5. Recovery, expiry, and revocation

Design for lost devices, account compromise, changed guardianship, withdrawn invitations, expired verification, provider outages, and disputed identity. Recovery must not silently bypass step-up authentication or family authorization. Revocation must invalidate relevant sessions, credentials, delegated access, and verification assertions according to defined scope.

## 6. Threat model to review

- Account takeover, phishing, SIM swap, stolen device, and session theft.
- Guardian/caregiver impersonation or unauthorized family access.
- Privilege escalation and insecure direct object references.
- Consent replay, stale consent, and purpose expansion.
- KYC document leakage, biometric over-collection, and vendor compromise.
- Recovery abuse, insider access, and audit-log tampering.
- Cross-tenant or cross-family data leakage.

## 7. Required tests and acceptance gates

- Passkey enrolment, authentication, removal, device replacement, and recovery.
- Invalid, expired, revoked, and replayed sessions/credentials.
- Family invitation, guardian validation, role change, and revocation.
- Cross-family and cross-user isolation (positive and negative tests).
- Consent grant, scope restriction, withdrawal, and audit evidence.
- Step-up authentication on sensitive operations.
- KYC optionality, expiry/revocation, vendor outage, and data-minimization checks.
- Export/delete behavior, retention exceptions, and auditability.
- Rate limiting, abuse resistance, accessibility, and child-safety review.

Acceptance requires documented threat review, privacy/legal review, test evidence, operational recovery procedures, and explicit owner approval. CI success alone is insufficient.

## 8. Implementation boundary and dependencies

This roadmap is not an implementation ticket and does not authorize changes. Do not integrate KYC vendors, biometrics, Passkeys, or new identity infrastructure until current HEALTH SI P0 work is complete, staging is independently accepted, and the owner gives separate explicit approval. Keep HEALTH SI isolated from PORTWAY SI identity stores, secrets, databases, and authorization policies.

## 9. Decision log

- Identity ≠ Authentication ≠ Authorization.
- KYC is optional and is not authorization.
- Privacy by Design, data minimization, purpose limitation, and traceability.
- Web2 First — Web3 Optional.
- Separate design, security review, implementation approval, and production acceptance.
