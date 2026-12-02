---
name: d1-kv-memory-validation
description: Use when validating D1 schemas/migrations, KV bindings, memory read/write/delete, consent gates, or data isolation.
---
# Purpose
Verify only storage and memory capabilities evidenced in this repository.
# PROTECTED
Never access or mutate production databases/KV. Never use real user or health data. Never print credentials.
# Triggers
Migration, storage binding, memory API, consent, retention, export/delete or persistence regression.
# Required inputs
Staging config, schema/migrations, Worker implementation, synthetic fixtures and authorized test environment.
# Workflow
1. Inventory migrations and identify applied-state evidence; do not assume a migration ran because its file exists.
2. Map code references to D1/KV bindings and compare every environment config.
3. Trace memory write/read/delete and authorization/consent checks if implemented.
4. Test isolation across synthetic users/tenants and reject cross-tenant reads.
5. Test missing binding, unavailable KV/D1, malformed input and partial failure.
6. Verify retention/export/delete only if endpoints and semantics exist.
7. Label unimplemented or inaccessible behavior NOT IMPLEMENTED/PENDING, never PASS.
# Output
Schema/migration inventory; binding matrix; API coverage; synthetic test results; unresolved discrepancies.
# PASS criteria
Implemented paths pass authorized staging/fixture tests; no cross-user access; migration state is evidenced.
# FAIL criteria
Data crossover, consent bypass, silent write failure, destructive migration or failing test.
# Stop conditions
Production target, unknown database identity, real personal data, destructive operation or missing approval.
# Approval requirements
Owner approval for migrations, D1/KV changes, data deletion, binding changes and deploy.
# Version
1.0.0
# Changelog
- 1.0.0: Initial storage validation; unsupported memory features remain PENDING.
