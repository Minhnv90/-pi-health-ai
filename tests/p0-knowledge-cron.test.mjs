import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewDueKnowledge } from "../modules/knowledge-cron.mjs";
import worker from "../worker.js";

test("HEALTH scheduled review is read-only, bounded and approved-source-only", async () => {
  let sql;
  const env = { KNOWLEDGE_DB: { prepare: statement => {
    sql = statement;
    return { all: async () => ({ results: [{ id: "health-test-1" }] }) };
  } } };
  assert.deepEqual(await reviewDueKnowledge(env), { due: 1, record_ids: ["health-test-1"] });
  assert.match(sql, /^SELECT id FROM health_knowledge/);
  assert.match(sql, /approval_status = 'approved'/);
  assert.match(sql, /source_url LIKE 'https:\/\/%'/);
  assert.match(sql, /trim\(body\) <> ''/);
  assert.match(sql, /LIMIT 20/);
  assert.ok(!/^UPDATE|^INSERT|^DELETE/i.test(sql.trim()));
  await assert.rejects(reviewDueKnowledge({}));
  let scheduledPromise;
  await worker.scheduled({}, env, { waitUntil: promise => { scheduledPromise = promise; } });
  await scheduledPromise;
});
