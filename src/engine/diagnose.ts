/**
 * Bayesian diagnosis over pupil models.
 *
 * A hypothesis is a set of bugs, i.e. a program that maps a problem to an
 * answer. We score each one against what the pupil wrote, allowing for careless
 * slips and for uncertainty in reading the handwriting, then choose the next
 * question that is expected to tell the surviving hypotheses apart.
 */
import { OBSERVED, TOTALS } from "./southbay.ts";
import { type BugId, type Cells, type Problem, canonical, correctCells, digits, key, solve } from "./subtract.ts";

/** Probability of each symbol in one answer box: 0-9, then 10 for blank. */
export type CellBelief = ArrayLike<number>;
/** One belief per answer box, units first. */
export type Reading = CellBelief[];

export interface Observation {
  problem: Problem;
  reading: Reading;
}

export interface Hypothesis {
  bugs: BugId[];
  set: ReadonlySet<BugId>;
  prior: number;
}

export interface Scored {
  bugs: BugId[];
  probability: number;
}

export interface Diagnosis {
  /** Bug sets, most probable first. The correct procedure is reported apart. */
  rules: Scored[];
  /** Knows the procedure; any errors are slips. */
  correct: number;
  /** No single stable rule explains the answers. */
  unsystematic: number;
  /** Expected slip rate under the posterior. */
  slipRate: number;
}

export interface Prediction {
  answers: { key: string; cells: Cells; probability: number }[];
  /** Probability that the pupil follows some stable procedure at all. */
  systematic: number;
}

export type Verdict =
  | { kind: "rule"; bugs: BugId[]; probability: number; reproduced: number; wrong: number }
  | { kind: "correct" }
  /** Another question would help. */
  | { kind: "unsure" }
  /** The answers do not follow a rule we know. A person should look. */
  | { kind: "none" };

const BLANK = 10;
const SLIP_RATES = [0.02, 0.06, 0.12, 0.2, 0.3];
const SLIP_PRIOR = [0.3, 0.3, 0.2, 0.12, 0.08];
/** When a pupil slips: one digit is off, or they do it right for once, or it is arbitrary. */
const SLIP_ONE_DIGIT = 0.45;
const SLIP_CORRECT = 0.35;
const SLIP_ARBITRARY = 0.2;

/** Belief for an answer we are sure of, such as one typed on a keyboard. */
export function certain(cells: Cells, boxes: number): Reading {
  return Array.from({ length: Math.max(boxes, cells.length) }, (_, i) => {
    const belief = new Float64Array(11).fill(1e-5);
    belief[cells[i] ?? BLANK] = 1;
    return belief;
  });
}

/** P(reading | the pupil wrote exactly these cells). Leading zeros count as blanks. */
function likelihood(reading: Reading, cells: Cells): number {
  let p = 1;
  for (let i = 0; i < reading.length; i++) {
    const belief = reading[i]!;
    const c = cells[i];
    p *= i >= cells.length ? belief[BLANK]! + belief[0]! : belief[c ?? BLANK]!;
  }
  return cells.length > reading.length ? 0 : p;
}

function oneDigitOff(reading: Reading, cells: Cells): number {
  const width = Math.min(cells.length, reading.length);
  let total = 0;
  for (let c = 0; c < width; c++) {
    const written = cells[c] ?? null;
    if (written === null) continue;
    let others = 1;
    for (let i = 0; i < reading.length; i++) {
      if (i === c) continue;
      const belief = reading[i]!;
      others *= i >= cells.length ? belief[BLANK]! + belief[0]! : belief[cells[i] ?? BLANK]!;
    }
    let here = 0;
    for (let d = 0; d < 10; d++) {
      const gap = Math.abs(d - written);
      if (gap === 0) continue;
      here += reading[c]![d]! * (gap === 1 ? 0.3 : gap === 2 ? 0.1 : 0.03);
    }
    total += others * here;
  }
  return total / Math.max(1, width);
}

function arbitrary(reading: Reading, columns: number): number {
  let p = 1;
  for (let i = 0; i < reading.length; i++) {
    const belief = reading[i]!;
    if (i >= columns) {
      p *= belief[BLANK]! + belief[0]!;
      continue;
    }
    let sum = 0;
    for (let d = 0; d < 11; d++) sum += belief[d]!;
    p *= sum / 11;
  }
  return p;
}

