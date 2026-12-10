import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../worker.js", import.meta.url), "utf8");
const frontendSource = await readFile(new URL("../index.html", import.meta.url), "utf8");
const stagingConfig = await readFile(new URL("../wrangler.staging.toml", import.meta.url), "utf8");
const { default: worker } = await import(
  "data:text/javascript;base64," + Buffer.from(source).toString("base64")
);

const ORIGIN = "https://healthcarebecbfa6251.pinet.com";
const request = (path, { method = "POST", body, origin = ORIGIN, headers = {} } = {}) =>
  new Request("https://health-si.test" + path, {
    method,
    headers: {
      ...(origin ? { Origin: origin } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers
    },
    ...(body !== undefined ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {})
  });

function env(overrides = {}) {
  let limiterCalls = 0;
  let aiCalls = 0;
  const value = {
    ALLOWED_ORIGINS: ORIGIN,
    AI_MODEL: "test-model",
    AI_RATE_LIMITER: {
      async limit() { limiterCalls++; return { success: true }; }
    },
    AI: {
      async run() {
        aiCalls++;
        return { response: "Thông tin giáo dục sức khỏe để kiểm thử." };
      }
    },
    ...overrides
  };
  return {
    value,
    calls: () => ({ limiterCalls, aiCalls }),
    reset() { limiterCalls = 0; aiCalls = 0; }
  };
}

const ip = { "CF-Connecting-IP": "203.0.113.10" };
const validBody = { consent: true, question: "Giải thích sức khỏe tổng quát" };

test("status endpoint responds without invoking AI", async () => {
  const e = env();
  const res = await worker.fetch(request("/api/status", { method: "GET", origin: null }), e.value);
  assert.equal(res.status, 200);
  const status = await res.json(); assert.equal(status.status, "online");
  assert.equal(status.rate_limiter_configured, true); assert.equal(status.knowledge_db_configured, false); assert.equal(status.ai_model, "test-model");
  assert.deepEqual(e.calls(), { limiterCalls: 0, aiCalls: 0 });
});

test("allowed CORS preflight returns 204", async () => {
  const e = env();
  const res = await worker.fetch(request("/api/health-assist", { method: "OPTIONS" }), e.value);
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
});

test("disallowed origin is rejected", async () => {
  const e = env();
  const res = await worker.fetch(request("/api/health-assist", { origin: "https://evil.example", body: validBody }), e.value);
  assert.equal(res.status, 403);
  assert.equal(e.calls().aiCalls, 0);
});

test("missing rate limiter fails closed before AI", async () => {
  const e = env({ AI_RATE_LIMITER: undefined });
  const res = await worker.fetch(request("/api/health-assist", { body: validBody, headers: ip }), e.value);
  assert.equal(res.status, 503);
  assert.equal((await res.json()).code, "AI_RATE_LIMITER_MISSING");
  assert.equal(e.calls().aiCalls, 0);
});

test("missing client IP fails closed before limiter and AI", async () => {
  const e = env();
  const res = await worker.fetch(request("/api/health-assist", { body: validBody }), e.value);
  assert.equal(res.status, 503);
  assert.deepEqual(e.calls(), { limiterCalls: 0, aiCalls: 0 });
});

test("rate limiter denial returns 429 and calls limiter exactly once", async () => {
  const e = env({ AI_RATE_LIMITER: { async limit() { e.reset(); return { success: false }; } } });
  // Use a separate counter to make the invocation assertion independent of the test helper.
  let calls = 0;
  e.value.AI_RATE_LIMITER.limit = async () => { calls++; return { success: false }; };
  const res = await worker.fetch(request("/api/health-assist", { body: validBody, headers: ip }), e.value);
  assert.equal(res.status, 429);
  assert.equal(res.headers.get("Retry-After"), "60");
  assert.equal(calls, 1);
  assert.equal(e.calls().aiCalls, 0);
});

test("rate limiter exception returns 503 and never calls AI", async () => {
  let calls = 0;
  const e = env({ AI_RATE_LIMITER: { async limit() { calls++; throw new Error("simulated limiter failure"); } } });
  const res = await worker.fetch(request("/api/health-assist", { body: validBody, headers: ip }), e.value);
  assert.equal(res.status, 503);
  assert.equal(calls, 1);
  assert.equal(e.calls().aiCalls, 0);
});

test("valid consent calls limiter once and AI once", async () => {
  const e = env();
  const res = await worker.fetch(request("/api/health-assist", { body: validBody, headers: ip }), e.value);
  assert.equal(res.status, 200);
  assert.match((await res.json()).answer, /giáo dục sức khỏe/);
  assert.deepEqual(e.calls(), { limiterCalls: 1, aiCalls: 1 });
});

test("missing consent is rejected and AI is not called", async () => {
  const e = env();
  const res = await worker.fetch(request("/api/health-assist", { body: { consent: false, question: "test" }, headers: ip }), e.value);
  assert.equal(res.status, 400);
  assert.equal(e.calls().aiCalls, 0);
});

test("invalid JSON is rejected and AI is not called", async () => {
  const e = env();
  const res = await worker.fetch(request("/api/health-assist", { body: "{bad-json", headers: ip }), e.value);
  assert.equal(res.status, 400);
  assert.equal(e.calls().aiCalls, 0);
});

test("empty question is rejected and AI is not called", async () => {
  const e = env();
  const res = await worker.fetch(request("/api/health-assist", { body: { consent: true, question: "  " }, headers: ip }), e.value);
  assert.equal(res.status, 400);
  assert.equal(e.calls().aiCalls, 0);
});

test("knowledge search reports missing D1 binding as 503", async () => {
  const e = env({ KNOWLEDGE_DB: undefined });
  const res = await worker.fetch(request("/api/knowledge/search", { body: { query: "sức khỏe" } }), e.value);
  assert.equal(res.status, 503);
});

test("knowledge admin rejects missing or invalid admin token", async () => {
  const e = env({ KNOWLEDGE_DB: {} });
  const res = await worker.fetch(request("/api/admin/knowledge/upsert", { body: { record: { id: "x", title: "x", body: "x" } } }), e.value);
  assert.equal(res.status, 401);
});

test("AI configuration missing fails closed without AI execution", async () => {
  const e = env({ AI: undefined });
  const res = await worker.fetch(request("/api/health-assist", { body: validBody, headers: ip }), e.value);
  assert.equal(res.status, 503);
  assert.equal((await res.json()).code, "AI_CONFIG_MISSING");
  assert.equal(e.calls().aiCalls, 0);
});

test("question longer than 5000 characters is rejected", async () => {
  const e = env();
  const res = await worker.fetch(request("/api/health-assist", { body: { consent: true, question: "x".repeat(5001) }, headers: ip }), e.value);
  assert.equal(res.status, 400);
  assert.equal(e.calls().aiCalls, 0);
});

test("Pi verification requires a bearer token", async () => {
  const e = env();
  const res = await worker.fetch(request("/api/pi/verify", { body: {} }), e.value);
  assert.equal(res.status, 401);
});

test("knowledge search binds terms and queries approved records only", async () => {
  let sql = "";
  let bound = [];
  const db = { prepare(statement) {
    sql = statement;
    return { bind(...values) { bound = values; return { async all() { return { results: [{ id: "approved-1" }] }; } }; } };
  } };
  const e = env({ KNOWLEDGE_DB: db });
  const res = await worker.fetch(request("/api/knowledge/search", { body: { query: "huyết áp tại nhà" } }), e.value);
  assert.equal(res.status, 200);
  assert.match(sql, /approval_status = 'approved'/);
  assert.ok(bound.length > 0);
  assert.equal((await res.json()).records[0].id, "approved-1");
});

test("admin cannot mark knowledge approved without complete source provenance", async () => {
  const e = env({ KNOWLEDGE_DB: {}, KNOWLEDGE_ADMIN_TOKEN: "test-admin-token" });
  const res = await worker.fetch(request("/api/admin/knowledge/upsert", {
    body: { record: { id: "x", title: "Tài liệu", body: "Nội dung", approval_status: "approved" } },
    headers: { Authorization: "Bearer test-admin-token" }
  }), e.value);
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /Approved health records require source_title/);
});

