-- HEALTH SI staging: auditable independent reviewer identity.
-- Apply only after owner approval and only to the dedicated staging D1 database.
ALTER TABLE health_knowledge ADD COLUMN approved_by TEXT;
ALTER TABLE health_knowledge ADD COLUMN approved_at TEXT;
