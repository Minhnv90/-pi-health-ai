import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

const ORIGIN = "https://healthcarebecbfa6251.pinet.com";
const ADMIN_TOKEN = "admin-test-token";
const REVIEWER_TOKEN = "reviewer-test-token";
const SEARCH_TOKEN = "search-test-token";
const ADMIN_ID = "submitter-01";
const REVIEWER_ID = "reviewer-02";
let testTransitionCounter = 0;

function makeDb(seed = []) {
  const records = new Map(seed.map(row => [row.id, { version: 1, last_transition_id: null, ...structuredClone(row) }]));
  const events = new Map();
  const submissions = new Map();
  let calls = 0;
  return {
    records,
    get calls() { return calls; },
    prepare(sql) {
      return {
        bind(...values) {
          return {
            sql, values,
            async first() {
              if (sql.includes("FROM health_knowledge_review_events")) return events.get(values[0]) || null;
              if (sql.includes("FROM health_knowledge_submission_events")) return submissions.get(values[0]) || null;
              if (sql.includes("FROM health_knowledge WHERE id = ?")) {
                const row = records.get(values[0]);
                return row ? structuredClone(row) : null;
              }
              throw new Error("Unexpected SQL in test D1 mock: " + sql);
            },
            async run() {
              calls++;
              if (sql.startsWith("INSERT INTO health_knowledge")) {
                const match = sql.match(/INSERT INTO health_knowledge \(([^)]+)\)/);
                const columns = match[1].split(",");
                const incoming = Object.fromEntries(columns.map((column, i) => [column, values[i]]));
                const existing = records.get(incoming.id);
                if (existing) {
                  if (!sql.includes("DO UPDATE SET ")) return { meta: { changes: 0 } };
                  const expectedVersion = values.at(-1);
                  if (existing.version !== expectedVersion) return { meta: { changes: 0 } };
                  const updateClause = sql.split("DO UPDATE SET ")[1].split(", modified_at=")[0];
                  for (const assignment of updateClause.split(",")) {
                    const [column, expression] = assignment.split("=");
                    if (column === "version" && expression.includes("health_knowledge.version")) existing.version += 1;
                    else existing[column] = incoming[column];
                  }
                  existing.modified_at = "2026-12-04T00:00:00.000Z";
                } else {
                  records.set(incoming.id, incoming);
                }
                return { meta: { changes: 1 } };
              }
              if (sql.startsWith("UPDATE health_knowledge")) {
                const action = sql.includes("review_action = 'approve'") ? "approve"
                  : sql.includes("review_action = 'reject'") ? "reject" : "revoke";
                const rowId = action === "approve" ? values[5] : action === "reject" ? values[3] : values[2];
                const reviewer = action === "approve" ? values[0] : values[0];
                const row = records.get(rowId);
                if (!row || !row.created_by || row.created_by === reviewer) return { meta: { changes: 0 } };
                if (action === "approve") {
                  if (row.approval_status !== "needs_review" || !row.source_title || !row.source_organization || !row.source_url?.startsWith("https://") || !row.body?.trim()) return { meta: { changes: 0 } };
                  row.approval_status = "approved";
                  row.reviewer = values[0];
                  row.approved_by = values[1];
                  row.approved_at = "2026-12-04T00:00:00.000Z";
                  row.rag_enabled = values[2];
                  row.reviewed_by = values[3];
                  row.reviewed_at = "2026-12-04T00:00:00.000Z";
                  row.review_action = "approve";
                  row.review_reason = values[4];
                } else if (action === "reject") {
                  if (row.approval_status !== "needs_review") return { meta: { changes: 0 } };
                  row.approval_status = "rejected";
                  row.rag_enabled = 0;
                  row.reviewer = values[0];
                  row.approved_by = null;
                  row.approved_at = null;
                  row.reviewed_by = values[1];
                  row.review_reason = values[2];
                  row.review_action = "reject";
                  row.reviewed_at = "2026-12-04T00:00:00.000Z";
                } else {
                  if (row.approval_status !== "approved") return { meta: { changes: 0 } };
                  row.approval_status = "revoked";
                  row.rag_enabled = 0;
                  row.approved_by = null;
                  row.approved_at = null;
                  row.reviewed_by = values[0];
                  row.review_reason = values[1];
                  row.review_action = "revoke";
                  row.reviewed_at = "2026-12-04T00:00:00.000Z";
                }
                return { meta: { changes: 1 } };
              }
              throw new Error("Unexpected SQL in test D1 mock: " + sql);
            },
            async all() {
              calls++;
              assert.match(sql, /approval_status = 'approved' AND rag_enabled = 1/);
              const terms = values.slice(0, -1).filter((_, i) => i % 4 === 0).map(v => String(v).replaceAll("%", "").toLowerCase());
              const rows = [...records.values()].filter(row =>
                row.approval_status === "approved" && row.rag_enabled === 1 &&
                terms.some(term => [row.title, row.summary, row.body, row.tags].some(value => String(value || "").toLowerCase().includes(term)))
              );
              return { results: rows.slice(0, values.at(-1)) };
            }
          };
        }
      };
    },
    async batch(statements) {
      const beforeRecords = new Map([...records].map(([k,v]) => [k, structuredClone(v)]));
      const beforeEvents = new Map([...events].map(([k,v]) => [k, structuredClone(v)]));
      const beforeSubmissions = new Map([...submissions].map(([k,v]) => [k, structuredClone(v)]));
      try {
        if (statements[0].sql.startsWith("INSERT INTO health_knowledge")) {
          const update = statements[0], insert = statements[1], guard = statements[2];
          const columns = update.sql.match(/INSERT INTO health_knowledge \(([^)]+)\)/)[1].split(",");
          const incoming = Object.fromEntries(columns.map((column, i) => [column, update.values[i]]));
          const expectedVersion = update.values.at(-1);
          const row = records.get(incoming.id);
          if (!row || row.version !== expectedVersion) return [{ meta: { changes: 0 } }, { meta: { changes: 0 } }, { meta: { changes: 0 } }];
          const updateClause = update.sql.split("DO UPDATE SET ")[1].split(", modified_at=")[0];
          for (const assignment of updateClause.split(",")) {
            const [column, expression] = assignment.split("=");
            if (column === "version" && expression.includes("health_knowledge.version")) row.version += 1;
            else row[column] = incoming[column];
          }
          row.modified_at = "2026-12-04T00:00:00.000Z";
          const [eventId, submissionId, payloadHash, knowledgeId, recordVersion, lastSubmissionId, authorId] = insert.values;
          if (row.id !== knowledgeId || row.version !== recordVersion || row.last_submission_id !== lastSubmissionId || row.created_by !== authorId || submissions.has(submissionId)) throw new Error("Synthetic submission event insert failed");
          submissions.set(submissionId, { event_id: eventId, knowledge_id: knowledgeId, submission_id: submissionId, record_version: recordVersion, author_id: authorId, payload_hash: payloadHash });
          if (!submissions.has(guard.values[0])) throw new Error("Synthetic submission guard found no event");
          return [{ meta: { changes: 1 } }, { meta: { changes: 1 } }, { meta: { changes: 1 } }];
        }
        const update = statements[0], insert = statements[1];
        const v = update.values;
        const [toStatus, ragEnabled, reviewer, approvedBy, , action, reviewedBy, reasonCode, transitionId, id, expectedVersion, fromStatus] = v;
        const row = records.get(id);
        const eligible = row && row.version === expectedVersion && row.approval_status === fromStatus && row.created_by && row.created_by !== reviewer &&
          (action !== "approve" || (row.source_title && row.source_organization && row.source_url?.startsWith("https://") && row.body?.trim()));
        if (!eligible) return [{ meta: { changes: 0 } }, { meta: { changes: 0 } }, { meta: { changes: 0 } }];
        Object.assign(row, {
          approval_status: toStatus, rag_enabled: ragEnabled, reviewer,
          approved_by: approvedBy, approved_at: action === "approve" ? "synthetic-time" : null,
          review_action: action, reviewed_by: reviewedBy, reviewed_at: "synthetic-time",
          review_reason: reasonCode, version: row.version + 1, last_transition_id: transitionId
        });
        const x = insert.values;
        const [eventId, tId, from, to, eventAction, actor, code, eventRagEnabled, knowledgeId, recordVersion, lastId, finalStatus, authorCheck] = x;
        const current = records.get(knowledgeId);
        if (!current || current.version !== recordVersion || current.last_transition_id !== lastId || current.approval_status !== finalStatus || current.created_by === authorCheck || events.has(tId)) throw new Error("Synthetic event insert failed");
        events.set(tId, {
          event_id:eventId, knowledge_id:knowledgeId, transition_id:tId,
          record_version:recordVersion, from_status:from, to_status:to,
          action:eventAction, actor_id:actor, author_id:current.created_by, reason_code:code, rag_enabled:eventRagEnabled
        });
        const guardId = statements[2].values[0];
        if (!events.has(guardId)) throw new Error("Synthetic batch guard found no event");
        return [{ meta: { changes: 1 } }, { meta: { changes: 1 } }, { meta: { changes: 1 } }];
      } catch (error) {
        records.clear(); for (const [k,v] of beforeRecords) records.set(k,v);
        events.clear(); for (const [k,v] of beforeEvents) events.set(k,v);
        submissions.clear(); for (const [k,v] of beforeSubmissions) submissions.set(k,v);
        throw error;
      }
    }
  };
}

