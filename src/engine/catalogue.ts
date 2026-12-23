/** Plain-language names for each bug, and what to do about it. */
import { SOUTHBAY_COUNTS } from "./diagnose.ts";
import type { BugId } from "./subtract.ts";

export type Family = "flip" | "trade" | "across-zero" | "zero-facts" | "after-borrow" | "blanks" | "operation";

export const FAMILIES: Record<Family, { name: string; idea: string; teach: string; ask: string }> = {
  flip: {
    name: "Not trading when the top digit is too small",
    idea: "These pupils see each column as its own little sum, so a top digit that is too small gets turned over or skipped.",
    teach: "Build 52 − 37 with tens and ones blocks. Ask them to take 7 ones from 2 ones. When they get stuck, trade one ten for ten ones and write each trade down as it happens.",
    ask: "You have 2 ones and need to take away 7. What could you do with one of your tens?",
  },
  trade: {
    name: "Trading, but losing track of the ten",
    idea: "These pupils know they need ten more ones. The ten does not come off the right place, so the total changes.",
    teach: "Use blocks and count the total before and after a trade. It must stay the same. Have them cross out the digit in the next column before they touch the one they are working on.",
    ask: "You made the 2 into 12. Where did those ten ones come from, and what is left there?",
  },
  "across-zero": {
    name: "Getting stuck trading across a 0",
    idea: "These pupils can trade with the next column, until the next column is a 0.",
    teach: "Build 304 with blocks. There are no tens to trade, so trade a hundred for ten tens first, then one of those tens for ten ones. Read 304 as 30 tens and 4 ones, so one less ten leaves 29.",
    ask: "There are no loose tens in 304. How many tens are there altogether?",
  },
  "zero-facts": {
    name: "A shortcut for columns with a 0",
    idea: "These pupils have a private rule for 0, such as 0 − 7 = 7 or 7 − 0 = 0.",
    teach: "Act out both ways round: 7 counters take away none, then no counters take away 7. Ask which one leaves 7. Then go back to a written sum with a 0 on top.",
    ask: "Show me 0 take away 7 with counters. What happens?",
  },
  "after-borrow": {
    name: "Slipping in a column that was traded from",
    idea: "These pupils trade correctly, then misread the column they took the ten from.",
    teach: "Have them rewrite the new digit above the crossed-out one, then cover the old digit with a finger before they subtract that column.",
    ask: "What number is in this column now, after the trade?",
  },
  blanks: {
    name: "Unsure what to do with an empty space",
    idea: "These pupils go wrong where the bottom number has run out of digits.",
    teach: "Write the bottom number with leading zeros, 0 4 2 under 6 3 9, and talk about what taking away 0 hundreds means. Then drop the zeros again.",
    ask: "There is nothing written under the 6. How many hundreds are we taking away?",
  },
  operation: {
    name: "Doing a different operation",
    idea: "These pupils are adding.",
    teach: "Check the sign is noticed before anything else. Have them say the whole sum aloud and estimate whether the answer should be bigger or smaller.",
    ask: "Should the answer be bigger or smaller than the top number?",
  },
};