test("JSON null body is rejected by health-assist", async () => {
  const e = env(); const res = await worker.fetch(request("/api/health-assist", { body: "null", headers: ip }), e.value);
  assert.equal(res.status, 400); assert.equal(e.calls().aiCalls, 0);
});
test("JSON null body is rejected by knowledge search", async () => {
  const e = env({ KNOWLEDGE_DB: {} }); const res = await worker.fetch(request("/api/knowledge/search", { body: "null" }), e.value);
  assert.equal(res.status, 400);
});
test("JSON null body is rejected by admin upsert", async () => {
  const e = env({ KNOWLEDGE_DB: {}, KNOWLEDGE_ADMIN_TOKEN: "token" });
  const res = await worker.fetch(request("/api/admin/knowledge/upsert", { body: "null", headers: { Authorization: "Bearer token" } }), e.value);
  assert.equal(res.status, 400);
});
 
test("D1 migration contains every knowledge field used by the Worker", async () => {
  const migration = await readFile(new URL("../migrations/0001_knowledge.sql", import.meta.url), "utf8");
  const fieldDeclaration = source.match(/const KNOWLEDGE_FIELDS = \[(.*?)\];/s);
  assert.ok(fieldDeclaration, "Worker knowledge field declaration must exist");
  const workerFields = [...fieldDeclaration[1].matchAll(/"([a-z_]+)"/g)].map(match => match[1]);
  const schemaColumns = [...migration.matchAll(/^\s{2}([a-z_]+)\s+(?:TEXT|INTEGER|REAL|BLOB)\b/gm)].map(match => match[1]);
  assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS health_knowledge"));
  assert.deepEqual(workerFields.filter(field => !schemaColumns.includes(field)), []);
});


