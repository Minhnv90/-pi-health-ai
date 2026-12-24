import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

const ORIGIN = "https://healthcarebecbfa6251.pinet.com";
const ADMIN_TOKEN = "admin-test-token";
const REVIEWER_TOKEN = "reviewer-test-token";
const ADMIN_ID = "submitter-01";
const REVIEWER_ID = "reviewer-02";
let testTransitionCounter = 0;

function makeDb(seed = [], seedEvents = []) {
  const records = new Map(seed.map(row => [row.id, { version: 1, last_transition_id: null, ...structuredClone(row) }]));
  const events = new Map(seedEvents.map(event => [event.transition_id, structuredClone(event)]));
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
                  const updateClause = sql.split("DO UPDATE SET ")[1].split(", modified_at=")[0];
                  for (const assignment of updateClause.split(",")) {
                    const column = assignment.split("=")[0];
                    existing[column] = incoming[column];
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
              assert.ok(sql.includes("EXISTS (SELECT 1 FROM health_knowledge_review_events"));
              assert.match(sql, /COALESCE\(evidence_level, ''\) <> 'review_only'/);
              const terms = values.slice(5, -1).filter((_, i) => i % 4 === 0).map(v => String(v).replaceAll("%", "").toLowerCase());
              const rows = [...records.values()].filter(row => {
                const event = events.get(row.last_transition_id);
                const auditEligible = Boolean(event && row.created_by === ADMIN_ID && row.approved_by === REVIEWER_ID &&
                  row.reviewer === REVIEWER_ID && row.approved_at &&
                  row.review_action === "approve" && row.reviewed_by === row.approved_by && row.reviewed_at &&
                  event.knowledge_id === row.id && Number(event.record_version) === Number(row.version) &&
                  event.from_status === "needs_review" && event.to_status === "approved" && event.action === "approve" &&
                  event.actor_id === REVIEWER_ID && event.author_id === ADMIN_ID && Number(event.rag_enabled) === 1);
                return row.approval_status === "approved" && row.rag_enabled === 1 &&
                  row.evidence_level !== "review_only" && auditEligible &&
                  typeof row.review_due_at === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(row.review_due_at) &&
                  new Date(Date.parse(row.review_due_at)).toISOString().slice(0, 19) + "Z" === row.review_due_at &&
                  Date.parse(row.review_due_at) > Date.now() &&
                  terms.every(term => [row.title, row.summary, row.body, row.tags].some(value => String(value || "").toLowerCase().includes(term)));
              });
              return { results: rows.slice(0, values.at(-1)) };
            }
          };
        }
      };
    },
    async batch(statements) {
      const beforeRecords = new Map([...records].map(([k,v]) => [k, structuredClone(v)]));
      const beforeEvents = new Map([...events].map(([k,v]) => [k, structuredClone(v)]));
      try {
        const update = statements[0], insert = statements[1];
        const v = update.values;
        const [toStatus, ragEnabled, reviewer, approvedBy, , , action, reviewedBy, reasonCode, transitionId, id, expectedVersion, fromStatus, expectedAuthor] = v;
        const row = records.get(id);
        const eligible = row && row.version === expectedVersion && row.approval_status === fromStatus && row.created_by === expectedAuthor && row.created_by !== reviewer &&
          (action !== "approve" || (row.source_title && row.source_organization && row.source_url?.startsWith("https://") && row.body?.trim()));
        if (!eligible) return [{ meta: { changes: 0 } }, { meta: { changes: 0 } }, { meta: { changes: 0 } }];
        Object.assign(row, {
          approval_status: toStatus, rag_enabled: ragEnabled, reviewer,
          approved_by: approvedBy, approved_at: action === "approve" ? "synthetic-time" : null,
          review_due_at: action === "approve" ? new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 19) + "Z" : "",
          review_action: action, reviewed_by: reviewedBy, reviewed_at: "synthetic-time",
          review_reason: reasonCode, version: row.version + 1, last_transition_id: transitionId
        });
        const x = insert.values;
        const [eventId, tId, from, to, eventAction, actor, code, eventRagEnabled, knowledgeId, recordVersion, lastId, finalStatus, authorCheck] = x;
        const current = records.get(knowledgeId);
        if (!current || current.version !== recordVersion || current.last_transition_id !== lastId || current.approval_status !== finalStatus || current.created_by !== authorCheck || events.has(tId)) throw new Error("Synthetic event insert failed");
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
  approval_status: "needs_review", rag_enabled: 0, review_due_at: "2099-12-31T23:59:59Z", ...extra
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

test("RAG retrieval requires a current independent approval audit event as well as explicit eligibility", async () => {
  const eligible = sample("eligible", {
    approval_status: "approved", rag_enabled: 1, created_by: ADMIN_ID, reviewer: REVIEWER_ID,
    approved_by: REVIEWER_ID, approved_at: "2026-12-11T00:00:00Z",
    review_action: "approve", reviewed_by: REVIEWER_ID, reviewed_at: "2026-12-11T00:00:00Z",
    version: 2, last_transition_id: "eligible-approve"
  });
  const audit = {
    event_id: "event-eligible", knowledge_id: "eligible", transition_id: "eligible-approve",
    record_version: 2, from_status: "needs_review", to_status: "approved", action: "approve",
    actor_id: REVIEWER_ID, author_id: ADMIN_ID, reason_code: "SOURCE_VERIFIED", rag_enabled: 1
  };
  const db = makeDb([
    eligible,
    sample("approved-off", { approval_status: "approved", rag_enabled: 0 }),
    sample("pending-on", { approval_status: "needs_review", rag_enabled: 1 }),
    sample("rejected-on", { approval_status: "rejected", rag_enabled: 1 }),
    sample("legacy-approved-on", { approval_status: "approved", rag_enabled: 1, created_by: null, approved_by: null })
  ], [audit]);
  const result = await call(db, "/api/knowledge/search", { query: "fever" });
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.data.records.map(row => row.id), ["eligible"]);
});

