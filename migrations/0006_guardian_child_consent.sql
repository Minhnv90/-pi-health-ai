-- HEALTH SI Guardian/Child consent contract v1.
-- Source-only migration. Never apply to remote D1 without owner approval.
ALTER TABLE health_knowledge ADD COLUMN consent_id TEXT REFERENCES health_consents(consent_id);

CREATE TABLE IF NOT EXISTS health_consents (
  consent_id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  subject_age INTEGER NOT NULL CHECK (subject_age BETWEEN 0 AND 120),
  guardian_id TEXT NOT NULL,
  consent_scope TEXT NOT NULL,
  verified_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'revoked')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at TEXT,
  revoked_by TEXT,
  last_transition_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_health_consents_subject_status
  ON health_consents(subject_id, status);

CREATE INDEX IF NOT EXISTS idx_health_knowledge_consent_rag
  ON health_knowledge(consent_id, approval_status, rag_enabled);

CREATE TABLE IF NOT EXISTS health_consent_events (
  event_id TEXT PRIMARY KEY,
  consent_id TEXT NOT NULL REFERENCES health_consents(consent_id),
  transition_id TEXT NOT NULL UNIQUE,
  subject_id TEXT NOT NULL,
  guardian_id TEXT NOT NULL,
  subject_age INTEGER NOT NULL,
  consent_scope TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('grant', 'revoke')),
  status TEXT NOT NULL CHECK (status IN ('active', 'revoked')),
  verified_at TEXT NOT NULL,
  event_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_health_consent_events_consent
  ON health_consent_events(consent_id, event_at);

CREATE TRIGGER IF NOT EXISTS health_consent_events_no_update
BEFORE UPDATE ON health_consent_events
BEGIN
  SELECT RAISE(ABORT, 'health consent events are append-only');
END;

CREATE TRIGGER IF NOT EXISTS health_consent_events_no_delete
BEFORE DELETE ON health_consent_events
BEGIN
  SELECT RAISE(ABORT, 'health consent events are append-only');
END;
