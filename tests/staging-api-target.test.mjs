import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("staging frontend sends Pi, guardian-consent and health-assist requests only to the staging Worker", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const stagingWorker = "https://pi-health-ai-staging.nguyenminh2290.workers.dev";
  assert.equal((html.match(/https:\/\/pi-health-ai-staging\.nguyenminh2290\.workers\.dev/g) || []).length, 3);
  assert.doesNotMatch(html, /https:\/\/pi-health-ai\.nguyenminh2290\.workers\.dev/);
  assert.match(html, /\/api\/pi\/verify/);
  assert.match(html, /\/api\/guardian\/consent/);
  assert.match(html, /\/api\/health-assist/);
  assert.ok(html.includes(stagingWorker));
});