function makeEnv(db, overrides = {}) {
  return {
    ALLOWED_ORIGINS: ORIGIN,
    KNOWLEDGE_DB: db,
    KNOWLEDGE_ADMIN_TOKEN: ADMIN_TOKEN,
    KNOWLEDGE_ADMIN_ID: ADMIN_ID,
    KNOWLEDGE_REVIEWER_TOKEN: REVIEWER_TOKEN,
    KNOWLEDGE_REVIEWER_ID: REVIEWER_ID,
    KNOWLEDGE_SEARCH_TOKEN: SEARCH_TOKEN,
    SEARCH_RATE_LIMITER: { async limit() { return { success: true }; } },
    ...overrides
  };
}

async function call(db, path, body, token, overrides = {}) {
  if (path === "/api/admin/knowledge/review" && body?.id) {
    const row = db.records.get(body.id);
    const action = body.action || "approve";
    body = { ...body, expected_version: body.expected_version ?? row?.version ?? 1,
      transition_id: body.transition_id ?? ("legacy_" + action + "_" + body.id + "_" + (++testTransitionCounter)),
      reason_code: body.reason_code ?? (action === "approve" ? "SOURCE_VERIFIED" : action === "reject" ? "SOURCE_INCOMPLETE" : "REVIEW_REVOKED") };
  }
  const headers = { Origin: ORIGIN, "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const request = new Request("https://health-si.test" + path, {
    method: "POST", headers, body: JSON.stringify(body ?? {})
  });
  const response = await worker.fetch(request, makeEnv(db, overrides));
  return { response, data: await response.json() };
}

