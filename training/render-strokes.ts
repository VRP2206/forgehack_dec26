/**
 * Draw the UCI pen-digit *training* writers (30 people) as 28x28 images for train.py.
 * The 14 writers in pendigits-orig.tes are never touched here; they are a test set.
 *
 * usage: node training/render-strokes.ts pendigits-orig.tra CACHE_DIR
 */
import { writeFileSync } from "node:fs";
import { penDigits } from "../scripts/strokes.ts";
import { normalise } from "../src/vision/reader.ts";

const [, , source, cache] = process.argv;
const images: Uint8Array[] = [];
const labels: number[] = [];
for (const pen of [0.055, 0.08, 0.12]) {
  for (const { label, ink } of penDigits(source!, pen)) {
    const image = normalise(ink);
    if (!image) continue;
    images.push(Uint8Array.from(image, (v) => Math.round(v * 255)));
    labels.push(label);
  }
}
writeFileSync(`${cache}/strokes-x.bin`, Buffer.concat(images));
writeFileSync(`${cache}/strokes-y.bin`, Uint8Array.from(labels));
console.log(`${images.length} images`);
