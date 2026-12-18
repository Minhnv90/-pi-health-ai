-- HEALTH SI: only explicitly enabled, human-approved knowledge may enter RAG.
ALTER TABLE health_knowledge
  ADD COLUMN rag_enabled INTEGER NOT NULL DEFAULT 0 CHECK (rag_enabled IN (0, 1));

CREATE INDEX IF NOT EXISTS idx_health_knowledge_rag_eligibility
  ON health_knowledge(approval_status, rag_enabled, modified_at);
