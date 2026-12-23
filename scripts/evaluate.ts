/**
 * How well does the engine do? Writes data/results-engine.json.
 *
 * Pupils in the "typical" condition are drawn from the same published table the
 * engine uses as its prior, so that condition only checks that the inference works.
 * "novel" and "inconsistent" are the honest stress tests, and the two real pupils
 * are the only real-world evidence here.
 *
 * usage: node scripts/evaluate.ts [pupils per condition]
 */
import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { ALL_BUGS, Diagnoser, POOL, buildLibrary, certain, defaultLibrary } from "../src/engine/diagnose.ts";
import { COVERED, OBSERVED } from "../src/engine/southbay.ts";
import sheets from "../src/engine/sheets.json" with { type: "json" };
import { type BugId, type Problem, digits, key, solve } from "../src/engine/subtract.ts";
import { BURTON } from "./burton.ts";
import { answer, drawBugs, revealing, rng, testPool } from "./simulate.ts";

const N = Number(process.argv[2] ?? 400);
const SHEET: Problem[] = (sheets[0] as number[][]).map(([top, bottom]) => ({ top: top!, bottom: bottom! }));
/** The 20-item form used to collect the original data (VanLehn 1983, Figure 2-1). */
const FORM_1983: Problem[] = [
  [647, 45], [885, 205], [83, 44], [8305, 3], [50, 23], [562, 3], [742, 136], [106, 70], [716, 598], [1564, 887],
  [6591, 2697], [311, 214], [1813, 215], [102, 39], [9007, 6880], [4015, 607], [702, 108], [2006, 42], [10012, 214], [8001, 43],
].map(([top, bottom]) => ({ top: top!, bottom: bottom! }));
const TEST = testPool(99);

const boxes = (p: Problem) => digits(p.top).length + 1;
const name = (p: Problem) => `${p.top}-${p.bottom}`;

interface Condition {
  kind: Kind;
  strategy: Strategy;
  questions: number;
  slipRate: number;
}
type Kind = "typical" | "novel" | "inconsistent";
type Strategy = "sheet" | "chosen" | "random" | "form1983";

const strategies: Record<Strategy, (d: Diagnoser, i: number, random: () => number) => Problem> = {
  sheet: (d, i) => (i < SHEET.length ? SHEET[i]! : d.nextQuestion().problem),
  chosen: (d) => d.nextQuestion().problem,
  random: (_d, _i, r) => POOL[Math.floor(r() * POOL.length)]!,
  form1983: (_d, i) => FORM_1983[i]!,
};

const observedSets = new Set(OBSERVED.map(([, b]) => b.slice().sort().join("+")));

/** Two or three bugs at random, all equally likely, never a combination from the table. */
function novelBugs(random: () => number): BugId[] {
  for (;;) {
    const bugs = new Set<BugId>();
    const size = random() < 0.6 ? 2 : 3;
    while (bugs.size < size) bugs.add(ALL_BUGS[Math.floor(random() * ALL_BUGS.length)]!);
    if (!observedSets.has([...bugs].sort().join("+"))) return [...bugs];
  }
}

function run({ kind, strategy, questions, slipRate }: Condition) {
  let asked = 0, exact = 0, confident = 0, confidentExact = 0, commonest = 0;
  for (let k = 0; k < N; k++) {
    const random = rng(1_000_003 * (k + 1));
    const bugs = new Set(kind === "novel" ? novelBugs(random) : drawBugs(random));
    const d = new Diagnoser();
    for (let i = 0; i < questions; i++) {
      const p = strategies[strategy](d, i, random);
      // An inconsistent pupil works one answer in four by some other rule.
      const rule = kind === "inconsistent" && random() < 0.25 ? new Set(random() < 0.5 ? [] : drawBugs(random)) : bugs;
      d.observe(p, certain(answer(p, rule, slipRate, random), boxes(p)));
    }
    for (const p of revealing(TEST, bugs, new Set(d.observations.map((o) => name(o.problem))), 5, random)) {
      const truth = key(solve(p, bugs).cells);
      const { answers, systematic } = d.predict(p);
      const right = answers[0]!.key === truth;
      asked++;
      exact += +right;
      if (answers[0]!.probability * systematic >= 0.8) {
        confident++;
        confidentExact += +right;
      }
      commonest += +(key(solve(p, new Set<BugId>(["smaller-from-larger"])).cells) === truth);
    }
  }
  return {
    exact: exact / asked,
    confidentShare: confident / asked,
    exactWhenConfident: confidentExact / confident,
    alwaysGuessCommonest: commonest / asked,
  };
}

