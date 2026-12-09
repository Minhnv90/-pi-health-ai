import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("staging frontend sends Pi, health, guardian-consent and AI Teacher requests only to the staging Worker", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const stagingWorker = "https://pi-health-ai-staging.nguyenminh2290.workers.dev";
  assert.equal(html.split(stagingWorker).length - 1, 7);
  assert.match(html, /\/api\/pi\/verify/);
  assert.match(html, /\/api\/guardian\/consent/);
  assert.match(html, /\/api\/health-assist/);
  assert.match(html, /\/api\/teacher-assist/);\n  assert.match(html, /\/api\/guardian-memory/);\n  assert.match(html, /consent_scope:\s*\["memory_preferences"\]/);
  assert.match(html, /consent_scope:\s*\["learning_support"\]/);
  assert.ok(html.includes(stagingWorker));
});