const id = (bugs: BugId[]) => bugs.slice().sort().join("+");

/** Problems varied enough to expose every bug; used to spot bug sets that behave alike. */
const PROBES: Problem[] = [
  [57, 24], [83, 29], [80, 27], [57, 20], [83, 13], [71, 38], [24, 14], [143, 22], [347, 9], [439, 4], [106, 70],
  [305, 9], [402, 6], [548, 2], [4369, 22], [435, 48], [733, 216], [732, 484], [732, 434], [923, 427], [515, 268],
  [812, 518], [813, 515], [914, 486], [906, 484], [512, 136], [944, 348], [234, 115], [824, 157], [535, 278],
  [404, 187], [904, 237], [604, 235], [506, 318], [802, 304], [700, 258], [600, 142], [400, 248], [103, 45],
  [203, 45], [300, 8], [7127, 2389], [6262, 4444], [9283, 3566], [8305, 3], [1564, 887], [6591, 2697], [1813, 215],
  [9007, 6880], [4015, 607], [2006, 42], [8001, 43], [3006, 1807], [8002, 1714], [1003, 958], [4004, 9], [5010, 2634],
  [7300, 1452], [6100, 85], [1111, 111], [2140, 1160], [9000, 4321],
].map(([top, bottom]) => ({ top: top!, bottom: bottom! }));

function signature(bugs: ReadonlySet<BugId>): string {
  return PROBES.map((p) => key(solve(p, bugs).cells)).join(",");
}

/** How often each bug turned up in the Southbay pupils, alone or in a compound. */
export const SOUTHBAY_COUNTS: ReadonlyMap<BugId, number> = (() => {
  const counts = new Map<BugId, number>();
  for (const [count, bugs] of OBSERVED) for (const b of bugs) counts.set(b, (counts.get(b) ?? 0) + count);
  return counts;
})();

export const ALL_BUGS: BugId[] = [...SOUTHBAY_COUNTS.keys()].sort();

export interface Library {
  hypotheses: Hypothesis[];
  known: Set<string>;
  bugs: BugId[];
}

/**
 * Observed bug sets carry their real frequency; unobserved pairs share the rest.
 * `exclude` removes bugs entirely, to test behaviour on rules we do not know.
 */
export function buildLibrary(exclude: ReadonlySet<BugId> = new Set()): Library {
  const usable = (bugs: BugId[]) => bugs.every((b) => !exclude.has(b));
  const bySignature = new Map<string, Hypothesis>();
  const known = new Set<string>();
  known.add(signature(new Set()));

  const observedTotal = OBSERVED.reduce((s, [c, bugs]) => s + (usable(bugs) ? c : 0), 0);
  const OBSERVED_SHARE = 0.85;
  const add = (bugs: BugId[], prior: number) => {
    const set = new Set(bugs);
    const sig = signature(set);
    const existing = bySignature.get(sig);
    if (existing) {
      existing.prior += prior;
      return;
    }
    if (known.has(sig)) return;
    known.add(sig);
    bySignature.set(sig, { bugs, set, prior });
  };

  for (const [count, bugs] of OBSERVED) if (usable(bugs)) add(bugs, (OBSERVED_SHARE * count) / observedTotal);

  const bugs = ALL_BUGS.filter((b) => !exclude.has(b));
  for (const b of bugs) add([b], 0.0005);
  const weights: [BugId[], number][] = [];
  for (let i = 0; i < bugs.length; i++) {
    for (let j = i + 1; j < bugs.length; j++) {
      weights.push([[bugs[i]!, bugs[j]!], SOUTHBAY_COUNTS.get(bugs[i]!)! * SOUTHBAY_COUNTS.get(bugs[j]!)!]);
    }
  }
  const totalWeight = weights.reduce((s, [, w]) => s + Math.sqrt(w), 0);
  for (const [pair, w] of weights) add(pair, ((1 - OBSERVED_SHARE) * Math.sqrt(w)) / totalWeight);

  const hypotheses = [...bySignature.values()];
  const total = hypotheses.reduce((s, h) => s + h.prior, 0);
  for (const h of hypotheses) h.prior /= total;
  return { hypotheses, known, bugs };
}

