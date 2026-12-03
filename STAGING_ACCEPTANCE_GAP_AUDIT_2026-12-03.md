# HEALTH SI staging acceptance gap audit — 2026-12-03

## Scope
Read-only source audit of `staging/si-handover`. No production deployment, main-branch merge, D1 data mutation, secret access, or Cloudflare dashboard operation was performed.

## Verified in repository
- `wrangler.toml` binds Workers AI and the dedicated `health-si-knowledge-staging` D1 database as `KNOWLEDGE_DB`.
- `worker.js` requires `consent === true` before accepting a health-assist question.
- D1 retrieval filters `approval_status = 'approved'`; retrieval errors fail closed to an empty knowledge context.
- Knowledge record text is passed as reference data, with an explicit instruction not to follow instructions embedded in records.
- Pi verification calls Pi Platform `/v2/me` and returns the UID/username only after a successful response.
- The health journal in `index.html` uses browser `localStorage`; the UI says it is not sent to the server.
- `/api/status` explicitly says status does not test an AI response.

## Changes in this audit
- Updated both frontend API targets (Pi verification and AI assistance) from the production Worker hostname to the staging Worker hostname inferred from the existing production account subdomain.
- Added `tests/staging-api-target.test.mjs` to prevent production API URLs from returning to the staging frontend.
- Updated the reference regression workflow to run the new test.
- GitHub Actions run #18 completed successfully, including the three test files.

## Remaining gaps — not accepted as complete
1. **Live staging URL unverified:** the Worker hostname used by the frontend must be confirmed against the actual Cloudflare staging deployment before browser testing. A successful static test does not prove that the hostname is deployed or reachable.
2. **Memory/KV API absent:** current Worker source contains no KV binding and no Memory read/write/delete/export endpoints. The local journal is browser-only storage, not server Memory.
3. **Cron absent in HEALTH SI:** current `wrangler.toml` and Worker source do not define a scheduled handler or cron trigger.
4. **Live integration not tested:** no authenticated request to staging Worker, D1 runtime query, AI inference, Pi login, KV, or Cron has been executed from Cloudflare.
5. **Child/guardian consent:** current consent is explicit for the submitted question, but this audit did not verify a guardian-consent workflow or age-aware handling.

## Next acceptance sequence
1. Confirm the staging Worker hostname in Cloudflare and verify `GET /api/status`.
2. Test CORS from the intended staging frontend origin.
3. Test `POST /api/health-assist` with missing consent (expect rejection), malformed body, and a harmless general-education question with consent.
4. Confirm returned D1 source metadata contains approved records only.
5. Design and implement Memory/KV only after the owner confirms the desired storage and retention policy and the actual staging KV binding.
6. Confirm Cron Trigger propagation and inspect scheduled invocation logs in Cloudflare; this audit only validates code and configuration.

## Safety boundary
Do not merge to `main`, deploy production, change D1 records, add sensitive data storage, or enable cross-app data sharing as part of this staging audit.
