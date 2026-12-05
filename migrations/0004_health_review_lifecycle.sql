-- HEALTH SI staging: complete review lifecycle and trusted single-admin submitter identity.
-- Depends on 0003_health_review_audit.sql. Apply only after owner approval to dedicated staging D1.
ALTER TABLE health_knowledge ADD COLUMN created_by TEXT;
ALTER TABLE health_knowledge ADD COLUMN review_action TEXT;
ALTER TABLE health_knowledge ADD COLUMN reviewed_by TEXT;
ALTER TABLE health_knowledge ADD COLUMN reviewed_at TEXT;
ALTER TABLE health_knowledge ADD COLUMN review_reason TEXT;