function unknownRules() {
  let n = 0, claimed = 0, claimedRight = 0, asked = 0, exact = 0;
  for (const [, bugs] of OBSERVED.filter(([, b]) => b.length === 1)) {
    const library = buildLibrary(new Set(bugs));
    const set = new Set(bugs);
    for (let k = 0; k < Math.max(4, Math.round(N / 40)); k++) {
      const random = rng(777 + k * 31 + n * 7919);
      const d = new Diagnoser(library);
      for (const p of SHEET) d.observe(p, certain(answer(p, set, 0.1, random), boxes(p)));
      const claims = d.verdict().kind === "rule";
      const tests = revealing(TEST, set, new Set(), 5, random);
      const ok = tests.filter((p) => d.predict(p).answers[0]!.key === key(solve(p, set).cells)).length;
      n++;
      claimed += +claims;
      asked += tests.length;
      exact += ok;
      if (claims) claimedRight += ok / tests.length;
    }
  }
  return { pupils: n, namesARuleAnyway: claimed / n, exact: exact / asked, exactWhenNamed: claimedRight / claimed };
}

function falseAlarms() {
  let wrong = 0;
  for (let k = 0; k < N; k++) {
    const random = rng(5555 + k * 104729);
    const d = new Diagnoser();
    for (const p of SHEET) d.observe(p, certain(answer(p, new Set(), 0.15, random), boxes(p)));
    wrong += +(d.verdict().kind === "rule");
  }
  return wrong / N;
}

/** Hide each wrong answer in turn and predict it from the pupil's other answers. */
function realPupils() {
  return Object.entries(BURTON).map(([label, items]) => {
    const rows = items.flatMap(([top, bottom, wrote], skip) => {
      if (wrote === null) return [];
      const d = new Diagnoser();
      items.forEach(([t, b, a], i) => {
        if (i !== skip) d.observe({ top: t, bottom: b }, certain(digits(a ?? t - b), digits(t).length + 1));
      });
      return [{ top, bottom, wrote, predicted: d.predict({ top, bottom }).answers[0]!.key }];
    });
    return { label, right: rows.filter((r) => r.predicted === String(r.wrote)).length, wrongAnswers: rows.length, rows };
  });
}

type Job = { job: "run"; condition: Condition } | { job: "unknown" | "falseAlarms" | "real" };

if (process.argv[3]) {
  const j = JSON.parse(process.argv[3]) as Job;
  const result = j.job === "run" ? run(j.condition) : j.job === "unknown" ? unknownRules() : j.job === "falseAlarms" ? falseAlarms() : realPupils();
  process.stdout.write(JSON.stringify(result));
} else {
  const jobs: Job[] = [{ job: "real" }, { job: "unknown" }, { job: "falseAlarms" }];
  const add = (kind: Kind, strategy: Strategy, questions: number, slipRate: number) =>
    jobs.push({ job: "run", condition: { kind, strategy, questions, slipRate } });
  for (const kind of ["typical", "novel", "inconsistent"] as const) for (const q of [12, 16]) add(kind, "sheet", q, 0.1);
  for (const slip of [0, 0.2]) add("novel", "sheet", 12, slip);
  for (const q of [4, 8, 12, 20]) for (const s of ["chosen", "random", "form1983"] as const) add("novel", s, q, 0.1);

  const exec = promisify(execFile);
  const outputs: unknown[] = new Array(jobs.length);
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const i = next++;
      const { stdout } = await exec(process.execPath, [fileURLToPath(import.meta.url), String(N), JSON.stringify(jobs[i])]);
      outputs[i] = JSON.parse(stdout);
      console.log(JSON.stringify(jobs[i]), "\n   ", stdout.slice(0, 420));
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(8, availableParallelism() - 4)) }, worker));

  mkdirSync(new URL("../data", import.meta.url), { recursive: true });
  const summary = {
    pupilsPerCondition: N,
    hypotheses: defaultLibrary().hypotheses.length,
    bugs: ALL_BUGS.length,
    coverageOfRealBuggyPupils: COVERED / 375,
    realPupils: outputs[0],
    unknownRules: outputs[1],
    falseAlarms: outputs[2],
    conditions: jobs.flatMap((j, i) => (j.job === "run" ? [{ ...j.condition, ...(outputs[i] as object) }] : [])),
  };
  writeFileSync(new URL("../data/results-engine.json", import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
}
