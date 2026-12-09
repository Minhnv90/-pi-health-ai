import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "../worker.js";

const ORIGIN = "https://healthcarebecbfa6251.pinet.com";
const ADMIN_TOKEN = "local-only-admin-fixture";
const REVIEWER_TOKEN = "local-only-reviewer-fixture";
const GUARDIAN_AUTH = "Bearer local-only-verified-guardian-fixture";
const GUARDIAN_ID = "guardian-fixture-001";

function applyMigrations(db) {
  for (const file of [
    "migrations/0001_knowledge.sql",
    "migrations/0002_health_rag_eligibility.sql",
    "migrations/0003_health_review_audit.sql",
    "migrations/0004_health_review_lifecycle.sql",
    "migrations/0005_health_review_events.sql",
    "migrations/0006_health_guardian_consent.sql",
    "migrations/0007_guardian_atomic_revoke.sql"
  ]) db.exec(readFileSync(file, "utf8"));
}

function makeD1(db) {
  return {
    prepare(sql) {
      return { bind(...values) {
        return {
          sql, values,
          async first() { return db.prepare(sql).get(...values) ?? null; },
          async run() { const result = db.prepare(sql).run(...values); return { meta: { changes: Number(result.changes) } }; },
          async all() { return { results: db.prepare(sql).all(...values) }; }
        };
      }};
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

function makeEnv(db) {
  return {
    ALLOWED_ORIGINS: ORIGIN,
    KNOWLEDGE_DB: makeD1(db),
    KNOWLEDGE_ADMIN_TOKEN: ADMIN_TOKEN,
    KNOWLEDGE_ADMIN_ID: "local-admin-fixture",
    KNOWLEDGE_REVIEWER_TOKEN: REVIEWER_TOKEN,
    KNOWLEDGE_REVIEWER_ID: "local-reviewer-fixture",
    GUARDIAN_IDENTITY_VERIFIER: {
      async fetch(request) {
        const auth = request.headers.get("Authorization");
        if (auth !== GUARDIAN_AUTH) return Response.json({ verified: false }, { status: 401 });
        const challenge = await request.json();
        return Response.json({ verified: true, guardian_id: GUARDIAN_ID, verified_subject_id: challenge.subject_id, is_guardian: true });
      }
    }
  };
}

async function call(db, path, body, authorization) {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
  if (authorization) headers.Authorization = authorization;
  const response = await worker.fetch(new Request("https://health-si.test" + path, {
    method: "POST", headers, body: JSON.stringify(body ?? {})
  }), makeEnv(db));
  return { response, data: await response.json() };
}

function sample(id, consentId) {
  return {
    id, title: "Child-safe health education fixture", topic: "health literacy",
    summary: "Synthetic consent-gated knowledge", body: "Non-clinical educational content for SQLite consent tests.",
    source_title: "Synthetic source", source_organization: "Internal test fixture",
    source_url: "https://example.org/health-fixture", consent_id: consentId,
    approval_status: "needs_review", rag_enabled: 0
  };
}

test("invalid adult or malformed child age is rejected before calling the guardian identity verifier", async () => {
  const db = new DatabaseSync(":memory:");
  let verifierCalls = 0;
  try {
    applyMigrations(db);
    const env = {
      ...makeEnv(db),
      GUARDIAN_IDENTITY_VERIFIER: {
        async fetch() {
          verifierCalls += 1;
          return Response.json({ verified: true, guardian_id: GUARDIAN_ID, is_guardian: true });
        }
      }
    };
    const response = await worker.fetch(new Request("https://health-si.test/api/guardian/consent", {
      method: "POST",
      headers: { Origin: ORIGIN, "Content-Type": "application/json", Authorization: GUARDIAN_AUTH },
      body: JSON.stringify({
        action: "grant", consent_id: "invalid-adult-consent", guardian_id: GUARDIAN_ID,
        subject_id: "pseudonymous-subject", subject_age: 18, consent_scope: ["health_assist"]
      })
    }), env);
    assert.equal(response.status, 400);
    assert.equal(verifierCalls, 0);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM health_guardian_consents").get().n, 0);
  } finally { db.close(); }
});

test("empty or whitespace-only subject IDs are rejected before calling the guardian identity verifier", async () => {
  const db = new DatabaseSync(":memory:");
  let verifierCalls = 0;
  try {
    applyMigrations(db);
    const env = {
      ...makeEnv(db),
      GUARDIAN_IDENTITY_VERIFIER: {
        async fetch() {
          verifierCalls += 1;
          return Response.json({ verified: true, guardian_id: GUARDIAN_ID, is_guardian: true });
        }
      }
    };
    for (const [consentId, subjectId] of [
      ["empty-subject", ""],
      ["whitespace-subject", "   "]
    ]) {
      const response = await worker.fetch(new Request("https://health-si.test/api/guardian/consent", {
        method: "POST",
        headers: { Origin: ORIGIN, "Content-Type": "application/json", Authorization: GUARDIAN_AUTH },
        body: JSON.stringify({
          action: "grant", consent_id: consentId, guardian_id: GUARDIAN_ID,
          subject_id: subjectId, subject_age: 12, consent_scope: ["health_assist"]
        })
      }), env);
      assert.equal(response.status, 400);
    }
    assert.equal(verifierCalls, 0);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM health_guardian_consents").get().n, 0);
  } finally { db.close(); }
});

test("fractional child age and empty consent scopes are rejected without verifier calls", async () => {
  const db = new DatabaseSync(":memory:");
  let verifierCalls = 0;
  try {
    applyMigrations(db);
    const env = {
      ...makeEnv(db),
      GUARDIAN_IDENTITY_VERIFIER: {
        async fetch() {
          verifierCalls += 1;
          return Response.json({ verified: true, guardian_id: GUARDIAN_ID, is_guardian: true });
        }
      }
    };
    for (const payload of [
      { action: "grant", consent_id: "fractional-age", guardian_id: GUARDIAN_ID, subject_id: "subject-a", subject_age: 12.5, consent_scope: ["health_assist"] },
      { action: "grant", consent_id: "empty-scopes", guardian_id: GUARDIAN_ID, subject_id: "subject-b", subject_age: 12, consent_scope: [] }
    ]) {
      const response = await worker.fetch(new Request("https://health-si.test/api/guardian/consent", {
        method: "POST",
        headers: { Origin: ORIGIN, "Content-Type": "application/json", Authorization: GUARDIAN_AUTH },
        body: JSON.stringify(payload)
      }), env);
      assert.equal(response.status, 400);
    }
    assert.equal(verifierCalls, 0);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM health_guardian_consents").get().n, 0);
  } finally { db.close(); }
});

test("verified guardian can grant a scoped child consent contract", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    applyMigrations(db);
    const result = await call(db, "/api/guardian/consent", {
      action: "grant", consent_id: "consent-child-001", guardian_id: GUARDIAN_ID, subject_id: "pseudonymous-child-001",
      subject_age: 12, consent_scope: ["health_assist", "knowledge_rag"]
    }, GUARDIAN_AUTH);
    assert.equal(result.response.status, 201);
    assert.equal(result.data.guardian_id, GUARDIAN_ID);
    assert.equal(result.data.subject_age, 12);
    assert.deepEqual(result.data.consent_scope, ["health_assist", "knowledge_rag"]);
    assert.equal(result.data.status, "active");
    assert.ok(result.data.verified_at);
    const row = db.prepare("SELECT * FROM health_guardian_consents WHERE consent_id=?").get("consent-child-001");
    assert.equal(row.guardian_id, GUARDIAN_ID);
    assert.equal(row.status, "active");
    assert.ok(row.verified_at);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM health_guardian_consent_events WHERE consent_id=?").get("consent-child-001").n, 1);
  } finally { db.close(); }
});

test("missing or unverified guardian identity is denied and creates no consent", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    applyMigrations(db);
    const result = await call(db, "/api/guardian/consent", {
      action: "grant", consent_id: "consent-no-guardian", subject_id: "pseudonymous-child-002",
      subject_age: 9, consent_scope: ["health_assist"]
    }, null);
    assert.equal(result.response.status, 403);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM health_guardian_consents").get().n, 0);
  } finally { db.close(); }
});

