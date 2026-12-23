/** Find a printed worksheet in a photo, flatten it, and cut out the answer boxes. */
import { BOX, BOXES, CODE, MARKERS, SHEETS, box, codeBits } from "./layout.ts";
import { type Ink, bilinear } from "./reader.ts";

export interface Gray {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray | Float32Array;
}

export interface FoundSheet {
  sheet: number;
  /** Ink for each problem, each box, units first. */
  boxes: Ink[][];
  /** Corner-square centres in photo pixels, in page order. */
  corners: [number, number][];
}

export class SheetNotFound extends Error {}

type Point = [number, number];

/** Solve the 3x3 homography taking `from` to `to`. */
export function homography(from: readonly (readonly [number, number])[], to: readonly (readonly [number, number])[]): number[] {
  const m: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i]!;
    const [u, v] = to[i]!;
    m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let c = 0; c < 8; c++) {
    let pivot = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[pivot]![c]!)) pivot = r;
    [m[c], m[pivot]] = [m[pivot]!, m[c]!];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = m[r]![c]! / m[c]![c]!;
      for (let k = c; k < 9; k++) m[r]![k]! -= f * m[c]![k]!;
    }
  }
  return [...m.map((row, i) => row[8]! / row[i]!), 1];
}

export function project(h: number[], x: number, y: number): Point {
  const w = h[6]! * x + h[7]! * y + h[8]!;
  return [(h[0]! * x + h[1]! * y + h[2]!) / w, (h[3]! * x + h[4]! * y + h[5]!) / w];
}

function localMean(g: Gray, radius: number): Float32Array {
  const { width: w, height: h, data } = g;
  const sums = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += data[y * w + x]!;
      sums[(y + 1) * (w + 1) + x + 1] = sums[y * (w + 1) + x + 1]! + row;
    }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius), y1 = Math.min(h, y + radius + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - radius), x1 = Math.min(w, x + radius + 1);
      out[y * w + x] =
        (sums[y1 * (w + 1) + x1]! - sums[y0 * (w + 1) + x1]! - sums[y1 * (w + 1) + x0]! + sums[y0 * (w + 1) + x0]!) /
        ((y1 - y0) * (x1 - x0));
    }
  }
  return out;
}

interface Blob { x: number; y: number; area: number }

/** Solid, roughly square dark blobs: candidates for the corner squares. */
function solidSquares(g: Gray, mean: Float32Array): Blob[] {
  const { width: w, height: h, data } = g;
  const seen = new Uint8Array(w * h);
  const dark = (i: number) => data[i]! < mean[i]! * 0.72;
  const stack: number[] = [];
  const blobs: Blob[] = [];
  const least = (w * h) / 12000;
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || !dark(s)) continue;
    seen[s] = 1;
    stack.push(s);
    let area = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w, y = (i - x) / w;
      area++;
      sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
      if (x > 0 && !seen[i - 1] && dark(i - 1)) { seen[i - 1] = 1; stack.push(i - 1); }
      if (x < w - 1 && !seen[i + 1] && dark(i + 1)) { seen[i + 1] = 1; stack.push(i + 1); }
      if (y > 0 && !seen[i - w] && dark(i - w)) { seen[i - w] = 1; stack.push(i - w); }
      if (y < h - 1 && !seen[i + w] && dark(i + w)) { seen[i + w] = 1; stack.push(i + w); }
    }
    if (area < least || area > (w * h) / 60) continue;
    const mx = sx / area, my = sy / area;
    const vx = sxx / area - mx * mx, vy = syy / area - my * my, c = sxy / area - mx * my;
    // For a filled square of side a, both variances are a^2/12, so area^2 / (144 det) is 1.
    const solidity = area / (12 * Math.sqrt(Math.max(1e-9, vx * vy - c * c)));
    const spread = Math.sqrt((vx - vy) ** 2 + 4 * c * c) / (vx + vy);
    if (solidity > 0.86 && spread < 0.5) blobs.push({ x: mx, y: my, area });
  }
  return blobs.sort((a, b) => b.area - a.area).slice(0, 14);
}