test("RAG requires all meaningful query terms and rejects generic-token false positives", async () => {
  const eligible = sample("eligible-all-terms", {
    approval_status: "approved", rag_enabled: 1, created_by: ADMIN_ID, reviewer: REVIEWER_ID,
    approved_by: REVIEWER_ID, approved_at: "2026-12-11T00:00:00Z",
    review_action: "approve", reviewed_by: REVIEWER_ID, reviewed_at: "2026-12-11T00:00:00Z",
    version: 2, last_transition_id: "eligible-all-terms-approve"
  });
  const audit = {
    event_id: "event-eligible-all-terms", knowledge_id: "eligible-all-terms",
    transition_id: "eligible-all-terms-approve", record_version: 2,
    from_status: "needs_review", to_status: "approved", action: "approve",
    actor_id: REVIEWER_ID, author_id: ADMIN_ID, reason_code: "SOURCE_VERIFIED", rag_enabled: 1
  };
  const db = makeDb([eligible], [audit]);

  const matching = await call(db, "/api/knowledge/search", { query: "fever immune" });
  assert.equal(matching.response.status, 200);
  assert.deepEqual(matching.data.records.map(row => row.id), ["eligible-all-terms"]);

  const partial = await call(db, "/api/knowledge/search", { query: "fever impossibletoken" });
  assert.equal(partial.response.status, 200);
  assert.equal(partial.data.count, 0);

  const generic = await call(db, "/api/knowledge/search", { query: "health-si-rag-no-match-987654" });
  assert.equal(generic.response.status, 200);
  assert.equal(generic.data.count, 0);
});

test("RAG excludes legacy approved rows even if rag_enabled is accidentally set without a matching audit event", async () => {
  const legacy = sample("legacy-approved", {
    approval_status: "approved", rag_enabled: 1, created_by: null, approved_by: null,
    approved_at: null, review_action: null, reviewed_by: null, reviewed_at: null,
    version: 1, last_transition_id: null
  });
  const db = makeDb([legacy]);
  const result = await call(db, "/api/knowledge/search", { query: "fever" });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.count, 0);
});

