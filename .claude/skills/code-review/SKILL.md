---
name: code-review
description: Use to review a proposed diff, pull request, commit, or handoff before acceptance.
---
# Purpose
Find actionable defects and explain their impact with reproducible evidence.
# PROTECTED
No code edits, merges, deploys, secret changes, or production modifications without explicit owner approval.
# Triggers
PR review, commit audit, patch review, security-sensitive change, or handoff from another agent.
# Required inputs
Repository, branch, base/head commits, diff, relevant tests. Missing evidence must be called out.
# Workflow
1. Confirm exact repo and compare base/head; review only the supplied change plus necessary context.
2. Inspect callers, data flow, error handling, auth boundaries, migrations and tests.
3. Check regressions, compatibility, privacy, security and unintended scope expansion.
4. Verify each finding against source lines and avoid speculative claims.
5. Use this format: [severity] file:line | defect | impact | suggested fix | test | PASS/FAIL/UNCONFIRMED.
6. Report positive checks separately; do not claim a test passed unless run.
# Output
Summary; findings ordered Critical/High/Medium/Low; evidence; tests run/not run; residual risks.
# PASS criteria
No unresolved Critical/High finding in the reviewed scope and all required checks have evidence.
# FAIL criteria
A reproducible defect, unsafe data flow, broken contract, or missing release-blocking test.
# Stop conditions
Diff/base unavailable, generated/binary content cannot be inspected, or evidence is insufficient to assert a finding.
# Approval requirements
Reviewer may recommend patches; owner approves edits, merge and deployment.
# Version
1.0.0
# Changelog
- 1.0.0: Initial review protocol based on observed audit conventions.