let shared: Library | undefined;
export const defaultLibrary = () => (shared ??= buildLibrary());

const PRIOR_CORRECT = (TOTALS.noErrors + TOTALS.slipsOnly) / TOTALS.pupils;
const PRIOR_BUGS = TOTALS.bugs / TOTALS.pupils;
const PRIOR_UNSYSTEMATIC = TOTALS.unanalysable / TOTALS.pupils;

/** Answers are pure functions of (problem, bug set), and the same ones recur constantly. */
const memo = new WeakMap<ReadonlySet<BugId>, Map<number, { cells: Cells; key: string }>>();
function answerOf(problem: Problem, set: ReadonlySet<BugId>): { cells: Cells; key: string } {
  let table = memo.get(set);
  if (!table) memo.set(set, (table = new Map()));
  const index = problem.top * 100000 + problem.bottom;
  let entry = table.get(index);
  if (!entry) {
    const cells = solve(problem, set).cells;
    table.set(index, (entry = { cells, key: key(cells) }));
  }
  return entry;
}

interface Live {
  bugs: BugId[];
  set: ReadonlySet<BugId>;
  prior: number;
  /** Log-likelihood under each slip rate. */
  logs: Float64Array;
  mass: number;
}

export class Diagnoser {
  readonly observations: Observation[] = [];
  private live: Live[];
  private correctModel: Live;
  private unsystematicLog = 0;
  private seen: Set<string>;
  private readonly library: Library;

  constructor(library: Library = defaultLibrary()) {
    this.library = library;
    this.seen = new Set(library.hypotheses.map((h) => id(h.bugs)));
    this.live = library.hypotheses.map((h) => this.start(h.bugs, h.set, h.prior * PRIOR_BUGS));
    this.correctModel = this.start([], new Set(), PRIOR_CORRECT);
    this.normalise();
  }

  private start(bugs: BugId[], set: ReadonlySet<BugId>, prior: number): Live {
    return { bugs, set, prior, logs: new Float64Array(SLIP_RATES.length), mass: prior };
  }

  private score(h: Live, o: Observation, pCorrect: number, pArbitrary: number): number {
    const predicted = answerOf(o.problem, h.set).cells;
    const exact = likelihood(o.reading, predicted);
    const slip =
      SLIP_ONE_DIGIT * oneDigitOff(o.reading, predicted) + SLIP_CORRECT * pCorrect + SLIP_ARBITRARY * pArbitrary;
    for (let k = 0; k < SLIP_RATES.length; k++) {
      const e = SLIP_RATES[k]!;
      h.logs[k]! += Math.log((1 - e) * exact + e * slip + 1e-300);
    }
    return exact;
  }

  observe(problem: Problem, reading: Reading): void {
    const o = { problem, reading };
    this.observations.push(o);
    const columns = digits(problem.top).length;
    const pCorrect = likelihood(reading, correctCells(problem));
    const pArbitrary = arbitrary(reading, columns);

    // A pupil with no stable rule: sometimes right, sometimes dipping into a
    // common bug, sometimes anything at all.
    let common = 0;
    this.score(this.correctModel, o, pCorrect, pArbitrary);
    for (const h of this.live) common += (h.prior / PRIOR_BUGS) * this.score(h, o, pCorrect, pArbitrary);
    this.unsystematicLog += Math.log(0.4 * pCorrect + 0.3 * common + 0.3 * pArbitrary + 1e-300);

    this.normalise();
    if (this.observations.length >= 4) this.grow();
  }

  private normalise(): void {
    const all = [this.correctModel, ...this.live];
    const logMass = all.map((h) => {
      let best = -Infinity;
      for (let k = 0; k < SLIP_RATES.length; k++) best = Math.max(best, h.logs[k]! + Math.log(SLIP_PRIOR[k]!));
      let sum = 0;
      for (let k = 0; k < SLIP_RATES.length; k++) sum += Math.exp(h.logs[k]! + Math.log(SLIP_PRIOR[k]!) - best);
      return Math.log(h.prior) + best + Math.log(sum);
    });
    const unsystematic = Math.log(PRIOR_UNSYSTEMATIC) + this.unsystematicLog;
    const top = Math.max(unsystematic, ...logMass);
    let total = Math.exp(unsystematic - top);
    all.forEach((h, i) => (total += h.mass = Math.exp(logMass[i]! - top)));
    for (const h of all) h.mass /= total;
    this.unsystematicMass = Math.exp(unsystematic - top) / total;
  }
  private unsystematicMass = PRIOR_UNSYSTEMATIC;

