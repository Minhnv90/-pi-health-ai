# HEALTH SI staging acceptance gap audit — 2026-12-03

## Scope
Read-only source audit of `staging/si-handover`. No production deployment, main-branch merge, D1 data mutation, secret access, or Cloudflare dashboard operation was performed.

## Verified in repository
- `wrangler.toml` binds Workers AI and the dedicated `health-si-knowledge-staging` D1 database as `KNOWLEDGE_DB`.
- `wrangler.toml` configures Cron `0 */6 * * *` (every six hours, UTC).
- `worker.js` implements `scheduled()` as a bounded, read-only query for due, approved HTTPS knowledge records with non-empty bodies; it logs record IDs and does not mutate records.
- `worker.js` requires `consent === true` before accepting a health-assist question.
- D1 retrieval filters `approval_status = 'approved'`; retrieval errors fail closed to an empty knowledge context.
- Knowledge record text is passed as reference data, with an explicit instruction not to follow instructions embedded in records.
- Pi verification calls Pi Platform `/v2/me` and returns the UID/username only after a successful response.
- The health journal in `index.html` uses browser `localStorage`; the UI says it is not sent to the server.
- `/api/status` explicitly says status does not test an AI response.

## Changes in this audit
- Frontend API targets were changed from the production Worker hostname to the staging Worker hostname inferred from the existing production account subdomain. The actual staging hostname remains unverified.
- Added `tests/staging-api-target.test.mjs` to prevent production API URLs from returning to the staging frontend.
- Added `tests/health-cron.test.mjs` to verify the scheduled handler's query is read-only, bounded, and limited to approved HTTPS records.
- GitHub Actions reference-regression run #24 completed successfully, including the health reference, D1 RAG, staging API target, API safety, and Cron tests.

## Remaining gaps — not accepted as complete
1. **Live staging URL unverified:** the Worker hostname used by the frontend must be confirmed against the actual Cloudflare staging deployment before browser testing. A successful static test does not prove that the hostname is deployed or reachable.
2. **Memory/KV API absent:** current Worker source contains no KV binding and no Memory read/write/delete/export endpoints. The local journal is browser-only storage, not server Memory.
3. **Cron runtime unverified:** Cron configuration and handler are present and unit-tested, but no scheduled invocation/log from the actual Cloudflare staging Worker has been verified.
4. **Live integration not tested:** no authenticated request to staging Worker, D1 runtime query, AI inference, Pi login, or KV has been executed from Cloudflare.
5. **Child/guardian consent:** current consent is explicit for the submitted question, but this audit did not verify a guardian-consent workflow or age-aware handling.

## Next acceptance sequence
1. Confirm the staging Worker hostname in Cloudflare and verify `GET /api/status`.
2. Test CORS from the intended staging frontend origin.
3. Test `POST /api/health-assist` with missing consent (expect rejection), malformed body, and a harmless general-education question with consent.
4. Confirm returned D1 source metadata contains approved records only.
5. Design and implement Memory/KV only after the owner confirms the desired storage and retention policy and the actual staging KV binding.
6. Confirm Cron Trigger propagation and inspect scheduled invocation logs in Cloudflare; unit tests do not prove a live scheduled invocation.

## Safety boundary
Do not merge to `main`, deploy production, change D1 records, add sensitive data storage, or enable cross-app data sharing as part of this staging audit.