const sample = (id, extra = {}) => ({
  id, title: "Fever education", topic: "health literacy", summary: "Fever basics",
  body: "Fever is a regulated immune response.", source_title: "Public health guide",
  source_organization: "Official health agency", source_url: "https://example.org/fever",
  approval_status: "needs_review", rag_enabled: 0, ...extra
});

test("review endpoint rejects missing and incorrect tokens before touching D1", async () => {
  const db = makeDb([sample("a")]);
  const missing = await call(db, "/api/admin/knowledge/review", { id: "a" }, null);
  assert.equal(missing.response.status, 401);
  const incorrect = await call(db, "/api/admin/knowledge/review", { id: "a" }, "wrong");
  assert.equal(incorrect.response.status, 401);
  assert.equal(db.calls, 0);
});

test("admin upsert defaults to needs_review, records server submitter, and disables RAG", async () => {
  const db = makeDb();
  const result = await call(db, "/api/admin/knowledge/upsert", { record: sample("new") }, ADMIN_TOKEN);
  assert.equal(result.response.status, 200);
  const row = db.records.get("new");
  assert.equal(row.approval_status, "needs_review");
  assert.equal(row.rag_enabled, 0);
  assert.equal(row.created_by, ADMIN_ID);
  assert.equal(row.approved_by, null);
});

test("reviewer cannot self-approve a record submitted under the same server identity", async () => {
  const db = makeDb([sample("self", { created_by: REVIEWER_ID })]);
  const result = await call(db, "/api/admin/knowledge/review", { id: "self", action: "approve", rag_enabled: true }, REVIEWER_TOKEN);
  assert.equal(result.response.status, 409);
  assert.equal(db.records.get("self").approval_status, "needs_review");
  assert.equal(db.records.get("self").rag_enabled, 0);
});

