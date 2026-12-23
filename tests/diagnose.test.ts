import assert from "node:assert/strict";
import { test } from "node:test";
import { BURTON } from "../scripts/burton.ts";
import { Diagnoser, buildLibrary, certain, defaultLibrary } from "../src/engine/diagnose.ts";
import { COVERED, OBSERVED } from "../src/engine/southbay.ts";
import { type BugId, type Problem, digits, key, solve } from "../src/engine/subtract.ts";

const P = (top: number, bottom: number): Problem => ({ top, bottom });
const typed = (d: Diagnoser, p: Problem, answer: number) => d.observe(p, certain(digits(answer), digits(p.top).length));

test("the observed table matches the totals printed in Appendix 2", () => {
  assert.equal(OBSERVED.find(([, b]) => b.length === 1 && b[0] === "smaller-from-larger")![0], 103);
  assert.ok(COVERED <= 375 && COVERED >= 320, `covers ${COVERED}`);
});

test("names smaller-from-larger from four wrong answers and predicts the fifth", () => {
  const d = new Diagnoser();
  typed(d, P(81, 38), 57);
  typed(d, P(562, 137), 435);
  typed(d, P(742, 136), 614);
  typed(d, P(50, 23), 33);
  assert.deepEqual(d.diagnosis().rules[0]!.bugs, ["smaller-from-larger"]);
  assert.equal(d.predict(P(503, 167)).answers[0]!.key, "464");
});

test("one careless slip does not hide the rule", () => {
  const d = new Diagnoser();
  typed(d, P(81, 38), 57);
  typed(d, P(562, 137), 435);
  typed(d, P(742, 136), 613);
  typed(d, P(50, 23), 33);
  typed(d, P(716, 598), 282);
  assert.deepEqual(d.diagnosis().rules[0]!.bugs, ["smaller-from-larger"]);
});

test("a pupil who slips once is not given a bug", () => {
  const d = new Diagnoser();
  for (const [t, b] of [[81, 38], [562, 137], [404, 187], [50, 23], [716, 598]]) typed(d, P(t!, b!), t! - b!);
  typed(d, P(742, 136), 605);
  assert.ok(d.diagnosis().correct > 0.8, JSON.stringify(d.diagnosis()));
});

test("random answers are reported as unsystematic, not forced into a rule", () => {
  const d = new Diagnoser();
  const answers = [[81, 38, 12], [562, 137, 908], [742, 136, 221], [50, 23, 88], [716, 598, 540], [404, 187, 79], [923, 427, 335]];
  for (const [t, b, a] of answers) typed(d, P(t!, b!), a!);
  assert.ok(d.diagnosis().unsystematic > 0.8, JSON.stringify(d.diagnosis()));
});

test("still offers a prediction and a next question for a thoroughly erratic pupil", () => {
  const d = new Diagnoser();
  const nonsense = [1, 0, 3, 777, 2, 9, 4, 8, 6, 5, 11, 7];
  [[81, 38], [562, 137], [742, 136], [50, 23], [716, 598], [404, 187], [923, 427], [813, 515], [600, 142], [702, 108], [347, 9], [906, 484]]
    .forEach(([t, b], i) => typed(d, P(t!, b!), nonsense[i]!));
  assert.ok(d.predict(P(503, 167)).answers.length > 0);
  assert.notEqual(d.verdict().kind, "rule");
  assert.ok(d.nextQuestion().problem.top > 0);
});

test("an uncertain digit is settled by the pupil's own rule", () => {
  const d = new Diagnoser();
  typed(d, P(81, 38), 57);
  typed(d, P(562, 137), 435);
  typed(d, P(742, 136), 614);
  // 50 - 23: the tens box could be a 3 or an 8. Smaller-from-larger writes 33.
  const reading = certain([3, 3], 2);
  const smudged = new Float64Array(11).fill(0.001);
  smudged[3] = 0.48;
  smudged[8] = 0.5;
  reading[1] = smudged;
  d.observe(P(50, 23), reading);
  assert.deepEqual(d.diagnosis().rules[0]!.bugs, ["smaller-from-larger"]);
  assert.ok(d.diagnosis().rules[0]!.probability > 0.8);
});

test("the next question separates two rules that agree so far", () => {
  const d = new Diagnoser();
  // 0 - n = n and smaller-from-larger both give these.
  typed(d, P(50, 23), 33);
  typed(d, P(80, 24), 64);
  typed(d, P(90, 57), 47);
  const { problem, bits } = d.nextQuestion();
  assert.ok(bits > 0.5);
  const flips = key(solve(problem, new Set<BugId>(["smaller-from-larger"])).cells);
  const zeros = key(solve(problem, new Set<BugId>(["diff-0-n-is-n"])).cells);
  assert.notEqual(flips, zeros);
});

test("leaving a bug out of the library removes every rule that uses it", () => {
  const library = buildLibrary(new Set<BugId>(["borrow-across-zero"]));
  assert.ok(library.hypotheses.every((h) => !h.set.has("borrow-across-zero")));
  assert.ok(library.hypotheses.length < defaultLibrary().hypotheses.length);
});

test("Burton's Figure 3 pupil: same two-bug diagnosis as the 1981 system", () => {
  const d = new Diagnoser();
  for (const [t, b, a] of BURTON["Figure 3"]!) typed(d, P(t, b), a ?? t - b);
  const top = d.diagnosis().rules[0]!;
  assert.deepEqual(new Set(top.bugs), new Set(["borrow-across-zero", "borrow-skip-equal"]), JSON.stringify(d.diagnosis()));
});

test("Burton's Figure 2 pupil: finds the four-bug compound", () => {
  const d = new Diagnoser();
  for (const [t, b, a] of BURTON["Figure 2"]!) typed(d, P(t, b), a ?? t - b);
  const top = d.diagnosis().rules[0]!;
  assert.deepEqual(
    new Set(top.bugs),
    new Set(["smaller-from-larger", "diff-0-n-is-0", "diff-n-0-is-0", "quit-when-bottom-blank"]),
    JSON.stringify(d.diagnosis()),
  );
});
