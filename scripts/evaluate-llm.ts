/**
 * The same prediction task, given to language models running locally in Ollama.
 * Each model sees a pupil's questions and answers and must say what that pupil will
 * write for one more question. Writes data/results-llm-<model>.json.
 *
 * usage: node scripts/evaluate-llm.ts MODEL [simulated pupils] [max tokens]
 *
 * Replies are cut off at the token limit because small models sometimes loop for ever;
 * a reply with no final answer counts as wrong and is recorded as "said": null.
 */
import { writeFileSync } from "node:fs";
import { Diagnoser, certain } from "../src/engine/diagnose.ts";
import { type Problem, digits, key, solve, toText } from "../src/engine/subtract.ts";
import { SHEETS } from "../src/vision/layout.ts";
import { BURTON } from "./burton.ts";
import { answer, drawBugs, revealing, rng, testPool } from "./simulate.ts";

const model = process.argv[2]!;
const N = Number(process.argv[3] ?? 40);
const LIMIT = Number(process.argv[4] ?? 1500);

interface Case { source: string; seen: { p: Problem; wrote: string }[]; ask: Problem; truth: string }
const cases: Case[] = [];
for (const [label, items] of Object.entries(BURTON)) {
  items.forEach(([top, bottom, wrote], skip) => {
    if (wrote === null) return;
    cases.push({
      source: `real pupil, ${label}`,
      seen: items.filter((_, i) => i !== skip).map(([t, b, a]) => ({ p: { top: t, bottom: b }, wrote: String(a ?? t - b) })),
      ask: { top, bottom },
      truth: String(wrote),
    });
  });
}
const TEST = testPool(99);
for (let k = 0; k < N; k++) {
  const random = rng(424243 * (k + 1));
  const bugs = new Set(drawBugs(random));
  const seen = SHEETS[0]!.map((p) => ({ p, wrote: toText(answer(p, bugs, 0.1, random)) }));
  const ask = revealing(TEST, bugs, new Set(), 1, random)[0];
  if (ask) cases.push({ source: "simulated", seen, ask, truth: key(solve(ask, bugs).cells) });
}

const prompt = (c: Case) => `A pupil is learning column subtraction. Children's wrong answers are often not careless: the pupil follows a consistent but faulty procedure. Here is the pupil's work.

${c.seen.map(({ p, wrote }) => `${p.top} - ${p.bottom} = ${wrote}${String(p.top - p.bottom) === wrote ? "  (correct)" : `  (wrong, should be ${p.top - p.bottom})`}`).join("\n")}

Work out the faulty procedure, then predict exactly what this same pupil will write for:

${c.ask.top} - ${c.ask.bottom}

The pupil gets this one wrong too. Think it through column by column, then finish with one line in the form
ANSWER: <number>`;

const rows: object[] = [];
const score: Record<string, { n: number; llm: number; regroup: number }> = {};
for (const c of cases) {
  const started = Date.now();
  // Streamed, because Node gives up on a reply that sends nothing for five minutes.
  const response = await fetch(`http://${process.env.OLLAMA_HOST ?? "127.0.0.1:11434"}/api/chat`, {
    method: "POST",
    body: JSON.stringify({ model, stream: true, options: { temperature: 0, seed: 1, num_ctx: LIMIT + 1500, num_predict: LIMIT }, messages: [{ role: "user", content: prompt(c) }] }),
  });
  if (!response.ok) throw new Error(await response.text());
  let reply = "";
  let tokens = 0;
  for (const line of (await response.text()).trim().split("\n")) {
    const part = JSON.parse(line) as { message?: { content: string }; eval_count?: number; error?: string };
    if (part.error) throw new Error(part.error);
    reply += part.message?.content ?? "";
    tokens = part.eval_count ?? tokens;
  }
  const said = [...reply.matchAll(/ANSWER:\W*([\d,]+)/gi)].at(-1)?.[1]?.replaceAll(",", "").replace(/^0+(?=\d)/, "") ?? null;
  const d = new Diagnoser();
  for (const { p, wrote } of c.seen) d.observe(p, certain(wrote === "blank" ? [null] : digits(Number(wrote)), digits(p.top).length + 1));
  const ours = d.predict(c.ask).answers[0]!.key;
  const group = (score[c.source.startsWith("real") ? "real" : "simulated"] ??= { n: 0, llm: 0, regroup: 0 });
  group.n++;
  group.llm += +(said === c.truth);
  group.regroup += +(ours === c.truth);
  rows.push({ source: c.source, ask: `${c.ask.top}-${c.ask.bottom}`, truth: c.truth, said, ours, tokens, seconds: (Date.now() - started) / 1000 });
  console.log(`${c.source.padEnd(22)} ${c.ask.top}-${c.ask.bottom} truth ${c.truth} ${model} ${said} regroup ${ours}  ${((Date.now() - started) / 1000).toFixed(1)}s`);
  writeFileSync(new URL(`../data/results-llm-${model.replace(/[^\w.]/g, "-")}.json`, import.meta.url), `${JSON.stringify({ model, tokenLimit: LIMIT, score, rows }, null, 1)}\n`);
}
console.log(score);
