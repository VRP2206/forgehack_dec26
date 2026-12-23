import { Diagnoser, type Reading, certain } from "../engine/diagnose.ts";
import type { Cells } from "../engine/subtract.ts";
import { BOX, BOXES, MARKERS, SHEETS, SHEET_NAMES, box, sheetSVG } from "../vision/layout.ts";
import { SheetNotFound, findSheet, homography, project, toGray } from "../vision/photo.ts";
import type { Reader } from "../vision/reader.ts";
import { h } from "./dom.ts";
import { put } from "./store.ts";
import { describe } from "./sums.ts";
import { verdictPanel } from "./verdict.ts";

const SAMPLES = [["one.jpg", "Sample 1"], ["two.jpg", "Sample 2"], ["three.jpg", "Sample 3"]] as const;
const MAX_SIDE = 1600;

function printSheet(sheet: number): void {
  const holder = h("div", { class: "print-only" });
  holder.innerHTML = sheetSVG(sheet);
  document.body.append(holder);
  document.body.classList.add("printing");
  window.print();
  document.body.classList.remove("printing");
  holder.remove();
}

export function checkPage(reader: Reader) {
  const result = h("div", { class: "result" });
  const status = h("p", { class: "note", role: "status" });

  const read = async (source: Blob) => {
    status.textContent = "Reading the sheet…";
    result.replaceChildren();
    try {
      const bitmap = await createImageBitmap(source);
      const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
      const canvas = h("canvas", { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale), class: "photo", role: "img", "aria-label": "The photo, with each answer box outlined" });
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      await new Promise((r) => setTimeout(r, 20));
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const found = findSheet(toGray(image.data, image.width, image.height));
      status.textContent = "";
      show(canvas, found.sheet, found.corners, found.boxes.map((row) => row.map((ink) => reader.readBox(ink))));
    } catch (error) {
      status.textContent = error instanceof SheetNotFound ? error.message : "That file could not be opened as a photo. Try a JPG or PNG.";
    }
  };

  const show = (canvas: HTMLCanvasElement, sheet: number, corners: [number, number][], readings: Reading[]) => {
    const H = homography(MARKERS, corners);
    const ctx = canvas.getContext("2d")!;
    ctx.lineWidth = 2;
    readings.forEach((r, i) => r.forEach((belief, c) => {
      const b = box(i, c);
      const doubtful = Math.max(...Array.from(belief)) < 0.8;
      ctx.strokeStyle = doubtful ? "#c2410c" : "#1b7f4b";
      ctx.beginPath();
      [[0, 0], [BOX.width, 0], [BOX.width, BOX.height], [0, BOX.height]].forEach(([x, y], k) => {
        const q = project(H, b.x + x!, b.y + y!);
        if (k) ctx.lineTo(...q);
        else ctx.moveTo(...q);
      });
      ctx.closePath();
      ctx.stroke();
    }));

    const panel = h("div");
    const top = (b: ArrayLike<number>) => {
      let k = 0;
      for (let d = 1; d < 11; d++) if (b[d]! > b[k]!) k = d;
      return k === 10 ? null : k;
    };
    const update = () => {
      const d = new Diagnoser();
      SHEETS[sheet]!.forEach((p, i) => d.observe(p, readings[i]!));
      panel.replaceChildren(verdictPanel(d));
    };
    const rows = SHEETS[sheet]!.map((p, i) => {
      const right = h("span", { class: "tick" });
      const mark = () => {
        const cells = readings[i]!.map(top);
        while (cells.length > 1 && (cells.at(-1) === null || cells.at(-1) === 0)) cells.pop();
        const ok = cells.slice().reverse().join("") === String(p.top - p.bottom) && !cells.includes(null);
        right.textContent = ok ? "✓" : "•";
        right.className = ok ? "tick right" : "tick wrong";
        right.setAttribute("aria-label", ok ? "correct" : "wrong");
      };
      const inputs = Array.from({ length: BOXES }, (_, k) => BOXES - 1 - k).map((c) => {
        const belief = readings[i]![c]!;
        const input = h("input", { inputmode: "numeric", maxlength: 1, "aria-label": `Question ${i + 1}, ${["ones", "tens", "hundreds", "thousands"][c]}` });
        const digit = top(belief);
        input.value = digit === null ? "" : String(digit);
        if (Math.max(...Array.from(belief)) < 0.8) input.classList.add("doubt");
        input.addEventListener("input", () => {
          const v = /^\d$/.test(input.value) ? Number(input.value) : null;
          if (v === null) input.value = "";
          readings[i]![c] = certain([v], 1)[0]!;
          input.classList.remove("doubt");
          mark();
          update();
        });
        return input;
      });
      mark();
      return h("tr", null, h("th", { scope: "row" }, describe(p)), h("td", null, inputs), h("td", null, right));
    });
    const doubts = readings.flat().filter((b) => Math.max(...Array.from(b)) < 0.8).length;

    const pupil = h("input", { id: "pupil", inputmode: "numeric", maxlength: 4, size: 4 });
    const saved = h("span", { class: "note", role: "status" });
    const add = () => {
      const number = pupil.value.trim();
      if (!number) {
        saved.textContent = "Enter the pupil’s number first.";
        pupil.focus();
        return;
      }
      const answers: Cells[] = readings.map((r) => r.map(top));
      put({ pupil: number, sheet, answers });
      saved.textContent = `Pupil ${number} added to your class.`;
    };
    update();
    result.replaceChildren(
      h("div", { class: "checked" },
        h("figure", null, canvas, h("figcaption", null, `Sheet ${SHEET_NAMES[sheet]}. `, doubts ? `${doubts} ${doubts === 1 ? "box is" : "boxes are"} hard to read, outlined in orange.` : "Every box was read clearly.")),
        h("div", null,
          h("h3", null, "What was read"),
          h("p", { class: "hint" }, "Change any digit that is wrong. The result updates as you type."),
          h("table", { class: "answers" }, h("tbody", null, rows)))),
      panel,
      h("div", { class: "actions" }, h("label", { for: "pupil" }, "Pupil number"), pupil, h("button", { class: "primary", onclick: add }, "Add to class"), saved));
  };

  const file = h("input", { type: "file", accept: "image/*", id: "photo", class: "visually-hidden" });
  file.addEventListener("change", () => {
    if (file.files?.[0]) void read(file.files[0]);
    file.value = "";
  });

  return h("div", { class: "check" },
    h("h1", null, "Check a worksheet"),
    h("div", { class: "steps" },
      h("section", null,
        h("h2", null, "Print a sheet"),
        h("p", null, "Twelve questions, chosen so that different rules give different answers. Use different sheets for pupils who sit together."),
        h("div", { class: "actions" }, SHEETS.map((_, i) => h("button", { class: "secondary", onclick: () => printSheet(i) }, `Print sheet ${SHEET_NAMES[i]}`)))),
      h("section", null,
        h("h2", null, "Photograph the answers"),
        h("p", null, "Get all four black corner squares in the picture. The photo stays on this device."),
        h("div", { class: "actions" }, file, h("label", { for: "photo", class: "button primary", tabindex: 0, onkeydown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); file.click(); } } }, "Choose a photo")),
        h("p", null, "No sheet to hand? Use a sample: "),
        h("div", { class: "actions" }, SAMPLES.map(([name, label]) => h("button", { class: "secondary", onclick: () => void fetch(`${import.meta.env.BASE_URL}samples/${name}`).then((r) => r.blob()).then(read) }, label))),
        h("p", { class: "hint" }, "Samples are computer-made photos. The handwriting on them is real, from high-school students in a NIST collection."))),
    status, result);
}
