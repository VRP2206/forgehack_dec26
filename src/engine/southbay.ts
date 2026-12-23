import type { BugId } from "./subtract.ts";

/**
 * Bug sets DEBUGGY diagnosed in 1,147 pupils' subtraction tests, with counts.
 * Source: VanLehn (1983), ERIC ED238727, Appendix 2 "Observed Bug Sets".
 *
 * Only sets whose every bug is defined in Appendix 1 are listed. The rest
 * (for example Borrow-Across-Second-Zero, which has no definition there) are
 * left out rather than guessed at. COVERED / 375 is the share we can express.
 */
export const TOTALS = { noErrors: 112, slipsOnly: 239, bugs: 375, unanalysable: 421, pupils: 1147 };

const SFL = "smaller-from-larger", SBZ = "stops-borrow-at-zero", BAZ = "borrow-across-zero";
const BFZ = "borrow-from-zero", BND = "borrow-no-decrement", N = "diff-0-n-is-n", Z = "diff-0-n-is-0";
const BAZZ = "borrow-across-zero-over-zero", BAZB = "borrow-across-zero-over-blank";
const ONCE = "borrow-once-then-smaller-from-larger", NX = "0-n-is-n-except-after-borrow";
const NA = "0-n-is-n-after-borrow", ZA = "0-n-is-0-after-borrow", ZX = "0-n-is-0-except-after-borrow";
const ONE0 = "1-1-is-0-after-borrow", ONE1 = "1-1-is-1-after-borrow", NN1 = "n-n-is-1-after-borrow";
const SFLB = "smaller-from-larger-when-borrowed-from", SFLZ = "smaller-from-larger-instead-of-borrow-from-zero";
const DDZ = "dont-decrement-zero", DDZB = "dont-decrement-zero-over-blank", SKIP = "borrow-skip-equal";
const INTO1 = "borrow-into-one-is-ten", LEFT1 = "ignore-leftmost-one-over-blank", N0 = "diff-n-0-is-0";
const NODEC1 = "borrow-dont-decrement-unless-bottom-smaller", NODEC2 = "borrow-dont-decrement-top-smaller";
const TOPS = "borrow-only-from-top-smaller", QUIT = "quit-when-bottom-blank", ZIB = "zero-instead-of-borrow";
const ALLZ = "decrement-all-on-multiple-zero", ZR = "decrement-multiple-zeros-by-number-to-right";
const ZL = "decrement-multiple-zeros-by-number-to-left", DBL = "double-decrement-one";
const BLANKS = "forget-borrow-over-blanks", NOZERO = "dont-write-zero", SUB1 = "sub-one-over-blank";
const NINE = "borrow-from-one-is-nine", BFZL = "borrow-from-zero-left-ok", BFZ10 = "borrow-from-zero-is-ten";

export const OBSERVED: [count: number, bugs: BugId[]][] = [
  [103, [SFL]], [34, [SBZ]], [13, [BAZ]], [10, [BFZ]], [10, [BND]], [7, [SBZ, N]],
  [6, ["always-borrow-left"]], [6, [BAZ, N]], [6, [BAZZ, BAZB]], [6, [SBZ, ONCE, N]],
  [5, [BND, N]],
  [4, [NX]], [4, [BAZ, Z]], [4, [N, ZIB]], [4, ["borrow-no-decrement-except-last"]], [4, [DDZB]], [4, [QUIT, SFL]],
  [3, [INTO1, SBZ]], [3, [ALLZ]], [3, [ZR]], [3, [DDZ]], [3, [SFL, LEFT1]],
  [2, [ZA]], [2, ["borrow-across-top-smaller-decrementing-to"]], [2, [NODEC2]], [2, [NODEC1]],
  [2, [TOPS, BAZZ, BAZB]], [2, [SFLZ, ONCE, N]], [2, ["stops-borrow-at-multiple-zero"]],
  [2, [SBZ, SFLB]], [2, [SBZ, N, SFLB]], [2, ["stutter-subtract"]],
  [1, [NA, BAZZ, BAZB]], [1, [NA]], [1, [NX, ONE0]], [1, [NX, ONE1]], [1, [ONE0]],
  [1, ["add-instead-of-subtract"]], [1, ["blank-instead-of-borrow", N]],
  [1, [BAZ, ZX]], [1, [BAZ, ONE0]], [1, [BAZ, ONCE, NX]], [1, [BAZ, SUB1, NA, NX]], [1, [BAZ, SKIP]],
  [1, [BAZ, QUIT, ZA]], [1, [BAZ, BLANKS, N]], [1, [BAZ, LEFT1, SKIP]],
  [1, [BAZZ, NX, ONE0]], [1, [BAZZ]], [1, [NODEC1, "x-n-is-0-after-borrow"]], [1, [NODEC1, NOZERO]],
  [1, ["borrow-from-all-zero"]], [1, [NINE, BFZ, "diff-0-n-is-n-when-borrow-from-zero"]], [1, [NINE, BFZ, DDZB]],
  [1, ["borrow-from-one-is-ten", BFZ10, "borrow-only-once"]], [1, [BFZ, ZA]], [1, [BFZ, NA]],
  [1, [BFZL, NA]], [1, [BFZL]], [1, [BFZ10]], [1, [INTO1, ZL]], [1, [INTO1, ZR, BAZZ]],
  [1, [BND, Z]], [1, [BND, SUB1]], [1, [TOPS]], [1, [TOPS, NA]], [1, [DBL, NN1, DDZB]],
  [1, [ALLZ, DBL]], [1, ["decrement-leftmost-zero-only"]], [1, [ZL]], [1, [Z, N0, SBZ]], [1, [N]], [1, [N, N0]],
  [1, ["diff-0-n-is-n-when-borrow-from-zero", DDZ]], [1, [N0, SFL, Z]], [1, [DDZ, ONE0]],
  [1, ["dont-decrement-zero-until-bottom-blank", BAZZ]], [1, [NOZERO]], [1, [DBL]], [1, [DBL, SFLB]],
  [1, [BLANKS]], [1, [BLANKS, NODEC2, SKIP]], [1, [LEFT1, ALLZ]], [1, [NN1, NX]], [1, [NN1]],
  [1, ["simple-problem-stutter-subtract"]], [1, [SFL, "diff-n-n-is-n", Z]], [1, [SFL, Z]],
  [1, [SFLZ, N, SFLB]], [1, [SFLZ, ONCE]], [1, [SBZ, ZX, ONE0]], [1, [SBZ, BAZZ, ONE0]], [1, [SBZ, ONE1]],
  [1, [SBZ, Z]], [1, [SBZ, LEFT1]], [1, [SBZ, ZA]], [1, [SBZ, ONCE]], [1, [SBZ, ONE0]], [1, [SBZ, N, NOZERO]],
  [1, [ZIB]],
];

export const COVERED = OBSERVED.reduce((sum, [count]) => sum + count, 0);
