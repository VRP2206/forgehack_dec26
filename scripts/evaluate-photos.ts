/**
 * End to end: photo in, diagnosis out, on the synthetic photos from training/photos.py.
 *
 * usage: node scripts/evaluate-photos.ts PHOTO_DIR [RESULT_NAME]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { Diagnoser, certain } from "../src/engine/diagnose.ts";
import { type BugId, canonical, correctCells, key, solve } from "../src/engine/subtract.ts";
import { BOXES, SHEETS } from "../src/vision/layout.ts";
import { findSheet } from "../src/vision/photo.ts";
import { Reader } from "../src/vision/reader.ts";
import { revealing, rng, testPool } from "./simulate.ts";

const dir = process.argv[2]!;
const w = readFileSync(new URL("../public/model/reader.bin", import.meta.url));
const reader = new Reader(JSON.parse(readFileSync(new URL("../public/model/reader.json", import.meta.url), "utf8")), w.buffer.slice(w.byteOffset, w.byteOffset + w.byteLength) as ArrayBuffer);
interface Entry { file: string; width: number; height: number; sheet: number; bugs: BugId[]; cells: (number | null)[][] }
const index = JSON.parse(readFileSync(`${dir}/index.json`, "utf8")) as Entry[];
const TEST = testPool(99);

let found = 0, boxes = 0, boxesRight = 0, written = 0, writtenRight = 0, asked = 0, soft = 0, hard = 0, perfect = 0, answersRead = 0, answersRight = 0;
let ms = 0;
for (const [n, e] of index.entries()) {
  const start = performance.now();
  let sheet;
  try {
    sheet = findSheet({ width: e.width, height: e.height, data: readFileSync(`${dir}/${e.file}`) });
  } catch (error) {
    console.log(e.file, (error as Error).message);
    continue;
  }
  if (sheet.sheet !== e.sheet) {
    console.log(e.file, "wrong sheet id", sheet.sheet, e.sheet);
    continue;
  }
  found++;
  const withDoubt = new Diagnoser(), bestGuess = new Diagnoser(), truth = new Diagnoser();
  SHEETS[e.sheet]!.forEach((p, i) => {
    const reading = sheet.boxes[i]!.map((ink) => reader.readBox(ink));
    const top = reading.map((b) => b.indexOf(Math.max(...b))).map((d) => (d === 10 ? null : d));
    e.cells[i]!.forEach((c, k) => {
      boxes++;
      boxesRight += +(top[k] === c);
      if (c !== null) {
        written++;
        writtenRight += +(top[k] === c);
      }
    });
    answersRead++;
    answersRight += +e.cells[i]!.every((c, k) => c === top[k]);
    withDoubt.observe(p, reading);
    bestGuess.observe(p, certain(canonical(top), BOXES));
    truth.observe(p, certain(canonical(e.cells[i]!), BOXES));
  });
  ms += performance.now() - start;
  const bugs = new Set(e.bugs);
  const tests = revealing(TEST, bugs, new Set(), 5, rng(31 * (n + 1)));
  for (const p of tests.length ? tests : TEST.slice(0, 5)) {
    const want = key(bugs.size ? solve(p, bugs).cells : correctCells(p));
    asked++;
    soft += +(withDoubt.predict(p).answers[0]!.key === want);
    hard += +(bestGuess.predict(p).answers[0]!.key === want);
    perfect += +(truth.predict(p).answers[0]!.key === want);
  }
}
const result = {
  photos: index.length, found, boxesReadCorrectly: boxesRight / boxes, writtenDigitsReadCorrectly: writtenRight / written,
  wholeAnswersReadCorrectly: answersRight / answersRead,
  nextAnswerPredicted: { keepingDoubt: soft / asked, bestGuessOnly: hard / asked, perfectReading: perfect / asked },
  secondsPerPhoto: ms / found / 1000,
};
writeFileSync(new URL(`../data/results-${process.argv[3] ?? "photos"}.json`, import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
console.log(result);
