import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import worker from "../worker.js";

const makeRequest = (body, origin = "https://minhnv90.github.io") => new Request(
  "https://health-staging.example/api/health-assist",
  { method: "POST", headers: { "Content-Type": "application/json", Origin: origin, "CF-Connecting-IP": "203.0.113.10" }, body }
);
const baseEnv = () => ({
  ALLOWED_ORIGINS: "https://minhnv90.github.io",
  AI_MODEL: "test-model",
  KNOWLEDGE_ADMIN_TOKEN: "synthetic-admin-token",
  KNOWLEDGE_ADMIN_ID: "synthetic-ingester",
  KNOWLEDGE_REVIEWER_TOKEN: "synthetic-reviewer-token",
  KNOWLEDGE_REVIEWER_ID: "synthetic-reviewer",
  AI_RATE_LIMITER: { limit: async () => ({ success: true }) },
  AI: { run: async () => ({ response: "Thông tin giáo dục sức khỏe tổng quát." }) },
  KNOWLEDGE_DB: { prepare: () => ({ first: async () => ({ ok: 1 }), bind: () => ({ all: async () => ({ results: [] }) }) }) }
});


test("HEALTH SI fails closed when rate limiter is missing", async () => {
  let aiCalls=0; const env=baseEnv(); env.AI_RATE_LIMITER=undefined; env.AI.run=async()=>{aiCalls++;return {response:"unexpected"}};
  const response=await worker.fetch(makeRequest(JSON.stringify({question:"Giấc ngủ là gì?",consent:true})),env,{});
  assert.equal(response.status,503); assert.equal((await response.json()).code,"AI_RATE_LIMITER_MISSING"); assert.equal(aiCalls,0);
});
test("HEALTH SI stops before AI when the per-IP limiter denies the request", async () => {
  let limiterCalls=0,aiCalls=0; const env=baseEnv();
  env.AI_RATE_LIMITER={limit:async({key})=>{limiterCalls++;assert.equal(key,"203.0.113.10");return {success:false}}};
  env.AI.run=async()=>{aiCalls++;return {response:"unexpected"}};
  const response=await worker.fetch(makeRequest(JSON.stringify({question:"Giấc ngủ là gì?",consent:true})),env,{});
  assert.equal(response.status,429);assert.equal(response.headers.get("Retry-After"),"60");assert.equal(limiterCalls,1);assert.equal(aiCalls,0);
});
test("HEALTH SI rejects JSON null and arrays before AI", async () => {
  for(const body of ["null","[]"]){
    let aiCalls=0;const env=baseEnv();env.AI.run=async()=>{aiCalls++;return {response:"unexpected"}};
    const response=await worker.fetch(makeRequest(body),env,{});
    assert.equal(response.status,400);assert.equal(aiCalls,0);
  }
});

test("HEALTH SI rejects absent consent before invoking AI", async () => {
  let aiCalls = 0;
  const env = baseEnv();
  env.AI.run = async () => { aiCalls++; return { response: "unexpected" }; };
  const response = await worker.fetch(makeRequest(JSON.stringify({ question: "Giấc ngủ là gì?" })), env, {});
  assert.equal(response.status, 400);
  assert.equal(aiCalls, 0);
});

test("HEALTH SI rejects foreign browser origins", async () => {
  const response = await worker.fetch(makeRequest(JSON.stringify({ question: "Giấc ngủ là gì?", consent: true }), "https://evil.example"), baseEnv(), {});
  assert.equal(response.status, 403);
});

test("HEALTH SI requires a non-empty question and explicit consent", async () => {
  const response = await worker.fetch(makeRequest(JSON.stringify({ question: " ", consent: true })), baseEnv(), {});
  assert.equal(response.status, 400);
});

