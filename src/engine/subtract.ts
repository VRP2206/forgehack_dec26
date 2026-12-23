/**
 * A column-subtraction procedure that can be run correctly or with any set of
 * documented bugs switched on.
 *
 * Bug names and behaviour follow the glossary in VanLehn (1983), "Felicity
 * Conditions for Human Skill Acquisition", Appendix 1 (ERIC ED238727).
 * tests/glossary.test.ts replays the worked examples printed there.
 */

export interface Problem {
  top: number;
  bottom: number;
}

/** Answer cells, units first. null is a cell the pupil left empty. */
export type Cells = (number | null)[];

export type BugId =
  | "smaller-from-larger"
  | "smaller-from-larger-instead-of-borrow-from-zero"
  | "smaller-from-larger-when-borrowed-from"
  | "borrow-once-then-smaller-from-larger"
  | "zero-instead-of-borrow"
  | "blank-instead-of-borrow"
  | "borrow-no-decrement"
  | "borrow-no-decrement-except-last"
  | "borrow-only-once"
  | "borrow-dont-decrement-top-smaller"
  | "borrow-dont-decrement-unless-bottom-smaller"
  | "forget-borrow-over-blanks"
  | "always-borrow-left"
  | "borrow-only-from-top-smaller"
  | "borrow-skip-equal"
  | "borrow-across-top-smaller-decrementing-to"
  | "borrow-into-one-is-ten"
  | "borrow-from-one-is-nine"
  | "borrow-from-one-is-ten"
  | "double-decrement-one"
  | "stops-borrow-at-zero"
  | "stops-borrow-at-multiple-zero"
  | "borrow-across-zero"
  | "borrow-across-zero-over-zero"
  | "borrow-across-zero-over-blank"
  | "borrow-from-zero"
  | "borrow-from-zero-is-ten"
  | "borrow-from-zero-left-ok"
  | "borrow-from-all-zero"
  | "dont-decrement-zero"
  | "dont-decrement-zero-over-blank"
  | "dont-decrement-zero-until-bottom-blank"
  | "decrement-all-on-multiple-zero"
  | "decrement-leftmost-zero-only"
  | "decrement-multiple-zeros-by-number-to-left"
  | "decrement-multiple-zeros-by-number-to-right"
  | "diff-0-n-is-n"
  | "diff-0-n-is-0"
  | "diff-n-0-is-0"
  | "diff-n-n-is-n"
  | "diff-0-n-is-n-when-borrow-from-zero"
  | "0-n-is-n-except-after-borrow"
  | "0-n-is-0-except-after-borrow"
  | "0-n-is-n-after-borrow"
  | "0-n-is-0-after-borrow"
  | "1-1-is-0-after-borrow"
  | "1-1-is-1-after-borrow"
  | "n-n-is-1-after-borrow"
  | "x-n-is-0-after-borrow"
  | "x-n-is-n-after-borrow"
  | "ignore-leftmost-one-over-blank"
  | "quit-when-bottom-blank"
  | "stutter-subtract"
  | "simple-problem-stutter-subtract"
  | "sub-one-over-blank"
  | "dont-write-zero"
  | "add-instead-of-subtract";

export interface Step {
  /** Column index, 0 is units. */
  column: number;
  /** The answer digit written, or null if the column was left blank. */
  wrote: number | null;
  /** Top-row values after this column was worked. */
  tops: number[];
  /** What happened, in classroom language. */
  note: string;
}

export interface Run {
  cells: Cells;
  steps: Step[];
}

export function digits(n: number): number[] {
  return String(n).split("").reverse().map(Number);
}

/** Drop leading zeros and blanks so "048" and "48" compare equal. */
export function canonical(cells: Cells): Cells {
  const out = cells.slice();
  while (out.length > 1 && (out[out.length - 1] === null || out[out.length - 1] === 0)) out.pop();
  return out;
}

export function key(cells: Cells): string {
  return canonical(cells).map((c) => (c === null ? "_" : c)).reverse().join("");
}

