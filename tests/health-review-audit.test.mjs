import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "../worker.js";

const ORIGIN = "https://health-si.synthetic.test";
const ADMIN_TOKEN = "synthetic-admin-token";
const REVIEWER_TOKEN = "synthetic-reviewer-token";
const SEARCH_TOKEN = "synthetic-search-token";
const ADMIN_ID = "synthetic-author";
const REVIEWER_ID = "synthetic-reviewer";

function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const file of [
    "migrations/0001_knowledge.sql",
    "migrations/0002_health_rag_eligibility.sql",
    "migrations/0003_health_review_audit.sql",
    "migrations/0004_health_review_lifecycle.sql",
    "migrations/0005_health_review_events.sql",
    "migrations/0006_health_submission_events.sql"
  ]) db.exec(readFileSync(file, "utf8"));
  return db;
}

function d1(db) {
  return {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            sql, values,
            async run() {
              const result = db.prepare(sql).run(...values);
              return { meta: { changes: Number(result.changes) } };
            },
            async first() {
              return db.prepare(sql).get(...values) ?? null;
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

function env(db, overrides = {}) {
  return {
    ALLOWED_ORIGINS: ORIGIN,
    KNOWLEDGE_DB: d1(db),
    KNOWLEDGE_ADMIN_TOKEN: ADMIN_TOKEN,
    KNOWLEDGE_ADMIN_ID: ADMIN_ID,
    KNOWLEDGE_REVIEWER_TOKEN: REVIEWER_TOKEN,
    KNOWLEDGE_REVIEWER_ID: REVIEWER_ID,
    KNOWLEDGE_SEARCH_TOKEN: SEARCH_TOKEN,
    ...overrides
  };
}

function makeRateLimiter(maxRequests = 30) {
  let calls = 0;
  const keys = [];
  return {
    keys,
    get calls() { return calls; },
    async limit({ key }) {
      calls += 1;
      keys.push(key);
      return { success: calls <= maxRequests };
    }
  };
}

async function call(db, path, body, token = REVIEWER_TOKEN, overrides = {}) {
  const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await worker.fetch(new Request("https://health-si.synthetic.test" + path, {
    method: "POST", headers, body: JSON.stringify(body ?? {})
  }), env(db, overrides));
  return { response, data: await response.json() };
}

function sample(id, extra = {}) {
  return {
    id, title: "Synthetic review record", topic: "health literacy",
    summary: "Synthetic-only test fixture", body: "Synthetic educational text.",
    source_title: "Synthetic public guide", source_organization: "Synthetic organization",
    source_url: "https://example.invalid/synthetic", ...extra
  };
}

async function submit(db, id, overrides = {}) {
  const response = await call(db, "/api/admin/knowledge/upsert", { record: sample(id) }, ADMIN_TOKEN, overrides);
  assert.equal(response.response.status, 200);
}

test("migration adds versioning, append-only event table, index and triggers", () => {
  const db = makeDb();
  try {
    const columns = new Set(db.prepare("PRAGMA table_info(health_knowledge)").all().map(row => row.name));
    assert.ok(columns.has("version"));
    assert.ok(columns.has("last_transition_id"));
    const legacy = db.prepare("SELECT version, last_transition_id FROM health_knowledge").all();
    assert.deepEqual(legacy, []);
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name=?").get("idx_health_review_events_knowledge_version"));
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND name=?").get("health_review_events_no_update"));
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND name=?").get("health_review_events_no_delete"));
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND name=?").get("health_review_batch_guard_requires_event"));
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND name=?").get("health_review_batch_guard_auto_cleanup"));
  } finally { db.close(); }
});

test("review transition writes version 2 and exactly one immutable audit event", async () => {
  const db = makeDb();
  try {
    await submit(db, "record-approve");
    const result = await call(db, "/api/admin/knowledge/review", {
      id: "record-approve", action: "approve", rag_enabled: true,
      expected_version: 1, transition_id: "transition_approve_001", reason_code: "SOURCE_VERIFIED"
    });
    assert.equal(result.response.status, 200);
    assert.equal(result.data.record_version, 2);
    const row = db.prepare("SELECT approval_status, rag_enabled, version, last_transition_id FROM health_knowledge WHERE id=?").get("record-approve");
    assert.deepEqual({ ...row }, { approval_status: "approved", rag_enabled: 1, version: 2, last_transition_id: "transition_approve_001" });
    const events = db.prepare("SELECT * FROM health_knowledge_review_events WHERE knowledge_id=?").all("record-approve");
    assert.equal(events.length, 1);
    assert.equal(events[0].record_version, 2);
    assert.equal(events[0].actor_id, REVIEWER_ID);
    assert.equal(events[0].author_id, ADMIN_ID);
    assert.equal(events[0].reason_code, "SOURCE_VERIFIED");
  } finally { db.close(); }
});

test("invalid reason code, version and transition syntax fail before a write", async () => {
  const db = makeDb();
  try {
    await submit(db, "invalid-fields");
    const cases = [
      { expected_version: 1, transition_id: "valid_001", reason_code: "FREE_TEXT" },
      { expected_version: 0, transition_id: "valid_002", reason_code: "SOURCE_VERIFIED" },
      { expected_version: 1, transition_id: "contains:colon", reason_code: "SOURCE_VERIFIED" }
    ];
    for (const fields of cases) {
      const result = await call(db, "/api/admin/knowledge/review", { id: "invalid-fields", action: "approve", ...fields });
      assert.equal(result.response.status, 400);
    }
    const row = db.prepare("SELECT version, approval_status FROM health_knowledge WHERE id=?").get("invalid-fields");
    assert.deepEqual({ ...row }, { version: 1, approval_status: "needs_review" });
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_review_events").get().n, 0);
  } finally { db.close(); }
});

test("reason_code allowlist is strictly bound to each review action", async () => {
  const db = makeDb();
  try {
    await submit(db, "action-bound");
    const invalid = [
      { action: "approve", reason_code: "SOURCE_INCOMPLETE" },
      { action: "approve", reason_code: "REVIEW_REVOKED" },
      { action: "reject", reason_code: "SOURCE_VERIFIED" },
      { action: "reject", reason_code: "REVIEW_REVOKED" },
      { action: "revoke", reason_code: "CONTENT_REVIEWED" },
      { action: "revoke", reason_code: "DUPLICATE_RECORD" }
    ];
    for (const [index, fields] of invalid.entries()) {
      const result = await call(db, "/api/admin/knowledge/review", {
        id: "action-bound", expected_version: 1,
        transition_id: "wrong_reason_" + index, ...fields
      });
      assert.equal(result.response.status, 400, fields.action + ":" + fields.reason_code);
    }
    const row = db.prepare("SELECT version, approval_status FROM health_knowledge WHERE id=?").get("action-bound");
    assert.deepEqual({ ...row }, { version: 1, approval_status: "needs_review" });
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_review_events").get().n, 0);
  } finally { db.close(); }
});

test("transition_id accepts 1 and 128 allowed characters and rejects empty, 129 and invalid characters", async () => {
  const db = makeDb();
  try {
    await submit(db, "one-character");
    const one = await call(db, "/api/admin/knowledge/review", {
      id: "one-character", action: "approve", expected_version: 1,
      transition_id: "x", reason_code: "SOURCE_VERIFIED"
    });
    assert.equal(one.response.status, 200);

    await submit(db, "max-length");
    const maximum = "A".repeat(128);
    const max = await call(db, "/api/admin/knowledge/review", {
      id: "max-length", action: "approve", expected_version: 1,
      transition_id: maximum, reason_code: "CONTENT_REVIEWED"
    });
    assert.equal(max.response.status, 200);

    await submit(db, "invalid-length");
    for (const [index, transition_id] of ["", "B".repeat(129), "bad:value", "has space"].entries()) {
      const result = await call(db, "/api/admin/knowledge/review", {
        id: "invalid-length", action: "approve", expected_version: 1,
        transition_id, reason_code: "SOURCE_VERIFIED"
      });
      assert.equal(result.response.status, 400, "invalid transition_id case " + index);
    }
    assert.equal(db.prepare("SELECT version FROM health_knowledge WHERE id=?").get("invalid-length").version, 1);
  } finally { db.close(); }
});

test("stale expected_version returns 409 and creates no phantom event", async () => {
  const db = makeDb();
  try {
    await submit(db, "stale-version");
    const result = await call(db, "/api/admin/knowledge/review", {
      id: "stale-version", action: "approve", expected_version: 2,
      transition_id: "transition_stale_001", reason_code: "SOURCE_VERIFIED"
    });
    assert.equal(result.response.status, 409);
    assert.equal(db.prepare("SELECT version FROM health_knowledge WHERE id=?").get("stale-version").version, 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_review_events").get().n, 0);
  } finally { db.close(); }
});

test("same authorized transition_id replay is idempotent; mismatched replay is rejected", async () => {
  const db = makeDb();
  try {
    await submit(db, "idempotent");
    const request = { id: "idempotent", action: "approve", rag_enabled: false, expected_version: 1, transition_id: "transition_replay_001", reason_code: "CONTENT_REVIEWED" };
    const first = await call(db, "/api/admin/knowledge/review", request);
    const replay = await call(db, "/api/admin/knowledge/review", request);
    const mismatchedRagReplay = await call(db, "/api/admin/knowledge/review", { ...request, rag_enabled: true });
    const mismatch = await call(db, "/api/admin/knowledge/review", { ...request, reason_code: "SOURCE_VERIFIED" });
    assert.equal(first.response.status, 200);
    assert.equal(first.data.idempotent_replay, false);
    assert.equal(first.data.rag_enabled, false);
    assert.equal(replay.response.status, 200);
    assert.equal(replay.data.idempotent_replay, true);
    assert.equal(replay.data.rag_enabled, false);
    assert.equal(mismatchedRagReplay.response.status, 409);
    assert.equal(mismatch.response.status, 409);
    assert.equal(db.prepare("SELECT rag_enabled FROM health_knowledge WHERE id=?").get("idempotent").rag_enabled, 0);
    assert.equal(db.prepare("SELECT rag_enabled FROM health_knowledge_review_events WHERE transition_id=?").get("transition_replay_001").rag_enabled, 0);
    assert.equal(db.prepare("SELECT version FROM health_knowledge WHERE id=?").get("idempotent").version, 2);
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_review_events").get().n, 1);
  } finally { db.close(); }
});

test("self-review is rejected using server-configured reviewer identity", async () => {
  const db = makeDb();
  try {
    await submit(db, "self-review");
    db.prepare("UPDATE health_knowledge SET created_by=? WHERE id=?").run(REVIEWER_ID, "self-review");
    const result = await call(db, "/api/admin/knowledge/review", {
      id: "self-review", action: "approve", expected_version: 1,
      transition_id: "transition_self_001", reason_code: "SOURCE_VERIFIED"
    });
    assert.equal(result.response.status, 409);
    assert.equal(db.prepare("SELECT version FROM health_knowledge WHERE id=?").get("self-review").version, 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_review_events").get().n, 0);
  } finally { db.close(); }
});

test("two competing reviews with the same expected_version yield one winner and one 409", async () => {
  const db = makeDb();
  try {
    await submit(db, "concurrent");
    const requests = ["transition_race_001", "transition_race_002"].map(transition_id =>
      call(db, "/api/admin/knowledge/review", {
        id: "concurrent", action: "approve", expected_version: 1,
        transition_id, reason_code: "SOURCE_VERIFIED"
      })
    );
    const results = await Promise.all(requests);
    assert.deepEqual(results.map(x => x.response.status).sort(), [200, 409]);
    assert.equal(db.prepare("SELECT version FROM health_knowledge WHERE id=?").get("concurrent").version, 2);
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_review_events WHERE knowledge_id=?").get("concurrent").n, 1);
  } finally { db.close(); }
});

test("SQLite batch rolls back the knowledge update when event insertion raises an error", async () => {
  const db = makeDb();
  try {
    await submit(db, "rollback");
    db.exec(`CREATE TRIGGER fail_review_event BEFORE INSERT ON health_knowledge_review_events
      BEGIN SELECT RAISE(ABORT, 'synthetic audit insert failure'); END;`);
    const result = await call(db, "/api/admin/knowledge/review", {
      id: "rollback", action: "approve", expected_version: 1,
      transition_id: "transition_rollback_001", reason_code: "SOURCE_VERIFIED"
    });
    assert.equal(result.response.status, 503);
    const row = db.prepare("SELECT version, approval_status, last_transition_id FROM health_knowledge WHERE id=?").get("rollback");
    assert.deepEqual({ ...row }, { version: 1, approval_status: "needs_review", last_transition_id: null });
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_review_events").get().n, 0);
  } finally { db.close(); }
});

test("zero-row event INSERT is converted to SQL error and rolls back the preceding UPDATE", async () => {
  const db = makeDb();
  try {
    await submit(db, "zero-event");
    db.exec("CREATE TRIGGER ignore_review_event BEFORE INSERT ON health_knowledge_review_events BEGIN SELECT RAISE(IGNORE); END;");
    const result = await call(db, "/api/admin/knowledge/review", {
      id: "zero-event", action: "approve", expected_version: 1,
      transition_id: "transition_zero_event_001", reason_code: "SOURCE_VERIFIED"
    });
    assert.equal(result.response.status, 503);
    const row = db.prepare("SELECT version, approval_status, last_transition_id FROM health_knowledge WHERE id=?").get("zero-event");
    assert.deepEqual({ ...row }, { version: 1, approval_status: "needs_review", last_transition_id: null });
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_review_events").get().n, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_review_batch_guard").get().n, 0);
  } finally { db.close(); }
});
test("append-only triggers reject UPDATE and DELETE of review events", async () => {
  const db = makeDb();
  try {
    await submit(db, "immutable");
    const result = await call(db, "/api/admin/knowledge/review", {
      id: "immutable", action: "reject", expected_version: 1,
      transition_id: "transition_immutable_001", reason_code: "CONTENT_UNSAFE"
    });
    assert.equal(result.response.status, 200);
    assert.throws(() => db.prepare("UPDATE health_knowledge_review_events SET reason_code='POLICY_VIOLATION'").run(), /append-only/);
    assert.throws(() => db.prepare("DELETE FROM health_knowledge_review_events").run(), /append-only/);
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_review_events").get().n, 1);
  } finally { db.close(); }
});

test("H-03 rejects unsafe maximum expected_version before any write", async () => {
  const db = makeDb();
  try {
    await submit(db, "version-boundary");
    for (const expected_version of [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1, 0, -1, 1.5, "1", null]) {
      const result = await call(db, "/api/admin/knowledge/review", {
        id: "version-boundary", action: "approve", expected_version,
        transition_id: "boundary_" + String(expected_version).replace(/[^A-Za-z0-9]/g, "x").slice(0, 20),
        reason_code: "SOURCE_VERIFIED"
      });
      assert.equal(result.response.status, 400);
    }
    for (const expected_version of [1, Number.MAX_SAFE_INTEGER - 2, Number.MAX_SAFE_INTEGER - 1]) {
      const result = await call(db, "/api/admin/knowledge/review", {
        id: "version-boundary", action: "approve", expected_version,
        transition_id: "safe_" + String(expected_version),
        reason_code: "SOURCE_VERIFIED"
      });
      assert.equal(result.response.status, expected_version === 1 ? 200 : 409);
    }
    assert.equal(db.prepare("SELECT version FROM health_knowledge WHERE id=?").get("version-boundary").version, 2);
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_review_events WHERE knowledge_id=?").get("version-boundary").n, 1);
  } finally { db.close(); }
});

test("H-04/H-05 resubmission increments version, writes one immutable event and clears prior review metadata", async () => {
  const db = makeDb();
  try {
    await submit(db, "resubmit-lifecycle");
    const approved = await call(db, "/api/admin/knowledge/review", {
      id: "resubmit-lifecycle", action: "approve", rag_enabled: true,
      expected_version: 1, transition_id: "approve_before_resubmit", reason_code: "SOURCE_VERIFIED"
    });
    assert.equal(approved.response.status, 200);
    const record = sample("resubmit-lifecycle", { title: "Updated title", body: "Updated synthetic educational text." });
    record.submission_id = "submission_lifecycle_001";
    const request = { record, expected_version: 2 };
    const first = await call(db, "/api/admin/knowledge/upsert", request, ADMIN_TOKEN);
    assert.equal(first.response.status, 200);
    assert.equal(first.data.record_version, 3);
    assert.equal(first.data.resubmitted, true);
    const row = db.prepare("SELECT title, approval_status, rag_enabled, reviewer, approved_by, approved_at, review_action, reviewed_by, reviewed_at, review_reason, version, last_transition_id, last_submission_id, created_by FROM health_knowledge WHERE id=?").get("resubmit-lifecycle");
    assert.deepEqual({ ...row }, {
      title: "Updated title", approval_status: "needs_review", rag_enabled: 0,
      reviewer: "", approved_by: null, approved_at: null, review_action: null,
      reviewed_by: null, reviewed_at: null, review_reason: null, version: 3,
      last_transition_id: null, last_submission_id: "submission_lifecycle_001", created_by: ADMIN_ID
    });
    const events = db.prepare("SELECT * FROM health_knowledge_submission_events WHERE knowledge_id=?").all("resubmit-lifecycle");
    assert.equal(events.length, 1);
    assert.equal(events[0].record_version, 3);
    assert.equal(events[0].author_id, ADMIN_ID);
    const replay = await call(db, "/api/admin/knowledge/upsert", request, ADMIN_TOKEN);
    assert.equal(replay.response.status, 200);
    assert.equal(replay.data.idempotent_replay, true);
    const changedReplay = await call(db, "/api/admin/knowledge/upsert", {
      record: { ...record, body: "Different payload." }, expected_version: 2
    }, ADMIN_TOKEN);
    assert.equal(changedReplay.response.status, 409);
    assert.equal(db.prepare("SELECT version FROM health_knowledge WHERE id=?").get("resubmit-lifecycle").version, 3);
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_submission_events WHERE knowledge_id=?").get("resubmit-lifecycle").n, 1);
  } finally { db.close(); }
});

test("H-04 resubmission audit failure rolls back content and version together", async () => {
  const db = makeDb();
  try {
    await submit(db, "resubmit-rollback");
    db.exec("CREATE TRIGGER fail_submission_event BEFORE INSERT ON health_knowledge_submission_events BEGIN SELECT RAISE(ABORT, 'synthetic submission audit failure'); END;");
    const result = await call(db, "/api/admin/knowledge/upsert", {
      record: { ...sample("resubmit-rollback", { title: "Must not commit" }), submission_id: "submission_rollback_001" },
      expected_version: 1
    }, ADMIN_TOKEN);
    assert.equal(result.response.status, 503);
    const row = db.prepare("SELECT title, version, approval_status, rag_enabled, last_submission_id FROM health_knowledge WHERE id=?").get("resubmit-rollback");
    assert.deepEqual({ ...row }, {
      title: "Synthetic review record", version: 1, approval_status: "needs_review",
      rag_enabled: 0, last_submission_id: null
    });
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_submission_events").get().n, 0);
  } finally { db.close(); }
});

test("H-07 replay rejects a changed record author and still accepts an exact author replay", async () => {
  const db = makeDb();
  try {
    await submit(db, "author-replay");
    const request = {
      id: "author-replay", action: "approve", expected_version: 1,
      transition_id: "author_replay_001", reason_code: "SOURCE_VERIFIED"
    };
    const first = await call(db, "/api/admin/knowledge/review", request);
    assert.equal(first.response.status, 200);
    const exact = await call(db, "/api/admin/knowledge/review", request);
    assert.equal(exact.response.status, 200);
    assert.equal(exact.data.idempotent_replay, true);
    db.prepare("UPDATE health_knowledge SET created_by=? WHERE id=?").run("different-author", "author-replay");
    const changedAuthor = await call(db, "/api/admin/knowledge/review", request);
    assert.equal(changedAuthor.response.status, 409);
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_review_events WHERE transition_id=?").get(request.transition_id).n, 1);
  } finally { db.close(); }
});

test("H-06 knowledge search is default-deny, authenticated and rate limited", async () => {
  const db = makeDb();
  try {
    await submit(db, "search-approved");
    await submit(db, "search-not-rag");
    const approved = await call(db, "/api/admin/knowledge/review", {
      id: "search-approved", action: "approve", rag_enabled: true,
      expected_version: 1, transition_id: "search_approve_001", reason_code: "SOURCE_VERIFIED"
    });
    assert.equal(approved.response.status, 200);
    const approvedNoRag = await call(db, "/api/admin/knowledge/review", {
      id: "search-not-rag", action: "approve", rag_enabled: false,
      expected_version: 1, transition_id: "search_approve_002", reason_code: "SOURCE_VERIFIED"
    });
    assert.equal(approvedNoRag.response.status, 200);

    const limiter = makeRateLimiter(30);
    const missing = await call(db, "/api/knowledge/search", { query: "Synthetic" }, null, { SEARCH_RATE_LIMITER: limiter });
    const wrong = await call(db, "/api/knowledge/search", { query: "Synthetic" }, "wrong-search-token", { SEARCH_RATE_LIMITER: limiter });
    const reusedAdmin = await call(db, "/api/knowledge/search", { query: "Synthetic" }, ADMIN_TOKEN, { KNOWLEDGE_SEARCH_TOKEN: ADMIN_TOKEN, SEARCH_RATE_LIMITER: limiter });
    const missingConfig = await call(db, "/api/knowledge/search", { query: "Synthetic" }, SEARCH_TOKEN, { KNOWLEDGE_SEARCH_TOKEN: "" });
    const noLimiter = await call(db, "/api/knowledge/search", { query: "Synthetic" }, SEARCH_TOKEN);
    assert.equal(missing.response.status, 401);
    assert.equal(wrong.response.status, 401);
    assert.equal("records" in missing.data, false);
    assert.equal("records" in wrong.data, false);
    assert.equal(reusedAdmin.response.status, 503);
    assert.equal(missingConfig.response.status, 503);
    assert.equal(noLimiter.response.status, 503);
    assert.equal(limiter.calls, 0, "unauthenticated requests must not consume rate-limit quota");

    const valid = await call(db, "/api/knowledge/search", { query: "Synthetic" }, SEARCH_TOKEN, { SEARCH_RATE_LIMITER: limiter });
    assert.equal(valid.response.status, 200);
    assert.equal(valid.data.count, 1);
    assert.equal(valid.data.records[0].id, "search-approved");
    assert.equal(valid.data.records[0].approval_status, "approved");
    assert.equal(valid.data.records[0].rag_enabled, 1);
    assert.equal(limiter.calls, 1);
    assert.equal(limiter.keys[0].includes(SEARCH_TOKEN), false, "raw credential must not be used as limiter key");
  } finally { db.close(); }
});

test("H-06 returns 429 after the configured limit and never exposes search results", async () => {
  const db = makeDb();
  try {
    await submit(db, "rate-limit-approved");
    const approved = await call(db, "/api/admin/knowledge/review", {
      id: "rate-limit-approved", action: "approve", rag_enabled: true,
      expected_version: 1, transition_id: "rate_limit_approve_001", reason_code: "SOURCE_VERIFIED"
    });
    assert.equal(approved.response.status, 200);

    const limiter = makeRateLimiter(2);
    const first = await call(db, "/api/knowledge/search", { query: "Synthetic" }, SEARCH_TOKEN, { SEARCH_RATE_LIMITER: limiter });
    const second = await call(db, "/api/knowledge/search", { query: "Synthetic" }, SEARCH_TOKEN, { SEARCH_RATE_LIMITER: limiter });
    const exceeded = await call(db, "/api/knowledge/search", { query: "Synthetic" }, SEARCH_TOKEN, { SEARCH_RATE_LIMITER: limiter });
    assert.equal(first.response.status, 200);
    assert.equal(second.response.status, 200);
    assert.equal(exceeded.response.status, 429);
    assert.deepEqual(exceeded.data, { error: "Search rate limit exceeded." });
    assert.equal("records" in exceeded.data, false);
    assert.equal("count" in exceeded.data, false);
    assert.equal(limiter.calls, 3);
    assert.equal(new Set(limiter.keys).size, 1, "same dedicated token must share one rate-limit bucket");
  } finally { db.close(); }
});

test("H-06 fails closed when the rate-limit binding errors", async () => {
  const db = makeDb();
  try {
    const brokenLimiter = { async limit() { throw new Error("synthetic limiter unavailable"); } };
    const result = await call(db, "/api/knowledge/search", { query: "Synthetic" }, SEARCH_TOKEN, { SEARCH_RATE_LIMITER: brokenLimiter });
    assert.equal(result.response.status, 503);
    assert.equal("records" in result.data, false);
    assert.equal("count" in result.data, false);
  } finally { db.close(); }
});


test("H-04 rejects overlong submission IDs without truncation or database writes", async () => {
  const db = makeDb();
  try {
    await submit(db, "submission-id-boundary");
    const record = sample("submission-id-boundary", { body: "Updated synthetic educational text." });
    record.submission_id = "x".repeat(129);
    const result = await call(db, "/api/admin/knowledge/upsert", {
      record, expected_version: 1
    }, ADMIN_TOKEN);
    assert.equal(result.response.status, 400);
    assert.equal(db.prepare("SELECT version FROM health_knowledge WHERE id=?").get("submission-id-boundary").version, 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM health_knowledge_submission_events WHERE knowledge_id=?").get("submission-id-boundary").n, 0);
  } finally { db.close(); }
});
