import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = process.cwd();
const validator = path.join(root, "scripts/validate-health-policy-pack.mjs");
const source = path.join(root, "knowledge/drafts/health-vietnam-policy-pack-20261201.json");
function run(mutator, sql = false) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "health-si-test-"));
  const fixture = path.join(dir, "pack.json");
  const out = path.join(dir, "review.sql");
  const pack = JSON.parse(fs.readFileSync(source, "utf8"));
  if (mutator) mutator(pack);
  fs.writeFileSync(fixture, JSON.stringify(pack));
  const args = [validator, fixture];
  if (sql) args.push("--sql-out", out);
  const result = spawnSync(process.execPath, args, { encoding: "utf8" });
  return { result, sql: fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "" };
}

test("HEALTH pack validates and remains review-only", () => {
  const { result } = run(null, true);
  assert.equal(result.status, 0, result.stderr);
});
test("rejects enabling RAG before human approval", () => {
  const { result } = run(p => { p.rag_enabled = true; });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /rag_enabled must be false/);
});
test("rejects an untrusted non-HTTPS source", () => {
  const { result } = run(p => { p.records[0].source_url = "http://example.invalid"; });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /source URL must be HTTPS/);
});
test("SQL output escapes apostrophes and forces needs_review", () => {
  const { result, sql } = run(p => { p.records[0].title = "O'Reilly policy"; }, true);
  assert.equal(result.status, 0, result.stderr);
  assert.match(sql, /O''Reilly policy/);
  assert.match(sql, /approval_status='needs_review'/);
});
