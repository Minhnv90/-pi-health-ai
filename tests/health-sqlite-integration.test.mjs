import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import worker from "../worker.js";

const ORIGIN = "https://healthcarebecbfa6251.pinet.com";
const ADMIN_TOKEN = "sqlite-admin-token";
const REVIEWER_TOKEN = "sqlite-reviewer-token";
const ADMIN_ID = "sqlite-submitter";
const REVIEWER_ID = "sqlite-reviewer";

function applyMigrations(db) {
  const root = resolve(".");
  for (const file of [
    "migrations/0001_knowledge.sql",
    "migrations/0002_health_rag_eligibility.sql",
    "migrations/0003_health_review_audit.sql",
    "migrations/0004_health_review_lifecycle.sql",
    "migrations/0005_health_review_events.sql"
  ]) {
    db.exec(readFileSync(join(root, file), "utf8"));
  }
}

function d1(db) {
  db.exec("PRAGMA busy_timeout = 5000");
  return {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            sql, values,
            async first() { return db.prepare(sql).get(...values) ?? null; },
            async run() {
              const result = db.prepare(sql).run(...values);
              return { meta: { changes: Number(result.changes) } };
            },
            async all() {
              return { results: db.prepare(sql).all(...values) };
            }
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

function env(db) {
  return {
    ALLOWED_ORIGINS: ORIGIN,
    KNOWLEDGE_DB: d1(db),
    KNOWLEDGE_ADMIN_TOKEN: ADMIN_TOKEN,
    KNOWLEDGE_ADMIN_ID: ADMIN_ID,
    KNOWLEDGE_REVIEWER_TOKEN: REVIEWER_TOKEN,
    KNOWLEDGE_REVIEWER_ID: REVIEWER_ID
  };
}

let syntheticTransitionCounter = 0;
async function call(db, path, body, token) {
  if (path === "/api/admin/knowledge/review" && body?.id) {
    const current = db.prepare("SELECT version FROM health_knowledge WHERE id=?").get(body.id);
    const action = body.action || "approve";
    body = { ...body, expected_version: body.expected_version ?? current?.version ?? 1,
      transition_id: body.transition_id ?? ("legacy_" + action + "_" + body.id + "_" + (++syntheticTransitionCounter)),
      reason_code: body.reason_code ?? (action === "approve" ? "SOURCE_VERIFIED" : action === "reject" ? "SOURCE_INCOMPLETE" : "REVIEW_REVOKED") };
  }
  const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const request = new Request("https://health-si.test" + path, {
    method: "POST", headers, body: JSON.stringify(body ?? {})
  });
  const response = await worker.fetch(request, env(db));
  return { response, data: await response.json() };
}

function sample(id, extra = {}) {
  return {
    id, title: "SQLite integration record", topic: "health literacy",
    summary: "SQLite integration", body: "Educational content for a safe SQL integration test.",
    source_title: "Public health guide", source_organization: "Example health agency",
    source_url: "https://example.org/health", approval_status: "needs_review",
    rag_enabled: 0, ...extra
  };
}

function insertLegacyRow(db) {
  db.prepare(`INSERT INTO health_knowledge
    (id,title,topic,summary,body,source_title,source_organization,source_url)
    VALUES (?,?,?,?,?,?,?,?)`).run(
    "legacy", "Legacy row", "health", "old row", "Legacy educational content",
    "Old source", "Old organization", "https://example.org/legacy"
  );
}

test("SQLite executes migrations 0001→0004 in order and preserves legacy rows with RAG disabled", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(readFileSync("migrations/0001_knowledge.sql", "utf8"));
    insertLegacyRow(db);
    for (const file of [
      "migrations/0002_health_rag_eligibility.sql",
      "migrations/0003_health_review_audit.sql",
      "migrations/0004_health_review_lifecycle.sql"
    ]) db.exec(readFileSync(file, "utf8"));

    const columns = new Set(db.prepare("PRAGMA table_info(health_knowledge)").all().map(row => row.name));
    for (const column of [
      "rag_enabled", "approved_by", "approved_at", "created_by",
      "review_action", "reviewed_by", "reviewed_at", "review_reason"
    ]) assert.ok(columns.has(column), "missing migrated column: " + column);

    const legacy = db.prepare("SELECT * FROM health_knowledge WHERE id = ?").get("legacy");
    assert.equal(legacy.approval_status, "draft");
    assert.equal(legacy.rag_enabled, 0);
    assert.equal(legacy.created_by, null);
    assert.equal(legacy.approved_by, null);
  } finally {
    db.close();
  }
});

