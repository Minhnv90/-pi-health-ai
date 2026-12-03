# HEALTH SI — Knowledge Architecture Update (2026-12-03)

Status: staging design specification. This document does not authorize a production deployment, D1 migration, or publication of unreviewed health content.

## 1. Product boundary
HEALTH SI is a Vietnamese-first health-literacy and general-education assistant, not a diagnostic, prescribing, triage, or emergency service. It must not share prompts, journals, identifiers, retrieval indexes, memory, or analytics with PORTWAY SI.

## 2. Current implementation observed on staging
- Worker uses the dedicated `KNOWLEDGE_DB` binding and `health_knowledge` table.
- RAG retrieval is D1 keyword matching over title, summary, body, and tags; it filters `approval_status='approved'`.
- The AI response receives retrieved record content and source metadata; retrieved text is explicitly treated as untrusted reference data.
- Admin upsert requires source title, organization, HTTPS URL, and reviewer before a record can be marked approved.
- Current schema is a compact D1 MVP. It does not yet persist all fields described in the broader product spec (e.g. target population, exclusions, safety notes, license, retrieval timestamp, version/change history).
- No scheduled source-freshness workflow was found in this Worker. A review date stored in D1 does not itself trigger review or update content.
- Existing checked public reference cards are static code, separate from D1. Their source freshness needs its own review process.

## 3. Canonical knowledge lifecycle
1. Discover: accept only traceable public-health sources or licensed materials.
2. Capture: save source title, issuing body, canonical URL, publication/update date, retrieval date, jurisdiction, language, target population, content/reuse basis, and a source snapshot/hash where permitted.
3. Normalize: split into atomic claims; preserve qualifiers, units, population, age bands, exceptions, and safety notes.
4. Review: source verification + clinical/editorial review + safety review by an appropriately qualified human.
5. Approve: only a named, real reviewer can approve. Never infer or auto-fill reviewer identity.
6. Publish: approved records only; return record ID and source metadata with RAG responses.
7. Monitor: check source reachability/change signals and due dates; queue review only. Never silently rewrite or auto-approve medical content.
8. Correct/archive: preserve prior version, reason, reviewer, timestamp, and replacement relationship.

## 4. Evidence and safety labels
- Approved is a publication gate, not a claim that every statement is universally applicable.
- Evidence levels should distinguish official guideline, systematic review, consensus statement, public-health fact sheet, and general educational material.
- Store jurisdiction and target population; prefer current Vietnam Ministry of Health guidance for Vietnam-specific advice, with WHO/CDC/NHS/MedlinePlus used according to scope.
- If sources conflict, surface the conflict and dates; do not blend incompatible recommendations.
- For emergency warning signs, the emergency policy takes precedence over retrieved content. In Vietnam, direct the user to emergency services (115) where appropriate.
- Do not use RAG to diagnose, interpret an individual's lab result, calculate treatment, or advise medication changes.
- Health questions, journal entries, and personal data must not enter public knowledge records, analytics, or contributor queues.

## 5. Retrieval architecture
Current: D1 keyword retrieval MVP. Do not describe it as vector/semantic search.
Next safe increments:
- Add deterministic query normalization and Vietnamese accent-aware matching tests.
- Add ranking by exact title/topic/tag match, then summary/body match; cap record count and context size.
- Add freshness gating: exclude expired/superseded records from authoritative context; return an explicit no-current-record state.
- Add response citation contract: record ID, source title, organization, URL, published/updated date, jurisdiction, reviewer, and last review date.
- Add negative tests for prompt injection inside records, stale records, conflicting sources, irrelevant matches, no match, and emergency override.
- Consider embeddings only after a measured keyword baseline and privacy review. Keep vector index inside HEALTH SI's own account/namespace.

## 6. Proposed metadata evolution (design only; migration requires separate approval)
Add fields in a reviewed future migration, not by editing the live database directly:
- language, target_population, exclusions, safety_notes, content_license
- retrieved_at, reviewed_at, version, supersedes_id, source_hash
- evidence_type, reviewer_role, review_status, correction_note
Do not store patient data in these fields. Use a separate append-only audit table for state transitions if approved.

## 7. Scheduled maintenance
A future scheduled task may:
- list records due for review;
- check source URL status/change metadata with strict allowlists and rate limits;
- create a review queue and notify the authorized reviewer.
It must not fetch arbitrary user URLs, rewrite content, change approval status, or publish automatically. No source crawler or clinical auto-approval is currently claimed.

## 8. PQC / security knowledge scope
Include post-quantum cryptography only as general cybersecurity education, not as a clinical topic or a claim that HEALTH SI itself is quantum-safe. Reference NIST FIPS 203/204/205 and NIST IR 8547; distinguish key establishment from digital signatures. Track the application's own TLS, identity, storage, signing, backups, and vendor dependencies separately before making any readiness claim.

## 9. Quality gates
- Source validity and content rights verified.
- Human clinical/editorial and safety review recorded.
- Only approved, current, jurisdiction-appropriate records enter RAG.
- Source citation and uncertainty visible in response.
- No cross-app data access.
- Consent, memory, export/delete, and child-safety tests pass.
- Staging API integration tests pass; static CI is not live acceptance.

## 10. Authoritative reference starting points
- WHO SMART Guidelines: https://www.who.int/teams/digital-health-and-innovation/smart-guidelines/
- WHO AI for health guidance: https://www.who.int/teams/digital-health-and-innovation/harnessing-artificial-intelligence-for-health
- NIST FIPS 203/204/205 overview: https://csrc.nist.gov/news/2024/postquantum-cryptography-fips-approved
- NIST IR 8547: https://csrc.nist.gov/pubs/ir/8547/final

## 11. Explicit non-claims
This document does not claim live deployment, medical certification, clinical validation, automatic source monitoring, semantic/vector retrieval, or PQC compliance.
