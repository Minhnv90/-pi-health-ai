import { test } from "node:test";
import assert from "node:assert/strict";
import { healthPreferenceMemory } from "../modules/health-memory.mjs";

function mockKv() {
  const values = new Map();
  const expiries = new Map();
  return {
    values, expiries,
    async get(key, type) {
      const value = values.get(key);
      if (value === undefined) return null;
      return type === "json" ? JSON.parse(value) : value;
    },
    async put(key, value, options) { values.set(key, value); expiries.set(key, options?.expirationTtl); },
    async delete(key) { values.delete(key); }
  };
}

test("HEALTH Memory requires a verified identity and explicit consent to read/save", async () => {
  const kv = mockKv(), env = { MEMORY_KV: kv };
  await assert.rejects(healthPreferenceMemory(env, "", { action: "save", consent: true, preferences: {} }), /identity/i);
  await assert.rejects(healthPreferenceMemory(env, "u1", { action: "save", preferences: { language: "vi" } }), /consent/i);
  await assert.rejects(healthPreferenceMemory(env, "u1", { action: "read" }), /consent/i);
  assert.equal(kv.values.size, 0);
});

test("HEALTH Memory saves only allowlisted presentation preferences with a 30-day TTL", async () => {
  const kv = mockKv(), env = { MEMORY_KV: kv };
  const result = await healthPreferenceMemory(env, "user/1", {
    action: "save", consent: true, preferences: { language: "vi", responseStyle: "brief", textSize: "large" }
  });
  assert.equal(result.saved, true);
  assert.equal(kv.expiries.get("health:preferences:v1:user%2F1"), 2592000);
  assert.deepEqual((await healthPreferenceMemory(env, "user/1", { action: "read", consent: true })).preferences,
    { language: "vi", responseStyle: "brief", textSize: "large" });
});

test("HEALTH Memory isolates users and rejects medical or arbitrary fields", async () => {
  const kv = mockKv(), env = { MEMORY_KV: kv };
  await healthPreferenceMemory(env, "user-a", { action: "save", consent: true, preferences: { language: "vi" } });
  assert.deepEqual((await healthPreferenceMemory(env, "user-b", { action: "read", consent: true })).preferences, {});
  await assert.rejects(healthPreferenceMemory(env, "user-a", {
    action: "save", consent: true, preferences: { diagnosis: "private" }
  }), /Unsupported/i);
  await assert.rejects(healthPreferenceMemory(env, "user-a", {
    action: "save", consent: true, preferences: { language: "fr" }
  }), /Invalid/i);
});

test("HEALTH Memory deletion does not require consent and removes only the caller key", async () => {
  const kv = mockKv(), env = { MEMORY_KV: kv };
  await healthPreferenceMemory(env, "user-a", { action: "save", consent: true, preferences: { language: "en" } });
  await healthPreferenceMemory(env, "user-b", { action: "save", consent: true, preferences: { language: "vi" } });
  assert.deepEqual(await healthPreferenceMemory(env, "user-a", { action: "delete" }), { deleted: true });
  assert.deepEqual((await healthPreferenceMemory(env, "user-a", { action: "read", consent: true })).preferences, {});
  assert.deepEqual((await healthPreferenceMemory(env, "user-b", { action: "read", consent: true })).preferences, { language: "vi" });
});

test("HEALTH Memory fails closed when KV is unavailable", async () => {
  await assert.rejects(healthPreferenceMemory({}, "user-a", { action: "read", consent: true }), /unavailable/i);
});