test("real SQLite worker runtime enforces submit → review → RAG eligibility and reject/revoke transitions", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    applyMigrations(db);

    // Simulate a legacy row that predates reviewer identity and audit events.
    // Even if a bad manual edit flips rag_enabled, it must remain ineligible.
    db.prepare(`INSERT INTO health_knowledge
      (id,title,topic,summary,body,source_title,source_organization,source_url,approval_status,rag_enabled,review_due_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
      "legacy-approved", "Legacy SQLite record", "health", "Legacy SQLite", "Legacy SQLite body",
      "Legacy source", "Legacy organization", "https://example.org/legacy", "approved", 1, "2099-12-31T23:59:59Z"
    );

    const submitted = await call(db, "/api/admin/knowledge/upsert", { record: sample("approved-record", { review_due_at: "2099-12-31T23:59:59Z" }) }, ADMIN_TOKEN);
    assert.equal(submitted.response.status, 200);
    let row = db.prepare("SELECT * FROM health_knowledge WHERE id = ?").get("approved-record");
    assert.equal(row.approval_status, "needs_review");
    assert.equal(row.rag_enabled, 0);
    assert.equal(row.created_by, ADMIN_ID);

    const hidden = await call(db, "/api/knowledge/search", { query: "SQLite" });
    assert.equal(hidden.response.status, 200);
    assert.equal(hidden.data.count, 0);

    const approved = await call(db, "/api/admin/knowledge/review", {
      id: "approved-record", action: "approve", rag_enabled: true, reviewer: "client-spoof"
    }, REVIEWER_TOKEN);
    assert.equal(approved.response.status, 200);
    row = db.prepare("SELECT * FROM health_knowledge WHERE id = ?").get("approved-record");
    assert.equal(row.approval_status, "approved");
    assert.equal(row.rag_enabled, 1);
    assert.equal(row.approved_by, REVIEWER_ID);
    assert.equal(row.reviewed_by, REVIEWER_ID);
    assert.equal(row.review_action, "approve");
    assert.ok(row.approved_at);
    assert.ok(row.reviewed_at);

    const visible = await call(db, "/api/knowledge/search", { query: "SQLite" });
    assert.equal(visible.response.status, 200);
    assert.deepEqual(visible.data.records.map(record => record.id), ["approved-record"]);

    const rejectedInsert = await call(db, "/api/admin/knowledge/upsert", { record: sample("rejected-record") }, ADMIN_TOKEN);
    assert.equal(rejectedInsert.response.status, 200);
    const rejected = await call(db, "/api/admin/knowledge/review", {
      id: "rejected-record", action: "reject", reason: "Insufficient evidence"
    }, REVIEWER_TOKEN);
    assert.equal(rejected.response.status, 200);
    row = db.prepare("SELECT * FROM health_knowledge WHERE id = ?").get("rejected-record");
    assert.equal(row.approval_status, "rejected");
    assert.equal(row.rag_enabled, 0);
    assert.equal(row.review_action, "reject");
    assert.equal(row.reviewed_by, REVIEWER_ID);

    const revoked = await call(db, "/api/admin/knowledge/review", {
      id: "approved-record", action: "revoke", reason: "Evidence withdrawn"
    }, REVIEWER_TOKEN);
    assert.equal(revoked.response.status, 200);
    row = db.prepare("SELECT * FROM health_knowledge WHERE id = ?").get("approved-record");
    assert.equal(row.approval_status, "revoked");
    assert.equal(row.rag_enabled, 0);
    assert.equal(row.approved_by, null);
    assert.equal(row.approved_at, null);
    assert.equal(row.review_action, "revoke");

    const hiddenAfterRevoke = await call(db, "/api/knowledge/search", { query: "SQLite" });
    assert.equal(hiddenAfterRevoke.data.count, 0);
  } finally {
    db.close();
  }
});

test("RAG rejects impossible future calendar dates before SQL LIMIT", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    applyMigrations(db);
    const insert = db.prepare(`
      INSERT INTO health_knowledge
        (id,title,topic,summary,body,source_title,source_organization,source_url,approval_status,rag_enabled,review_due_at,modified_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    `);
    for (let i = 0; i < 8; i++) {
      insert.run(
        `invalid-future-${i}`, "Starvation deadline record", "health literacy",
        "Starvation deadline", "Starvation deadline educational body",
        "Public health guide", "Example health agency", "https://example.org/health",
        "approved", 1, "2099-02-30T00:00:00Z",
        `2026-12-11T00:00:0${7 - i}.000Z`
      );
    }
    insert.run(
      "valid-after-invalids", "Starvation deadline record", "health literacy",
      "Starvation deadline", "Starvation deadline educational body",
      "Public health guide", "Example health agency", "https://example.org/health",
      "approved", 1, "2099-12-31T23:59:59Z", "2026-12-10T00:00:00.000Z"
    );
    db.prepare(`UPDATE health_knowledge SET version=2, last_transition_id=?,
      created_by=?, approved_by=?, approved_at=?, reviewer=?, review_action='approve',
      reviewed_by=?, reviewed_at=? WHERE id=?`).run(
      "valid-approve", "sqlite-submitter", "sqlite-reviewer", "2026-12-11T00:00:00Z",
      "sqlite-reviewer", "sqlite-reviewer", "2026-12-11T00:00:00Z", "valid-after-invalids"
    );
    db.prepare(`INSERT INTO health_knowledge_review_events
      (event_id,knowledge_id,transition_id,record_version,from_status,to_status,action,actor_id,author_id,reason_code,rag_enabled)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
      "event-valid", "valid-after-invalids", "valid-approve", 2, "needs_review", "approved",
      "approve", "sqlite-reviewer", "sqlite-submitter", "SOURCE_VERIFIED", 1
    );

    const result = await call(db, "/api/knowledge/search", { query: "starvation" });
    assert.equal(result.response.status, 200);
    assert.deepEqual(result.data.records.map(record => record.id), ["valid-after-invalids"]);
  } finally {
    db.close();
  }
});

