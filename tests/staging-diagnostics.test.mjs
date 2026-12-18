import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

const ORIGIN = "https://healthcarebecbfa6251.pinet.com";
const TOKEN = "health-staging-diagnostics-token";

function makeEnv({ enabled = true } = {}) {
  const values = new Map();
  const env = {
    ALLOWED_ORIGINS: ORIGIN,
    MCP_READ_TOKEN: TOKEN,
    STAGING_DIAGNOSTICS: enabled ? "true" : "false",
    KNOWLEDGE_DB: {
      prepare(sql) {
        assert.match(sql, /FROM health_knowledge/);
        assert.match(sql, /rag_enabled = 1/);
        return { first: async () => ({ total: 3 }) };
      }
    },
    MEMORY_KV: {
      async get(key) { return values.has(key) ? values.get(key) : null; },
      async put(key, value) { values.set(key, value); },
      async delete(key) { values.delete(key); }
    },
    _values: values
  };
  return env;
}

async function call(path, method, env, token = TOKEN) {
  const headers = { Origin: ORIGIN };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await worker.fetch(new Request("https://health-si.test" + path, { method, headers }), env);
  return { response, body: await response.json() };
}

test("HEALTH diagnostics reject missing token", async () => {
  const { response } = await call("/api/diagnostics/storage", "GET", makeEnv(), null);
  assert.equal(response.status, 401);
});

test("HEALTH storage diagnostics require staging flag", async () => {
  const { response } = await call("/api/diagnostics/storage", "GET", makeEnv({ enabled: false }));
  assert.equal(response.status, 503);
});

test("HEALTH storage diagnostics verify D1 query and KV read without writing", async () => {
  const env = makeEnv();
  const { response, body } = await call("/api/diagnostics/storage", "GET", env);
  assert.equal(response.status, 200);
  assert.deepEqual(body.checks, { d1: "ok", kv: "read_ok" });
  assert.equal(body.rag_eligible, 3);
  assert.equal(body.kv_write_tested, false);
});

test("HEALTH KV diagnostics perform write/read/delete and verify deletion", async () => {
  const env = makeEnv();
  const { response, body } = await call("/api/diagnostics/kv", "POST", env);
  assert.equal(response.status, 200);
  assert.deepEqual(body.checks, { write: true, read: true, delete: true });
  assert.equal(body.delete_visibility_verified, true);
  assert.equal(env._values.size, 0);
});
