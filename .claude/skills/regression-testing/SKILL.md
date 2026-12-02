---
name: regression-testing
description: Use when changing or validating application behavior, tests, workflows, APIs, or release candidates in this repository.
---
# Purpose
Run reproducible regression checks and report only observed results.
# PROTECTED
- Never change production, merge branches, deploy, or alter secrets.
- Never use real personal or health data; use synthetic fixtures only.
- Do not weaken, skip, delete, or rewrite a failing test merely to obtain PASS.
# Triggers
A code change, bug fix, PR review, CI failure, staging acceptance, or request to verify behavior.
# Required inputs
Target branch and commit; intended behavior; relevant test commands; safe fixture requirements. If unavailable, mark PENDING.
# Workflow
1. Confirm repository, branch, commit SHA, working-tree scope and test files.
2. Read package scripts and workflow definitions; do not invent commands.
3. Identify baseline tests and expected behavior before changing anything.
4. Run focused tests, then the repository's documented regression suite.
5. Include negative cases and boundary cases where fixtures support them.
6. For critical logic, test that the regression test fails against the old behavior when an old revision/fixture is safely available. Never rewrite history.
7. Record exact command, exit code, test counts, skipped tests and evidence URL/log.
8. Separate automated, mocked, fixture and live staging results.
# Output
Commit/branch; changed scope; command; observed counts; PASS/FAIL/PENDING; uncovered cases; evidence.
# PASS criteria
All required tests actually run and pass; no hidden skips; regression sensitivity demonstrated where applicable.
# FAIL criteria
Any required test fails, command exits non-zero, assertions are bypassed, or results contradict expected behavior.
# Stop conditions
Missing safe fixture, unknown command, destructive test, production target, secret exposure, or request to suppress failures.
# Approval requirements
Owner approval is required for code edits, workflow changes, data mutation, deployment and merge.
# Version
1.0.0
# Changelog
- 1.0.0: Initial evidence-led regression workflow; unverified capabilities remain PENDING.