/** The number a reader would see. Interior blanks are closed up. */
export function toText(cells: Cells): string {
  const text = canonical(cells).filter((c) => c !== null).reverse().join("");
  return text === "" ? "blank" : text;
}

export function correctCells(p: Problem): Cells {
  return digits(p.top - p.bottom);
}

const NONE: ReadonlySet<BugId> = new Set();

export function solve(p: Problem, bugs: ReadonlySet<BugId> = NONE, trace = false): Run {
  const has = (b: BugId) => bugs.has(b);
  const original = digits(p.top);
  const top = original.slice();
  const bottom: (number | null)[] = digits(p.bottom);
  while (bottom.length < top.length) bottom.push(null);

  const cells: Cells = [];
  const steps: Step[] = [];
  const n = top.length;
  const touched = new Array<boolean>(n).fill(false);
  let borrows = 0;
  let previousBorrowed = false;

  const write = (column: number, value: number | null, note: string) => {
    // A cell holds one digit. Values above 9 appear only under certain bugs;
    // DEBUGGY calls this coercion "write units digit only".
    const wrote = value === null ? null : Math.abs(value) % 10;
    cells.push(wrote);
    if (trace) steps.push({ column, wrote, tops: top.slice(), note });
  };

  if (has("add-instead-of-subtract")) {
    const sum = digits(p.top + p.bottom);
    sum.forEach((d, i) => write(i, d, "Adds the column"));
    return { cells: canonical(cells), steps };
  }

  const last = n - 1;

  /** Take one from the column left of `from`. Returns a phrase for the trace. */
  const decrement = (from: number): string => {
    let j = from + 1;
    if (j > last) return "finds nothing left to take from";

    if (has("borrow-no-decrement")) return "takes nothing from the next column";
    if (has("borrow-only-once") && borrows > 1) return "takes nothing from the next column";
    if (has("borrow-no-decrement-except-last") && j !== last) return "takes nothing from the next column";

    if (has("always-borrow-left")) {
      top[last]!--;
      touched[last] = true;
      return "takes one from the leftmost column";
    }

    if (has("borrow-only-from-top-smaller")) {
      for (let k = j; k <= last; k++) {
        const b = bottom[k];
        if (b != null && top[k]! < b && top[k]! > 0) {
          j = k;
          break;
        }
      }
    }

    if (has("borrow-skip-equal")) {
      while (j < last && bottom[j] != null && top[j] === bottom[j]) j++;
    }

    if (top[j] === 0) return decrementZero(j);

    const b = bottom[j] ?? null;
    if (has("forget-borrow-over-blanks") && b === null) return "leaves the next column alone because nothing is under it";
    if (has("borrow-dont-decrement-top-smaller") && b !== null && top[j]! < b) return "leaves the next column alone";
    if (has("borrow-dont-decrement-unless-bottom-smaller") && b !== null && !(b < top[j]!)) {
      return "leaves the next column alone";
    }

    if (top[j] === 1 && original[j] === 1 && j < last) {
      if (has("borrow-from-one-is-nine")) {
        top[j] = 9;
        touched[j] = true;
        return "changes the 1 to a 9";
      }
      if (has("borrow-from-one-is-ten")) {
        top[j] = 10;
        touched[j] = true;
        return "changes the 1 to a 10";
      }
      if (has("double-decrement-one")) {
        const rest = decrement(j);
        top[j] = 9;
        touched[j] = true;
        return `treats the 1 as a 0, changes it to 9 and ${rest}`;
      }
    }

    top[j]!--;
    touched[j] = true;
    return "takes one from the next column";
  };

  const decrementZero = (j: number): string => {
    let end = j;
    while (end <= last && top[end] === 0) end++;
    const zeros = end - j;
    const overBlank = bottom[j] == null;
    const overZero = bottom[j] === 0;

    if (has("stops-borrow-at-zero")) return "stops at the 0 and takes nothing";
    if (has("stops-borrow-at-multiple-zero") && zeros > 1) return "stops at the 0s and takes nothing";
    if (has("dont-decrement-zero-over-blank") && overBlank) return "stops at the 0 and takes nothing";

    const skips =
      has("borrow-across-zero") ||
      (has("borrow-across-zero-over-zero") && overZero) ||
      (has("borrow-across-zero-over-blank") && overBlank);
    if (skips) {
      if (end > last) return "finds nothing left to take from";
      return `skips over the 0 and ${decrement(j)}`;
    }

    if (end > last) return "finds nothing left to take from";

    const set = (value: (k: number) => number) => {
      for (let k = j; k < end; k++) {
        top[k] = value(k);
        touched[k] = true;
      }
    };

    const leftIsOverBlank = j < last && bottom[j + 1] == null;
    if (has("borrow-from-zero") || (has("borrow-from-zero-left-ok") && !leftIsOverBlank)) {
      top[j] = 9;
      touched[j] = true;
      return "changes the 0 to 9 but takes nothing further left";
    }
    if (has("borrow-from-zero-is-ten")) {
      top[j] = 10;
      touched[j] = true;
      return "changes the 0 to 10 but takes nothing further left";
    }
    if (has("borrow-from-all-zero")) {
      set(() => 9);
      return "changes each 0 to 9 but takes nothing further left";
    }
    if (has("decrement-leftmost-zero-only") && zeros > 1) {
      set((k) => (k === end - 1 ? 9 : 10));
      return "changes only the leftmost 0 to 9";
    }

    const rest = decrement(end - 1);
    if (has("dont-decrement-zero") || (has("dont-decrement-zero-until-bottom-blank") && !overBlank)) {
      set(() => 10);
      return `changes the 0 to 10, forgets to take one from it, and ${rest}`;
    }
    if (has("decrement-multiple-zeros-by-number-to-left")) {
      set((k) => 9 - (end - 1 - k));
      return `counts down 9, 8, 7 across the 0s from the left and ${rest}`;
    }
    if (has("decrement-multiple-zeros-by-number-to-right")) {
      set((k) => 9 - (k - j));
      return `counts down 9, 8, 7 across the 0s from the right and ${rest}`;
    }
    set(() => 9);
    return `changes the 0 to 9 and ${rest}`;
  };

  for (let i = 0; i < n; i++) {
    const b = bottom[i] ?? null;
    const t = top[i]!;
    const wasBorrowedFrom = touched[i]!;
    const borrowedJustNow = previousBorrowed;
    previousBorrowed = false;

    if (b === null) {
      if (has("quit-when-bottom-blank")) break;
      if (has("ignore-leftmost-one-over-blank") && i === last && original[i] === 1) break;
      if (has("stutter-subtract") || (has("simple-problem-stutter-subtract") && p.bottom < 10)) {
        const leftmost = digits(p.bottom).at(-1)!;
        write(i, Math.abs(t - leftmost), `Takes away the ${leftmost} again`);
        continue;
      }
      if (has("sub-one-over-blank")) {
        write(i, Math.max(0, t - 1), "Takes away 1 because nothing is written below");
        continue;
      }
      write(i, t, i === last && t === 0 ? "Nothing left to write" : `Brings down the ${t}`);
      continue;
    }

    // Shortcuts keyed to a column that has already been borrowed from.
    if (wasBorrowedFrom) {
      if (has("x-n-is-0-after-borrow")) {
        write(i, 0, "Writes 0 in a column that was borrowed from");
        continue;
      }
      if (has("x-n-is-n-after-borrow")) {
        write(i, b, `Copies the bottom digit, ${b}, in a column that was borrowed from`);
        continue;
      }
      if (original[i] === 1 && b === 1) {
        if (has("1-1-is-0-after-borrow")) {
          write(i, 0, "Says 1 − 1 is 0, ignoring the borrow");
          continue;
        }
        if (has("1-1-is-1-after-borrow")) {
          write(i, 1, "Writes 1 for 1 − 1 after the borrow");
          continue;
        }
      }
      if (has("n-n-is-1-after-borrow") && original[i] === b) {
        write(i, 1, `Writes 1 for ${b} − ${b} after the borrow`);
        continue;
      }
      if (original[i] === 1 && t === 0 && b > 0) {
        if (has("0-n-is-n-after-borrow")) {
          write(i, b, `Says 0 − ${b} is ${b}`);
          continue;
        }
        if (has("0-n-is-0-after-borrow")) {
          write(i, 0, `Says 0 − ${b} is 0`);
          continue;
        }
      }
    }

    if (t === 0 && b > 0) {
      const isN = has("diff-0-n-is-n") || (has("0-n-is-n-except-after-borrow") && !wasBorrowedFrom);
      const is0 = has("diff-0-n-is-0") || (has("0-n-is-0-except-after-borrow") && !wasBorrowedFrom);
      if (isN) {
        write(i, b, `Says 0 − ${b} is ${b}`);
        continue;
      }
      if (is0) {
        write(i, 0, `Says 0 − ${b} is 0`);
        continue;
      }
    }

    if (b === 0 && has("diff-n-0-is-0")) {
      write(i, 0, `Says ${t} − 0 is 0`);
      continue;
    }

    if (t === b && b > 0 && has("diff-n-n-is-n")) {
      write(i, b, `Says ${b} − ${b} is ${b}`);
      continue;
    }

    if (t >= b) {
      write(i, t - b, `${t} − ${b} = ${t - b}`);
      continue;
    }

    // From here the column needs a borrow.
    if (has("smaller-from-larger")) {
      write(i, b - t, `Flips the column: ${b} − ${t} = ${b - t}`);
      continue;
    }
    if (has("zero-instead-of-borrow")) {
      write(i, 0, `${t} is too small, so writes 0`);
      continue;
    }
    if (has("blank-instead-of-borrow")) {
      write(i, null, `${t} is too small, so leaves a gap`);
      continue;
    }
    if (has("diff-0-n-is-n-when-borrow-from-zero") && t === 0 && i < last && top[i + 1] === 0) {
      write(i, b, `Avoids the 0 next door and says 0 − ${b} is ${b}`);
      continue;
    }
    if (has("borrow-once-then-smaller-from-larger") && borrows > 0) {
      write(i, b - t, `Has borrowed once already, so flips: ${b} − ${t} = ${b - t}`);
      continue;
    }
    if (has("smaller-from-larger-when-borrowed-from") && wasBorrowedFrom && borrowedJustNow) {
      write(i, b - t, `Flips the column: ${b} − ${t} = ${b - t}`);
      continue;
    }
    if (has("smaller-from-larger-instead-of-borrow-from-zero") && i < last && top[i + 1] === 0) {
      write(i, b - t, `Avoids the 0 and flips: ${b} − ${t} = ${b - t}`);
      continue;
    }

    borrows++;
    previousBorrowed = true;
    const nextIsZero = i < last && top[i + 1] === 0;
    const nextBottom = bottom[i + 1] ?? null;
    let raised = has("borrow-into-one-is-ten") && t === 1 ? 10 : t + 10;
    let how: string;
    if (
      has("borrow-across-top-smaller-decrementing-to") &&
      i + 1 < last && nextBottom !== null && top[i + 1]! < nextBottom
    ) {
      // 183 - 95: the 8 becomes 18, the 13 loses one, and the 1 is borrowed from.
      how = `raises the next column too and ${decrement(i + 1)}`;
      top[i + 1]! += 10;
      raised--;
    } else {
      how = decrement(i);
    }
    if (has("decrement-all-on-multiple-zero") && t === 0 && nextIsZero) raised = 9;
    top[i] = raised;
    write(i, raised - b, `Makes the ${t} into ${raised}, ${how}: ${raised} − ${b} = ${raised - b}`);
  }

  if (cells.length === 0) write(0, null, "Writes nothing");
  if (has("dont-write-zero")) {
    for (let i = 0; i < cells.length; i++) if (cells[i] === 0) cells[i] = null;
  }
  return { cells: canonical(cells), steps };
}

export const NO_BUGS = NONE;
