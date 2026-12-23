import assert from "node:assert/strict";
import { test } from "node:test";
import { type BugId, solve, toText } from "../src/engine/subtract.ts";

/**
 * Worked examples printed in VanLehn (1983), Appendix 1 (ERIC ED238727).
 * Each row is [bug, top, bottom, answer printed in the glossary].
 */
const GLOSSARY: [BugId, number, number, number][] = [
  ["0-n-is-0-after-borrow", 914, 486, 508],
  ["0-n-is-0-except-after-borrow", 906, 484, 502],
  ["0-n-is-n-after-borrow", 512, 136, 436],
  ["0-n-is-n-except-after-borrow", 906, 484, 582],
  ["1-1-is-0-after-borrow", 812, 518, 304],
  ["1-1-is-1-after-borrow", 812, 518, 314],
  ["add-instead-of-subtract", 32, 15, 47],
  ["always-borrow-left", 733, 216, 427],
  ["borrow-across-zero", 904, 237, 577],
  ["borrow-across-zero-over-blank", 402, 6, 306],
  ["borrow-dont-decrement-top-smaller", 732, 484, 258],
  ["borrow-from-all-zero", 3006, 1807, 2199],
  ["borrow-from-one-is-ten", 414, 277, 237],
  ["borrow-from-zero", 3006, 1807, 1299],
  ["borrow-from-zero-is-ten", 604, 235, 479],
  ["borrow-into-one-is-ten", 71, 38, 32],
  ["borrow-no-decrement", 62, 44, 28],
  ["borrow-no-decrement-except-last", 6262, 4444, 1828],
  ["borrow-once-then-smaller-from-larger", 7127, 2389, 5278],
  ["borrow-only-from-top-smaller", 9283, 3566, 5627],
  ["borrow-only-once", 535, 278, 357],
  ["borrow-skip-equal", 923, 427, 406],
  ["decrement-leftmost-zero-only", 1003, 958, 1055],
  ["decrement-multiple-zeros-by-number-to-left", 8002, 1714, 6278],
  ["decrement-multiple-zeros-by-number-to-right", 8002, 1714, 6188],
  ["diff-0-n-is-0", 40, 21, 20],
  ["diff-0-n-is-n", 80, 27, 67],
  ["diff-n-0-is-0", 57, 20, 30],
  ["dont-decrement-zero", 506, 318, 198],
  ["dont-decrement-zero-over-blank", 305, 9, 306],
  ["double-decrement-one", 813, 515, 288],
  ["forget-borrow-over-blanks", 347, 9, 348],
  ["n-n-is-1-after-borrow", 944, 348, 616],
  ["quit-when-bottom-blank", 439, 4, 5],
  ["smaller-from-larger", 81, 38, 57],
  ["smaller-from-larger-when-borrowed-from", 824, 157, 747],
  ["stops-borrow-at-multiple-zero", 4004, 9, 4005],
  ["stops-borrow-at-zero", 404, 187, 227],
  ["stutter-subtract", 4369, 22, 2147],
  ["sub-one-over-blank", 548, 2, 436],
  ["x-n-is-0-after-borrow", 234, 115, 109],
  ["x-n-is-n-after-borrow", 234, 165, 169],
  ["zero-instead-of-borrow", 42, 16, 30],
  // Second examples, where the glossary prints more than one.
  ["borrow-across-top-smaller-decrementing-to", 183, 95, 97],
  ["borrow-across-top-smaller-decrementing-to", 513, 268, 254],
  ["borrow-across-zero", 904, 7, 807],
  ["borrow-dont-decrement-top-smaller", 732, 434, 298],
  ["borrow-dont-decrement-unless-bottom-smaller", 732, 484, 258],
  ["borrow-dont-decrement-unless-bottom-smaller", 732, 434, 308],
  ["borrow-from-one-is-nine", 316, 139, 267],
  ["borrow-from-zero", 306, 187, 219],
  ["borrow-from-zero", 103, 45, 158],
  ["borrow-from-zero-left-ok", 306, 187, 219],
  ["borrow-from-zero-left-ok", 3006, 1807, 1299],
  ["borrow-from-zero-left-ok", 103, 45, 58],
  ["borrow-from-zero-left-ok", 203, 45, 158],
  ["decrement-all-on-multiple-zero", 600, 142, 457],
  ["diff-0-n-is-n-when-borrow-from-zero", 400, 248, 168],
  ["diff-n-n-is-n", 83, 13, 73],
  ["dont-decrement-zero-until-bottom-blank", 506, 318, 198],
  ["dont-decrement-zero-until-bottom-blank", 304, 9, 295],
  // Printed as "Borrow-Treat-One-As-Zero"; the described behaviour is the same.
  ["double-decrement-one", 313, 159, 144],
  ["simple-problem-stutter-subtract", 348, 2, 126],
  ["smaller-from-larger-instead-of-borrow-from-zero", 306, 8, 302],
  ["smaller-from-larger-instead-of-borrow-from-zero", 306, 148, 162],
];

for (const [bug, top, bottom, printed] of GLOSSARY) {
  test(`${bug}: ${top} - ${bottom} gives ${printed}`, () => {
    assert.equal(toText(solve({ top, bottom }, new Set([bug])).cells), String(printed));
  });
}

test("blank-instead-of-borrow: 425 - 283 is written '2 _ 2'", () => {
  assert.deepEqual(solve({ top: 425, bottom: 283 }, new Set<BugId>(["blank-instead-of-borrow"])).cells, [2, null, 2]);
});

// The glossary's answer for this one is illegible in the scan (143 - 22 = ?).
test("ignore-leftmost-one-over-blank drops the leading 1", () => {
  assert.equal(toText(solve({ top: 143, bottom: 22 }, new Set<BugId>(["ignore-leftmost-one-over-blank"])).cells), "21");
});

// The glossary prints 802 - 304 = 308, but the rule it describes (skip the 0 over
// a 0, take one from the 8) gives 408. We follow the description.
test("borrow-across-zero-over-zero follows the described rule", () => {
  assert.equal(toText(solve({ top: 802, bottom: 304 }, new Set<BugId>(["borrow-across-zero-over-zero"])).cells), "408");
});

test("don't-write-zero leaves a gap: 24 - 14 is written '1 _'", () => {
  assert.deepEqual(solve({ top: 24, bottom: 14 }, new Set<BugId>(["dont-write-zero"])).cells, [null, 1]);
});

test("with no bugs it subtracts correctly for every pair up to 400 and a spread of larger ones", () => {
  for (let top = 0; top <= 400; top++) {
    for (let bottom = 0; bottom <= top; bottom++) {
      assert.equal(toText(solve({ top, bottom }).cells), String(top - bottom));
    }
  }
  for (let top = 1000; top < 90000; top += 397) {
    for (let bottom = 1; bottom <= top; bottom += 911) {
      assert.equal(toText(solve({ top, bottom }).cells), String(top - bottom));
    }
  }
});
