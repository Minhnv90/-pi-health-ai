import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

function makeEnv(overrides = {}) {
  const consent = {
    guardian_id: "guardian-123",
    subject_id: "child-record-7",
    subject_age: 10,
    status: "active",
    consent_scope: JSON.stringify(["learning_support"])
  };
  let aiCalls = 0;
  const env = {
    ALLOWED_ORIGINS: "https://health-si.example",
    AI_MODEL: "@cf/meta/llama-3.1-8b-instruct",
    KNOWLEDGE_DB: {
      prepare(sql) {
        return {
          bind(id) { assert.equal(id, "consent-abc"); return this; },
          async first() { return sql.includes("health_guardian_consents") ? consent : null; }
        };
      }
    },
    GUARDIAN_IDENTITY_VERIFIER: {
      async fetch(request) {
        assert.equal(request.headers.get("Authorization"), "Bearer short-lived-test-session");
        const input = await request.json();
        return Response.json({
          verified: true,
          guardian_id: "guardian-123",
          verified_subject_id: input.subject_id,
          is_guardian: true
        });
      }
    },
    AI: {
      async run(model, input) {
        aiCalls++;
        assert.equal(model, "@cf/meta/llama-3.1-8b-instruct");
        assert.equal(input.store, false);
        assert.equal(input.messages[0].role, "system");
        return { choices: [{ message: { content: "Hãy thử giải từng bước..." } }] };
      }
    },
    ...overrides
  };
  return { env, consent, getAiCalls: () => aiCalls };
}

function request(body) {
  return new Request("https://health-si-staging.example/api/teacher-assist", {
    method: "POST",
    headers: {
      Origin: "https://health-si.example",
      Authorization: "Bearer short-lived-test-session",
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
}
const validBody = {
  consent_id: "consent-abc",
  grade: 5,
  subject: "Toán",
  question: "Giải thích phân số bằng ví dụ đơn giản"
};

test("AI Teacher accepts only active, subject-bound guardian learning consent", async () => {
  const { env, getAiCalls } = makeEnv();
  const response = await worker.fetch(request(validBody), env);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.answer, /từng bước/);
  assert.equal(data.grade, 5);
  assert.equal(data.subject, "Toán");
  assert.equal(getAiCalls(), 1);
});

test("AI Teacher rejects missing consent before inference", async () => {
  const { env, getAiCalls } = makeEnv();
  const response = await worker.fetch(request({ ...validBody, consent_id: "" }), env);
  assert.equal(response.status, 400);
  assert.equal(getAiCalls(), 0);
});

test("AI Teacher rejects consent without learning_support scope", async () => {
  const { env, consent, getAiCalls } = makeEnv();
  consent.consent_scope = JSON.stringify(["health_assist"]);
  const response = await worker.fetch(request(validBody), env);
  assert.equal(response.status, 403);
  assert.equal(getAiCalls(), 0);
});

test("AI Teacher rejects mismatched guardian identity", async () => {
  const { env, getAiCalls } = makeEnv({
    GUARDIAN_IDENTITY_VERIFIER: {
      async fetch() {
        return Response.json({
          verified: true, guardian_id: "different-guardian",
          verified_subject_id: "child-record-7", is_guardian: true
        });
      }
    }
  });
  const response = await worker.fetch(request(validBody), env);
  assert.equal(response.status, 403);
  assert.equal(getAiCalls(), 0);
});

test("AI Teacher validates grade, subject and question size before inference", async () => {
  const { env, getAiCalls } = makeEnv();
  for (const invalid of [
    { ...validBody, grade: 0 },
    { ...validBody, grade: 13 },
    { ...validBody, subject: "Không tồn tại" },
    { ...validBody, question: "x".repeat(2001) },
    { ...validBody, question: " " }
  ]) {
    const response = await worker.fetch(request(invalid), env);
    assert.equal(response.status, 400);
  }
  assert.equal(getAiCalls(), 0);
});

test("AI Teacher fails closed when AI binding or model is missing", async () => {
  const { env, getAiCalls } = makeEnv({ AI: undefined });
  const response = await worker.fetch(request(validBody), env);
  assert.equal(response.status, 503);
  assert.equal(getAiCalls(), 0);
});

test("AI Teacher remains stable across 100 repeated authorized requests", async () => {
  const { env, getAiCalls } = makeEnv();
  for (let i = 0; i < 100; i++) {
    const response = await worker.fetch(request(validBody), env);
    assert.equal(response.status, 200, "repeat " + (i + 1));
  }
  assert.equal(getAiCalls(), 100);
});