test("HEALTH SI accepted education request returns a non-clinical disclaimer", async () => {
  const response = await worker.fetch(makeRequest(JSON.stringify({ question: "Giấc ngủ là gì?", consent: true })), baseEnv(), {});
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.answer, "Thông tin giáo dục sức khỏe tổng quát.");
  assert.match(payload.disclaimer, /không thay thế tư vấn y tế/);
});
const makeMemoryRequest = (body, token = "Bearer synthetic-pi-token-long-enough") => new Request(
  "https://health-staging.example/api/memory",
  { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://minhnv90.github.io", ...(token ? { Authorization: token } : {}) }, body }
);

test("HEALTH Memory enforces numeric Content-Length before Pi identity lookup", async () => {
  const request = new Request("https://health-staging.example/api/memory", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://minhnv90.github.io",
      Authorization: "Bearer synthetic-pi-token-long-enough",
      "Content-Length": "2049"
    },
    body: "{}"
  });
  const response = await worker.fetch(request, { ...baseEnv(), MEMORY_KV: { get: async () => null } }, {});
  assert.equal(response.status, 413);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("HEALTH Memory route verifies Pi identity before touching KV", async () => {
  const originalFetch = globalThis.fetch;
  let kvCalls = 0;
  const env = { ...baseEnv(), MEMORY_KV: {
    get: async () => { kvCalls++; return null; },
    put: async () => { kvCalls++; },
    delete: async () => { kvCalls++; }
  }};
  try {
    const response = await worker.fetch(makeMemoryRequest(JSON.stringify({ action: "read", consent: true }), ""), env, {});
    assert.equal(response.status, 401);
    assert.equal(kvCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("HEALTH Memory route requires consent, verifies UID, and supports scoped deletion", async () => {
  const originalFetch = globalThis.fetch;
  const values = new Map();
  const expiries = new Map();
  const env = { ...baseEnv(), MEMORY_KV: {
    get: async (key, type) => { const value = values.get(key); return value === undefined ? null : type === "json" ? JSON.parse(value) : value; },
    put: async (key, value, options) => { values.set(key, value); expiries.set(key, options?.expirationTtl); },
    delete: async key => values.delete(key)
  }};
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, "https://api.minepi.com/v2/me");
      assert.equal(options.redirect, "manual");
      return Response.json({ user: { uid: "synthetic-user" } });
    };
    const denied = await worker.fetch(makeMemoryRequest(JSON.stringify({ action: "save", preferences: { language: "vi" } })), env, {});
    assert.equal(denied.status, 400);
    assert.equal(values.size, 0);
    const saved = await worker.fetch(makeMemoryRequest(JSON.stringify({ action: "save", consent: true, preferences: { language: "vi", responseStyle: "brief" } })), env, {});
    assert.equal(saved.status, 200);
    assert.equal(expiries.get("health:preferences:v1:synthetic-user"), 2592000);
    const read = await worker.fetch(makeMemoryRequest(JSON.stringify({ action: "read", consent: true })), env, {});
    assert.deepEqual((await read.json()).preferences, { language: "vi", responseStyle: "brief" });
    const deleted = await worker.fetch(makeMemoryRequest(JSON.stringify({ action: "delete" })), env, {});
    assert.deepEqual(await deleted.json(), { deleted: true });
    assert.equal(values.size, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("HEALTH Memory rejects invalid and redirected Pi identities without touching KV", async () => {
  const originalFetch = globalThis.fetch;
  let kvCalls = 0;
  const env = { ...baseEnv(), MEMORY_KV: {
    get: async () => { kvCalls++; return null; },
    put: async () => { kvCalls++; },
    delete: async () => { kvCalls++; }
  }};
  try {
    for (const [upstream, expectedStatus] of [
      [() => new Response("", { status: 401 }), 401],
      [() => new Response("", { status: 302, headers: { Location: "https://untrusted.example/" } }), 502],
      [() => Response.json({ user: {} }), 502]
    ]) {
      globalThis.fetch = async (url, options) => {
        assert.equal(url, "https://api.minepi.com/v2/me");
        assert.equal(options.redirect, "manual");
        return upstream();
      };
      const response = await worker.fetch(makeMemoryRequest(JSON.stringify({ action: "read", consent: true })), env, {});
      assert.equal(response.status, expectedStatus);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(kvCalls, 0);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("HEALTH SI frontend Memory script is syntactically valid and does not persist Pi tokens", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0);
  assert.doesNotThrow(() => new Function(scripts.at(-1)[1]));
  assert.match(html, /id="health-memory"/);
  assert.match(html, /Authorization":\s*"Bearer "\s*\+\s*piAccessToken/);
  assert.doesNotMatch(html, /localStorage\.(?:setItem|getItem)\([^)]*piAccessToken/);
});

test("HEALTH SI does not read preference Memory during chat without per-request consent", async () => {
  const originalFetch = globalThis.fetch;
  let upstreamCalls = 0, kvCalls = 0;
  const env = baseEnv();
  env.MEMORY_KV = { get: async () => { kvCalls++; return { language: "en" }; } };
  try {
    globalThis.fetch = async () => { upstreamCalls++; throw new Error("Memory identity lookup must not run"); };
    const request = new Request("https://health-staging.example/api/health-assist", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://minhnv90.github.io", "CF-Connecting-IP": "203.0.113.10", Authorization: "Bearer synthetic-pi-token-long-enough" },
      body: JSON.stringify({ question: "Giấc ngủ là gì?", consent: true, memoryConsent: false })
    });
    const response = await worker.fetch(request, env, {});
    assert.equal(response.status, 200);
    assert.equal(upstreamCalls, 0);
    assert.equal(kvCalls, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test("HEALTH SI applies only allowlisted preferences from a verified Pi identity", async () => {
  const originalFetch=globalThis.fetch; let systemPrompt="";
  const env=baseEnv();
  env.MEMORY_KV={get:async(key,type)=>{assert.equal(key,"health:preferences:v1:synthetic-user");assert.equal(type,"json");return {language:"en",responseStyle:"brief",units:"metric",diagnosis:"must-not-pass"}}};
  env.AI.run=async(_model,options)=>{systemPrompt=options.messages[0].content;return {response:"General educational answer."}};
  try{
    globalThis.fetch=async(url,options)=>{
      assert.equal(url,"https://api.minepi.com/v2/me");
      assert.equal(options.redirect,"manual");
      return Response.json({user:{uid:"synthetic-user"}});
    };
    const request=new Request("https://health-staging.example/api/health-assist",{
      method:"POST",headers:{"Content-Type":"application/json",Origin:"https://minhnv90.github.io","CF-Connecting-IP":"203.0.113.10",Authorization:"Bearer synthetic-pi-token-long-enough"},
      body:JSON.stringify({question:"Giấc ngủ là gì?",consent:true,memoryConsent:true})
    });
    const response=await worker.fetch(request,env,{});
    assert.equal(response.status,200);
    assert.match(systemPrompt,/"language":"en"/);
    assert.match(systemPrompt,/"responseStyle":"brief"/);
    assert.doesNotMatch(systemPrompt,/must-not-pass/);
  } finally { globalThis.fetch=originalFetch; }
});

test("HEALTH Pi config endpoint returns an authoritative Testnet sandbox setting", async () => {
  const request = new Request("https://health-staging.example/api/pi/config", { headers: { Origin: "https://minhnv90.github.io" } });
  const response = await worker.fetch(request, { ...baseEnv(), PI_APP_NETWORK: "testnet" }, {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { network: "testnet", sandbox: true });
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("HEALTH Pi config and verification fail closed when the network is not configured", async () => {
  const configRequest = new Request("https://health-staging.example/api/pi/config", { headers: { Origin: "https://minhnv90.github.io" } });
  const config = await worker.fetch(configRequest, baseEnv(), {});
  assert.equal(config.status, 503);
  let upstreamCalls = 0;
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => { upstreamCalls++; return Response.json({ user: { uid: "synthetic" } }); };
    const verify = await worker.fetch(new Request("https://health-staging.example/api/pi/verify", { method: "POST", headers: { Origin: "https://minhnv90.github.io", Authorization: "Bearer synthetic-pi-token-long-enough" } }), baseEnv(), {});
    assert.equal(verify.status, 503);
    assert.equal(upstreamCalls, 0);
  } finally { globalThis.fetch = originalFetch; }
});


test("HEALTH SI status performs read-only dependency checks and reports Testnet readiness", async () => {
  const env = {
    ...baseEnv(),
    PI_APP_NETWORK: "testnet",
    MEMORY_KV: { get: async key => { assert.equal(key, "__health_si_status_probe__"); return null; } }
  };
  const response = await worker.fetch(new Request("https://health-staging.example/api/status"), env, {});
  assert.equal(response.status, 200);
  const status = await response.json();
  assert.equal(status.ready, true);
  assert.equal(status.knowledge_schema_ready, true);
  assert.equal(status.knowledge_review_schema_ready, true);
  assert.equal(status.memory_kv_readable, true);
  assert.equal(status.pi_network, "testnet");
  assert.deepEqual(status.checks, {
    ai: true, rate_limiter: true, knowledge_db_binding: true, knowledge_schema: true, knowledge_review_schema: true,
    knowledge_review_guard_schema: true, knowledge_ingest_configured: true, knowledge_review_configured: true,
    memory_kv_binding: true, memory_kv_read: true, pi_network_configured: true, pi_testnet: true
  });
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("HEALTH SI status reports dependency failures without writing data", async () => {
  const env = { ...baseEnv(), PI_APP_NETWORK: "mainnet", KNOWLEDGE_DB: {
    prepare: () => ({ first: async () => { throw new Error("missing migration"); } })
  }, MEMORY_KV: { get: async () => { throw new Error("KV unavailable"); }, put: async () => { throw new Error("must not write"); } } };
  const response = await worker.fetch(new Request("https://health-staging.example/api/status"), env, {});
  const status = await response.json();
  assert.equal(status.ready, false);
  assert.equal(status.knowledge_schema_ready, false);
  assert.equal(status.memory_kv_readable, false);
  assert.equal(status.pi_network, "mainnet");
  assert.equal(status.checks.pi_testnet, false);
});


test("HEALTH SI readiness fails when the RAG review audit table is missing", async () => {
  const env = {
    ...baseEnv(),
    PI_APP_NETWORK: "testnet",
    KNOWLEDGE_DB: {
      prepare(sql) {
        return { first: async () => {
          if (sql.includes("health_knowledge_review_events")) throw new Error("review audit migration missing");
          return { ok: 1 };
        } };
      }
    },
    MEMORY_KV: { get: async () => null }
  };
  const response = await worker.fetch(new Request("https://health-staging.example/api/status"), env, {});
  const status = await response.json();
  assert.equal(status.knowledge_schema_ready, true);
  assert.equal(status.knowledge_review_schema_ready, false);
  assert.equal(status.ready, false);
});

test("HEALTH SI rejects oversized AI request bodies before invoking the model", async () => {
  let aiCalls = 0;
  const env = baseEnv();
  env.AI.run = async () => { aiCalls++; return { response: "unexpected" }; };
  const body = JSON.stringify({ question: "x".repeat(9000), consent: true });
  const response = await worker.fetch(makeRequest(body), env, {});
  assert.equal(response.status, 413);
  assert.equal(aiCalls, 0);
});

test("HEALTH Memory rejects oversized bodies before calling Pi or KV", async () => {
  const originalFetch = globalThis.fetch;
  let upstreamCalls = 0, kvCalls = 0;
  const env = { ...baseEnv(), MEMORY_KV: {
    get: async () => { kvCalls++; return null; },
    put: async () => { kvCalls++; },
    delete: async () => { kvCalls++; }
  }};
  try {
    globalThis.fetch = async () => { upstreamCalls++; return Response.json({ user: { uid: "synthetic-user" } }); };
    const response = await worker.fetch(makeMemoryRequest(JSON.stringify({ action: "save", consent: true, preferences: { language: "vi" }, padding: "x".repeat(3000) })), env, {});
    assert.equal(response.status, 413);
    assert.equal(upstreamCalls, 0);
    assert.equal(kvCalls, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test("HEALTH Memory rejects invalid action and missing consent before Pi identity lookup", async () => {
  const originalFetch = globalThis.fetch;
  let upstreamCalls = 0;
  try {
    globalThis.fetch = async () => { upstreamCalls++; throw new Error("should not call Pi"); };
    for (const body of [
      { action: "update", consent: true },
      { action: "read", consent: false }
    ]) {
      const response = await worker.fetch(makeMemoryRequest(JSON.stringify(body)), { ...baseEnv(), MEMORY_KV: { get: async () => null } }, {});
      assert.equal(response.status, 400);
    }
    assert.equal(upstreamCalls, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test("HEALTH Pi verification never follows redirects and bounds the upstream request", async () => {
  const originalFetch = globalThis.fetch;
  try {
    let optionsSeen;
    globalThis.fetch = async (_url, options) => {
      optionsSeen = options;
      return new Response("", { status: 302, headers: { Location: "https://untrusted.example/" } });
    };
    const request = new Request("https://health-staging.example/api/pi/verify", {
      method: "POST",
      headers: { Origin: "https://minhnv90.github.io", Authorization: "Bearer synthetic-pi-token-long-enough" }
    });
    const response = await worker.fetch(request, { ...baseEnv(), PI_APP_NETWORK: "testnet" }, {});
    assert.equal(response.status, 502);
    assert.equal(optionsSeen.redirect, "manual");
    assert.ok(optionsSeen.signal);
  } finally { globalThis.fetch = originalFetch; }
});

test("HEALTH SI readiness fails closed when the review batch guard or independent reviewer config is missing", async () => {
  const base = {
    ...baseEnv(),
    PI_APP_NETWORK: "testnet",
    MEMORY_KV: { get: async () => null }
  };
  const missingGuard = {
    ...base,
    KNOWLEDGE_DB: {
      prepare(sql) {
        return { first: async () => {
          if (sql.includes("health_knowledge_review_batch_guard")) throw new Error("review batch guard missing");
          return { ok: 1 };
        } };
      }
    }
  };
  const guardResponse = await worker.fetch(new Request("https://health-staging.example/api/status"), missingGuard, {});
  const guardStatus = await guardResponse.json();
  assert.equal(guardStatus.knowledge_review_guard_schema_ready, false);
  assert.ok(guardStatus.missing_schema.includes("health_knowledge_review_batch_guard"));
  assert.equal(guardStatus.ready, false);

  const noReviewer = { ...base, KNOWLEDGE_REVIEWER_TOKEN: undefined };
  const reviewerResponse = await worker.fetch(new Request("https://health-staging.example/api/status"), noReviewer, {});
  const reviewerStatus = await reviewerResponse.json();
  assert.equal(reviewerStatus.knowledge_review_configured, false);
  assert.ok(reviewerStatus.missing_config.some(item => item.includes("KNOWLEDGE_REVIEWER_TOKEN")));
  assert.equal(reviewerStatus.ready, false);
});

test("HEALTH knowledge search, reviewer and ingestion routes bound streamed JSON bodies", async () => {
  let dbCalls = 0;
  const env = { ...baseEnv(), KNOWLEDGE_DB: {
    prepare() { dbCalls += 1; return { first: async () => ({ ok: 1 }), bind: () => ({ all: async () => ({ results: [] }) }) }; }
  }};
  const makeJson = (path, body, authorization = "") => new Request("https://health-staging.example" + path, {
    method: "POST",
    headers: { Origin: "https://minhnv90.github.io", "Content-Type": "application/json", ...(authorization ? { Authorization: authorization } : {}) },
    body: JSON.stringify(body)
  });
  const search = await worker.fetch(makeJson("/api/knowledge/search", { query: "x".repeat(5000) }), env, {});
  assert.equal(search.status, 413);
  const review = await worker.fetch(makeJson("/api/admin/knowledge/review", { id: "record-1", reason: "x".repeat(9000) }, "Bearer synthetic-reviewer-token"), env, {});
  assert.equal(review.status, 413);
  const ingest = await worker.fetch(makeJson("/api/admin/knowledge/upsert", { record: { id: "record-2", title: "Large record", body: "x".repeat(100000) } }, "Bearer synthetic-admin-token"), env, {});
  assert.equal(ingest.status, 413);
  assert.equal(dbCalls, 0);
});
