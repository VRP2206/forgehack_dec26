# Devpost submission

Each block below matches a field or a requirement on the ForgeHacks submission form.

## Project title

Regroup

## Short description (the tagline field, under 200 characters)

Pupils' wrong subtraction answers often follow a hidden faulty rule. Regroup reads their handwriting, finds the rule, and proves it by predicting the next wrong answer.

## Track

AI + Education

## Links

- Live site: https://regroup-alpha.vercel.app
- Code: https://github.com/VRP2206/forgehack_dec26
- Video: *paste the YouTube link here*

## Built with

typescript, vite, python, pytorch, opencv, node.js, vercel

---

# Written description (paste everything below)

## Problem statement and target users

A pupil writes 80 − 24 = 64, 800 − 168 = 542 and 411 − 215 = 106. It looks careless. It is mostly two mistakes, repeated consistently.

Researchers have known since 1978 that many of children's wrong arithmetic answers come from a faulty procedure followed faithfully. More practice does not fix that, because the pupil is practising the mistake. But a mark out of ten hides it, and it is hard to spot by eye. When 90 elementary teachers were given a pupil's subtraction work, fewer than half identified every instance of the pattern (Riccomini, 2005). General AI models struggle as well: a 2026 study of 11 of them found that all did worse on real pupils' handwritten maths when it contained mistakes (Lucy et al., 2026).

**Who it is for:** primary teachers, teaching assistants and tutors of pupils learning written subtraction, roughly ages 7 to 11. They have a pile of worksheets and a few minutes to decide who needs what tomorrow.

## What it does

**It predicts wrong answers.** The first screen shows a real pupil's sums, printed in a 1981 research paper. One is hidden, and Regroup's prediction is in a sealed envelope. Open it: 605. The pupil wrote 605.

**Be the pupil.** Pick a wrong way to subtract and stick to it, writing with a finger or mouse. After a few questions Regroup seals a prediction, you answer, and the envelope opens. If you invent a rule it does not know, it should say so instead of guessing.

**Check a worksheet.** Print a sheet and photograph the answers. Regroup reads the handwriting, names the rule, shows it column by column beside the usual method, and suggests what to try. Digits it is unsure of are flagged, and any digit can be corrected.

**Regroup the class.** Pupils are grouped by what they need next, not by score. Pupils who only slipped are kept apart from pupils who need teaching.

## Technical approach and how we used AI

**1. A handwriting reader we trained ourselves.** A convolutional neural network with 62,786 parameters, 125 KB in size. We trained it in PyTorch on 310,000 digits by adults plus tablet writing from 30 people, and held out every high-school student in the NIST collection for testing. It runs on inference code we wrote in TypeScript, checked against PyTorch, so the browser downloads no ML runtime. It gives calibrated odds for every digit.

**2. A working model of 1,161 ways to get subtraction wrong.** We wrote column subtraction as a program with 56 switchable mistakes, taken from a 1983 research report. 65 worked examples printed in that report are now unit tests.

**3. Bayesian diagnosis.** Each faulty program is weighed against the pupil's answers. The starting odds come from how often each mistake was found in 1,147 real pupils, and the model allows for careless slips and doubtful handwriting. Leading rules are extended with further mistakes, so new combinations can be found.

**4. Choosing the next question.** Regroup asks the question with the highest expected information: the one on which the surviving rules disagree most.

**5. Knowing when to stop.** A rule is named only if it is at least 80% likely and also reproduces at least three quarters of the wrong answers exactly.

There is no language model at run time. A diagnosis should be the same every time, explainable to a teacher, and work on an old laptop with bad wifi. We also used Claude Code, an AI coding agent, to help research, build and test the project.

## Results

- **15 of 17** wrong answers by two real pupils predicted exactly, each from that pupil's other answers. For both pupils it also reaches the same diagnosis as the original 1981 system, including a combination of four mistakes.
- **1 of 17** on the same test for Gemma 3 12B, a language model run on our own machine. That is one small model with one prompt, so we do not claim more than that.
- **95%** of next wrong answers predicted exactly for simulated pupils with mixes of mistakes not in the source data, after one 12-question sheet.
- **90%** after four questions Regroup chose, against **46%** after four random ones, on the same simulated pupils.
- **99.2%** of 58,646 digits by 500 high-school students read correctly. None of those students were in training.

## How it creates real-world impact

**It changes what happens next.** On our printed sheet A, two pupils can both score 3 out of 12 and need different help. One always takes the smaller digit from the larger, and has not learned to trade. The other adds the ten but never takes it from the next column. A pupil who only slipped needs no reteaching at all. Regroup tells them apart from one sheet of paper.

**It fits how teachers already work.** Print, collect, photograph. Pupils need no devices and no accounts.

**It costs nothing to run.** Everything happens in the browser. There is no server and no API bill, so there is no cost per pupil.

**It is private by design.** Photos of children's work never leave the device. The site's security policy blocks connections to any other server. Pupils are numbers, not names.

**What we have not shown.** No teacher or child has used it yet, so we have no evidence about learning. Research has not settled whether teaching aimed at a specific mistake beats teaching the method again; a 1989 study in algebra found no clear difference. We think the safest benefit is the sorting: who has a rule, who slipped, and who needs a conversation.

## Challenges we ran into

- **A result that was too good.** Our first simulation scored 100%. The simulated pupils came from the same table as our starting odds, so it proved very little. We built harder tests, with unfamiliar mixes and pupils who break their own rule, and report those.
- **A reader that only knew American handwriting.** It scored 99% on NIST but 92% on tablet writing by other people, because NIST has few crossed 7s or flagged 1s. Adding 30 writers brought it to 98% on 14 people it had never seen.
- **Confident about rules it did not know.** With a pupil's rule removed from the library, it still named some other rule 36% of the time. Requiring an exact match to most wrong answers cut that to 11%.

## What we learned

The most useful thing an education tool can say is sometimes "I don't know, ask them".

## Limits

The real-pupil result is two pupils. Young children's handwriting is untested, because we found no open dataset of it. Photo accuracy was measured on computer-made photos with real handwriting. Regroup covers the rules of 89% of the pupils who were given a diagnosis in the source study.

## What's next

A trial with a few teachers. Addition and multiplication. A mode that proposes a new rule when none fits.

## Is this built on an existing project?

No. All the code was written during the hackathon. The catalogue of mistakes and their frequencies come from published research, and the handwriting from public datasets. All are credited in the README.