test("independent reviewer approval records server identity and enables RAG only on explicit request", async () => {
  const db = makeDb([sample("approve", { created_by: ADMIN_ID })]);
  const result = await call(db, "/api/admin/knowledge/review", { id: "approve", action: "approve", rag_enabled: true, reviewer: "spoofed-user" }, REVIEWER_TOKEN);
  assert.equal(result.response.status, 200);
  const row = db.records.get("approve");
  assert.equal(row.approval_status, "approved");
  assert.equal(row.rag_enabled, 1);
  assert.equal(row.approved_by, REVIEWER_ID);
  assert.equal(row.reviewed_by, REVIEWER_ID);
  assert.equal(row.review_action, "approve");
  assert.ok(row.approved_at);
  assert.ok(row.reviewed_at);
});

test("approval is rejected for missing or non-HTTPS source metadata", async () => {
  const db = makeDb([sample("bad-source", { created_by: ADMIN_ID, source_url: "http://example.org" })]);
  const result = await call(db, "/api/admin/knowledge/review", { id: "bad-source", action: "approve", rag_enabled: true }, REVIEWER_TOKEN);
  assert.equal(result.response.status, 409);
  assert.equal(db.records.get("bad-source").rag_enabled, 0);
});

test("reject transition is audited and always disables RAG", async () => {
  const db = makeDb([sample("reject", { created_by: ADMIN_ID })]);
  const result = await call(db, "/api/admin/knowledge/review", { id: "reject", action: "reject", reason: "Source quality insufficient" }, REVIEWER_TOKEN);
  assert.equal(result.response.status, 200);
  const row = db.records.get("reject");
  assert.equal(row.approval_status, "rejected");
  assert.equal(row.rag_enabled, 0);
  assert.equal(row.review_action, "reject");
  assert.equal(row.reviewed_by, REVIEWER_ID);
  assert.equal(row.review_reason, "SOURCE_INCOMPLETE");
  assert.equal(row.approved_by, null);
});

test("revoke transition removes approval and disables RAG", async () => {
  const db = makeDb([sample("revoke", { created_by: ADMIN_ID, approval_status: "approved", rag_enabled: 1, approved_by: REVIEWER_ID, approved_at: "2026-12-03" })]);
  const result = await call(db, "/api/admin/knowledge/review", { id: "revoke", action: "revoke", reason: "Evidence expired" }, REVIEWER_TOKEN);
  assert.equal(result.response.status, 200);
  const row = db.records.get("revoke");
  assert.equal(row.approval_status, "revoked");
  assert.equal(row.rag_enabled, 0);
  assert.equal(row.approved_by, null);
  assert.equal(row.approved_at, null);
  assert.equal(row.review_action, "revoke");
  assert.equal(row.reviewed_by, REVIEWER_ID);
});

test("invalid and repeated review transitions fail closed", async () => {
  const db = makeDb([sample("one", { created_by: ADMIN_ID })]);
  const invalid = await call(db, "/api/admin/knowledge/review", { id: "one", action: "archive" }, REVIEWER_TOKEN);
  assert.equal(invalid.response.status, 400);
  const first = await call(db, "/api/admin/knowledge/review", { id: "one", action: "reject" }, REVIEWER_TOKEN);
  assert.equal(first.response.status, 200);
  const second = await call(db, "/api/admin/knowledge/review", { id: "one", action: "approve", rag_enabled: true }, REVIEWER_TOKEN);
  assert.equal(second.response.status, 409);
  assert.equal(db.records.get("one").rag_enabled, 0);
});

test("RAG retrieval returns only approved records with rag_enabled=1", async () => {
  const db = makeDb([
    sample("eligible", { approval_status: "approved", rag_enabled: 1 }),
    sample("approved-off", { approval_status: "approved", rag_enabled: 0 }),
    sample("pending-on", { approval_status: "needs_review", rag_enabled: 1 }),
    sample("rejected-on", { approval_status: "rejected", rag_enabled: 1 })
  ]);
  const result = await call(db, "/api/knowledge/search", { query: "fever" }, SEARCH_TOKEN);
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.data.records.map(row => row.id), ["eligible"]);
});

