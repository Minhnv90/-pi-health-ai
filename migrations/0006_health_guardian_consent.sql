-- HEALTH SI Guardian/Child consent contract and revocation.
-- Source-only until owner separately approves a remote D1 migration.
ALTER TABLE health_knowledge ADD COLUMN consent_id TEXT;

CREATE TABLE IF NOT EXISTS health_guardian_consents (
  consent_id TEXT PRIMARY KEY,
  guardian_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  subject_age INTEGER NOT NULL CHECK (subject_age >= 0 AND subject_age <= 120),
  consent_scope TEXT NOT NULL,
  verified_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','revoked')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_health_guardian_consents_status
  ON health_guardian_consents(status, guardian_id);

CREATE TABLE IF NOT EXISTS health_guardian_consent_events (
  event_id TEXT PRIMARY KEY,
  consent_id TEXT NOT NULL REFERENCES health_guardian_consents(consent_id),
  guardian_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('grant','revoke')),
  consent_scope TEXT NOT NULL,
  verified_at TEXT NOT NULL,
  event_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_health_guardian_consent_events_consent
  ON health_guardian_consent_events(consent_id, event_at);

CREATE TRIGGER IF NOT EXISTS health_guardian_consent_events_no_update
BEFORE UPDATE ON health_guardian_consent_events
BEGIN
  SELECT RAISE(ABORT, 'guardian consent events are append-only');
END;

CREATE TRIGGER IF NOT EXISTS health_guardian_consent_events_no_delete
BEFORE DELETE ON health_guardian_consent_events
BEGIN
  SELECT RAISE(ABORT, 'guardian consent events are append-only');
END;

CREATE TABLE IF NOT EXISTS health_guardian_consent_batch_guard (
  guard_id TEXT PRIMARY KEY
);

CREATE TRIGGER IF NOT EXISTS health_guardian_consent_batch_guard_requires_event
BEFORE INSERT ON health_guardian_consent_batch_guard
WHEN NOT EXISTS (
  SELECT 1 FROM health_guardian_consent_events WHERE event_id = NEW.guard_id
)
BEGIN
  SELECT RAISE(ABORT, 'guardian consent audit event missing');
END;

CREATE TRIGGER IF NOT EXISTS health_guardian_consent_batch_guard_auto_cleanup
AFTER INSERT ON health_guardian_consent_batch_guard
BEGIN
  DELETE FROM health_guardian_consent_batch_guard WHERE guard_id = NEW.guard_id;
END;
