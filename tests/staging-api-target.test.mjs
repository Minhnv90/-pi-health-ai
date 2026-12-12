import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("staging frontend sends Pi verification and AI requests only to the staging Worker", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /const HEALTH_API_ORIGIN="https:\/\/pi-health-ai-staging\.nguyenminh2290\.workers\.dev"/);
  assert.doesNotMatch(html, /https:\/\/pi-health-ai\.nguyenminh2290\.workers\.dev/);
  assert.match(html, /\/api\/pi\/verify/);
  assert.match(html, /\/api\/health-assist/);
  assert.match(html, /\/api\/memory/);
});

test("Pi SDK network comes from the staging Worker, never a URL query parameter", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /\/api\/pi\/config/);
  assert.match(html, /sandbox:config\.sandbox/);
  assert.match(html, /data\.network!==piConfig\.network/);
  assert.doesNotMatch(html, /piSandbox/);
});

test("primary and explicit staging Wrangler configs both declare the required staging rate limiter", async () => {
  for (const path of ["../wrangler.toml", "../wrangler.staging.toml"]) {
    const config = await readFile(new URL(path, import.meta.url), "utf8");
    assert.match(config, /\[\[ratelimits\]\][\s\S]*?name\s*=\s*"AI_RATE_LIMITER"[\s\S]*?namespace_id\s*=\s*"2004"[\s\S]*?\[ratelimits\.simple\][\s\S]*?limit\s*=\s*8[\s\S]*?period\s*=\s*60/);
  }
});
