# HEALTH SI — AI & Data Engineering Technical Audit
**Audit date:** 2026-12-09  
**Scope:** Repository/source inspection only. This is not live Cloudflare acceptance and does not authorize deployment, secret changes, or remote D1 writes.

## 1. Verified source state

| Area | Source evidence | Status |
|---|---|---|
| AI inference | `worker.js` calls `env.AI.run()` from `POST /api/health-assist`; staging config declares Workers AI binding | Implemented in source; runtime not tested |
| Knowledge/RAG | D1 `health_knowledge` retrieval filters approved records; keyword-based matching | Implemented MVP |
| Guardian consent | `POST /api/guardian/consent` plus subject-bound consent checks before `/api/health-assist` | Source tests pass; live verifier binding remains unconfirmed |
| Child safety | Current consent path is guardian-led for ages 0–17 and the `health_assist` scope | Source path exists; live identity integration blocked |
| AI Teacher | `modules/teacher.mjs` exists, but `worker.js` does not import or dispatch it and `index.html` has no `/api/teacher` call | NOT IMPLEMENTED end-to-end |
| Memory | Staging config declares `MEMORY_KV`, but current Worker source has no KV memory route/use | NOT IMPLEMENTED; binding alone is not functionality |
| Journal | Browser-side localStorage | Local-only; not a cross-device or server-side memory system |
| Scheduled review | Worker scheduled handler selects due approved knowledge records | Read-only queue seed; not source crawling or automatic fact refresh |
| Cloud | Cloudflare Workers, D1, Workers AI and configured KV namespace | Source configuration present; live binding/revision not verified |
| AWS | No AWS runtime/service integration found in the reviewed source | NOT USED |
| Python | No Python application/runtime found in the reviewed application path | NOT USED as runtime |

## 2. AI, ML and retrieval

- The current AI capability is foundation-model inference, not a trained HEALTH SI machine-learning model.
- The knowledge engine is D1/SQL keyword retrieval. No vector database, embedding generation pipeline, model training pipeline, model registry, or feature store was found.
- No reproducible prompt/model evaluation suite or production model-quality dashboard was demonstrated.
- The Teacher prompt module is not an active API feature; it must not be described as a working AI Teacher until a safe route, consent policy, UI and tests exist.

## 3. Data engineering

Keep HEALTH SI data isolated from PORTWAY SI. Required future data contracts should include source URL, publisher, retrieval date, effective date, content license/basis, evidence status, reviewer, approval state, version and correction history.

Priority gaps:
1. Claim-level provenance and source snapshots/hashes where lawful.
2. Deduplication, schema validation, data-quality checks and controlled ingestion.
3. Human review queue with due dates, reviewer identity, correction/version history and visible stale status.
4. Retrieval evaluation set for relevance, citation coverage, unsupported-claim rate and refusal behavior.

## 4. Security and privacy

- Keep guardian consent subject-bound, scope-bound, time-bound and revocable.
- Do not enable the health assistant for a minor unless the Guardian Identity verifier is connected and authenticated consent has been confirmed.
- Adult self-consent is not established by the reviewed guardian-only flow; define it separately before implementation.
- Do not treat a configured KV binding as a working memory service.
- Add tests for prompt injection, sensitive-data disclosure, cross-subject access, expired/revoked consent, malformed identity, output safety and cost/DoS limits.
- `store: false` in an inference request is not a substitute for a complete provider-retention/privacy review.

## 5. Cloud, Python and AWS

Cloudflare is the current platform. Do not add AWS merely to satisfy an AWS learning topic. First complete a Cloudflare reliability/security/cost review; consider AWS only if a measurable requirement justifies a second cloud.

Python is appropriate for offline data validation, source ingestion, quality scoring, evaluation and migration checks. Do not rewrite the Worker runtime in Python without a deployment/runtime reason.

## 6. Ordered implementation backlog

| Priority | Work | Acceptance evidence |
|---|---|---|
| P0 | Complete Guardian Identity service binding and authenticated staging consent flow | Valid/invalid/expired/revoked consent tests against staging; owner-controlled Access |
| P0 | Confirm D1 staging migrations and AI binding on the exact deployed revision | Read-only config/revision check; authenticated smoke test |
| P1 | Implement AI Teacher end-to-end only after age/guardian policy is approved | Grade/age scope, consent, content filters, child-safe tests, teacher UI and audit |
| P1 | Implement explicit-consent Memory API or remove unused KV declaration | Save/read/delete/export, subject isolation, TTL, consent and failure tests |
| P1 | Build controlled source ingestion and human review lifecycle | Provenance, dedupe, review, versioning and stale-source tests |
| P2 | Add model/prompt evaluation and observability | Golden test set, prompt/model version, latency, cost, quality and failure metrics |
| P2 | Add Python ETL/evaluation jobs where useful | Reproducible CI pipeline and documented data contracts |

## 7. External engineering references

- NIST AI RMF 1.0: Govern, Map, Measure, Manage — https://airc.nist.gov/airmf-resources/airmf/0-ai-rmf-1-0/
- OWASP GenAI / LLM risks — https://genai.owasp.org/top-10-for-llm-applications-2026/
- Cloudflare D1 migrations — https://developers.cloudflare.com/d1/reference/migrations/
- Cloudflare Workers AI binding — https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/
- Cloudflare Workers Logs — https://developers.cloudflare.com/workers/observability/logs/workers-logs/

## 8. Acceptance boundary

CI PASS proves only the checks executed by that workflow. It does not prove Guardian Identity, Cloudflare Access, D1/KV, Cron, AI inference or authenticated end-to-end behavior on live staging. No production merge/deploy, remote D1 mutation or secret change is authorized by this report.

## 9. Follow-up implementation on draft PR #37

The source backlog above is the audit snapshot at its original commit. The following source-level work is now proposed on draft PR #37, built on PR #36:

- **AI Teacher:** `modules/teacher.mjs` is now wired to `POST /api/teacher-assist`; grade 1–12, subject and question length are validated. The route requires active subject-bound `learning_support` consent and re-verifies the guardian identity before inference. The UI has a separate consent grant/revoke flow.
- **Guardian preference Memory:** `POST /api/guardian-memory` supports read/save/delete only for an allowlist of non-sensitive preferences (language, learning style, font size and contrast). It requires a separate `memory_preferences` consent, active guardian identity, subject-bound scope, KV TTL of 30 days and a hashed subject key. Revocation attempts immediate KV deletion; revoked consent blocks access even if KV cleanup fails.
- The new tests include fail-closed consent/scope/identity checks, invalid preference rejection, revoke cleanup and 100-repeat API calls. Inline browser script syntax is added to CI.

**Acceptance boundary:** these are source changes in a draft PR, not live Staging acceptance. The Guardian Identity service binding, Workers AI/KV/D1 bindings and authenticated runtime must be validated by the owner on Staging. No Production deployment, merge, secret or remote D1 change is included.
