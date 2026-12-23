/** Class records live in this browser only. No names and no photos are kept. */
import type { BugId, Cells } from "../engine/subtract.ts";
import { answer, drawBugs, rng } from "../engine/simulate.ts";
import { SHEETS } from "../vision/layout.ts";
import { Diagnoser, certain } from "../engine/diagnose.ts";

export interface PupilRecord { pupil: string; sheet: number; answers: Cells[] }
const KEY = "regroup-class";

export function load(): PupilRecord[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((r) => typeof r?.pupil === "string" && SHEETS[r.sheet] && Array.isArray(r.answers)) : [];
  } catch {
    return [];
  }
}
export function save(records: PupilRecord[]): void {
  localStorage.setItem(KEY, JSON.stringify(records));
}
export function put(record: PupilRecord): void {
  save([...load().filter((r) => r.pupil !== record.pupil), record]);
}

export function diagnoserFor(record: PupilRecord): Diagnoser {
  const d = new Diagnoser();
  SHEETS[record.sheet]!.forEach((p, i) => d.observe(p, certain(record.answers[i] ?? [null], 4)));
  return d;
}

/** A made-up class. Rules are drawn from the published frequencies; one in three pupils only slips. */
export function exampleClass(): PupilRecord[] {
  const random = rng(1954);
  return Array.from({ length: 26 }, (_, k) => {
    const bugs: BugId[] = random() < 0.35 ? [] : drawBugs(random);
    const sheet = k % SHEETS.length;
    return { pupil: String(k + 1), sheet, answers: SHEETS[sheet]!.map((p) => answer(p, new Set(bugs), 0.08, random)) };
  });
}
