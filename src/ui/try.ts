import { BURTON } from "../engine/burton.ts";
import { type Diagnoser as D, Diagnoser, POOL, certain, defaultLibrary } from "../engine/diagnose.ts";
import { BUGS } from "../engine/catalogue.ts";
import { type BugId, type Cells, type Problem, correctCells, digits, key, toText } from "../engine/subtract.ts";
import type { Reader } from "../vision/reader.ts";
import { h } from "./dom.ts";
import { type AnswerBoxes, answerBoxes, describe, sum } from "./sums.ts";
import { verdictPanel } from "./verdict.ts";

/** A sealed envelope that shows what was written before the answer was known. */
function envelope(answer: string, who: "They" | "You") {
  const card = h("div", { class: "card" }, h("span", null, `${who} will write`), h("strong", null, answer));
  const el = h("div", { class: "envelope", "aria-live": "polite" }, h("div", { class: "back" }), card, h("div", { class: "front" }), h("div", { class: "flap" }));
  card.setAttribute("aria-hidden", "true");
  return { el, open: () => { el.classList.add("open"); card.removeAttribute("aria-hidden"); } };
}

function hero(goTry: () => void) {
  const items = BURTON["Figure 3"]!;
  const hidden = items.findIndex(([t, b]) => t === 700 && b === 5);
  const shown = [1, 5, 6, 8, 13, 0].map((i) => items[i]!);
  const d = new Diagnoser();
  items.forEach(([top, bottom, a], i) => {
    if (i !== hidden) d.observe({ top, bottom }, certain(digits(a ?? top - bottom), digits(top).length + 1));
  });
  const [top, bottom, wrote] = items[hidden]!;
  const p = { top, bottom };
  const guess = toText(d.predict(p).answers[0]!.cells);
  const sealed = envelope(guess, "They");
  const answerSlot = h("div", { class: "slot" }, sum(p, null));
  const after = h("p", { class: "after", "aria-live": "polite" });
  const button = h("button", { class: "primary", onclick: () => {
    sealed.open();
    answerSlot.replaceChildren(sum(p, digits(wrote!), { mark: true }));
    after.append(`The pupil wrote ${wrote}. The right answer is ${top - bottom}. Hide each of the wrong answers from the two pupils in that paper in turn, and Regroup gets 15 of 17 exactly right.`);
    button.replaceWith(h("button", { class: "primary", onclick: goTry }, "Now you be the pupil"));
  } }, "Open the envelope");

  return h("section", { class: "hero" },
    h("div", { class: "intro" },
      h("h1", null, "Wrong answers follow rules. Find the rule and you can predict the next one."),
      h("p", { class: "lead" }, "These are a real pupil’s sums, printed in a research paper in 1981. A dot marks each wrong answer. They look careless. Nearly all of them follow the same two rules."),
      h("p", null, `Regroup has seen the pupil’s other answers, but not ${describe(p)}. Its prediction is in the envelope.`),
      h("div", { class: "reveal" }, sealed.el, answerSlot),
      button, after),
    h("div", { class: "page" }, shown.map(([t, b, a]) => sum({ top: t, bottom: b }, digits(a ?? t - b), { mark: true, width: 4 }))));
}

const DISGUISES: { name: string; bugs: BugId[]; how: string }[] = [
  { name: "Flip it", bugs: ["smaller-from-larger"], how: "In every column, take the smaller digit from the bigger one. Never trade." },
  { name: "Free tens", bugs: ["borrow-no-decrement"], how: "If the top digit is too small, add ten to it. Take nothing from the next column." },
  { name: "Zero means copy", bugs: ["diff-0-n-is-n"], how: "When the top digit is 0, copy the bottom digit. Do everything else properly." },
  { name: "Jump the zero", bugs: ["borrow-across-zero"], how: "When you need to take from a 0, leave it alone and take from the column after it." },
];

/** Three digits at most: enough to tell rules apart, and quick to answer. */
const SHORT = POOL.filter((p) => p.top < 1000);

