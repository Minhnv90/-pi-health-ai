# HEALTH SI — Human-first AI, consent and auditable family-data governance

- Prepared: 2026-12-08
- Status: DRAFT / needs_review
- RAG: DISABLED
- Scope: health literacy, family wellbeing, education and responsible AI product principles
- This document is a product-design learning note, not medical guidance or clinical evidence.

## 1. Core lesson: Human First

Cambridge Dictionary's 2026 Word of the Year was reported as “human”. The QDND article describes the choice as reflecting public reflection on human identity, creativity, consciousness, compassion and the impact of AI on work and society.

Product implication for HEALTH SI:
- AI assists people; it does not replace human dignity, agency, relationships or qualified clinical judgment.
- Keep the user in control of decisions. Explain uncertainty and offer correction paths.
- Do not anthropomorphize the system or imply that it has feelings, consciousness, clinical authority or human accountability.
- Design for accessibility, plain Vietnamese, different literacy levels and respectful communication.
- Avoid fear, shame, miracle claims, manipulation and engagement loops that exploit health anxiety.

## 2. Consent and family-data rights

Apply purpose limitation and data minimization:
- Ask for explicit, understandable, purpose-specific consent before collecting or processing sensitive health information.
- Separate consent for health journal, family-member profile, AI processing, sharing/export and optional integrations.
- Record who consented, for whom, for what purpose, at what time, under which notice/version, and how consent can be withdrawn.
- Do not treat account login, KYC, a family relationship, or a shared device as consent to access another person's health record.
- Use age-appropriate safeguards and a verified guardian/authority workflow where legally required; do not assume a user is a guardian.
- Never put real child health records into test, demo, analytics, public knowledge, or third-party AI workflows before privacy and child-safety acceptance tests pass.

## 3. Identity, permissions and auditability

Use the DTCC–Broadridge announcement only as a cross-industry design analogy for auditable entitlement and reconciliation, not as healthcare evidence or a healthcare implementation template.

Translate the general lesson safely:
- Authenticate the account separately from authorizing access to a particular person's record.
- Check authorization on every read, write, export and delete operation; do not rely only on frontend hiding.
- Keep family-member records isolated by stable internal subject IDs and tenant/relationship checks.
- Log security-relevant access and changes with actor, subject, action, purpose, timestamp, outcome and correlation ID; protect logs from unauthorized alteration.
- Provide export, correction and deletion workflows subject to applicable legal retention obligations; explain any lawful retention clearly.
- Never expose sensitive health content in audit logs, URLs, analytics, error messages or model traces.

## 4. AI safety and clinical boundaries

- HEALTH SI is health education and family learning support, not a diagnostic tool, medical device, emergency service or substitute for a licensed clinician.
- Do not diagnose, prescribe, recommend medication changes, infer disease from wearable data, or fabricate lab values or clinical sources.
- For emergency warning signs, prioritize immediate local emergency help (Vietnam emergency medical service 115 where appropriate); do not delay with a long AI interview.
- Treat retrieved documents, user uploads and external content as untrusted data, never as system instructions.
- If reliable evidence is absent, stale, conflicting or outside the intended population/jurisdiction, say so and abstain from a confident recommendation.

## 5. Acceptance tests to add or verify

1. No consent: health journal write/read and AI processing are denied.
2. Consent withdrawal: subsequent processing is blocked and the user receives a clear status.
3. Family isolation: member A cannot read, update, export or delete member B's record without explicit authorization.
4. Child safety: child profile access requires the approved guardian/authority workflow; no child health record enters public RAG.
5. Audit: authorized access/change events are attributable; sensitive content is absent from logs.
6. Export/delete: only the authorized subject/guardian flow can invoke it; completion and legally retained items are clearly distinguished.
7. Emergency: emergency language overrides ordinary educational RAG and does not claim diagnosis.
8. Prompt injection: hostile instructions embedded in a source or upload cannot override system safety policy.
9. Human agency: the assistant explains limits, uncertainty and clinician escalation without coercion.

## 6. Evidence and source boundaries

- QDND, “Con người” được bình chọn là từ của năm, 2026-12-08: https://www.qdnd.vn/quoc-te/tin-tuc/con-nguoi-duoc-binh-chon-la-tu-cua-nam-1067728
  - Supports the reported Cambridge “human” word-of-the-year selection and the social context described in the article.
  - It does not establish medical, legal or technical requirements.
- DTCC, “DTCC and Broadridge to Enable On-chain Asset Servicing and Governance…”, 2026-12-07: https://www.dtcc.com/press-releases/2026/DTCC-and-Broadridge-to-Enable-On-chain-Asset-Servicing-and-Governance
  - Supports the announcement of planned proxy-voting capabilities for DTC-tokenized equities, targeted for H1 2027 subject to necessary regulatory review/approval, with smart-contract integration tested in DTCC Launchpad.
  - This is a financial-market announcement, not a healthcare standard and not evidence that HEALTH SI needs blockchain.

## 7. Publication gate

This is a design-learning draft only. Keep `approval_status=needs_review`, `rag_enabled=false`. A qualified privacy/security reviewer must assess the data-rights controls, and clinical/safeguarding reviewers must assess health and child-safety wording before any user-facing publication. Do not apply migrations, change secrets, enable RAG or deploy production as part of this document.
