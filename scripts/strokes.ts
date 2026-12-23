/** Read a UNIPEN file of pen digits (UCI pendigits-orig) and draw each one in an answer box. */
import { readFileSync } from "node:fs";
import { type Ink, inkFromStrokes } from "../src/vision/reader.ts";

export function* penDigits(path: string, pen = 0.075): Generator<{ label: number; ink: Ink }> {
  for (const s of readFileSync(path, "latin1").split(".SEGMENT DIGIT").slice(1)) {
    const label = Number(/"(\d)"/.exec(s)![1]);
    const strokes = s.split(".PEN_DOWN").slice(1).map((part) =>
      part.split(".PEN_UP")[0]!.trim().split("\n").map((l) => l.trim().split(/\s+/).map(Number)).filter((p) => p.length === 2));
    const all = strokes.flat();
    if (!all.length) continue;
    const xs = all.map((p) => p[0]!), ys = all.map((p) => p[1]!);
    const x0 = Math.min(...xs), y1 = Math.max(...ys);
    const size = Math.max((Math.max(...xs) - x0) / 0.6, (y1 - Math.min(...ys)) / 0.7, 1);
    yield { label, ink: inkFromStrokes(strokes.map((st) => st.map(([x, y]) => ({ x: 0.2 + (x! - x0) / size, y: 0.15 + (y1 - y!) / size }))), 44, 52, pen) };
  }
}
