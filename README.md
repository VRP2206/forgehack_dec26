# Regroup

**Wrong answers follow rules. Regroup finds the rule behind a pupil's wrong subtraction answers, and proves it by predicting the next one.**

ForgeHacks December 2026, AI + Education track.

**Live: https://regroup-alpha.vercel.app**

![A real pupil's sums from 1981. The envelope opens to show the predicted wrong answer, 605, which is what the pupil wrote.](docs/envelope.jpg)

## The problem

A pupil writes `80 − 24 = 64`, `800 − 168 = 542` and `411 − 215 = 106`. That looks careless. It is mostly two consistent mistakes, repeated. More practice will not fix it, because the pupil is practising the mistake.

Spotting this is hard. When 90 elementary teachers were given a pupil's subtraction work, fewer than half identified every instance of the pattern ([Riccomini, 2005](https://files.eric.ed.gov/fulltext/EJ725675.pdf)). General AI models struggle too: 11 vision-language models all did worse on real pupils' handwritten maths when it contained mistakes ([Lucy et al., 2026](https://arxiv.org/abs/2603.00925)).

## What it does

- **Try it.** Pick a wrong way to subtract and stick to it. After a few questions Regroup seals its prediction in an envelope, you answer, and it opens.
- **Check a worksheet.** Print a sheet, let a pupil fill it in, photograph it. Regroup reads the handwriting, names the rule, shows it column by column beside the usual method, and suggests what to try. Any misread digit can be corrected.
- **Your class.** Pupils are grouped by what they need next, not by score. Pupils who only slipped are kept apart from pupils who need teaching.

It runs entirely in the browser. There is no account, no server and no API key, and photos never leave the device.

![A photographed worksheet with every answer box outlined and read](docs/worksheet.jpg)

## How it works

```
photo ─► find corner squares ─► flatten page ─► cut out boxes ─► digit network ─► odds for every digit
                                                                                        │
      next best question ◄── information gain ◄── Bayesian diagnosis over 1,161 rules ◄─┘
                                                        │
                                       verdict: a rule / only slips / ask one more / no rule fits
```

**Reading.** A 62,786-parameter convolutional network we trained ourselves (125 KB). Inference is about 60 lines of TypeScript, so there is no ML runtime to download. Its output is calibrated odds, which go straight into the diagnosis.

**Diagnosing.** `src/engine/subtract.ts` is a subtraction procedure with 56 documented mistakes that can be switched on, alone or together. That gives 1,161 distinct faulty programs. Each is weighed against the answers with Bayes' rule, starting from how often it was found in 1,147 real pupils' tests (VanLehn, 1983), and allowing for slips. Leading rules are extended with further mistakes, so combinations outside the starting set can be found.

**Asking.** The next question is the one with the highest expected information: where the surviving rules disagree most.

**Declining.** A rule is named only if it is at least 80% likely *and* exactly reproduces at least three quarters of the wrong answers. The second test matters because a probability only compares rules we know about.

## Results

| Test | Result |
|---|---|
| **Two real pupils** (Burton, 1981): each wrong answer predicted from the pupil's other answers | **15 of 17 exact** |
| Same two pupils: diagnosis compared with the original 1981 system | Same rules, including a four-mistake combination |
| Simulated pupils with mixes of mistakes never seen in the source data, one 12-question sheet, 10% slips | 95% of next wrong answers exact |
| Simulated pupils who break their own rule one time in four | 97% |
| Four questions chosen by Regroup, against four random ones | 90% against 46% |
| Pupils who know the method but slip on 15% of answers, wrongly given a rule | 0 of 300 |
| Digits by 500 high-school students, none in training (58,646 digits) | 99.2% |
| Digits drawn on a tablet by 14 people, none in training (3,498 digits) | 98.3% |
| Answer boxes read from 60 computer-made photos; again with faint pencil and heavy blur | 99.4%; 98.7% |

**Against a language model.** We gave Gemma 3 12B, running locally, the same task: the pupil's other answers, and a request to predict the next one. It got 1 of 17 right for the two real pupils (Regroup: 15) and 2 of 23 for simulated ones (Regroup: 21). This is one small model with one prompt, so it does not show what the largest models can do. In published work covering nine models of up to 120 billion parameters, accuracy on a similar task averaged 40% ([MalruleLib](https://arxiv.org/abs/2601.03217)).

Everything here can be re-run; see below. Raw output is in [`data/`](data).

### What we do not know

- **No child or teacher has used this.** "Real pupils" means two pupils whose answers were printed in a paper. That is a very small sample.
- **Young children's handwriting is untested.** We found no open dataset of it. Teenagers' writing is the closest we could get.
- **The photos are computer-made**, using real handwriting. Real phone photos may be harder.
- **A 1 with a long flag can be read as a 7**, sometimes without the box being marked as doubtful. Teachers should glance down the list of digits.
- **Simulated pupils flatter us.** Pupils drawn from the same table as our starting odds are predicted almost perfectly, so we do not count that as evidence and report the unfamiliar mixes instead.
- **Some rules are missing.** We cover 89% of the pupils given a diagnosis in the source data. When a pupil's rule is missing, Regroup still names a wrong one 11% of the time.
- **Diagnosis may not improve teaching by itself.** [Sleeman et al. (1989)](https://onlinelibrary.wiley.com/doi/abs/10.1207/s15516709cog1304_3) found no clear benefit over simply reteaching, in algebra.
- **Passing the reader's odds into the diagnosis made no measurable difference** compared with its best guess. We kept it because it also tells the teacher which boxes to check.

### Earlier work

The idea is not new. BUGGY and DEBUGGY (Brown, Burton and VanLehn, 1978 to 1983) diagnosed typed subtraction answers on research computers. [Feldman et al. (2018)](https://www.cs.cornell.edu/~molly/chi2018.pdf) inferred faulty procedures without a fixed list and left separating slips from rules as future work. [MalruleLib (2026)](https://arxiv.org/abs/2601.03217) showed language models predict misconception-driven answers far less well than they solve problems. [Misconception MRI](https://github.com/marvelprince-bit/misconception-mri), another hackathon project, predicts next answers for fractions and negative numbers. What Regroup adds is handwriting, real observed frequencies, an explicit model of slips, and a version a teacher can open in a browser.

## Run it

Needs Node 22.18 or later.

```
npm install
npm run dev      # open the address it prints
npm test         # 92 tests, including 65 worked examples printed in the 1983 report
npm run build
```

Re-run the evaluations:

```
node scripts/evaluate.ts 300                         # diagnosis; about a minute
node scripts/evaluate-llm.ts gemma3:12b 23 1500      # needs Ollama
```

Retrain the reader (needs Python with PyTorch, NumPy, OpenCV and Pillow, and the [QMNIST](https://github.com/facebookresearch/qmnist) `xnist-*` and [UCI pen digit](https://archive.ics.uci.edu/dataset/81/pen+based+recognition+of+handwritten+digits) files in `CACHE`):

```
python training/prepare.py CACHE
node training/render-strokes.ts CACHE/pendigits-orig.tra CACHE
python training/train.py CACHE public/model          # about 70 seconds on an RTX 5080
node scripts/evaluate-strokes.ts CACHE/pendigits-orig.tes
node scripts/export-layout.ts CACHE/layout.json 60
python training/photos.py CACHE/layout.json CACHE PHOTOS
node scripts/evaluate-photos.ts PHOTOS
```

## Sources

- Brown, J. S. and Burton, R. R. (1978). Diagnostic models for procedural bugs in basic mathematical skills. *Cognitive Science* 2.
- Burton, R. R. (1981). Diagnosing bugs in a simple procedural skill. Xerox PARC.
- VanLehn, K. (1983). [Felicity conditions for human skill acquisition](https://files.eric.ed.gov/fulltext/ED238727.pdf). Xerox PARC. Mistake definitions, worked examples and frequencies.
- Handwriting: NIST Special Database 19 through QMNIST; UCI Pen-Based Recognition of Handwritten Digits (Alpaydin and Alimoglu).
- Typefaces: Andika (SIL) and Gochi Hand, both under the Open Font License.

## Team

- [VRP2206](https://github.com/VRP2206)
- Claude (Anthropic), working through Claude Code
