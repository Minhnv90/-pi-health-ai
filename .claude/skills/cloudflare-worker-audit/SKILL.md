---
name: cloudflare-worker-audit
description: Use when auditing this repository's Cloudflare Worker routes, request validation, authentication, CORS, bindings, limits, or runtime behavior.
---
# Purpose
Audit Worker security and runtime contracts without changing Cloudflare infrastructure.
# PROTECTED
Never read, print, rotate, create, or modify secret values. Never change production, bindings, routes, CORS, D1, KV, or deploy.
# Triggers
Worker/API changes, Cloudflare configuration review, auth/CORS issue, staging readiness, or security audit.
# Required inputs
Worker source, wrangler configs, documented staging hostname, route contract and safe test fixtures.
# Workflow
1. Identify the exact Worker entrypoint and each wrangler config; distinguish staging from production.
2. Trace routes, methods, Origin handling, CORS allowlist, Content-Type, body-size limits and error responses.
3. Trace identity source and verify authentication server-side; do not trust client-supplied user/tenant IDs.
4. Inspect JWT/session validation, expiry, audience/issuer and tenant isolation only where implemented.
5. Inventory binding names and compare code references with config; report discrepancies without fixing them.
6. Inspect rate limits, abuse controls, logs and sensitive-data redaction.
7. Run local tests with synthetic requests. Live Cloudflare checks require explicit access and owner approval.
8. Report each control as IMPLEMENTED, MISSING, PENDING or NOT APPLICABLE with source evidence.
# Output
Routes/contracts; auth and CORS matrix; binding map; findings; tests; live checks not performed.
# PASS criteria
Required controls are implemented and tested; staging/production distinction is clear; no unresolved critical issue.
# FAIL criteria
Auth bypass, unsafe CORS, tenant crossover, unbounded request input, secret leakage, or failing security test.
# Stop conditions
Unknown environment, missing evidence, request to inspect secret values, or proposed production mutation.
# Approval requirements
Owner approval for CORS, bindings, routes, secrets, Cloudflare dashboard changes and deploy.
# Version
1.0.0
# Changelog
- 1.0.0: Initial Worker audit protocol; JWT/tenant controls are conditional on observed implementation.
