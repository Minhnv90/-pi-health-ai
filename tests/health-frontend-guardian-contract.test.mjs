import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("HEALTH frontend does not use the obsolete boolean-only health consent payload", () => {
  assert.doesNotMatch(html, /JSON\.stringify\(\{question,\s*consent\s*:\s*true\}\)/);
});

test("HEALTH frontend grants scoped guardian consent before health-assist", () => {
  assert.match(html, /HEALTH_GUARDIAN_SESSION/);
  assert.match(html, /\/api\/guardian\/consent/);
  assert.match(html, /action:\s*"grant"/);
  assert.match(html, /consent_scope:\s*\["health_assist"\]/);
  assert.match(html, /consent_id:activeHealthConsentId/);
  assert.match(html, /\/api\/health-assist/);
  assert.match(html, /"Authorization":session\.token/);
});

test("HEALTH frontend binds active consent to the same subject and supports revoke", () => {
  assert.match(html, /activeHealthConsentSubjectId/);
  assert.match(html, /activeHealthConsentSubjectAge/);
  assert.match(html, /action:\s*"revoke"/);
  assert.match(html, /revokeHealthConsent/);
});

test("HEALTH frontend fails closed when Guardian Identity session is absent", () => {
  assert.match(html, /Chưa kết nối phiên xác minh Guardian Identity/);
});

test("HEALTH frontend rejects a blank subject age instead of coercing it to zero", () => {
  assert.match(html, /subjectAgeRaw=\$\("healthSubjectAge"\)\.value\.trim\(\)/);
  assert.match(html, /subjectAgeRaw===""\?NaN:Number\(subjectAgeRaw\)/);
});

test("AI Teacher frontend uses a separate learning_support consent and authenticated API", () => {
  assert.match(html, /id="ai-teacher"/);
  assert.match(html, /consent_scope:\s*\["learning_support"\]/);
  assert.match(html, /\/api\/teacher-assist/);
  assert.match(html, /revokeTeacherConsent/);
  assert.match(html, /activeTeacherConsentSubjectId/);
});

test("Guardian Memory UI stores only allowlisted preferences with explicit scope and delete/revoke controls", () => {
  assert.match(html, /id="guardian-memory"/);
  assert.match(html, /consent_scope:\s*\["memory_preferences"\]/);
  assert.match(html, /\/api\/guardian-memory/);
  assert.match(html, /id="deleteMemory"/);
  assert.match(html, /id="revokeMemoryConsent"/);
  assert.match(html, /memory_preferences/);
  assert.match(html, /không lưu triệu chứng/i);
});
