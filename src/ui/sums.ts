import { type Cells, type Problem, type Run, correctCells, digits, key } from "../engine/subtract.ts";
import { type Reading, certain } from "../engine/diagnose.ts";
import { type Reader, inkFromStrokes } from "../vision/reader.ts";
import { h } from "./dom.ts";

const sign = "−";

function row(values: (number | null | undefined)[], width: number, cls: string, lead?: string) {
  return h(
    "div",
    { class: `row ${cls}` },
    h("span", { class: "sq" }, lead),
    Array.from({ length: width }, (_, i) => h("span", { class: "sq" }, values[width - 1 - i] ?? "")),
  );
}

export function describe(p: Problem): string {
  return `${p.top} ${sign} ${p.bottom}`;
}

/** A sum laid out one digit per square, with an optional handwritten answer. */
export function sum(p: Problem, answer?: Cells | null, options: { mark?: boolean; width?: number } = {}) {
  const width = Math.max(options.width ?? 0, digits(p.top).length, answer?.length ?? 0);
  const el = h("div", { class: "sum" }, row(digits(p.top), width, "top"), row(digits(p.bottom), width, "bottom", sign));
  if (answer !== undefined) {
    const right = answer ? key(answer) === key(correctCells(p)) : false;
    const line = row(answer ?? [], width, "answer");
    if (options.mark && answer) line.append(h("span", { class: right ? "mark right" : "mark wrong" }, right ? "✓" : "•"));
    el.append(line);
    const text = answer?.length ? answer.map((c) => c ?? "gap").reverse().join("") : "hidden";
    el.setAttribute("aria-label", `${describe(p)}, answer ${text}${options.mark && answer ? (right ? ", correct" : ", wrong") : ""}`);
  } else el.setAttribute("aria-label", describe(p));
  el.setAttribute("role", "img");
  return el;
}

/** Column-by-column account of one run of the procedure. */
export function working(run: Run) {
  const names = ["Ones", "Tens", "Hundreds", "Thousands", "Ten thousands"];
  return h("ol", { class: "working" }, run.steps.map((s) => h("li", null, h("b", null, names[s.column] ?? "Next"), " ", s.note)));
}

export interface AnswerBoxes {
  el: HTMLElement;
  reading(): Reading;
  cells(): Cells;
  empty(): boolean;
  focus(): void;
}

type Point = { x: number; y: number };

/** Answer boxes you can write in with a pen, finger or mouse, or fill from the keyboard. */
export function answerBoxes(p: Problem, reader: Reader, onSubmit: () => void): AnswerBoxes {
  const width = digits(p.top).length;
  const beliefs: (Float64Array | null)[] = new Array(width).fill(null);
  const boxes: HTMLElement[] = [];
  const typed = (d: number | null) => certain([d], 1)[0] as Float64Array;
  const best = (b: Float64Array | null) => {
    if (!b) return null;
    const d = b.indexOf(Math.max(...b));
    return d === 10 ? null : d;
  };

  const make = (column: number) => {
    const canvas = h("canvas", { width: 132, height: 156, "aria-hidden": "true" });
    const read = h("output", { class: "read" });
    const place = ["ones", "tens", "hundreds", "thousands", "ten thousands"][column];
    const el = h("div", { class: "box", tabindex: 0, role: "textbox", "aria-label": `Answer digit, ${place}` }, canvas, read);
    const ctx = canvas.getContext("2d")!;
    let strokes: Point[][] = [];
    let timer = 0;

    const show = (mode: "drawn" | "typed" | "none") => {
      const d = best(beliefs[column]!);
      el.dataset.mode = mode;
      read.textContent = mode === "none" || d === null ? "" : String(d);
      el.setAttribute("aria-label", `Answer digit, ${place}${d === null ? "" : `, ${d}`}`);
    };
    const clear = () => {
      strokes = [];
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      beliefs[column] = null;
      show("none");
    };
    const recognise = () => {
      if (!strokes.length) return;
      beliefs[column] = reader.readBox(inkFromStrokes(strokes));
      show("drawn");
    };
    const at = (e: PointerEvent): Point => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    };
    canvas.addEventListener("pointerdown", (e) => {
      if (el.dataset.mode === "typed") clear();
      clearTimeout(timer);
      canvas.setPointerCapture(e.pointerId);
      strokes.push([at(e)]);
      el.focus({ preventScroll: true });
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!canvas.hasPointerCapture(e.pointerId) || !strokes.length) return;
      const stroke = strokes.at(-1)!;
      const a = stroke.at(-1)!;
      const b = at(e);
      stroke.push(b);
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.strokeStyle = getComputedStyle(el).color;
      ctx.beginPath();
      ctx.moveTo(a.x * canvas.width, a.y * canvas.height);
      ctx.lineTo(b.x * canvas.width, b.y * canvas.height);
      ctx.stroke();
    });
    const end = () => {
      clearTimeout(timer);
      timer = window.setTimeout(recognise, 350);
    };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    el.addEventListener("keydown", (e) => {
      if (/^\d$/.test(e.key)) {
        clear();
        beliefs[column] = typed(Number(e.key));
        show("typed");
        boxes[column + 1]?.focus();
      } else if (e.key === "Backspace" || e.key === "Delete") {
        if (beliefs[column] || strokes.length) clear();
        else boxes[column - 1]?.focus();
      } else if (e.key === "ArrowLeft") boxes[column + 1]?.focus();
      else if (e.key === "ArrowRight") boxes[column - 1]?.focus();
      else if (e.key === "Enter") onSubmit();
      else return;
      e.preventDefault();
    });
    flush.push(() => {
      clearTimeout(timer);
      if (strokes.length && !beliefs[column]) recognise();
    });
    return el;
  };
  const flush: (() => void)[] = [];
  for (let c = 0; c < width; c++) boxes.push(make(c));

  const settle = () => flush.forEach((f) => f());
  const el = h(
    "div",
    { class: "sum writable" },
    row(digits(p.top), width, "top"),
    row(digits(p.bottom), width, "bottom", sign),
    h("div", { class: "row answer" }, h("span", { class: "sq" }), boxes.slice().reverse()),
  );
  return {
    el,
    reading: () => (settle(), beliefs.map((b) => b ?? typed(null))),
    cells: () => (settle(), beliefs.map(best)),
    empty: () => (settle(), beliefs.every((b) => best(b) === null)),
    focus: () => boxes[0]!.focus({ preventScroll: true }),
  };
}
