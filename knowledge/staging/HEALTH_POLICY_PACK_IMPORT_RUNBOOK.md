# HEALTH SI — Vietnam policy pack (review only)

This pack is separate from PORTWAY SI and follows the `health_knowledge` schema.
It intentionally excludes Circular 165 because it has no HEALTH SI tag.
No medical records, patient data, or personal health data are included.
All four records remain `needs_review`; RAG must remain disabled until owner approval.

## Validate and generate SQL
```sh
node scripts/validate-health-policy-pack.mjs knowledge/drafts/health-vietnam-policy-pack-20261201.json --sql-out /tmp/health-policy-review.sql
```

## Critical staging blocker
The current `wrangler.staging.toml` has no `[[d1_databases]]` binding. Do not run remote D1 commands until the owner provisions/identifies the dedicated HEALTH SI staging database and adds its real database_id as `HEALTH_KNOWLEDGE_DB`. Never copy PORTWAY's database ID.

After the owner confirms the staging D1 binding, run the SQL against that staging database only. Verify all four rows have `approval_status='needs_review'`. Do not enable RAG or deploy production.

Rollback SQL: `knowledge/staging/rollback-health-policy-pack-20261201.sql`.
