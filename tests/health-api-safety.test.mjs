import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

const GUARDIAN_TOKEN = "Bearer synthetic-health-guardian-token";
const makeRequest = (body, origin = "https://minhnv90.github.io") => new Request(
  "https://health-staging.example/api/health-assist",
  { method: "POST", headers: { "Content-Type": "application/json", Origin: origin, Authorization: GUARDIAN_TOKEN }, body }
);
const baseEnv = () => ({
  ALLOWED_ORIGINS: "https://minhnv90.github.io",
  AI_MODEL: "test-model",
  AI: { run: async () => ({ response: "Thông tin giáo dục sức khỏe tổng quát." }) },
  GUARDIAN_IDENTITY_VERIFIER: { fetch: async request => { const body = await request.json(); return Response.json({ verified: true, guardian_id: "guardian-test", verified_subject_id: body.subject_id, is_guardian: true }); } },
  KNOWLEDGE_DB: { prepare: sql => ({ bind: (...values) => ({
    first: async () => sql.includes("FROM health_guardian_consents")
      ? { status: "active", guardian_id: "safety-guardian", subject_id: "safety-child", subject_age: 10, consent_scope: JSON.stringify(["health_assist"]) } : null,
    all: async () => ({ results: [] })
  }) }) },
  GUARDIAN_IDENTITY_VERIFIER: {
    async fetch(request) {
      const challenge = await request.json();
      return Response.json({ verified: true, guardian_id: "safety-guardian", verified_subject_id: challenge.subject_id, is_guardian: true });
    }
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
  const response = await worker.fetch(makeRequest(JSON.stringify({ question: "Giấc ngủ là gì?", consent_id: "test-consent" }), "https://evil.example"), baseEnv(), {});
  assert.equal(response.status, 403);
});

test("HEALTH SI requires a non-empty question and verified consent contract", async () => {
  const response = await worker.fetch(makeRequest(JSON.stringify({ question: " ", consent_id: "test-consent" })), baseEnv(), {});
  assert.equal(response.status, 400);
});

test("HEALTH SI accepted education request requires active scoped consent and returns a non-clinical disclaimer", async () => {
  const response = await worker.fetch(makeRequest(JSON.stringify({ question: "Giấc ngủ là gì?", consent_id: "test-consent" })), baseEnv(), {});
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.answer, "Thông tin giáo dục sức khỏe tổng quát.");
  assert.match(payload.disclaimer, /không thay thế tư vấn y tế/);
});
