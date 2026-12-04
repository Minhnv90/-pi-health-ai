-- HEALTH SI P0 Review/Audit v1.0.
-- Source-only migration: do not apply to any D1 database without separate owner approval.
ALTER TABLE health_knowledge
  ADD COLUMN version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1);
ALTER TABLE health_knowledge
  ADD COLUMN last_transition_id TEXT;

CREATE TABLE IF NOT EXISTS health_knowledge_review_events (
  event_id TEXT PRIMARY KEY,
  knowledge_id TEXT NOT NULL REFERENCES health_knowledge(id),
  transition_id TEXT NOT NULL UNIQUE,
  record_version INTEGER NOT NULL CHECK (record_version >= 2),
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('approve', 'reject', 'revoke')),
  actor_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  reason_code TEXT NOT NULL CHECK (reason_code IN (
    'SOURCE_VERIFIED',
    'CONTENT_REVIEWED',
    'SOURCE_INCOMPLETE',
    'CONTENT_UNSAFE',
    'POLICY_VIOLATION',
    'DUPLICATE_RECORD',
    'REVIEW_REVOKED'
  )),
  event_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_health_review_events_knowledge_version
  ON health_knowledge_review_events(knowledge_id, record_version);

CREATE TRIGGER IF NOT EXISTS health_review_events_no_update
BEFORE UPDATE ON health_knowledge_review_events
BEGIN
  SELECT RAISE(ABORT, 'health review events are append-only');
END;

CREATE TRIGGER IF NOT EXISTS health_review_events_no_delete
BEFORE DELETE ON health_knowledge_review_events
BEGIN
  SELECT RAISE(ABORT, 'health review events are append-only');
END;