  /** Try adding one more bug to each leading rule, as DEBUGGY did, to reach larger compounds. */
  private grow(): void {
    const leaders = this.live.slice().sort((a, b) => b.mass - a.mass).slice(0, 4);
    let added = false;
    for (const leader of leaders) {
      if (leader.bugs.length >= 4 || leader.mass < 0.02) continue;
      for (const b of this.library.bugs) {
        if (leader.set.has(b)) continue;
        const bugs = [...leader.bugs, b];
        const name = id(bugs);
        if (this.seen.has(name)) continue;
        this.seen.add(name);
        const set = new Set(bugs);
        // Worth keeping only if the extra bug changes something we have seen.
        const differs = this.observations.some(
          (o) => answerOf(o.problem, set).key !== answerOf(o.problem, leader.set).key,
        );
        if (!differs) continue;
        const share = SOUTHBAY_COUNTS.get(b)! / TOTALS.bugs;
        const h = this.start(bugs, set, leader.prior * share * 0.15);
        for (const o of this.observations) {
          const columns = digits(o.problem.top).length;
          this.score(h, o, likelihood(o.reading, correctCells(o.problem)), arbitrary(o.reading, columns));
        }
        this.live.push(h);
        added = true;
      }
    }
    if (added) this.normalise();
  }

  diagnosis(limit = 6): Diagnosis {
    const rules = this.live
      .slice()
      .sort((a, b) => b.mass - a.mass)
      .slice(0, limit)
      .map((h) => ({ bugs: h.bugs, probability: h.mass }));
    let slip = 0;
    let weight = 0;
    for (const h of [this.correctModel, ...this.live]) {
      if (h.mass < 1e-4) continue;
      const best = Math.max(...h.logs);
      let num = 0;
      let den = 0;
      SLIP_RATES.forEach((e, k) => {
        const w = SLIP_PRIOR[k]! * Math.exp(h.logs[k]! - best);
        num += w * e;
        den += w;
      });
      slip += (h.mass * num) / den;
      weight += h.mass;
    }
    return {
      rules,
      correct: this.correctModel.mass,
      unsystematic: this.unsystematicMass,
      slipRate: weight > 0 ? slip / weight : 0,
    };
  }

  /** The answer the evidence favours for one question, given the reading of the boxes. */
  private wrote(o: Observation): string {
    const cells = o.reading.map((belief) => {
      let top = 0;
      for (let d = 1; d < 11; d++) if (belief[d]! > belief[top]!) top = d;
      return top === BLANK ? null : top;
    });
    return key(cells);
  }

  /** Rules that are still within a factor of 1,000 of the most likely one. */
  surviving(): number {
    const top = this.live.reduce((m, h) => Math.max(m, h.mass / h.prior), 0);
    return this.live.filter((h) => h.mass / h.prior > top / 1000).length;
  }

  /** How many of the pupil's wrong answers does this rule reproduce exactly? */
  fit(bugs: BugId[]): { reproduced: number; wrong: number; brokenPromises: number } {
    const set = new Set(bugs);
    let reproduced = 0, wrong = 0, brokenPromises = 0;
    for (const o of this.observations) {
      const wrote = this.wrote(o);
      const right = key(correctCells(o.problem));
      const predicted = answerOf(o.problem, set).key;
      if (wrote !== right) {
        wrong++;
        if (wrote === predicted) reproduced++;
      } else if (predicted !== right) brokenPromises++;
    }
    return { reproduced, wrong, brokenPromises };
  }

