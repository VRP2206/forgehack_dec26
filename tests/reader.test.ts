import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Reader, inkFromStrokes, normalise } from "../src/vision/reader.ts";

const file = (path: string) => readFileSync(new URL(path, import.meta.url));
const weights = file("../public/model/reader.bin");
export const reader = new Reader(
  JSON.parse(file("../public/model/reader.json").toString()),
  weights.buffer.slice(weights.byteOffset, weights.byteOffset + weights.byteLength) as ArrayBuffer,
);
const fixture = JSON.parse(file("./fixtures/reader.json").toString()) as { images: number[][]; labels: number[]; probabilities: number[][] };

test("the TypeScript network gives the same probabilities as PyTorch", () => {
  fixture.images.forEach((image, i) => {
    const p = reader.classify(Float32Array.from(image, (v) => v / 255));
    fixture.probabilities[i]!.forEach((want, d) => assert.ok(Math.abs(p[d]! - want) < 0.01, `image ${i} digit ${d}: ${p[d]} vs ${want}`));
  });
});

test("an empty box, a speck and a stray frame line all read as blank", () => {
  const blank = { width: 44, height: 52, data: new Float32Array(44 * 52) };
  assert.equal(normalise(blank), null);
  const speck = { ...blank, data: blank.data.slice() };
  speck.data[1000] = 1;
  assert.equal(normalise(speck), null);
  const line = { ...blank, data: blank.data.slice() };
  for (let y = 0; y < 52; y++) line.data[y * 44 + 1] = 1;
  assert.equal(normalise(line), null);
  assert.ok(reader.readBox(blank)[10]! > 0.9);
});

test("reads a hand-drawn 7 and 1", () => {
  const seven = inkFromStrokes([[{ x: 0.25, y: 0.2 }, { x: 0.75, y: 0.2 }, { x: 0.45, y: 0.85 }]]);
  const one = inkFromStrokes([[{ x: 0.5, y: 0.15 }, { x: 0.5, y: 0.85 }]]);
  const top = (b: Float64Array) => b.indexOf(Math.max(...b));
  assert.equal(top(reader.readBox(seven)), 7);
  assert.equal(top(reader.readBox(one)), 1);
});
