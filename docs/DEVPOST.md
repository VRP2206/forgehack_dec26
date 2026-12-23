# Devpost submission text

**Title:** Regroup

**Tagline:** Finds the rule behind a pupil's wrong subtraction answers, and proves it by predicting the next one.

**Track:** AI + Education

**Try it:** https://regroup-alpha.vercel.app

---

## Inspiration

A pupil writes 80 − 24 = 64, 800 − 168 = 542 and 411 − 215 = 106. It looks careless. It is mostly two mistakes, repeated perfectly.

In 1978 two researchers showed that children's wrong arithmetic is often a consistent faulty procedure. By 1983 they had a catalogue of these mistakes, collected from over a thousand real pupils, and a program that could diagnose them from typed answers on a research computer. Then it stayed in the archives.

Teachers still need it. When 90 elementary teachers were given a pupil's subtraction, fewer than half identified every instance of the pattern. And this year, a study of 11 AI models found that every one did worse on real pupils' handwritten maths when it contained mistakes.

We wanted to give teachers the 1983 idea in a form they could use on Monday: take a photo, find out why.

## What it does

**It predicts wrong answers.** The first screen shows a real pupil's sums, printed in a 1981 paper. One is hidden. Regroup's prediction is in a sealed envelope. Open it: 605. The pupil wrote 605.

**Be the pupil.** Pick a wrong way to subtract and stick to it, writing with a finger or mouse. After a few questions Regroup seals a prediction. You answer. The envelope opens. If you invent a rule it does not know, it should tell you so instead of guessing.

**Check a worksheet.** Print a sheet, photograph the answers. Regroup reads the handwriting, names the rule, shows it column by column beside the usual method, and suggests what to try.

**Regroup the class.** Pupils are grouped by what they need next. Two pupils with the same score can need completely different help, and a pupil who only slipped may need none.

There is no account, no server and no API key. Photos never leave the device.

## How we built it

**A reader we trained ourselves.** A 62,786-parameter convolutional network, 125 KB, trained on 310,000 digits by adults plus tablet writing from 30 people. We held out every high-school student in the NIST collection for testing. It runs on inference code we wrote in TypeScript, checked against PyTorch.

**A working model of 1,161 ways to get subtraction wrong.** We wrote column subtraction as a program with 56 switchable mistakes from the 1983 report. 65 worked examples printed in that report are now our unit tests. Checking them against the scanned pages caught an error in our own transcription and what looks like a misprint in the original.

**Bayesian diagnosis.** Each faulty program is weighed against the pupil's answers, starting from how often it was seen in 1,147 real pupils and allowing for careless slips. Then Regroup asks the question on which the surviving rules disagree most.

**No language model at run time.** A diagnosis should be the same every time, explainable, and work on a school laptop with bad wifi.

## Results

- **15 of 17** wrong answers by two real pupils predicted exactly, each from the pupil's other answers. It also reaches the same diagnosis as the original 1981 system for both, including a four-mistake combination.
- **95%** of next wrong answers predicted exactly for simulated pupils with mixes of mistakes not in the source data, after one 12-question sheet.
- **90%** after four questions Regroup chose, against **46%** after four random ones.
- **99.2%** of digits by 500 high-school students read correctly, none of them in training.
- Gemma 3 12B, a language model running on our own machine, got **1 of 17** on the same real-pupil test. It is one small model, so we do not claim more than that.

## Challenges we ran into

- **A result that was too good.** Our first simulation scored 100%. The simulated pupils came from the same table as our starting odds, so it proved very little. We built harder tests, with unfamiliar mixes and pupils who break their own rule, and report those.
- **A reader that only knew American handwriting.** 99% on NIST, 92% on tablet writing from another country, because NIST has no crossed 7s or flagged 1s. Adding 30 writers brought it to 98% on 14 people it had never seen.
- **Confident about rules it did not know.** With a pupil's rule removed from the library, it still named some other rule 41% of the time. Requiring an exact match to most wrong answers cut that to about 11%.
- **A crash found by a stress test.** A thoroughly erratic pupil left no rule standing and broke the prediction. That is now a regression test.

## What we learned

The most useful thing an education tool can say is sometimes "I don't know, ask them". Three verdicts matter: this pupil has a rule, this pupil only slipped, and this pupil needs a conversation.

## Where it stops

No child or teacher has used it yet. The real-pupil result is two pupils. Young children's handwriting is untested, because we found no open dataset of it. Photo accuracy was measured on computer-made photos with real handwriting. And research has not settled whether teaching aimed at a specific mistake beats teaching the method again: a 1989 study in algebra found no clear difference.

## What's next

A classroom trial with a few teachers. Addition and multiplication, which have catalogues of their own. A mode that proposes a new rule when none fits.

## Built with

TypeScript, Vite, PyTorch, OpenCV, Python, Node.js

## Built during the hackathon

Everything in the repository. The mistake catalogue and frequencies come from published research, and the handwriting from public datasets, all credited in the README.
