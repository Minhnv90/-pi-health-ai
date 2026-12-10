// secret-hygiene: allow-test-fixtures — synthetic detection samples only
import test from 'node:test';
import assert from 'node:assert/strict';
import { findSecretFindings } from '../scripts/secret-hygiene.mjs';

test('detects private key material and provider tokens', () => {
  assert.ok(findSecretFindings('-----BEGIN PRIVATE KEY-----').some(x => x.kind === 'private-key'));
  assert.ok(findSecretFindings('ghp_' + 'A'.repeat(36)).some(x => x.kind === 'github-token'));
  assert.ok(findSecretFindings('AKIA1234567890ABCDEF').some(x => x.kind === 'aws-access-key'));
  assert.ok(findSecretFindings('https://admin:real-password@example.com').some(x => x.kind === 'url-credentials'));
});

test('detects hardcoded credential assignments but permits explicit test placeholders', () => {
  assert.ok(findSecretFindings('const API_TOKEN = "live-secret-value-12345"').some(x => x.kind === 'hardcoded-secret-assignment'));
  assert.equal(findSecretFindings('const API_TOKEN = "test-token-not-real-value"').length, 0);
  assert.equal(findSecretFindings('const API_TOKEN = process.env.API_TOKEN').length, 0);
});

test('does not flag ordinary configuration or documentation labels', () => {
  assert.equal(findSecretFindings('const AI_MODEL = "@cf/example/model"; const API_PATH = "/api/search";').length, 0);
});
