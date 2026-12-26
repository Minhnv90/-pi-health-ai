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

test("HEALTH staging deploy requires an explicit release marker and targets only staging", async () => {
  const workflow = await readFile(new URL("../.github/workflows/deploy-health-staging.yml", import.meta.url), "utf8");
  const config = await readFile(new URL("../wrangler.staging.toml", import.meta.url), "utf8");
  const triggerBlock = workflow.split(/^permissions:\s*$/m, 1)[0];
  assert.match(triggerBlock, /^on:\s*\n\s+push:\s*$/m);
  assert.match(triggerBlock, /- fix\/health-si-integrated-staging-20261212/);
  assert.match(triggerBlock, /^\s+workflow_dispatch:\s*$/m);
  assert.match(workflow, /if: github\.event_name == 'workflow_dispatch' \|\| contains\(github\.event\.head_commit\.message, '\[deploy-staging\]'\)/);
  assert.match(workflow, /environment: staging/);
  assert.match(workflow, /wranglerVersion: "4\.173\.1"/);
  assert.match(workflow, /deploy --config wrangler\.staging\.toml/);
  assert.doesNotMatch(workflow, /d1 migrations apply|d1 execute/);
  assert.match(config, /^name = "pi-health-ai-staging"$/m);
  assert.match(config, /^database_name = "health-si-knowledge-staging"$/m);
  assert.match(config, /^database_id = "54ea4dac-b6fd-4d21-a0fa-67c79d0d9693"$/m);
  assert.match(config, /^id = "629eb30b9af743fe9d433e348c42149b"$/m);
});

test("HEALTH staging deploy workflow preflights the exact D1/KV/rate-limit resources", async () => {
  const workflow = await readFile(new URL("../.github/workflows/deploy-health-staging.yml", import.meta.url), "utf8");
  assert.match(workflow, /database_id = "54ea4dac-b6fd-4d21-a0fa-67c79d0d9693"/);
  assert.match(workflow, /id = "629eb30b9af743fe9d433e348c42149b"/);
  assert.match(workflow, /namespace_id = "2004"/);
  assert.match(workflow, /crons = \["0 \*\/6 \* \* \*"]\]/);
  assert.match(workflow, /grep -Fx 'binding = "AI"'/);
});

test("HEALTH Cloudflare account audit uses read-only token and read-only commands", async () => {
  const workflow = await readFile(new URL("../.github/workflows/cloudflare-readonly-audit.yml", import.meta.url), "utf8");
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /push:/);
  assert.match(workflow, /cloudflare-readonly-audit.yml/);
  assert.match(workflow, /CLOUDFLARE_API_TOKEN: \$\{\{ secrets\.CLOUDFLARE_READONLY_API_TOKEN \}\}/);
  assert.match(workflow, /d1 list --json/);
  assert.match(workflow, /d1 info health-si-knowledge-staging/);
  assert.match(workflow, /kv namespace list/);
  assert.match(workflow, /d1 migrations list health-si-knowledge-staging --remote/);
  assert.match(workflow, /deployments list --name pi-health-ai-staging/);
  assert.doesNotMatch(workflow, /^\s*npx .*wrangler (deploy|d1 migrations apply|d1 execute|kv key put|kv key delete)/m);
});

test("HEALTH live staging smoke uses strict failure handling and validates allowed and denied CORS", async () => {
  const workflow = await readFile(new URL("../.github/workflows/health-live-staging-smoke.yml", import.meta.url), "utf8");
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /set -euo pipefail/);
  assert.match(workflow, /probe cors_allowed/);
  assert.match(workflow, /probe cors_denied/);
  assert.match(workflow, /test "\$code" = 403/);
  assert.match(workflow, /memory_unauth/);
  assert.match(workflow, /consent_guard/);
});
