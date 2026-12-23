/**
 * The digit reader: a 62,786-parameter convolutional network, run directly in
 * TypeScript so there is no ML runtime to download. Trained by training/train.py.
 */
export interface ReaderSpec {
  layers: { in: number; out: number; stride: number }[];
  flat: number;
  classes: number;
}

export interface Ink {
  width: number;
  height: number;
  /** 0 is paper, 1 is full ink. */
  data: Float32Array;
}

const SIDE = 28;

function halfToFloat(h: number): number {
  const sign = h & 0x8000 ? -1 : 1;
  const exponent = (h >> 10) & 0x1f;
  const fraction = h & 0x3ff;
  if (exponent === 0) return sign * 2 ** -14 * (fraction / 1024);
  if (exponent === 31) return fraction ? NaN : sign * Infinity;
  return sign * 2 ** (exponent - 15) * (1 + fraction / 1024);
}

interface Conv { in: number; out: number; stride: number; weight: Float32Array; bias: Float32Array }

export class Reader {
  private convs: Conv[] = [];
  private fc: Float32Array;
  private fcBias: Float32Array;
  private readonly spec: ReaderSpec;

  constructor(spec: ReaderSpec, weights: ArrayBuffer) {
    this.spec = spec;
    const half = new Uint16Array(weights);
    const all = Float32Array.from(half, halfToFloat);
    let at = 0;
    const take = (n: number) => all.subarray(at, (at += n));
    for (const l of spec.layers) {
      this.convs.push({ ...l, weight: take(l.out * l.in * 9), bias: take(l.out) });
    }
    this.fc = take(spec.flat * spec.classes);
    this.fcBias = take(spec.classes);
    if (at !== all.length) throw new Error(`Model file has ${all.length} weights, expected ${at}`);
  }

  static async load(base: string): Promise<Reader> {
    const [spec, weights] = await Promise.all([
      fetch(`${base}reader.json`).then((r) => r.json() as Promise<ReaderSpec>),
      fetch(`${base}reader.bin`).then((r) => r.arrayBuffer()),
    ]);
    return new Reader(spec, weights);
  }

  /** Calibrated probabilities for the digits 0-9, given a 28x28 image. */
  classify(image: Float32Array): Float32Array {
    let x = image;
    let side = SIDE;
    for (const c of this.convs) {
      const outSide = Math.ceil(side / c.stride);
      const y = new Float32Array(c.out * outSide * outSide);
      for (let o = 0; o < c.out; o++) {
        const plane = o * outSide * outSide;
        y.fill(c.bias[o]!, plane, plane + outSide * outSide);
        for (let i = 0; i < c.in; i++) {
          const w = (o * c.in + i) * 9;
          const source = i * side * side;
          for (let ky = 0; ky < 3; ky++) {
            for (let kx = 0; kx < 3; kx++) {
              const weight = c.weight[w + ky * 3 + kx]!;
              for (let oy = 0; oy < outSide; oy++) {
                const sy = oy * c.stride + ky - 1;
                if (sy < 0 || sy >= side) continue;
                const row = source + sy * side;
                const to = plane + oy * outSide;
                for (let ox = 0; ox < outSide; ox++) {
                  const sx = ox * c.stride + kx - 1;
                  if (sx >= 0 && sx < side) y[to + ox]! += weight * x[row + sx]!;
                }
              }
            }
          }
        }
      }
      for (let i = 0; i < y.length; i++) if (y[i]! < 0) y[i] = 0;
      x = y;
      side = outSide;
    }
    const { classes, flat } = this.spec;
    const p = new Float32Array(classes);
    let top = -Infinity;
    for (let k = 0; k < classes; k++) {
      let s = this.fcBias[k]!;
      for (let i = 0; i < flat; i++) s += this.fc[k * flat + i]! * x[i]!;
      p[k] = s;
      top = Math.max(top, s);
    }
    let sum = 0;
    for (let k = 0; k < classes; k++) sum += p[k] = Math.exp(p[k]! - top);
    for (let k = 0; k < classes; k++) p[k]! /= sum;
    return p;
  }

  /** Belief over 0-9 and blank for one answer box. */
  readBox(ink: Ink): Float64Array {
    const belief = new Float64Array(11);
    const image = normalise(ink);
    if (!image) {
      belief.fill(0.0005);
      belief[10] = 0.995;
      return belief;
    }
    const p = this.classify(image);
    // Never fully certain: the calibration was measured on adults, not children.
    for (let d = 0; d < 10; d++) belief[d] = 0.985 * p[d]! + 0.001;
    belief[10] = 0.005;
    return belief;
  }
}

/**
 * Tidy a box: drop specks and bits of the printed frame, then scale the digit to
 * 20 pixels and centre it by mass, as the NIST training images were.
 * Returns null if the box is empty.
 */
