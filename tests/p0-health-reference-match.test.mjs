import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workerPath = new URL("../worker.js", import.meta.url);
const workerSource = (await readFile(workerPath, "utf8")).replace(
  /(["'])(\.\/modules\/[^"']+)\1/g,
  (_, quote, relative) => quote + new URL("../" + relative.slice(2), import.meta.url).href + quote
);
const workerModule = await import("data:text/javascript;base64," + Buffer.from(workerSource).toString("base64"));
const matchHealthReferences = workerModule.matchHealthReferences;

test("HEALTH SI blood-pressure reference matches Vietnamese with accents", () => {
  const refs = matchHealthReferences("Cách đo huyết áp tại nhà");
  assert.deepEqual(refs.map(ref => ref.id), ["bp"]);
});

test("HEALTH SI blood-pressure reference matches Vietnamese without accents", () => {
  const refs = matchHealthReferences("cach do huyet ap tai nha");
  assert.deepEqual(refs.map(ref => ref.id), ["bp"]);
});

test("HEALTH SI matches the English reference term", () => {
  const refs = matchHealthReferences("blood pressure measurement");
  assert.deepEqual(refs.map(ref => ref.id), ["bp"]);
});

test("HEALTH SI does not invent a reference for an unrelated question", () => {
  const refs = matchHealthReferences("cach do nhip tim khi chay bo");
  assert.deepEqual(refs, []);
});

test("HEALTH SI folds accented question against an unaccented source term", () => {
  const synthetic = [{ id: "synthetic", terms: ["cach do huyet ap"] }];
  const refs = matchHealthReferences("Cách đo huyết áp", synthetic);
  assert.deepEqual(refs.map(ref => ref.id), ["synthetic"]);
});

test("HEALTH SI folds unaccented question against an accented source term", () => {
  const synthetic = [{ id: "synthetic", terms: ["cách đo huyết áp"] }];
  const refs = matchHealthReferences("cach do huyet ap", synthetic);
  assert.deepEqual(refs.map(ref => ref.id), ["synthetic"]);
});

test("HEALTH SI does not confuse distinct accented Vietnamese words", () => {
  const cards = [
    { id: "sot", terms: ["sốt"] },
    { id: "sot-miss", terms: ["sót"] },
    { id: "ho", terms: ["hồ"] },
    { id: "ho-miss", terms: ["hố"] }
  ];
  assert.deepEqual(matchHealthReferences("sót", cards).map(ref => ref.id), ["sot-miss"]);
  assert.deepEqual(matchHealthReferences("hố", cards).map(ref => ref.id), ["ho-miss"]);
  assert.deepEqual(matchHealthReferences("sot", cards), []);
  assert.deepEqual(matchHealthReferences("ho", cards), []);
});

test("HEALTH SI allows accented query against plain source but never against another accented word", () => {
  const plain = [{ id: "plain", terms: ["cach do huyet ap"] }];
  const accentedOther = [{ id: "wrong", terms: ["cách đo huyệt ấp"] }];
  assert.deepEqual(matchHealthReferences("Cách đo huyết áp", plain).map(ref => ref.id), ["plain"]);
  assert.deepEqual(matchHealthReferences("Cách đo huyết áp", accentedOther), []);
});
