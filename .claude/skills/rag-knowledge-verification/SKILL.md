---
name: rag-knowledge-verification
description: Use when checking knowledge ingestion, approval status, retrieval, citations, freshness, language matching, or scheduled knowledge jobs.
---
# Purpose
Ensure answers are grounded only in permitted, traceable knowledge records.
# PROTECTED
Do not ingest, approve, delete or publish records without owner authorization. Do not mix data between products.
# Triggers
Knowledge schema, retrieval code, RAG answer, admin workflow, scheduled job or knowledge quality review.
# Required inputs
Knowledge schema, retrieval implementation, synthetic approved/unapproved records and source metadata.
# Workflow
1. Identify the actual retrieval method; do not call keyword search a vector database.
2. Trace ingestion, review/approval state, retrieval filters and answer citation generation.
3. Verify each retrieved record's source, date, status and provenance.
4. Test approved vs pending/unapproved, stale, disputed, irrelevant and empty-result cases.
5. Test Vietnamese diacritics/no-diacritics matching only if supported by code and fixtures.
6. For scheduled jobs, verify whether they are read-only or mutate records; do not infer from cron presence.
7. Ensure responses disclose insufficient evidence and do not invent citations.
# Output
Pipeline map; record-state matrix; retrieval cases; citation trace; limitations and PENDING items.
# PASS criteria
Only permitted records are retrieved; answers cite traceable sources and abstain when evidence is insufficient.
# FAIL criteria
Unapproved record retrieval, invented source, missing provenance or unsafe automated publication.
# Stop conditions
Real private data, unauthorized content approval, external crawler/write action or unclear source licensing.
# Approval requirements
Owner approval for ingestion, approval-state changes, publishing, schema changes and scheduled-job mutation.
# Version
1.0.0
# Changelog
- 1.0.0: Initial evidence-first RAG validation protocol.
