# HEALTH SI — Claude Skills Library

This library belongs only to HEALTH SI. It is self-contained; do not import PORTWAY SI data, configuration, credentials, paths or runtime assumptions.

## Skills
- regression-testing
- code-review
- cloudflare-worker-audit
- security-and-privacy-audit
- d1-kv-memory-validation
- rag-knowledge-verification
- release-acceptance
- staging-deployment
- pi-sdk-integration

## PROTECTED
- Work only in this repository and explicitly authorized staging branch.
- Owner alone authorizes merges to main and production deployments.
- Never expose secret values or use real health/personal data in fixtures.
- No cross-product access or data sharing with PORTWAY SI.
- No application code, infrastructure, CORS, D1/KV, secrets or deployment changes without separate owner approval.
- Unknown/unverified behavior is PENDING; absent capability is NOT IMPLEMENTED.
- Mock/fixture success is not live staging acceptance.

## Verification
Record exact command, commit SHA, result, counts and evidence. Never claim a test ran unless it did.
