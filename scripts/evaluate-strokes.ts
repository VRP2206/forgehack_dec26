/**
 * Digits drawn on a tablet by 14 people (UCI pen digits, writer-independent test file),
 * pushed through exactly the code the on-screen answer boxes use.
 *
 * usage: node scripts/evaluate-strokes.ts path/to/pendigits-orig.tes
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Reader } from "../src/vision/reader.ts";
import { penDigits } from "./strokes.ts";

const w = readFileSync(new URL("../public/model/reader.bin", import.meta.url));
const reader = new Reader(
  JSON.parse(readFileSync(new URL("../public/model/reader.json", import.meta.url), "utf8")),
  w.buffer.slice(w.byteOffset, w.byteOffset + w.byteLength) as ArrayBuffer,
);
let n = 0, right = 0;
const missed: number[] = new Array(10).fill(0);
for (const { label, ink } of penDigits(process.argv[2]!)) {
  const b = reader.readBox(ink);
  n++;
  if (b.indexOf(Math.max(...b)) === label) right++;
  else missed[label]!++;
}
const result = { digits: n, writers: 14, accuracy: right / n, missedByDigit: missed };
writeFileSync(new URL("../data/results-strokes.json", import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
console.log(result);
