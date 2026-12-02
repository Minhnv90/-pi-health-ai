---
name: release-acceptance
description: Use when preparing a staging release or deciding whether a change is ready for owner review.
---
# Purpose
Produce a release decision based on complete, reproducible evidence.
# PROTECTED
This Skill does not merge, deploy, approve production, or change infrastructure.
# Triggers
Release candidate, staging handoff, PR readiness, milestone acceptance or rollback review.
# Required inputs
Commit SHA, target branch, CI runs, test reports, staging URLs and owner-defined acceptance criteria.
# Workflow
1. Verify repository, branch, commit and changed-file scope.
2. Collect CI/build/test evidence and identify skipped, mocked or flaky checks.
3. Check API/auth/RAG/storage/privacy gates applicable to the product.
4. Verify live staging separately from local and mocked tests; if inaccessible, mark PENDING.
5. Confirm rollback information and unresolved risks.
6. Produce a gate table with PASS/FAIL/PENDING/NOT IMPLEMENTED and linked evidence.
7. Recommend ACCEPT, REJECT or HOLD; owner retains final authority.
# Output
Release summary; commit; gate matrix; test evidence; known issues; rollback notes; recommendation.
# PASS criteria
All mandatory gates have evidence and no release-blocking failure remains.
# FAIL criteria
Any mandatory gate fails or evidence is contradicted.
# Stop conditions
Unknown commit, missing critical evidence, production action requested, or unclear rollback.
# Approval requirements
Only owner may authorize merge/deploy/production release.
# Version
1.0.0
# Changelog
- 1.0.0: Initial release gate protocol.
