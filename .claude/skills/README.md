# HEALTH SI — Claude Skills Library

This repository owns this Skills library. It is intentionally self-contained; do not import instructions, data, paths, credentials or runtime assumptions from the other SI repository.

## Skills
- `regression-testing`
- `code-review`
- `cloudflare-worker-audit`
- `security-and-privacy-audit`
- `d1-kv-memory-validation`
- `rag-knowledge-verification`
- `release-acceptance`
- `staging-deployment`
- `health-safety-review`
- `pi-sdk-integration`

## Safety contract (PROTECTED)
- Work only in this repository and explicitly authorized staging branch.
- Owner alone authorizes merges to `main` and production deployments.
- No production data, secret values, real personal/health data, or cross-product access.
- No changes to code, workflows, infrastructure, access, CORS, D1/KV or secrets unless separately authorized.
- Unknown or untested behavior is `PENDING`; absent capability is `NOT IMPLEMENTED`.
- A passing mock or fixture is not live staging acceptance.

## Verification
Use synthetic fixtures only. Record exact command, commit SHA, result, test count and evidence. Never claim a test ran unless it did.

## Versioning
Each Skill carries its own version and changelog. Library-level changes are recorded in `CHANGELOG.md`.