test("two competing reviewer requests against separate SQLite connections yield exactly one state transition", async () => {
  const directory = mkdtempSync(join(tmpdir(), "health-si-sqlite-race-"));
  const file = join(directory, "health.sqlite");
  const first = new DatabaseSync(file);
  const second = new DatabaseSync(file);
  try {
    applyMigrations(first);
    const submitted = await call(first, "/api/admin/knowledge/upsert", { record: sample("race-record") }, ADMIN_TOKEN);
    assert.equal(submitted.response.status, 200);

    const results = await Promise.all([
      call(first, "/api/admin/knowledge/review", { id: "race-record", action: "approve", rag_enabled: true }, REVIEWER_TOKEN),
      call(second, "/api/admin/knowledge/review", { id: "race-record", action: "approve", rag_enabled: true }, REVIEWER_TOKEN)
    ]);
    assert.deepEqual(results.map(result => result.response.status).sort(), [200, 409]);

    const row = first.prepare("SELECT * FROM health_knowledge WHERE id = ?").get("race-record");
    assert.equal(row.approval_status, "approved");
    assert.equal(row.rag_enabled, 1);
    assert.equal(row.review_action, "approve");
    assert.equal(row.reviewed_by, REVIEWER_ID);
  } finally {
    first.close();
    second.close();
    rmSync(directory, { recursive: true, force: true });
  }
});


