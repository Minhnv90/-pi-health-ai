import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

test("HEALTH SI inline browser scripts parse without syntax errors", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)]
    .map(match => match[1].trim())
    .filter(Boolean);
  assert.ok(scripts.length >= 1, "expected inline application script");
  scripts.forEach((source, index) => {
    assert.doesNotThrow(() => new Script(source, { filename: "health-inline-" + index + ".js" }));
  });
});
