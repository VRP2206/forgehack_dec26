import type { Diagnoser } from "../engine/diagnose.ts";
import { BUGS, FAMILIES, familyOf } from "../engine/catalogue.ts";
import { type BugId, type Problem, correctCells, key, solve } from "../engine/subtract.ts";
import { h, percent } from "./dom.ts";
import { describe, sum, working } from "./sums.ts";

/** The most telling example among the pupil's own answers: wrong, short, and explained by the rule. */
function example(d: Diagnoser, bugs: ReadonlySet<BugId>): Problem | undefined {
  return d.observations
    .map((o) => o.problem)
    .filter((p) => key(solve(p, bugs).cells) !== key(correctCells(p)))
    .sort((a, b) => a.top - b.top)[0];
}

export function ruleList(bugs: BugId[]) {
  return h("ul", { class: "rules" }, bugs.map((b) => h("li", null, BUGS[b].does, ".")));
}

/** What Regroup tells a teacher about one pupil. */
export function verdictPanel(d: Diagnoser): HTMLElement {
  const v = d.verdict();
  if (v.kind === "correct") {
    return h("section", { class: "verdict" },
      h("h3", null, "This pupil knows the method"),
      h("p", null, "Any wrong answers look like slips. They do not need the method taught again."));
  }
  if (v.kind === "none") {
    return h("section", { class: "verdict" },
      h("h3", null, "No rule fits these answers"),
      h("p", null, "The mistakes do not follow any of the rules Regroup knows. That can mean the pupil was guessing, changed method part way through, or has a rule of their own. Ask them to talk you through one sum."));
  }
  if (v.kind === "unsure") {
    const { problem } = d.nextQuestion();
    const { rules } = d.diagnosis(2);
    return h("section", { class: "verdict" },
      h("h3", null, "Not enough to go on yet"),
      h("p", null, "The best guess so far:"),
      ruleList(rules[0]!.bugs),
      h("p", null, `Ask the pupil ${describe(problem)}. It is the question most likely to settle it.`));
  }
  const bugs = new Set(v.bugs);
  const family = FAMILIES[familyOf(v.bugs)];
  const p = example(d, bugs);
  return h("section", { class: "verdict" },
    h("h3", null, v.bugs.length === 1 ? "This pupil is following a rule" : `This pupil is following ${v.bugs.length} rules at once`),
    ruleList(v.bugs),
    h("p", { class: "fit" }, `Explains ${v.reproduced} of ${v.wrong} wrong answers exactly. ${sentence(percent(v.probability))} likely, compared with the other rules Regroup knows.`),
    p && h("div", { class: "compare" },
      h("div", null, h("h4", null, "What the pupil does"), sum(p, solve(p, bugs).cells), working(solve(p, bugs, true))),
      h("div", null, h("h4", null, "The usual method"), sum(p, correctCells(p)), working(solve(p, undefined, true)))),
    h("div", { class: "teach" },
      h("h4", null, "What to try"),
      h("p", null, family.teach),
      h("p", { class: "ask" }, "Ask: ", h("q", null, family.ask))));
}

const sentence = (s: string) => s[0]!.toUpperCase() + s.slice(1);
