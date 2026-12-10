import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import worker from "../worker.js";

const ORIGIN = "https://healthcarebecbfa6251.pinet.com";
const GUARDIAN_ID = "guardian-synthetic-01";
const SUBJECT_ID = "child-synthetic-01";
const CONSENT_ID = "consent-synthetic-01";
const TOKEN = "synthetic-guardian-access-token";

function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const file of [
    "migrations/0001_knowledge.sql",
    "migrations/0002_health_rag_eligibility.sql",
    "migrations/0003_health_review_audit.sql",
    "migrations/0004_health_review_lifecycle.sql",
    "migrations/0005_health_review_events.sql",
    "migrations/0006_health_guardian_consent.sql",
    "migrations/0007_guardian_atomic_revoke.sql"
  ]) db.exec(readFileSync(join(process.cwd(), file), "utf8"));
  return db;
}

function d1(db) {
  return {
    prepare(sql) {
      return {
        sql,
        bind(...values) {
          return {
            sql, values,
            async first() { return db.prepare(sql).get(...values) ?? null; },
            async run() {
              const result = db.prepare(sql).run(...values);
              return { meta: { changes: Number(result.changes) } };
            },
            async all() { return { results: db.prepare(sql).all(...values) }; }
          };
        }
      };
    },
    async batch(statements) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const results = statements.map(statement => {
          const result = db.prepare(statement.sql).run(...statement.values);
          return { meta: { changes: Number(result.changes) } };
        });
        db.exec("COMMIT");
        return results;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    }
  };
}

function verifier({ verified = true, guardianId = GUARDIAN_ID, verifiedSubjectId = SUBJECT_ID, isGuardian = true } = {}) {
  return {
    async fetch(request) {
      const payload = await request.json();
      return Response.json({
        verified,
        guardian_id: guardianId,
        verified_subject_id: verifiedSubjectId,
        is_guardian: isGuardian,
        requested_subject_id: payload.subject_id
      });
    }
  };
}

function makeEnv(db, overrides = {}) {
  return {
    ALLOWED_ORIGINS: ORIGIN,
    KNOWLEDGE_DB: d1(db),
    GUARDIAN_IDENTITY_VERIFIER: verifier(),
    ...overrides
  };
}

async function call(db, path, body, overrides = {}, token = TOKEN) {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await worker.fetch(new Request("https://health-si.test" + path, {
    method: "POST", headers, body: JSON.stringify(body ?? {})
  }), makeEnv(db, overrides));
  return { response, body: await response.json() };
}

const grantBody = (overrides = {}) => ({
  action: "grant",
  consent_id: CONSENT_ID,
  guardian_id: GUARDIAN_ID,
  subject_id: SUBJECT_ID,
  subject_age: 12,
  consent_scope: ["health_assist", "knowledge_rag"],
  verified_at: "1900-01-01T00:00:00.000Z",
  status: "revoked",
  ...overrides
});

