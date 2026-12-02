---
name: security-and-privacy-audit
description: Use when reviewing identity, authorization, secrets handling, logging, consent, personal data, child safety, or privacy boundaries.
---
# Purpose
Identify privacy/security risks using repository evidence and synthetic test data.
# PROTECTED
Do not reveal secret values or use real personal data in tests. Do not modify access controls, secrets, production data or infrastructure.
# Triggers
Auth changes, data storage, logging, consent flows, new integrations, release review or security incident.
# Required inputs
Relevant source, data-flow description, test fixtures and applicable product constraints.
# Workflow
1. Map data collected, purpose, storage, retention, access and deletion path.
2. Trace identity from trusted provider through backend authorization to data access.
3. Search frontend and logs for hard-coded credentials or sensitive payloads; report locations without reproducing values.
4. Verify consent gating and least privilege where implemented.
5. Check tenant/user isolation and export/delete behavior where implemented.
6. For child-facing or health features, inspect age-appropriate safeguards and data minimization.
7. Use synthetic fixtures for negative tests; distinguish code review from live verification.
# Output
Data-flow map; control status; findings/severity; test evidence; unresolved questions.
# PASS criteria
No exposed secrets, unauthorized data access, consent bypass or sensitive logging in tested scope.
# FAIL criteria
Any reproducible privacy/security breach or unmitigated critical/high issue.
# Stop conditions
Real personal/health data encountered, secret value exposed, unclear authorization or production mutation needed.
# Approval requirements
Owner approval for changes to secrets, auth, retention, consent, CORS and infrastructure.
# Version
1.0.0
# Changelog
- 1.0.0: Initial privacy and security review protocol.