function game(reader: Reader) {
  const root = h("section", { class: "game", id: "be-the-pupil" });

  const start = (disguise: (typeof DISGUISES)[number] | null) => {
    const d = new Diagnoser();
    const asked: { p: Problem; cells: Cells }[] = [];
    const total = defaultLibrary().hypotheses.length;

    const history = () => asked.length > 0 && h("div", { class: "page small" }, asked.map((a) => sum(a.p, a.cells, { mark: true })));

    const suspects = (dd: D) => {
      const { rules, correct, unsystematic } = dd.diagnosis(3);
      const left = dd.surviving();
      const rows: [string, number][] = [
        ...rules.map((r): [string, number] => [r.bugs.map((b) => BUGS[b].does).join(", and "), r.probability]),
        ["Knows the method", correct],
        ["No fixed rule", unsystematic],
      ];
      return h("div", { class: "suspects" },
        h("h3", null, dd.verdict().kind === "none" ? `None of ${total} rules fits` : asked.length ? `${left} of ${total} rules still in play` : `${total} rules to choose from`),
        asked.length > 0 && h("ul", null, rows.filter(([, p]) => p > 0.02).sort((a, b) => b[1] - a[1]).map(([name, p]) =>
          h("li", null, h("span", null, name), h("meter", { min: 0, max: 1, value: p, "aria-label": `${Math.round(p * 100)} percent` })))));
    };

    const ask = () => {
      const { problem } = d.nextQuestion(SHORT);
      question(problem, null);
    };

    const question = (problem: Problem, sealed: ReturnType<typeof envelope> | null) => {
      const note = h("p", { class: "note", role: "status" });
      const submit = () => {
        if (boxes.empty()) {
          note.textContent = "Write at least one digit first.";
          return;
        }
        const cells = trim(boxes.cells());
        const prediction = sealed ? key(d.predict(problem).answers[0]!.cells) : "";
        d.observe(problem, boxes.reading());
        asked.push({ p: problem, cells });
        if (sealed) {
          sealed.open();
          finish(problem, cells, prediction === key(cells), sealed.el);
        } else if (asked.length >= 3 && d.verdict().kind === "rule") seal();
        else if (asked.length >= 9) finish(problem, cells, false, null);
        else ask();
      };
      const boxes: AnswerBoxes = answerBoxes(problem, reader, submit);
      root.replaceChildren(
        h("div", { class: "desk" },
          h("div", { class: "asking" },
            h("h2", null, sealed ? "One more. The envelope is already sealed." : `Question ${asked.length + 1}`),
            disguise ? h("p", { class: "secret" }, h("b", null, `${disguise.name}. `), disguise.how) : h("p", { class: "secret" }, "Stick to your own wrong rule."),
            h("div", { class: "reveal" }, boxes.el, sealed?.el),
            h("p", { class: "hint" }, "Write in the boxes with a finger, pen or mouse, or type. Start on the right. The small digit is what Regroup read; type over it if it is wrong."),
            note,
            h("div", { class: "actions" },
              h("button", { class: "primary", onclick: submit }, sealed ? "Hand it in and open the envelope" : "Hand it in"),
              h("button", { class: "quiet", onclick: choose }, "Start again"))),
          h("div", { class: "side" }, suspects(d), history())));
      if (matchMedia("(pointer: fine)").matches) boxes.focus();
    };

    const seal = () => {
      // Pick a question the rule gets wrong, on which the surviving rules agree.
      const options = [[503, 167], [402, 156], [710, 438], [604, 278], [820, 365], [306, 189], [905, 647], [530, 274]].map(([top, bottom]) => ({ top: top!, bottom: bottom! }));
      const pick = options
        .filter((p) => !asked.some((a) => a.p.top === p.top && a.p.bottom === p.bottom))
        .map((p) => ({ p, best: d.predict(p).answers[0]! }))
        .filter(({ p, best }) => best.key !== key(correctCells(p)))
        .sort((a, b) => b.best.probability - a.best.probability)[0];
      if (!pick) return finish(asked.at(-1)!.p, asked.at(-1)!.cells, false, null);
      question(pick.p, envelope(toText(pick.best.cells), "You"));
    };

    const finish = (p: Problem, cells: Cells, hit: boolean, env: HTMLElement | null) => {
      root.replaceChildren(
        h("div", { class: "desk" },
          h("div", { class: "asking" },
            h("h2", null, !env ? "Regroup could not pin you down" : hit ? "It knew what you would write" : "You surprised it"),
            env && h("div", { class: "reveal" }, sum(p, cells, { mark: true }), env),
            env && !hit && h("p", null, `You wrote ${toText(cells)}. Going by your earlier answers it expected something else. Real pupils slip too, which is why Regroup never decides from one answer.`),
            verdictPanel(d),
            h("div", { class: "actions" }, h("button", { class: "primary", onclick: choose }, "Try another rule"))),
          h("div", { class: "side" }, suspects(d), history())));
      root.scrollIntoView({ block: "start" });
    };
    ask();
  };

  const choose = () => {
    root.replaceChildren(
      h("h2", null, "Be the pupil"),
      h("p", { class: "lead" }, "Pick a wrong way to subtract and stick to it. Regroup will not be told which one you picked."),
      h("div", { class: "disguises" },
        DISGUISES.map((g) => h("button", { class: "disguise", onclick: () => start(g) }, h("strong", null, g.name), h("span", null, g.how))),
        h("button", { class: "disguise own", onclick: () => start(null) }, h("strong", null, "Invent your own"), h("span", null, "Any wrong rule you can follow every time. Regroup may not know it, and should say so."))));
  };
  choose();
  return root;
}

function trim(cells: Cells): Cells {
  const out = cells.slice();
  while (out.length > 1 && out.at(-1) === null) out.pop();
  return out;
}

export function tryPage(reader: Reader) {
  const g = game(reader);
  return h("div", null, hero(() => g.scrollIntoView({ block: "start", behavior: "smooth" })), g);
}
