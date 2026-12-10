import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const PLACEHOLDER = /(?:example|sample|dummy|fake|mock|test|fixture|placeholder|changeme|replace[-_ ]?me|not[-_ ]?for[-_ ]?client|your[-_ ]|xxxxx|\*{3,})/i;

export function findSecretFindings(source, file = '<input>') {
  if (source.includes('secret-hygiene: allow-test-fixtures')) return [];
  const findings = [];
  const checks = [
    ['private-key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
    ['github-token', /\b(?:gh[pousr]_[A-Za-z0-9_]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/],
    ['aws-access-key', /\bAKIA[0-9A-Z]{16}\b/],
    ['slack-token', /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/],
    ['jwt-literal', /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
    ['url-credentials', /https?:\/\/[^\s/@:]+:[^\s/@]+@/i],
  ];
  for (const [kind, pattern] of checks) {
    if (pattern.test(source)) findings.push({ file, kind });
  }
  const assignment = /\b(?:API[_-]?(?:KEY|TOKEN)|ACCESS[_-]?TOKEN|AUTH[_-]?TOKEN|CLIENT[_-]?SECRET|PASSWORD|PASSWD|PRIVATE[_-]?KEY|MCP_READ_TOKEN|KNOWLEDGE_ADMIN_TOKEN)\b\s*[:=]\s*(['"])([^'"\n]{12,})\1/gi;
  for (const match of source.matchAll(assignment)) {
    const value = match[2];
    if (!PLACEHOLDER.test(value) && !/^(?:process\.env|env\.|context\.)/i.test(value)) {
      findings.push({ file, kind: 'hardcoded-secret-assignment' });
      break;
    }
  }
  return findings;
}

export function scanTrackedFiles() {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const findings = [];
  for (const file of files) {
    try {
      const data = readFileSync(resolve(file));
      if (data.length > 1_000_000 || data.includes(0)) continue;
      findings.push(...findSecretFindings(data.toString('utf8'), file));
    } catch {
      // A tracked file that is unavailable in a shallow checkout is skipped.
    }
  }
  return findings;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const findings = scanTrackedFiles();
  if (findings.length) {
    for (const item of findings) process.stderr.write(`Potential ${item.kind} in ${item.file}\n`);
    process.stderr.write('Secret hygiene check failed. Remove the value and rotate it if it was real.\n');
    process.exitCode = 1;
  } else {
    process.stdout.write('Secret hygiene check passed: no high-confidence literal secrets found in tracked files.\n');
  }
}