test("real SQLite rejects unauthorized review, legacy submitter-less rows, and repeated transitions", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    applyMigrations(db);
    insertLegacyRow(db);
    db.prepare("UPDATE health_knowledge SET approval_status = 'needs_review' WHERE id = ?").run("legacy");

    const unauthorized = await call(db, "/api/admin/knowledge/review", {
      id: "legacy", action: "approve", rag_enabled: true
    }, ADMIN_TOKEN);
    assert.equal(unauthorized.response.status, 401);

    const legacyReview = await call(db, "/api/admin/knowledge/review", {
      id: "legacy", action: "approve", rag_enabled: true
    }, REVIEWER_TOKEN);
    assert.equal(legacyReview.response.status, 409);
    let row = db.prepare("SELECT * FROM health_knowledge WHERE id = ?").get("legacy");
    assert.equal(row.approval_status, "needs_review");
    assert.equal(row.rag_enabled, 0);
    assert.equal(row.created_by, null);

    const submitted = await call(db, "/api/admin/knowledge/upsert", { record: sample("repeat-review") }, ADMIN_TOKEN);
    assert.equal(submitted.response.status, 200);
    const firstReview = await call(db, "/api/admin/knowledge/review", {
      id: "repeat-review", action: "reject", reason: "Not sufficiently sourced"
    }, REVIEWER_TOKEN);
    assert.equal(firstReview.response.status, 200);
    const secondReview = await call(db, "/api/admin/knowledge/review", {
      id: "repeat-review", action: "approve", rag_enabled: true
    }, REVIEWER_TOKEN);
    assert.equal(secondReview.response.status, 409);
    row = db.prepare("SELECT * FROM health_knowledge WHERE id = ?").get("repeat-review");
    assert.equal(row.approval_status, "rejected");
    assert.equal(row.rag_enabled, 0);
    assert.equal(row.review_action, "reject");
  } finally {
    db.close();
  }
});

test("real SQLite resubmission resets RAG eligibility and retains prior review audit metadata", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    applyMigrations(db);
    const submitted = await call(db, "/api/admin/knowledge/upsert", { record: sample("audit-retain") }, ADMIN_TOKEN);
    assert.equal(submitted.response.status, 200);
    const approved = await call(db, "/api/admin/knowledge/review", {
      id: "audit-retain", action: "approve", rag_enabled: true, reason: "Verified source"
    }, REVIEWER_TOKEN);
    assert.equal(approved.response.status, 200);
    const before = db.prepare("SELECT * FROM health_knowledge WHERE id = ?").get("audit-retain");

    const resubmitted = await call(db, "/api/admin/knowledge/upsert", {
      record: sample("audit-retain", { body: "Updated educational content requiring review." })
    }, ADMIN_TOKEN);
    assert.equal(resubmitted.response.status, 200);
    const after = db.prepare("SELECT * FROM health_knowledge WHERE id = ?").get("audit-retain");
    assert.equal(after.approval_status, "needs_review");
    assert.equal(after.rag_enabled, 0);
    assert.equal(after.created_by, ADMIN_ID);
    assert.equal(after.approved_by, before.approved_by);
    assert.equal(after.approved_at, before.approved_at);
    assert.equal(after.review_action, "approve");
    assert.equal(after.reviewed_by, REVIEWER_ID);
    assert.equal(after.reviewed_at, before.reviewed_at);
    assert.equal(after.review_reason, "SOURCE_VERIFIED");

    const hidden = await call(db, "/api/knowledge/search", { query: "SQLite" });
    assert.equal(hidden.data.count, 0);
  } finally {
    db.close();
  }
});