test("upserting an existing approved record resets RAG eligibility and clears current review metadata", async () => {
  const db = makeDb([sample("existing", { created_by: ADMIN_ID, approval_status: "approved", rag_enabled: 1, approved_by: REVIEWER_ID, approved_at: "2026-12-03", review_action: "approve", reviewed_by: REVIEWER_ID })]);
  const result = await call(db, "/api/admin/knowledge/upsert", { record: sample("existing", { body: "Updated content", submission_id: "mock_submission_001" }), expected_version: 1 }, ADMIN_TOKEN);
  assert.equal(result.response.status, 200);
  const row = db.records.get("existing");
  assert.equal(row.approval_status, "needs_review");
  assert.equal(row.rag_enabled, 0);
  assert.equal(row.approved_by, null);
  assert.equal(row.approved_at, null);
  assert.equal(row.review_action, null);
  assert.equal(row.reviewed_by, null);
  assert.equal(row.reviewed_at, null);
  assert.equal(row.review_reason, null);
  assert.equal(row.version, 2);
  assert.equal(row.last_submission_id, "mock_submission_001");
  assert.equal(row.created_by, ADMIN_ID);
});


test("admin token cannot invoke reviewer actions and colliding configured identities fail closed", async () => {
  const db = makeDb([sample("guard", { created_by: ADMIN_ID })]);
  const adminAsReviewer = await call(db, "/api/admin/knowledge/review", { id: "guard", action: "approve" }, ADMIN_TOKEN);
  assert.equal(adminAsReviewer.response.status, 401);
  const collision = await call(db, "/api/admin/knowledge/review", { id: "guard", action: "approve" }, REVIEWER_TOKEN, { KNOWLEDGE_REVIEWER_ID: ADMIN_ID });
  assert.equal(collision.response.status, 503);
  assert.equal(db.records.get("guard").approval_status, "needs_review");
});

test("upsert refuses to run without a server-side submitter identity", async () => {
  const db = makeDb();
  const result = await call(db, "/api/admin/knowledge/upsert", { record: sample("missing-admin-id") }, ADMIN_TOKEN, { KNOWLEDGE_ADMIN_ID: "" });
  assert.equal(result.response.status, 503);
  assert.equal(db.records.size, 0);
});


test("H-06 unit: authenticated search allows requests while rate limiter permits", async () => {
  const db = makeDb([sample("search-unit", { approval_status: "approved", rag_enabled: 1 })]);
  const keys = [];
  const limiter = { async limit({ key }) { keys.push(key); return { success: true }; } };
  const result = await call(db, "/api/knowledge/search", { query: "fever" }, SEARCH_TOKEN, { SEARCH_RATE_LIMITER: limiter });
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.data.records.map(row => row.id), ["search-unit"]);
  assert.equal(keys.length, 1);
  assert.equal(keys[0].includes(SEARCH_TOKEN), false);
});

test("H-06 unit: rate-limit rejection returns 429 before querying the knowledge database", async () => {
  const db = makeDb([sample("search-unit", { approval_status: "approved", rag_enabled: 1 })]);
  let limiterCalls = 0;
  const limiter = { async limit() { limiterCalls += 1; return { success: false }; } };
  const result = await call(db, "/api/knowledge/search", { query: "fever" }, SEARCH_TOKEN, { SEARCH_RATE_LIMITER: limiter });
  assert.equal(result.response.status, 429);
  assert.equal("records" in result.data, false);
  assert.equal(db.calls, 0);
  assert.equal(limiterCalls, 1);
});

test("H-06 unit: missing or invalid token is rejected before rate limiting or database access", async () => {
  const db = makeDb([sample("search-unit", { approval_status: "approved", rag_enabled: 1 })]);
  let limiterCalls = 0;
  const limiter = { async limit() { limiterCalls += 1; return { success: true }; } };
  const missing = await call(db, "/api/knowledge/search", { query: "fever" }, null, { SEARCH_RATE_LIMITER: limiter });
  const invalid = await call(db, "/api/knowledge/search", { query: "fever" }, "not-the-search-token", { SEARCH_RATE_LIMITER: limiter });
  assert.equal(missing.response.status, 401);
  assert.equal(invalid.response.status, 401);
  assert.equal("records" in missing.data, false);
  assert.equal("records" in invalid.data, false);
  assert.equal(limiterCalls, 0);
  assert.equal(db.calls, 0);
});