test("guardian revocation disables linked RAG immediately and appends immutable audit", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    applyMigrations(db);
    const granted = await call(db, "/api/guardian/consent", {
      action: "grant", consent_id: "consent-child-003", guardian_id: GUARDIAN_ID, subject_id: "pseudonymous-child-003",
      subject_age: 11, consent_scope: ["health_assist", "knowledge_rag"]
    }, GUARDIAN_AUTH);
    assert.equal(granted.response.status, 201);

    const submitted = await call(db, "/api/admin/knowledge/upsert", { record: sample("child-record-003", "consent-child-003") }, "Bearer " + ADMIN_TOKEN);
    assert.equal(submitted.response.status, 200);
    const approved = await call(db, "/api/admin/knowledge/review", {
      id: "child-record-003", action: "approve", rag_enabled: true,
      expected_version: 1, transition_id: "child-record-approve-003", reason_code: "SOURCE_VERIFIED"
    }, "Bearer " + REVIEWER_TOKEN);
    assert.equal(approved.response.status, 200);
    assert.equal(db.prepare("SELECT rag_enabled FROM health_knowledge WHERE id=?").get("child-record-003").rag_enabled, 1);

    const revoked = await call(db, "/api/guardian/consent", {
      action: "revoke", consent_id: "consent-child-003", guardian_id: GUARDIAN_ID
    }, GUARDIAN_AUTH);
    assert.equal(revoked.response.status, 200);
    assert.equal(revoked.data.status, "revoked");
    assert.equal(db.prepare("SELECT status FROM health_guardian_consents WHERE consent_id=?").get("consent-child-003").status, "revoked");
    assert.equal(db.prepare("SELECT rag_enabled FROM health_knowledge WHERE id=?").get("child-record-003").rag_enabled, 0);
    const events = db.prepare("SELECT action FROM health_guardian_consent_events WHERE consent_id=? ORDER BY rowid").all("consent-child-003");
    assert.deepEqual(events.map(row => row.action), ["grant", "revoke"]);
    assert.throws(() => db.prepare("UPDATE health_guardian_consent_events SET action='grant' WHERE consent_id=?").run("consent-child-003"), /append-only/);
    const rag = await call(db, "/api/knowledge/search", { query: "Synthetic consent gated" }, null);
    assert.equal(rag.response.status, 200);
    assert.equal(rag.data.count, 0);
  } finally { db.close(); }
});

test("health-assist rejects legacy boolean consent and revoked or out-of-scope contracts", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    applyMigrations(db);
    const legacy = await call(db, "/api/health-assist", { consent: true, question: "health" }, null);
    assert.equal(legacy.response.status, 400);

    const granted = await call(db, "/api/guardian/consent", {
      action: "grant", consent_id: "consent-scope-004", guardian_id: GUARDIAN_ID, subject_id: "pseudonymous-child-004",
      subject_age: 15, consent_scope: ["knowledge_rag"]
    }, GUARDIAN_AUTH);
    assert.equal(granted.response.status, 201);
    const outOfScope = await call(db, "/api/health-assist", { consent_id: "consent-scope-004", question: "health" }, null);
    assert.equal(outOfScope.response.status, 403);
  } finally { db.close(); }
});
