import assert from "node:assert/strict";
import { test } from "node:test";
import { BOX, BOXES, CODE, MARKERS, MARKER_SIZE, PAGE, SHEETS, box, codeBits } from "../src/vision/layout.ts";
import { type Gray, SheetNotFound, findSheet, homography, project } from "../src/vision/photo.ts";
import { inkFromStrokes } from "../src/vision/reader.ts";
import { reader } from "./reader.test.ts";

const SCALE = 6;
const SEVEN = [[{ x: 0.25, y: 0.2 }, { x: 0.75, y: 0.2 }, { x: 0.45, y: 0.85 }]];

/** A bare worksheet with a 7 written in the units box of every question. */
function page(sheet: number) {
  const width = PAGE.width * SCALE, height = PAGE.height * SCALE;
  const data = new Uint8Array(width * height).fill(235);
  const fill = (x0: number, y0: number, x1: number, y1: number, v: number) => {
    for (let y = Math.round(y0 * SCALE); y < y1 * SCALE; y++) for (let x = Math.round(x0 * SCALE); x < x1 * SCALE; x++) data[y * width + x] = v;
  };
  const square = (x: number, y: number, s: number) => fill(x - s / 2, y - s / 2, x + s / 2, y + s / 2, 20);
  MARKERS.forEach(([x, y]) => square(x, y, MARKER_SIZE));
  codeBits(sheet).forEach((bit, i) => bit && square(CODE.x + i * CODE.pitch, CODE.y, CODE.size));
  const digit = inkFromStrokes(SEVEN, BOX.width * SCALE, BOX.height * SCALE);
  SHEETS[sheet]!.forEach((_, i) => {
    for (let c = 0; c < BOXES; c++) {
      const b = box(i, c);
      fill(b.x, b.y, b.x + BOX.width, b.y + 0.3, 150);
      fill(b.x, b.y, b.x + 0.3, b.y + BOX.height, 150);
    }
    const b = box(i, 0);
    for (let y = 0; y < digit.height; y++) for (let x = 0; x < digit.width; x++) {
      const at = (Math.round(b.y * SCALE) + y) * width + Math.round(b.x * SCALE) + x;
      data[at] = Math.min(data[at]!, 235 - 190 * digit.data[y * digit.width + x]!);
    }
  });
  return { width, height, data };
}

function photograph(p: Gray, corners: [number, number][], width: number, height: number): Gray {
  const back = homography(corners, [[0, 0], [p.width, 0], [p.width, p.height], [0, p.height]]);
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const [u, v] = project(back, x + 0.5, y + 0.5);
    const inside = u >= 0 && v >= 0 && u < p.width && v < p.height;
    // Light falls off to one side.
    data[y * width + x] = (inside ? p.data[Math.floor(v) * p.width + Math.floor(u)]! : 95) * (1 - 0.35 * (x / width));
  }
  return { width, height, data };
}

const views: [string, [number, number][], number, number][] = [
  ["upright", [[90, 70], [1010, 110], [1050, 1370], [60, 1340]], 1100, 1450],
  ["on its side", [[1370, 80], [1350, 1010], [90, 1040], [120, 50]], 1450, 1100],
  ["upside down", [[1010, 1380], [90, 1350], [60, 90], [1040, 60]], 1100, 1450],
  ["on its other side", [[80, 1010], [110, 90], [1370, 60], [1340, 1040]], 1450, 1100],
];
views.forEach(([name, corners, width, height], sheet) => {
  test(`finds sheet ${"ABCD"[sheet]} photographed ${name} and reads every 7`, () => {
    const found = findSheet(photograph(page(sheet), corners, width, height));
    assert.equal(found.sheet, sheet);
    for (const row of found.boxes) {
      const read = row.map((ink) => reader.readBox(ink)).map((b) => b.indexOf(Math.max(...b)));
      assert.deepEqual(read, [7, 10, 10, 10]);
    }
  });
});

test("says so when there is no worksheet in the picture", () => {
  assert.throws(() => findSheet({ width: 400, height: 300, data: new Uint8Array(120000).fill(200) }), SheetNotFound);
});
