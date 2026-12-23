/** Dump the worksheet geometry and simulated pupils' answers for training/photos.py. */
import { writeFileSync } from "node:fs";
import { BOX, BOXES, CODE, MARKERS, MARKER_SIZE, PAGE, SHEETS, box, codeBits, origin } from "../src/vision/layout.ts";
import { answer, drawBugs, rng } from "./simulate.ts";

const [, , out, count = "60"] = process.argv;
const pupils = Array.from({ length: Number(count) }, (_, k) => {
  const random = rng(90001 * (k + 1));
  const bugs = k % 6 === 5 ? [] : drawBugs(random);
  const sheet = k % SHEETS.length;
  const cells = SHEETS[sheet]!.map((p) => {
    const a = answer(p, new Set(bugs), 0.08, random);
    // Real pupils do not write leading zeros much, and a 0 answer is written as 0.
    return Array.from({ length: BOXES }, (_, c) => a[c] ?? null);
  });
  return { sheet, bugs, cells };
});
writeFileSync(out!, JSON.stringify({
  page: PAGE, markers: MARKERS, markerSize: MARKER_SIZE, code: CODE, box: BOX,
  sheets: SHEETS.map((s, i) => ({ bits: codeBits(i), problems: s.map((p, j) => ({ ...p, origin: origin(j), boxes: Array.from({ length: BOXES }, (_, c) => box(j, c)) })) })),
  pupils,
}));
