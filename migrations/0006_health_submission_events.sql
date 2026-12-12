-- HEALTH SI: auditable resubmission lifecycle.
-- Source-only migration. Do not apply to D1 or any runtime without separate owner approval.
ALTER TABLE health_knowledge ADD COLUMN last_submission_id TEXT;

CREATE TABLE IF NOT EXISTS health_knowledge_submission_events (
  event_id TEXT PRIMARY KEY,
  knowledge_id TEXT NOT NULL REFERENCES health_knowledge(id),
  submission_id TEXT NOT NULL UNIQUE,
  record_version INTEGER NOT NULL CHECK (record_version >= 2),
  author_id TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  event_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_health_submission_events_knowledge_version
  ON health_knowledge_submission_events(knowledge_id, record_version);

CREATE TRIGGER IF NOT EXISTS health_submission_events_no_update
BEFORE UPDATE ON health_knowledge_submission_events
BEGIN
  SELECT RAISE(ABORT, 'health submission events are append-only');
END;

CREATE TRIGGER IF NOT EXISTS health_submission_events_no_delete
BEFORE DELETE ON health_knowledge_submission_events
BEGIN
  SELECT RAISE(ABORT, 'health submission events are append-only');
END;

CREATE TABLE IF NOT EXISTS health_knowledge_submission_batch_guard (
  guard_id TEXT PRIMARY KEY
);

CREATE TRIGGER IF NOT EXISTS health_submission_batch_guard_requires_event
BEFORE INSERT ON health_knowledge_submission_batch_guard
WHEN NOT EXISTS (
  SELECT 1 FROM health_knowledge_submission_events WHERE submission_id = NEW.guard_id
)
BEGIN
  SELECT RAISE(ABORT, 'health resubmission audit event missing');
END;

CREATE TRIGGER IF NOT EXISTS health_submission_batch_guard_auto_cleanup
AFTER INSERT ON health_knowledge_submission_batch_guard
BEGIN
  DELETE FROM health_knowledge_submission_batch_guard WHERE guard_id = NEW.guard_id;
END;
