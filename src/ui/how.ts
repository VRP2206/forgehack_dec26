import engine from "../../data/results-engine.json";
import photos from "../../data/results-photos.json";
import hard from "../../data/results-photos-hard.json";
import strokes from "../../data/results-strokes.json";
import metrics from "../../public/model/reader-metrics.json";
import { h } from "./dom.ts";

const pc = (v: number, places = 0) => `${(100 * v).toFixed(places)}%`;
const condition = (kind: string, strategy: string, questions: number, slipRate = 0.1) =>
  engine.conditions.find((c) => c.kind === kind && c.strategy === strategy && c.questions === questions && c.slipRate === slipRate)!;

const right = engine.realPupils.reduce((s, p) => s + p.right, 0);
const total = engine.realPupils.reduce((s, p) => s + p.wrongAnswers, 0);

const link = (href: string, text: string) => h("a", { href }, text);

export function howPage() {
  const four = (s: string) => condition("novel", s, 4).exact;
  const row = (label: string, value: string, note: string) => h("tr", null, h("th", { scope: "row" }, label), h("td", { class: "n" }, value), h("td", null, note));
  return h("div", { class: "how" },
    h("h1", null, "How it works"),
    h("p", { class: "lead" }, "Two steps. A small neural network reads the handwriting. Then the diagnosis asks, of every faulty rule it knows, how likely this pupil’s answers would be if they were following it."),

    h("section", null,
      h("h2", null, "Reading"),
      h("p", null, `The reader has ${metrics.parameters.toLocaleString("en")} parameters and is a 125 KB download. It runs in your browser. It gives odds for each digit, not just a best guess, and the diagnosis uses those odds.`)),
    h("section", null,
      h("h2", null, "Diagnosing"),
      h("p", null, `Each of ${engine.bugs} documented mistakes is a change to a working subtraction program. Singly and combined, they make ${engine.hypotheses.toLocaleString("en")} different faulty programs. Regroup runs them all and weighs each against the answers, starting from how often each was found in ${(1147).toLocaleString("en")} real pupils’ tests and allowing for slips.`),
      h("p", null, "If two rules are still level, it picks the question on which they disagree most. If nothing fits, it says so.")),

    h("section", null,
      h("h2", null, "What we measured"),
      h("div", { class: "scroll" }, h("table", null, h("tbody", null,
        row("Two real pupils", `${right} of ${total}`, "Wrong answers predicted exactly, each from the pupil’s other answers. Printed in Burton (1981)."),
        row("Simulated pupils, unfamiliar mixes of mistakes", pc(condition("novel", "sheet", 12).exact), "Next wrong answer predicted exactly after one 12-question sheet, with one answer in ten a slip."),
        row("Simulated pupils who are inconsistent", pc(condition("inconsistent", "sheet", 12).exact), "Same test, but one answer in four follows some other rule."),
        row("Four questions chosen by Regroup", pc(four("chosen")), `Same test. Four random questions from the same pool: ${pc(four("random"))}.`),
        row("Reading high-schoolers’ digits", pc(metrics.high_school_test.accuracy, 1), `${metrics.high_school_test.digits.toLocaleString("en")} digits by ${metrics.high_school_test.writers} students. None of them were in training.`),
        row("Reading digits drawn on a tablet", pc(strokes.accuracy, 1), `${strokes.digits.toLocaleString("en")} digits by ${strokes.writers} people who were not in training.`),
        row("Reading boxes from a photo", pc(photos.boxesReadCorrectly, 1), `${photos.photos} computer-made photos. With faint pencil and blur: ${pc(hard.boxesReadCorrectly, 1)}.`))))),

    h("section", null,
      h("h2", null, "What we do not know"),
      h("ul", null,
        h("li", null, "No teacher or child has used this yet. The handwriting tests used teenagers and adults. Young children’s writing will be harder to read."),
        h("li", null, `Regroup can express the rules of ${pc(engine.coverageOfRealBuggyPupils)} of the pupils who were given a diagnosis in the original study. In that study, 37% of all pupils could not be diagnosed at all.`),
        h("li", null, `When a pupil’s rule is missing from the library, Regroup still names a wrong one ${pc(engine.unknownRules.namesARuleAnyway)} of the time.`),
        h("li", null, "It is not settled that teaching aimed at a specific mistake beats teaching the method again. Sleeman and colleagues (1989) found no clear difference in algebra. The safest use is telling apart pupils who slipped, pupils with a rule, and pupils you should talk to."),
        h("li", null, "The teaching suggestions are ours, based on common place-value practice with blocks. Your judgement comes first."))),

    h("section", null,
      h("h2", null, "Where it comes from"),
      h("ul", null,
        h("li", null, "Brown and Burton (1978) showed that children’s arithmetic errors are often consistent faulty procedures."),
        h("li", null, link("https://files.eric.ed.gov/fulltext/ED238727.pdf", "VanLehn (1983)"), " printed the mistakes, worked examples and counts from 1,147 pupils that Regroup is built on."),
        h("li", null, "Burton (1981), “Diagnosing Bugs in a Simple Procedural Skill”, printed the two real pupils’ answers."),
        h("li", null, link("https://files.eric.ed.gov/fulltext/EJ725675.pdf", "Riccomini (2005)"), " asked 90 teachers to find the pattern in a pupil’s subtraction. Fewer than half caught every instance."),
        h("li", null, link("https://arxiv.org/abs/2603.00925", "Lucy and colleagues (2026)"), " tested 11 AI models on real pupils’ handwritten maths. All did worse on work that contained mistakes."),
        h("li", null, "Handwriting: ", link("https://github.com/facebookresearch/qmnist", "QMNIST"), " (NIST) and ", link("https://archive.ics.uci.edu/dataset/81/pen+based+recognition+of+handwritten+digits", "UCI pen digits"), "."))));
}
