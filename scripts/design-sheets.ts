/**
 * Choose the questions for the printed worksheets. Each half-sheet greedily picks
 * questions that split the prior over rules, so every rule is probed about twice.
 * Writes src/engine/sheets.json.
 */
import { writeFileSync } from "node:fs";
import { POOL, defaultLibrary } from "../src/engine/diagnose.ts";
import { type Problem, digits, key, solve } from "../src/engine/subtract.ts";

const { hypotheses } = defaultLibrary();
const answers = POOL.map((p) => hypotheses.map((h) => key(solve(p, h.set).cells)));
const used = new Set<number>();

function half(count: number): Problem[] {
  let groups = hypotheses.map(() => "");
  const chosen: Problem[] = [];
  for (let n = 0; n < count; n++) {
    let best = -1;
    let bestScore = -Infinity;
    POOL.forEach((p, i) => {
      if (used.has(i)) return;
      const mass = new Map<string, number>();
      hypotheses.forEach((h, j) => {
        const g = `${groups[j]}|${answers[i]![j]}`;
        mass.set(g, (mass.get(g) ?? 0) + h.prior);
      });
      let bits = 0;
      for (const m of mass.values()) bits -= m * Math.log2(m);
      const score = bits - 0.04 * digits(p.top).length;
      if (score > bestScore) [best, bestScore] = [i, score];
    });
    used.add(best);
    groups = groups.map((g, j) => `${g}|${answers[best]![j]}`);
    chosen.push(POOL[best]!);
  }
  return chosen;
}

const sheets = Array.from({ length: 4 }, () =>
  [...half(6), ...half(6)].sort((a, b) => a.top - b.top).map((p) => [p.top, p.bottom]),
);
writeFileSync(new URL("../src/engine/sheets.json", import.meta.url), `[\n${sheets.map((s) => `  ${JSON.stringify(s)}`).join(",\n")}\n]\n`);
sheets.forEach((s, i) => console.log("ABCD"[i], s.map(([t, b]) => `${t}-${b}`).join("  ")));