function insertConsentBoundKnowledge(db) {
  db.prepare(`INSERT INTO health_knowledge
    (id,title,topic,summary,body,source_title,source_organization,source_url,
     approval_status,rag_enabled,created_by,consent_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    "child-record-01", "Pediatric fever education", "child health",
    "Synthetic child health summary", "Synthetic pediatric fever knowledge fixture",
    "Synthetic source", "Synthetic test organization", "https://example.invalid/child",
    "approved", 1, "synthetic-admin", CONSENT_ID
  );
}

test("guardian consent grant is default-deny without verified subject-specific guardian identity", async () => {
  const db = makeDb();
  try {
    const noVerifier = await call(db, "/api/guardian/consent", grantBody(), { GUARDIAN_IDENTITY_VERIFIER: undefined });
    assert.equal(noVerifier.response.status, 403);

    const wrongSubject = await call(db, "/api/guardian/consent", grantBody(),
      { GUARDIAN_IDENTITY_VERIFIER: verifier({ verifiedSubjectId: "different-child" }) });
    assert.equal(wrongSubject.response.status, 403);

    const wrongGuardian = await call(db, "/api/guardian/consent", grantBody({ guardian_id: "spoofed-guardian" }));
    assert.equal(wrongGuardian.response.status, 403);

    const noSubject = await call(db, "/api/guardian/consent", grantBody({ subject_id: "" }));
    assert.equal(noSubject.response.status, 400);

    assert.equal(db.prepare("SELECT count(*) AS n FROM health_guardian_consents").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_guardian_consent_events").get().n, 0);
  } finally { db.close(); }
});

test("verified guardian grants structured active consent with server timestamp and append-only audit", async () => {
  const db = makeDb();
  try {
    const result = await call(db, "/api/guardian/consent", grantBody());
    assert.equal(result.response.status, 201);
    assert.equal(result.body.guardian_id, GUARDIAN_ID);
    assert.equal(result.body.subject_age, 12);
    assert.deepEqual(result.body.consent_scope, ["health_assist", "knowledge_rag"]);
    assert.equal(result.body.status, "active");
    assert.notEqual(result.body.verified_at, "1900-01-01T00:00:00.000Z");

    const stored = db.prepare("SELECT * FROM health_guardian_consents WHERE consent_id=?").get(CONSENT_ID);
    assert.equal(stored.guardian_id, GUARDIAN_ID);
    assert.equal(stored.subject_id, SUBJECT_ID);
    assert.equal(stored.subject_age, 12);
    assert.equal(stored.status, "active");
    assert.ok(stored.verified_at);

    const audit = db.prepare("SELECT * FROM health_guardian_consent_events WHERE consent_id=?").all(CONSENT_ID);
    assert.equal(audit.length, 1);
    assert.equal(audit[0].action, "grant");
    assert.equal(audit[0].guardian_id, GUARDIAN_ID);
    assert.throws(() => db.prepare("UPDATE health_guardian_consent_events SET action='revoke'").run(), /append-only/);
    assert.throws(() => db.prepare("DELETE FROM health_guardian_consent_events").run(), /append-only/);
  } finally { db.close(); }
});

test("guardian revocation atomically disables linked RAG, records audit, and blocks later access", async () => {
  const db = makeDb();
  try {
    const granted = await call(db, "/api/guardian/consent", grantBody());
    assert.equal(granted.response.status, 201);
    insertConsentBoundKnowledge(db);

    const before = await call(db, "/api/knowledge/search", {
      query: "pediatric fever", consent_id: CONSENT_ID
    });
    assert.equal(before.response.status, 200);
    assert.deepEqual(before.body.records.map(row => row.id), ["child-record-01"]);

    const revoked = await call(db, "/api/guardian/consent", {
      action: "revoke", consent_id: CONSENT_ID, guardian_id: GUARDIAN_ID
    });
    assert.equal(revoked.response.status, 200);
    assert.equal(revoked.body.status, "revoked");
    assert.equal(revoked.body.rag_disabled, true);

    const consent = db.prepare("SELECT status FROM health_guardian_consents WHERE consent_id=?").get(CONSENT_ID);
    const record = db.prepare("SELECT rag_enabled FROM health_knowledge WHERE id=?").get("child-record-01");
    assert.equal(consent.status, "revoked");
    assert.equal(record.rag_enabled, 0);

    const audit = db.prepare("SELECT action FROM health_guardian_consent_events WHERE consent_id=? ORDER BY rowid").all(CONSENT_ID);
    assert.deepEqual(audit.map(row => row.action), ["grant", "revoke"]);

    const after = await call(db, "/api/knowledge/search", {
      query: "pediatric fever", consent_id: CONSENT_ID
    });
    assert.equal(after.response.status, 403);

    const healthAssist = await call(db, "/api/health-assist", {
      consent_id: CONSENT_ID, question: "Explain fever"
    });
    assert.equal(healthAssist.response.status, 403);

    const replay = await call(db, "/api/guardian/consent", {
      action: "revoke", consent_id: CONSENT_ID, guardian_id: GUARDIAN_ID
    });
    assert.equal(replay.response.status, 200);
    assert.equal(replay.body.idempotent_replay, true);
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_guardian_consent_events WHERE consent_id=?").get(CONSENT_ID).n, 2);
  } finally { db.close(); }
});

test("another verified guardian cannot revoke consent owned by the original guardian", async () => {
  const db = makeDb();
  try {
    const granted = await call(db, "/api/guardian/consent", grantBody());
    assert.equal(granted.response.status, 201);
    const attacker = await call(db, "/api/guardian/consent", {
      action: "revoke", consent_id: CONSENT_ID, guardian_id: "attacker"
    }, { GUARDIAN_IDENTITY_VERIFIER: verifier({ guardianId: "attacker" }) });
    assert.equal(attacker.response.status, 403);
    assert.equal(db.prepare("SELECT status FROM health_guardian_consents WHERE consent_id=?").get(CONSENT_ID).status, "active");
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_guardian_consent_events WHERE consent_id=?").get(CONSENT_ID).n, 1);
  } finally { db.close(); }
});


test("P0 concurrent guardian revocations produce one audit event and an idempotent final state", async () => {
  const db = makeDb();
  try {
    const granted = await call(db, "/api/guardian/consent", grantBody());
    assert.equal(granted.response.status, 201);
    insertConsentBoundKnowledge(db);

    const revokeBody = {
      action: "revoke",
      consent_id: CONSENT_ID,
      guardian_id: GUARDIAN_ID
    };

    const results = await Promise.all([
      call(db, "/api/guardian/consent", revokeBody),
      call(db, "/api/guardian/consent", revokeBody)
    ]);

    assert.deepEqual(
      results.map(result => result.response.status).sort(),
      [200, 200]
    );

    const successCount = results.filter(result =>
      result.body.rag_disabled === true
    ).length;
    const replayCount = results.filter(result =>
      result.body.idempotent_replay === true
    ).length;

    assert.equal(successCount + replayCount, 2);
    assert.equal(successCount, 1);
    assert.equal(replayCount, 1);

    const consent = db.prepare(
      "SELECT status, last_revocation_event_id FROM health_guardian_consents WHERE consent_id=?"
    ).get(CONSENT_ID);

    const knowledge = db.prepare(
      "SELECT rag_enabled FROM health_knowledge WHERE id=?"
    ).get("child-record-01");

    const revokeEvents = db.prepare(
      "SELECT event_id, action FROM health_guardian_consent_events WHERE consent_id=? AND action='revoke'"
    ).all(CONSENT_ID);

    assert.equal(consent.status, "revoked");
    assert.ok(consent.last_revocation_event_id);
    assert.equal(knowledge.rag_enabled, 0);
    assert.equal(revokeEvents.length, 1);
    assert.equal(
      revokeEvents[0].event_id,
      consent.last_revocation_event_id
    );
  } finally {
    db.close();
  }
});

test("P0 guardian revocation rolls back consent, RAG, and audit when its batch fails", async () => {
  const db = makeDb();
  try {
    const granted = await call(db, "/api/guardian/consent", grantBody());
    assert.equal(granted.response.status, 201);
    insertConsentBoundKnowledge(db);

    const baseD1 = d1(db);

    // Simulate a D1 batch failure after the first statement has executed.
    // The test adapter rolls back the transaction, matching D1 batch atomicity.
    const failingD1 = {
      prepare(sql) {
        return baseD1.prepare(sql);
      },
      async batch(statements) {
        db.exec("BEGIN IMMEDIATE");
        try {
          db.prepare(statements[0].sql).run(...statements[0].values);
          throw new Error("synthetic P0 revoke batch failure");
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      }
    };

    const revoked = await call(
      db,
      "/api/guardian/consent",
      {
        action: "revoke",
        consent_id: CONSENT_ID,
        guardian_id: GUARDIAN_ID
      },
      { KNOWLEDGE_DB: failingD1 }
    );

    assert.equal(revoked.response.status, 503);

    const consent = db.prepare(
      "SELECT status, last_revocation_event_id FROM health_guardian_consents WHERE consent_id=?"
    ).get(CONSENT_ID);

    const knowledge = db.prepare(
      "SELECT rag_enabled FROM health_knowledge WHERE id=?"
    ).get("child-record-01");

    const events = db.prepare(
      "SELECT action FROM health_guardian_consent_events WHERE consent_id=? ORDER BY rowid"
    ).all(CONSENT_ID);

    assert.equal(consent.status, "active");
    assert.equal(consent.last_revocation_event_id, null);
    assert.equal(knowledge.rag_enabled, 1);
    assert.deepEqual(events.map(event => event.action), ["grant"]);
  } finally {
    db.close();
  }
});


test("P0 replay rejects revoked consent when its matching audit event is missing", async () => {
  const db = makeDb();
  try {
    const granted = await call(db, "/api/guardian/consent", grantBody());
    assert.equal(granted.response.status, 201);

    db.prepare(
      "UPDATE health_guardian_consents SET status='revoked', last_revocation_event_id=? WHERE consent_id=?"
    ).run("missing-revoke-audit", CONSENT_ID);

    const replay = await call(db, "/api/guardian/consent", {
      action: "revoke",
      consent_id: CONSENT_ID,
      guardian_id: GUARDIAN_ID
    });

    assert.equal(replay.response.status, 503);
    assert.match(replay.body.error, /missing its matching audit event/i);
    assert.equal(
      db.prepare("SELECT COUNT(*) AS n FROM health_guardian_consent_events WHERE consent_id=? AND action='revoke'")
        .get(CONSENT_ID).n,
      0
    );
  } finally {
    db.close();
  }
});

test("P0 replay rejects matching revoke audit while linked RAG remains enabled", async () => {
  const db = makeDb();
  try {
    const granted = await call(db, "/api/guardian/consent", grantBody());
    assert.equal(granted.response.status, 201);
    insertConsentBoundKnowledge(db);

    const eventId = "revoke-audit-rag-still-enabled";
    const now = new Date().toISOString();

    db.prepare(
      "UPDATE health_guardian_consents SET status='revoked', last_revocation_event_id=? WHERE consent_id=? AND guardian_id=?"
    ).run(eventId, CONSENT_ID, GUARDIAN_ID);

    db.prepare(
      "INSERT INTO health_guardian_consent_events (event_id, consent_id, guardian_id, action, consent_scope, verified_at) VALUES (?, ?, ?, 'revoke', ?, ?)"
    ).run(eventId, CONSENT_ID, GUARDIAN_ID, JSON.stringify(["health_assist", "knowledge_rag"]), now);

    const replay = await call(db, "/api/guardian/consent", {
      action: "revoke",
      consent_id: CONSENT_ID,
      guardian_id: GUARDIAN_ID
    });

    assert.equal(replay.response.status, 503);
    assert.match(replay.body.error, /RAG records are still enabled/i);

    assert.equal(
      db.prepare("SELECT rag_enabled FROM health_knowledge WHERE consent_id=?")
        .get(CONSENT_ID).rag_enabled,
      1
    );
  } finally {
    db.close();
  }
});