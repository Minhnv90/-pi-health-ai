import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';

test('HEALTH SI scheduled review is read-only and bounded to approved HTTPS knowledge', async () => {
  let sql = '';
  let scheduledTask;
  const env = { KNOWLEDGE_DB: { prepare: query => { sql = query; return { all: async () => ({ results: [{ id: 'H101' }, { id: 'H102' }] }) }; } } };
  await worker.scheduled({ cron: '0 */6 * * *' }, env, { waitUntil: promise => { scheduledTask = promise; } });
  await scheduledTask;
  assert.ok(sql.startsWith('SELECT id FROM health_knowledge'));
  assert.ok(sql.includes("approval_status = 'approved'"));
  assert.ok(sql.includes("source_url LIKE 'https://%'"));
  assert.ok(sql.includes("trim(body) <> ''"));
  assert.ok(sql.includes("datetime(review_due_at) IS NULL"));
  assert.ok(sql.includes("datetime(review_due_at) <= CURRENT_TIMESTAMP"));
  assert.ok(sql.includes('LIMIT 20'));
  assert.equal(/INSERT|UPDATE|DELETE|REPLACE/i.test(sql), false);
});

test('HEALTH SI scheduled review handles a missing D1 binding without throwing', async () => {
  let scheduledTask;
  await worker.scheduled({ cron: '0 */6 * * *' }, {}, { waitUntil: promise => { scheduledTask = promise; } });
  await scheduledTask;
});