test("upserting an existing approved record resets RAG eligibility but preserves prior review audit", async () => {
  const db = makeDb([sample("existing", { created_by: ADMIN_ID, approval_status: "approved", rag_enabled: 1, approved_by: REVIEWER_ID, approved_at: "2026-12-03", review_action: "approve", reviewed_by: REVIEWER_ID })]);
  const result = await call(db, "/api/admin/knowledge/upsert", { record: sample("existing", { body: "Updated content" }) }, ADMIN_TOKEN);
  assert.equal(result.response.status, 200);
  const row = db.records.get("existing");
  assert.equal(row.approval_status, "needs_review");
  assert.equal(row.rag_enabled, 0);
  assert.equal(row.approved_by, REVIEWER_ID);
  assert.equal(row.approved_at, "2026-12-03");
  assert.equal(row.review_action, "approve");
  assert.equal(row.reviewed_by, REVIEWER_ID);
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

test("RAG excludes expired, empty, null, and impossible review deadlines", async () => {
  const current = sample("current", {
    approval_status: "approved", rag_enabled: 1, created_by: ADMIN_ID, reviewer: REVIEWER_ID,
    approved_by: REVIEWER_ID, approved_at: "2026-12-11T00:00:00Z",
    review_action: "approve", reviewed_by: REVIEWER_ID, reviewed_at: "2026-12-11T00:00:00Z",
    version: 2, last_transition_id: "current-approve"
  });
  const audit = {
    event_id: "event-current", knowledge_id: "current", transition_id: "current-approve",
    record_version: 2, from_status: "needs_review", to_status: "approved", action: "approve",
    actor_id: REVIEWER_ID, author_id: ADMIN_ID, reason_code: "SOURCE_VERIFIED", rag_enabled: 1
  };
  const db = makeDb([
    current,
    sample("expired", { approval_status: "approved", rag_enabled: 1, review_due_at: "2000-01-01T00:00:00Z" }),
    sample("empty", { approval_status: "approved", rag_enabled: 1, review_due_at: "" }),
    sample("null", { approval_status: "approved", rag_enabled: 1, review_due_at: null }),
    sample("impossible", { approval_status: "approved", rag_enabled: 1, review_due_at: "2026-02-30T00:00:00Z" })
  ], [audit]);
  const result = await call(db, "/api/knowledge/search", { query: "fever" });
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.data.records.map(row => row.id), ["current"]);
});

// PR46 excludes review_only evidence even when approval and audit are valid
test("PR46 excludes review_only evidence while retaining otherwise eligible verified evidence", async () => {
  const makeEligible = (id, evidenceLevel, transitionId) => sample(id, {
    evidence_level: evidenceLevel,
    approval_status: "approved",
    rag_enabled: 1,
    created_by: ADMIN_ID,
    reviewer: REVIEWER_ID,
    approved_by: REVIEWER_ID,
    approved_at: "2026-12-11T00:00:00Z",
    review_action: "approve",
    reviewed_by: REVIEWER_ID,
    reviewed_at: "2026-12-11T00:00:00Z",
    version: 2,
    last_transition_id: transitionId
  });

  const verified = makeEligible("pr46-verified", "verified", "pr46-verified-approve");
  const reviewOnly = makeEligible("pr46-review-only", "review_only", "pr46-review-only-approve");

  const makeAudit = (id, transitionId) => ({
    event_id: "event-" + id,
    knowledge_id: id,
    transition_id: transitionId,
    record_version: 2,
    from_status: "needs_review",
    to_status: "approved",
    action: "approve",
    actor_id: REVIEWER_ID,
    author_id: ADMIN_ID,
    reason_code: "SOURCE_VERIFIED",
    rag_enabled: 1
  });

  const db = makeDb(
    [verified, reviewOnly],
    [
      makeAudit("pr46-verified", "pr46-verified-approve"),
      makeAudit("pr46-review-only", "pr46-review-only-approve")
    ]
  );

  const result = await call(db, "/api/knowledge/search", { query: "fever" });

  assert.equal(result.response.status, 200);
  assert.deepEqual(result.data.records.map(row => row.id), ["pr46-verified"]);
  assert.equal(result.data.records.some(row => row.evidence_level === "review_only"), false);
});
