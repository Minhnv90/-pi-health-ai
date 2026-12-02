---
name: staging-deployment
description: Use when planning or reviewing a staging deployment; execution is disabled until the owner confirms the exact procedure.
---
# Purpose
Safely document and validate staging deployment prerequisites without assuming a deployment method.
# PROTECTED
No deployment, merge, production change, secret change, database mutation or infrastructure change without explicit owner approval.
# Triggers
Staging release, Worker publish, frontend staging build, rollback or environment configuration review.
# Required inputs
Confirmed staging branch, exact command/workflow, Worker name, target URL, bindings and rollback procedure.
# Workflow
1. Inventory workflow files and scripts; report observed commands verbatim.
2. Identify branch triggers and target environment from configuration.
3. Compare staging and production configs; do not copy or normalize settings.
4. Verify required bindings by name only; never read secret values.
5. If exact procedure or target is unknown, stop and mark PENDING.
6. Dry-run only when a documented non-mutating command exists and owner authorizes it.
7. Record commit, workflow run, environment and rollback evidence.
# Output
Deployment procedure inventory; staging/production boundary; prerequisites; dry-run evidence; PENDING questions.
# PASS criteria
Procedure and target are explicitly confirmed, and any authorized dry-run succeeds.
# FAIL criteria
Command targets production, branch/environment mismatch, or unsafe configuration discrepancy.
# Stop conditions
Unknown command, unknown target, secret request, deployment side effect or missing approval.
# Approval requirements
Owner must explicitly authorize each actual deployment; production always owner-only.
# Version
1.0.0
# Changelog
- 1.0.0: Initial conservative deployment protocol; execution remains PENDING pending owner procedure confirmation.
