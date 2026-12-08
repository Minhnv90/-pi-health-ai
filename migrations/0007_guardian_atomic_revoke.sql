-- HEALTH SI P0: bind each revocation to exactly one atomic state transition.
-- Source-only. Do not apply to remote D1 without separate owner approval.

ALTER TABLE health_guardian_consents
ADD COLUMN last_revocation_event_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS
  idx_health_guardian_consent_events_one_revoke
ON health_guardian_consent_events(consent_id)
WHERE action = 'revoke';

CREATE TRIGGER IF NOT EXISTS
  health_guardian_consent_revoke_guard_requires_transition
BEFORE INSERT ON health_guardian_consent_batch_guard
WHEN EXISTS (
  SELECT 1
  FROM health_guardian_consent_events e
  WHERE e.event_id = NEW.guard_id
    AND e.action = 'revoke'
    AND NOT EXISTS (
      SELECT 1
      FROM health_guardian_consents c
      WHERE c.consent_id = e.consent_id
        AND c.guardian_id = e.guardian_id
        AND c.status = 'revoked'
        AND c.last_revocation_event_id = e.event_id
    )
)
BEGIN
  SELECT RAISE(ABORT, 'guardian consent revocation transition missing');
END;