export const BUGS: Record<BugId, { family: Family; does: string }> = {
  "smaller-from-larger": { family: "flip", does: "Takes the smaller digit from the larger one, whichever is on top" },
  "smaller-from-larger-instead-of-borrow-from-zero": { family: "across-zero", does: "Flips the column when the next digit is a 0" },
  "smaller-from-larger-when-borrowed-from": { family: "flip", does: "Trades once, then flips the next column if it needs a trade too" },
  "borrow-once-then-smaller-from-larger": { family: "flip", does: "Trades only once in a sum, then flips the other columns" },
  "zero-instead-of-borrow": { family: "flip", does: "Writes 0 when the top digit is too small" },
  "blank-instead-of-borrow": { family: "flip", does: "Leaves a gap when the top digit is too small" },
  "borrow-no-decrement": { family: "trade", does: "Adds ten to the top digit but takes nothing from the next column" },
  "borrow-no-decrement-except-last": { family: "trade", does: "Takes the ten off only when trading with the last column" },
  "borrow-only-once": { family: "trade", does: "Takes the ten off for the first trade only" },
  "borrow-dont-decrement-top-smaller": { family: "trade", does: "Does not take from the next column if its top digit is already too small" },
  "borrow-dont-decrement-unless-bottom-smaller": { family: "trade", does: "Takes from the next column only if its top digit is the bigger one" },
  "forget-borrow-over-blanks": { family: "blanks", does: "Does not take from a column with nothing under it" },
  "always-borrow-left": { family: "trade", does: "Always takes from the leftmost column" },
  "borrow-only-from-top-smaller": { family: "trade", does: "Looks for a column that needs a trade itself, and takes from that" },
  "borrow-skip-equal": { family: "trade", does: "Skips past columns where both digits match when trading" },
  "borrow-across-top-smaller-decrementing-to": { family: "trade", does: "Takes the one from the wrong place when two trades meet" },
  "borrow-into-one-is-ten": { family: "trade", does: "Turns a 1 into 10 instead of 11" },
  "borrow-from-one-is-nine": { family: "trade", does: "Turns a 1 into 9 when trading from it" },
  "borrow-from-one-is-ten": { family: "trade", does: "Turns a 1 into 10 when trading from it" },
  "double-decrement-one": { family: "trade", does: "Treats a 1 as if it were a 0 when trading from it" },
  "stops-borrow-at-zero": { family: "across-zero", does: "Adds ten to the top digit, but when the next digit is a 0, takes nothing from anywhere" },
  "stops-borrow-at-multiple-zero": { family: "across-zero", does: "Gives up on taking the ten when there are several 0s" },
  "borrow-across-zero": { family: "across-zero", does: "Skips over a 0 and takes from the column beyond it, leaving the 0 as it was" },
  "borrow-across-zero-over-zero": { family: "across-zero", does: "Skips over a 0 that has a 0 under it when trading" },
  "borrow-across-zero-over-blank": { family: "across-zero", does: "Skips over a 0 that has nothing under it when trading" },
  "borrow-from-zero": { family: "across-zero", does: "Changes the 0 to 9 but takes nothing from the column beyond" },
  "borrow-from-zero-is-ten": { family: "across-zero", does: "Changes the 0 to 10 and takes nothing from the column beyond" },
  "borrow-from-zero-left-ok": { family: "across-zero", does: "Changes the 0 to 9 and forgets the column beyond, unless that column is empty below" },
  "borrow-from-all-zero": { family: "across-zero", does: "Changes every 0 to 9 but takes nothing from the column beyond" },
  "dont-decrement-zero": { family: "across-zero", does: "Changes the 0 to 10 and forgets to take one from it" },
  "dont-decrement-zero-over-blank": { family: "across-zero", does: "Will not trade across a 0 that has nothing under it" },
  "dont-decrement-zero-until-bottom-blank": { family: "across-zero", does: "Changes the 0 to 10, not 9, unless nothing is under it" },
  "decrement-all-on-multiple-zero": { family: "across-zero", does: "Turns the 0 being worked on into 9 instead of 10" },
  "decrement-leftmost-zero-only": { family: "across-zero", does: "Changes only the leftmost of several 0s to 9" },
  "decrement-multiple-zeros-by-number-to-left": { family: "across-zero", does: "Counts down 9, 8, 7 across a row of 0s, from the left" },
  "decrement-multiple-zeros-by-number-to-right": { family: "across-zero", does: "Counts down 9, 8, 7 across a row of 0s, from the right" },
  "diff-0-n-is-n": { family: "zero-facts", does: "Says 0 take away a number is that number" },
  "diff-0-n-is-0": { family: "zero-facts", does: "Says 0 take away a number is 0" },
  "diff-n-0-is-0": { family: "zero-facts", does: "Says a number take away 0 is 0" },
  "diff-n-n-is-n": { family: "zero-facts", does: "Says a number take away itself is that number" },
  "diff-0-n-is-n-when-borrow-from-zero": { family: "zero-facts", does: "Says 0 take away a number is that number, if the next digit is also 0" },
  "0-n-is-n-except-after-borrow": { family: "zero-facts", does: "Says 0 take away a number is that number, for a 0 that was there from the start" },
  "0-n-is-0-except-after-borrow": { family: "zero-facts", does: "Says 0 take away a number is 0, for a 0 that was there from the start" },
  "0-n-is-n-after-borrow": { family: "after-borrow", does: "When a 1 becomes 0, says 0 take away a number is that number" },
  "0-n-is-0-after-borrow": { family: "after-borrow", does: "When a 1 becomes 0, says 0 take away a number is 0" },
  "1-1-is-0-after-borrow": { family: "after-borrow", does: "Says 1 − 1 is 0 even after trading from that 1" },
  "1-1-is-1-after-borrow": { family: "after-borrow", does: "Writes 1 for 1 − 1 after trading from it" },
  "n-n-is-1-after-borrow": { family: "after-borrow", does: "Writes 1 for matching digits after trading from that column" },
  "x-n-is-0-after-borrow": { family: "after-borrow", does: "Writes 0 in any column that was traded from" },
  "x-n-is-n-after-borrow": { family: "after-borrow", does: "Copies the bottom digit in any column that was traded from" },
  "ignore-leftmost-one-over-blank": { family: "blanks", does: "Leaves out a leading 1 with nothing under it" },
  "quit-when-bottom-blank": { family: "blanks", does: "Stops when the bottom number runs out" },
  "stutter-subtract": { family: "blanks", does: "Keeps taking away the last bottom digit from the empty columns" },
  "simple-problem-stutter-subtract": { family: "blanks", does: "Takes a single bottom digit away from every column" },
  "sub-one-over-blank": { family: "blanks", does: "Takes away 1 from a column with nothing under it" },
  "dont-write-zero": { family: "blanks", does: "Leaves out 0s in the answer" },
  "add-instead-of-subtract": { family: "operation", does: "Adds instead of subtracting" },
};

/** A compound is filed under its most common bug, since that is where to start. */
export function familyOf(bugs: BugId[]): Family {
  const main = bugs.slice().sort((a, b) => (SOUTHBAY_COUNTS.get(b) ?? 0) - (SOUTHBAY_COUNTS.get(a) ?? 0))[0]!;
  return BUGS[main].family;
}