export function normalise(ink: Ink): Float32Array | null {
  const { width: w, height: h } = ink;
  const data = ink.data.slice();
  const labels = new Int32Array(w * h);
  const stack: number[] = [];
  let next = 0;
  let total = 0;
  const kept: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const doomed = new Set<number>();
  for (let s = 0; s < w * h; s++) {
    if (data[s]! < 0.35 || labels[s]) continue;
    const label = ++next;
    labels[s] = label;
    stack.push(s);
    let area = 0;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w;
      const y = (i - x) / w;
      area++;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (!labels[j] && data[j]! >= 0.35) {
            labels[j] = label;
            stack.push(j);
          }
        }
      }
    }
    const band = 0.1;
    const onFrame =
      x1 < band * w || x0 > (1 - band) * w || y1 < band * h || y0 > (1 - band) * h;
    if (area < 0.0035 * w * h || onFrame) doomed.add(label);
    else {
      total += area;
      kept.push({ x0, y0, x1, y1 });
    }
  }
  if (!kept.length || total < 0.008 * w * h) return null;
  for (let i = 0; i < data.length; i++) if (labels[i] && doomed.has(labels[i]!)) data[i] = 0;

  const x0 = Math.min(...kept.map((k) => k.x0));
  const y0 = Math.min(...kept.map((k) => k.y0));
  const x1 = Math.max(...kept.map((k) => k.x1)) + 1;
  const y1 = Math.max(...kept.map((k) => k.y1)) + 1;
  const scale = 20 / Math.max(x1 - x0, y1 - y0);

  // Area-average down (or interpolate up) into a 20-pixel box.
  const bw = Math.max(1, Math.round((x1 - x0) * scale));
  const bh = Math.max(1, Math.round((y1 - y0) * scale));
  const small = new Float32Array(bw * bh);
  const SUB = 4;
  let mass = 0, mx = 0, my = 0, peak = 0;
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      let sum = 0;
      for (let sy = 0; sy < SUB; sy++) {
        for (let sx = 0; sx < SUB; sx++) {
          sum += bilinear(data, w, h, x0 + ((x + (sx + 0.5) / SUB) / bw) * (x1 - x0) - 0.5, y0 + ((y + (sy + 0.5) / SUB) / bh) * (y1 - y0) - 0.5);
        }
      }
      const v = sum / (SUB * SUB);
      small[y * bw + x] = v;
      mass += v;
      mx += v * x;
      my += v * y;
      peak = Math.max(peak, v);
    }
  }
  const ox = Math.round(SIDE / 2 - 0.5 - mx / mass);
  const oy = Math.round(SIDE / 2 - 0.5 - my / mass);
  const out = new Float32Array(SIDE * SIDE);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const tx = x + ox;
      const ty = y + oy;
      if (tx >= 0 && ty >= 0 && tx < SIDE && ty < SIDE) out[ty * SIDE + tx] = Math.min(1, small[y * bw + x]! / Math.max(0.5, peak));
    }
  }
  return out;
}

export function bilinear(data: ArrayLike<number>, w: number, h: number, x: number, y: number): number {
  const cx = Math.min(w - 1.001, Math.max(0, x));
  const cy = Math.min(h - 1.001, Math.max(0, y));
  const ix = Math.floor(cx);
  const iy = Math.floor(cy);
  const fx = cx - ix;
  const fy = cy - iy;
  const i = iy * w + ix;
  return (data[i]! * (1 - fx) + data[i + 1]! * fx) * (1 - fy) + (data[i + w]! * (1 - fx) + data[i + w + 1]! * fx) * fy;
}

/** Draw pen strokes into a box the way the on-screen boxes do. Points are in 0-1 box units. */
export function inkFromStrokes(strokes: { x: number; y: number }[][], width = 44, height = 52, pen = 0.075): Ink {
  const data = new Float32Array(width * height);
  const r = pen * width * 0.5;
  for (const stroke of strokes) {
    for (let i = 0; i < stroke.length; i++) {
      const a = stroke[Math.max(0, i - 1)]!;
      const b = stroke[i]!;
      const ax = a.x * width, ay = a.y * height, bx = b.x * width, by = b.y * height;
      const lx = bx - ax, ly = by - ay;
      const len2 = lx * lx + ly * ly;
      const X0 = Math.max(0, Math.floor(Math.min(ax, bx) - r - 1)), X1 = Math.min(width - 1, Math.ceil(Math.max(ax, bx) + r + 1));
      const Y0 = Math.max(0, Math.floor(Math.min(ay, by) - r - 1)), Y1 = Math.min(height - 1, Math.ceil(Math.max(ay, by) + r + 1));
      for (let y = Y0; y <= Y1; y++) {
        for (let x = X0; x <= X1; x++) {
          const t = len2 ? Math.max(0, Math.min(1, ((x + 0.5 - ax) * lx + (y + 0.5 - ay) * ly) / len2)) : 0;
          const d = Math.hypot(x + 0.5 - ax - t * lx, y + 0.5 - ay - t * ly);
          const v = Math.max(0, Math.min(1, r + 0.5 - d));
          const k = y * width + x;
          if (v > data[k]!) data[k] = v;
        }
      }
    }
  }
  return { width, height, data };
}