const convex = (q: Point[]) => {
  const turns = q.map((p, i) => {
    const a = q[(i + 1) % 4]!, b = q[(i + 2) % 4]!;
    return (a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0]);
  });
  return turns.every((t) => t > 0);
};

export function findSheet(g: Gray): FoundSheet {
  const { width: w, height: h, data } = g;
  const mean = localMean(g, Math.round(Math.max(w, h) / 14));
  const blobs = solidSquares(g, mean);
  if (blobs.length < 4) {
    throw new SheetNotFound("I can't see all four black corner squares. Get the whole page in the photo, on a plain surface.");
  }
  const darkness = (p: Point) => {
    const x = Math.round(p[0]), y = Math.round(p[1]);
    if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) return -1;
    let v = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v += data[(y + dy) * w + x + dx]! / mean[(y + dy) * w + x + dx]!;
    return 1 - v / 9;
  };

  let best: { score: number; sheet: number; H: number[]; corners: Point[] } | undefined;
  const n = blobs.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) {
    const four = [blobs[a]!, blobs[b]!, blobs[c]!, blobs[d]!];
    const areas = four.map((q) => q.area);
    if (Math.max(...areas) > 4 * Math.min(...areas)) continue;
    const cx = four.reduce((s, q) => s + q.x, 0) / 4, cy = four.reduce((s, q) => s + q.y, 0) / 4;
    const ring = four.map((q): Point => [q.x, q.y]).sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx));
    if (!convex(ring)) continue;
    for (let turn = 0; turn < 4; turn++) {
      const corners = ring.map((_, i) => ring[(i + turn) % 4]!);
      const H = homography(MARKERS, corners);
      const seen = Array.from({ length: 8 }, (_, i) => darkness(project(H, CODE.x + i * CODE.pitch, CODE.y)));
      if (seen.some((v) => v < -0.5)) continue;
      for (let sheet = 0; sheet < SHEETS.length; sheet++) {
        const bits = codeBits(sheet);
        const on = Math.min(...seen.filter((_, i) => bits[i]));
        const off = Math.max(...seen.filter((_, i) => !bits[i]));
        const score = on - off;
        if (score > 0.15 && (!best || score > best.score)) best = { score, sheet, H, corners };
      }
    }
  }
  if (!best) {
    throw new SheetNotFound("I found dark squares but not a Regroup worksheet. Check it is one of the printed sheets, flat and in focus.");
  }

  const { H } = best;
  const boxes = SHEETS[best.sheet]!.map((_, i) =>
    Array.from({ length: BOXES }, (_, c) => cutBox(g, H, box(i, c))),
  );
  return { sheet: best.sheet, boxes, corners: best.corners };
}

function cutBox(g: Gray, H: number[], at: { x: number; y: number }): Ink {
  const width = 44, height = 52;
  const inset = 0.7;
  const raw = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [px, py] = project(
        H,
        at.x + inset + ((x + 0.5) / width) * (BOX.width - 2 * inset),
        at.y + inset + ((y + 0.5) / height) * (BOX.height - 2 * inset),
      );
      raw[y * width + x] = bilinear(g.data, g.width, g.height, px - 0.5, py - 0.5);
    }
  }
  // Paper is the bright end of this box; ink must be clearly darker than it.
  const sorted = raw.slice().sort();
  const paper = sorted[Math.floor(sorted.length * 0.8)]!;
  const darkest = sorted[Math.floor(sorted.length * 0.01)]!;
  const contrast = paper - darkest;
  const data = new Float32Array(raw.length);
  if (contrast > 0.16 * paper) {
    const low = paper - 0.28 * contrast;
    const high = paper - 0.72 * contrast;
    for (let i = 0; i < raw.length; i++) data[i] = Math.max(0, Math.min(1, (low - raw[i]!) / (low - high)));
  }
  return { width, height, data };
}

export function toGray(rgba: Uint8ClampedArray, width: number, height: number): Gray {
  const data = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i++) data[i] = (rgba[i * 4]! * 77 + rgba[i * 4 + 1]! * 150 + rgba[i * 4 + 2]! * 29) >> 8;
  return { width, height, data };
}
