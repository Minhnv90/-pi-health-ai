# HEALTH SI

HEALTH SI is an independent AI × Web3 health-learning application. Its priority is safe health information, family/guardian consent, learning support and evidence-backed knowledge. It is not a diagnostic or treatment system.

## Current source architecture (2026-12-09)

- **Frontend:** `index.html` uses the Pi SDK in sandbox mode and includes the guardian-consent and health-assistant flow. The Guardian Identity session is expected through `window.HEALTH_GUARDIAN_SESSION`; the session token is held in memory, not browser localStorage.
- **Worker:** `worker.js` exposes Pi identity verification, `POST /api/guardian/consent` and `POST /api/health-assist`.
- **AI:** the Worker calls the configured Cloudflare Workers AI binding. This is foundation-model inference, not a trained HEALTH SI ML model.
- **Knowledge/RAG:** the Worker retrieves approved records from the dedicated D1 `health_knowledge` store using keyword matching. An approved record is not automatically a clinically verified fact.
- **Scheduled review:** the Cron handler selects due approved records for review. It does not crawl sources, refresh facts or auto-approve content.
- **Journal:** the current journal is browser-local. It is not a server-side, cross-device Memory service.
- **Staging configuration:** `wrangler.staging.toml` declares Workers AI, D1, KV and a six-hour Cron. A declared binding does not prove that the live Worker uses or can access it.

## Safety and consent

- The current Guardian flow is designed for guardian-led consent for subjects aged 0–17 and the `health_assist` scope.
- The Worker requires a matching consent record and a successful Guardian Identity verification before health-assistant inference.
- The staging Guardian Identity service binding target is not yet confirmed. Until it is connected and tested, authenticated consent and health-assistant runtime acceptance remain blocked.
- No adult self-consent flow is established by the current guardian-only path.
- AI responses are informational only. They must not diagnose, prescribe, replace professional care or delay emergency care.

## Known implementation gaps

- `modules/teacher.mjs` is a standalone prompt module; there is no active `/api/teacher` Worker route or Teacher UI integration in the reviewed source.
- `MEMORY_KV` is declared in staging configuration but the current Worker has no Memory API/use. Do not describe Memory as implemented.
- No vector/embedding retrieval, automated source crawler, trained ML pipeline, model registry or complete MLOps evaluation/monitoring system was found.
- AWS is not used. Cloudflare is the current platform.
- Python is not used as an application runtime; it may be introduced for offline ETL, data validation and model evaluation if justified.

## Source-of-truth audit

See [AI & Data Engineering Technical Audit](./AI_DATA_ENGINEERING_AUDIT_2026-12-09.md) for file-level findings, confirmed gaps and the ordered acceptance backlog.

## Safety boundary

This repository review does not authorize production deployment, remote D1 writes/migrations, secret changes or merging. CI success is not live staging acceptance. The project owner must personally perform authenticated Cloudflare and Guardian Identity checks.