  /**
   * What we are prepared to tell a teacher. Naming a rule needs a high posterior and,
   * separately, an exact match to most of the wrong answers: a posterior only compares
   * the rules we know about, so on its own it is overconfident about ones we don't.
   */
  verdict(): Verdict {
    const { rules, correct, unsystematic } = this.diagnosis(2);
    const best = rules[0]!;
    const fit = this.fit(best.bugs);
    const fits = fit.reproduced >= 2 && fit.reproduced >= 0.75 * fit.wrong && fit.brokenPromises <= 0.34 * fit.reproduced;
    if (correct >= 0.8) return { kind: "correct" };
    if (best.probability >= 0.8 && fits) return { kind: "rule", bugs: best.bugs, probability: best.probability, ...fit };
    if (unsystematic >= 0.5 || (best.probability >= 0.8 && fit.wrong >= 4)) return { kind: "none" };
    return { kind: "unsure" };
  }

  /** What will this pupil write, if they do not slip? */
  predict(problem: Problem): Prediction {
    const byAnswer = new Map<string, { cells: Cells; probability: number }>();
    let systematic = 0;
    // Relative cutoff: with an erratic pupil every rule can have a tiny mass.
    const cutoff = 1e-6 * this.live.reduce((m, h) => Math.max(m, h.mass), this.correctModel.mass);
    for (const h of [this.correctModel, ...this.live]) {
      if (h.mass < cutoff) continue;
      systematic += h.mass;
      const { cells, key: k } = answerOf(problem, h.set);
      const entry = byAnswer.get(k);
      if (entry) entry.probability += h.mass;
      else byAnswer.set(k, { cells, probability: h.mass });
    }
    const answers = [...byAnswer].map(([k, v]) => ({ key: k, cells: canonical(v.cells), probability: v.probability }));
    answers.sort((a, b) => b.probability - a.probability);
    for (const a of answers) a.probability /= systematic || 1;
    return { answers, systematic };
  }

  /** Expected information, in bits, from asking this question. */
  informationFrom(problem: Problem): number {
    const { answers } = this.predict(problem);
    let bits = 0;
    for (const a of answers) if (a.probability > 0) bits -= a.probability * Math.log2(a.probability);
    return bits;
  }

  /** The question from the pool that best separates the rules still in play. */
  nextQuestion(pool: Problem[] = POOL): { problem: Problem; bits: number } {
    const asked = new Set(this.observations.map((o) => `${o.problem.top}-${o.problem.bottom}`));
    let best: { problem: Problem; bits: number } | undefined;
    for (const problem of pool) {
      if (asked.has(`${problem.top}-${problem.bottom}`)) continue;
      // Slightly prefer shorter sums: less writing, fewer slips.
      const bits = this.informationFrom(problem) - 0.02 * digits(problem.top).length;
      if (!best || bits > best.bits) best = { problem, bits };
    }
    if (!best) throw new Error("The question pool is empty");
    return { problem: best.problem, bits: this.informationFrom(best.problem) };
  }
}

/** A fixed, reproducible pool of candidate questions with plenty of zeros, ones and repeated digits. */
export const POOL: Problem[] = (() => {
  let state = 20261220;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const pick = (choices: number[]) => choices[Math.floor(random() * choices.length)]!;
  const digit = () => (random() < 0.35 ? 0 : random() < 0.2 ? 1 : pick([2, 3, 4, 5, 6, 7, 8, 9]));
  const seen = new Set<string>();
  const pool: Problem[] = [];
  while (pool.length < 260) {
    const length = pick([2, 3, 3, 3, 4, 4]);
    const topDigits = Array.from({ length }, digit);
    if (topDigits[length - 1] === 0) topDigits[length - 1] = pick([1, 2, 3, 5, 7, 8]);
    const bottomLength = pick([length, length, length, length - 1, 1]);
    const bottomDigits = Array.from({ length: bottomLength }, (_, i) => (random() < 0.15 ? topDigits[i]! : digit()));
    const value = (ds: number[]) => ds.reduceRight((n, d) => n * 10 + d, 0);
    const top = value(topDigits);
    const bottom = value(bottomDigits);
    if (bottom < 1 || String(bottom).length !== bottomLength || bottom >= top || seen.has(`${top}-${bottom}`)) continue;
    seen.add(`${top}-${bottom}`);
    pool.push({ top, bottom });
  }
  return pool;
})();
