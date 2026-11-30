# Playtest 2026-11-30: what costs a heart at a gate (round 242)

Which answers at a gate pass, which pass with a small slip, and which cost a heart, with the gate's grader
(`prompts/language/grading_gate.txt`) on the live model (claude-cli, Sonnet) and the server's own rules after it
(`validateAssessment`, `gateMistakes`, `mendsAccents`). Each case is one answer, graded against every objective of its
unit's gate conversation, as in the game; no narration is written.

    node server/scripts/gate-grading.js docs/playtests/2026-11-30-gate-tolerance/cases.json --jobs 6 --out results.json

Labels: **met** closes cleanly; **slip** closes with no heart (a correction shown, a forgiven typo, or another
correct way of saying it, which counts half in the score); **heart** a heart is lost and the objective stays open;
**open** nothing tried for it, no heart.

## Runs

| Run | Prompt and rules | Cases | As expected | Record |
|---|---|---|---|---|
| 1 | First gate prompt; round 177's accent rule (any correction with the same letters forgives) | 61 | 57 | [run-1.txt](run-1.txt) |
| 1b | The four that differed, on the revised prompt and `mendsAccents`, plus five checks | 9 | 7 (the two "Il menu" cases stayed open: no heart) | [run-1b-diffs.txt](run-1b-diffs.txt) |
| 2 | Final: the revised prompt, `mendsAccents`; 17 new cases (A2 past tense, health, comparisons) | 78 | 73 | [run-2.txt](run-2.txt), [results.json](results.json) |

Run 1's differences and what was done:

- "Scusa!" for "apologise" cost a heart ("a different word from the one wanted"). The prompt now says another correct
  way of doing what is asked passes, also in words other than the rubric's.
- "Il menu, per favore." for "ask for the bill" cost nothing: the grader failed it and gave the answer itself as the
  "correction", and the accent rule of round 177 (same letters) forgave it. In a gate the correction must now change
  an accent to forgive (`mendsAccents`).
- "Mio madre si chiama Anna." cost a heart; "Mia madre chiama Anna." did not. Agreement slips outside what is asked
  are now named as small in the prompt; the dropped "si" was left forgiven.

## Run 2 in short

- **Small slips** (accents, typos of a letter, capitals, punctuation, apostrophes, the article left out): 25 cases,
  **no heart lost**. Missed accents pass cleanly (the vocabulary match ignores accents); typos close as "understood".
- **Real mistakes** (English, the wrong person or tense, the opposite meaning, another word, no comparison, the
  wrong auxiliary): 25 cases, 24 cost a heart. "Vado a treno." (a for in) was forgiven as a slip.
- **Expected to cost nothing**: 53 cases, 2 cost a heart: "il menu per favore" (asking for something else; in run 1b
  the same answer was "not tried" and cost nothing, so the grader is not steady on whether asking for the wrong
  thing is an attempt) and "Roma è più grande che Milano." (che for di, the comparison the objective asks for).
- "Scusa!" and "Mi scusi." closed without a heart as another correct way (understood, half in the score), not as a
  clean pass; the expectation "met" was too narrow.
