/** Geometry of the printed worksheet, in millimetres. Fits both A4 and US Letter. */
import sheets from "../engine/sheets.json" with { type: "json" };
import { type Problem, digits } from "../engine/subtract.ts";

export const PAGE = { width: 210, height: 279 };
/** Centres of the four corner squares: top-left, top-right, bottom-right, bottom-left. */
export const MARKERS = [[16, 16], [194, 16], [194, 263], [16, 263]] as const;
export const MARKER_SIZE = 9;
export const BOX = { width: 11, height: 13 };
export const BOXES = 4;

const COLUMNS = 3;
const CELL = { left: 20, top: 38, width: 58, height: 55 };

export const SHEETS: Problem[][] = (sheets as number[][][]).map((s) => s.map(([top, bottom]) => ({ top: top!, bottom: bottom! })));
export const SHEET_NAMES = "ABCD";

/** Eight small squares that say which sheet this is and which way up. */
export const CODE = { x: 80, y: 16, pitch: 7, size: 4.5 };
export function codeBits(sheet: number): number[] {
  const hi = (sheet >> 1) & 1;
  const lo = sheet & 1;
  return [1, 0, hi, lo, 1 - hi, 1 - lo, 1, 1];
}

/** Top-left of a problem's grid of columns. */
export function origin(index: number): { x: number; y: number } {
  return {
    x: CELL.left + (index % COLUMNS) * CELL.width + 8,
    y: CELL.top + Math.floor(index / COLUMNS) * CELL.height,
  };
}

/** Top-left of an answer box. Column 0 is units, on the right. */
export function box(index: number, column: number): { x: number; y: number } {
  const o = origin(index);
  return { x: o.x + (BOXES - 1 - column) * BOX.width, y: o.y + 27 };
}

export function sheetSVG(sheet: number, label = ""): string {
  const parts: string[] = [];
  const square = (cx: number, cy: number, s: number) =>
    parts.push(`<rect x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" fill="#000"/>`);
  for (const [x, y] of MARKERS) square(x, y, MARKER_SIZE);
  codeBits(sheet).forEach((bit, i) => bit && square(CODE.x + i * CODE.pitch, CODE.y, CODE.size));
  parts.push(
    `<text x="28" y="18.5" font-size="5">Sheet ${SHEET_NAMES[sheet]}</text>`,
    `<text x="28" y="29" font-size="4.2">Pupil number ${label || "________"}</text>`,
    `<text x="182" y="29" font-size="4.2" text-anchor="end">Write one digit in each box. Leave a box empty if you do not need it.</text>`,
  );
  SHEETS[sheet]!.forEach((p, i) => {
    const o = origin(i);
    const row = (n: number, y: number) =>
      digits(n).forEach((d, c) => {
        const x = o.x + (BOXES - 1 - c) * BOX.width + BOX.width / 2;
        parts.push(`<text x="${x}" y="${y}" font-size="9" text-anchor="middle">${d}</text>`);
      });
    parts.push(`<text x="${o.x - 9}" y="${o.y + 3}" font-size="3.6" fill="#555">${i + 1}</text>`);
    row(p.top, o.y + 10);
    row(p.bottom, o.y + 21);
    parts.push(
      `<text x="${o.x - 3}" y="${o.y + 21}" font-size="9" text-anchor="middle">−</text>`,
      `<line x1="${o.x - 6}" x2="${o.x + BOXES * BOX.width}" y1="${o.y + 24}" y2="${o.y + 24}" stroke="#000" stroke-width="0.5"/>`,
    );
    for (let c = 0; c < BOXES; c++) {
      const b = box(i, c);
      parts.push(`<rect x="${b.x}" y="${b.y}" width="${BOX.width}" height="${BOX.height}" fill="none" stroke="#9a9a9a" stroke-width="0.25"/>`);
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE.width} ${PAGE.height}" width="${PAGE.width}mm" height="${PAGE.height}mm" font-family="Arial, Helvetica, sans-serif">${parts.join("")}</svg>`;
}
