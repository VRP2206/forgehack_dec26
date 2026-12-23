/** Simulated pupils, drawn from the bug sets VanLehn (1983) reports for real ones. */
import { OBSERVED } from "./southbay.ts";
import { type BugId, type Cells, type Problem, canonical, correctCells, digits, key, solve } from "./subtract.ts";

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawBugs(random: () => number): BugId[] {
  const total = OBSERVED.reduce((s, [c]) => s + c, 0);
  let r = random() * total;
  for (const [count, bugs] of OBSERVED) if ((r -= count) < 0) return bugs;
  return OBSERVED[0]![1];
}

/**
 * A careless slip. Deliberately not the engine's own slip model: number-fact errors
 * lean one way, digits get swapped, a column gets skipped, the top digit gets copied.
 */
function slip(p: Problem, cells: Cells, random: () => number): Cells {
  const out = cells.slice();
  const i = Math.floor(random() * out.length);
  const r = random();
  const at = out[i];
  if (r < 0.5 && at != null) out[i] = Math.min(9, Math.max(0, at + (random() < 0.65 ? 1 : -1) * (random() < 0.75 ? 1 : 2)));
  else if (r < 0.65 && out.length > 1) {
    const j = i === 0 ? 1 : i - 1;
    [out[i], out[j]] = [out[j]!, out[i]!];
  } else if (r < 0.8) out[i] = digits(p.top)[i] ?? null;
  else if (r < 0.9) out[i] = null;
  else return correctCells(p);
  return canonical(out);
}

export function answer(p: Problem, bugs: ReadonlySet<BugId>, slipRate: number, random: () => number): Cells {
  const cells = solve(p, bugs).cells;
  return random() < slipRate ? slip(p, cells, random) : cells;
}

/** Unseen test questions on which this pupil's rule gives a wrong answer. */
export function revealing(pool: Problem[], bugs: ReadonlySet<BugId>, asked: Set<string>, n: number, random: () => number) {
  const out: Problem[] = [];
  for (let tries = 0; out.length < n && tries < 4000; tries++) {
    const p = pool[Math.floor(random() * pool.length)]!;
    if (asked.has(`${p.top}-${p.bottom}`) || out.includes(p)) continue;
    if (key(solve(p, bugs).cells) !== key(correctCells(p))) out.push(p);
  }
  return out;
}

/** Ordinary three- and four-digit questions, independent of the engine's own pool. */
export function testPool(seed: number, size = 1500): Problem[] {
  const random = rng(seed);
  const pool: Problem[] = [];
  while (pool.length < size) {
    const top = 20 + Math.floor(random() ** 2 * 9900);
    const bottom = 1 + Math.floor(random() * (top - 1));
    pool.push({ top, bottom });
  }
  return pool;
}