test("AI provider failure returns a correlation ID and logs only sanitized diagnostics", async () => {
  const captured = [];
  const originalError = console.error;
  console.error = (...args) => captured.push(args);
  try {
    const e = env({
      AI: {
        async run() {
          const error = new Error("sensitive health prompt must not be logged");
          error.code = 5028;
          error.status = 410;
          throw error;
        }
      }
    });
    const res = await worker.fetch(request("/api/health-assist", { body: validBody, headers: ip }), e.value);
    const data = await res.json();
    assert.equal(res.status, 502);
    assert.match(data.request_id, /^[0-9a-f-]{36}$/i);
    assert.equal(res.headers.get("X-Request-ID"), data.request_id);
    assert.equal(captured.length, 1);
    assert.equal(captured[0][0], "HEALTH_AI_GENERATION_FAILED");
    assert.equal(captured[0][1].requestId, data.request_id);
    assert.equal(captured[0][1].errorCode, "5028");
    assert.equal(captured[0][1].httpStatus, 410);
    assert.equal(JSON.stringify(captured).includes("sensitive health prompt"), false);
  } finally {
    console.error = originalError;
  }
});

test("frontend keeps production as default and routes only explicit api=staging to staging Worker", () => {
  assert.match(frontendSource, /new URLSearchParams\(window\.location\.search\)\.get\("api"\)/);
  assert.equal((frontendSource.match(/apiMode==="staging"\?"https:\/\/pi-health-ai-staging\.nguyenminh2290\.workers\.dev":"https:\/\/pi-health-si\.nguyenminh2290\.workers\.dev"/g) || []).length, 2);
  assert.match(frontendSource, /data\.request_id\?" · Mã tra cứu: "/);
});

test("staging Wrangler config is isolated and persists Worker logs without secrets", () => {
  assert.match(stagingConfig, /^name = "pi-health-ai-staging"$/m);
  assert.match(stagingConfig, /https:\/\/health-si-frontend-staging\.nguyenminh2290\.workers\.dev/);
  assert.match(stagingConfig, /database_name = "health-si-knowledge-staging"/);
  assert.match(stagingConfig, /database_id = "54ea4dac-b6fd-4d21-a0fa-67c79d0d9693"/);
  assert.match(stagingConfig, /binding = "MEMORY"\s+id = "629eb30b9af743fe9d433e348c42149b"/);
  assert.match(stagingConfig, /namespace_id = "2004"/);
  assert.match(stagingConfig, /invocation_logs = true/);
  assert.match(stagingConfig, /persist = true/);
  assert.doesNotMatch(stagingConfig, /KNOWLEDGE_ADMIN_TOKEN/);
});
