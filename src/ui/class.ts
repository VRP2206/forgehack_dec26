import { FAMILIES, type Family, familyOf } from "../engine/catalogue.ts";
import type { BugId } from "../engine/subtract.ts";
import { h } from "./dom.ts";
import { type PupilRecord, diagnoserFor, exampleClass, load, save } from "./store.ts";
import { verdictPanel } from "./verdict.ts";

export function classPage() {
  const root = h("div", { class: "class" });

  const draw = (records: PupilRecord[], isExample: boolean) => {
    const groups = new Map<Family | "correct" | "unsure" | "none", { record: PupilRecord; bugs: BugId[] }[]>();
    for (const record of records) {
      const v = diagnoserFor(record).verdict();
      const place = v.kind === "rule" ? familyOf(v.bugs) : v.kind;
      groups.set(place, [...(groups.get(place) ?? []), { record, bugs: v.kind === "rule" ? v.bugs : [] }]);
    }
    const detail = h("div", { class: "detail" });
    const chips = (members: { record: PupilRecord }[]) => h("div", { class: "chips" }, members.map(({ record }) =>
      h("button", { class: "chip", "aria-label": `Pupil ${record.pupil}`, onclick: () => {
        detail.replaceChildren(h("h2", null, `Pupil ${record.pupil}`), verdictPanel(diagnoserFor(record)));
        detail.scrollIntoView({ behavior: "smooth", block: "start" });
      } }, record.pupil)));

    const taught = [...groups].filter(([k]) => k in FAMILIES).sort((a, b) => b[1].length - a[1].length) as [Family, { record: PupilRecord; bugs: BugId[] }[]][];
    const rest: [string, "correct" | "unsure" | "none", string][] = [
      ["Knows the method", "correct", "Wrong answers here look like slips. No need to teach it again."],
      ["Needs another question", "unsure", "Select a pupil to see the question to ask."],
      ["No rule found", "none", "Ask these pupils to talk you through a sum."],
    ];

    root.replaceChildren(
      h("h1", null, "Regroup your class"),
      h("p", { class: "lead" }, records.length
        ? isExample ? "This is a made-up class of 26. Pupils are grouped by what they need next, not by how many they got right." : `${records.length} ${records.length === 1 ? "pupil" : "pupils"}, grouped by what they need next, not by how many they got right.`
        : "No pupils yet. Check a worksheet and add the pupil, or look at an example class."),
      h("div", { class: "actions" },
        !isExample && h("button", { class: "secondary", onclick: () => draw(exampleClass(), true) }, "Show an example class"),
        isExample && load().length > 0 && h("button", { class: "secondary", onclick: () => draw(load(), false) }, "Show my class"),
        records.length > 0 && h("button", { class: "secondary", onclick: () => window.print() }, "Print this page"),
        !isExample && records.length > 0 && clearButton()),
      ...taught.map(([family, members]) => {
        const f = FAMILIES[family];
        return h("section", { class: "group" },
          h("div", { class: "who" }, h("strong", null, members.length), h("span", null, members.length === 1 ? "pupil" : "pupils"), chips(members)),
          h("div", null, h("h2", null, f.name), h("p", null, f.idea), h("p", null, h("b", null, "Try: "), f.teach), h("p", { class: "ask" }, "Ask: ", h("q", null, f.ask))));
      }),
      ...rest.map(([name, kind, text]) => {
        const members = groups.get(kind);
        return members && h("section", { class: "group quiet-group" },
          h("div", { class: "who" }, h("strong", null, members.length), h("span", null, members.length === 1 ? "pupil" : "pupils"), chips(members)),
          h("div", null, h("h2", null, name), h("p", null, text)));
      }).filter((x) => x !== undefined),
      detail);
  };

  const clearButton = () => {
    const b = h("button", { class: "quiet" }, "Delete all pupils");
    let armed = false;
    b.addEventListener("click", () => {
      if (!armed) {
        armed = true;
        b.textContent = "Delete them all? This cannot be undone";
        return;
      }
      save([]);
      draw([], false);
    });
    return b;
  };

  const mine = load();
  draw(mine.length ? mine : exampleClass(), !mine.length);
  return root;
}
