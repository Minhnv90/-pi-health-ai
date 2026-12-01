-- HEALTH SI policy pack rollback; inspect IDs before use.
BEGIN IMMEDIATE;
DELETE FROM health_knowledge WHERE id IN ('vn-law-23-2026-qh16','vn-decree-386-2026','vn-decision-1965-2026','vn-data-policy-health-scope-note');
COMMIT;
