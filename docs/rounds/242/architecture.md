# Round 242 architecture

**Conversational round.** Opened 2026-11-30 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It changes
how the gates in the legacy dungeons are played: streamlined mode's gates ([round 185](../185/architecture.md)) and the
full pacing's checkpoints ([round 160](../160/architecture.md)), on top of beginner mode's hearts
([round 129](../129/architecture.md)), the three replies of [round 174](../174/architecture.md) and the accent rule of
[round 177](../177/architecture.md).

- **Artifact:** `server/src/learning-service.js` (`GATE_HEARTS`, `isGateSession`, `gateMistakes`, `mendsAccents`, the
  gate branch of `submitDialogue`, the `failed` state, `serializeEncounter`'s `gate`), `prompts/language/grading_gate.txt`,
  `server/src/llm/prompt-builder.js` (`gate`), `server/src/road/service.js` (`slippedObjectiveIds` in the score);
  `client/src/components/DungeonScreen.jsx`, `DialoguePanel.jsx`, `CorrectionCard.jsx`, `client/src/stores/gameStore.js`,
  `roadSlice.js`, `client/src/index.css`; tests in `server/test/gate-strict.test.js` and
  `client/src/components/__tests__/gate-strict.test.jsx`; `server/scripts/gate-grading.js` (the live grading check);
  `client/scripts/gate-strict-check.mjs` (browser); `client/scripts/gate-check.mjs` brought up to date.

## Decisions

1. **What a gate is.** A road conversation whose activity is `gate` (streamlined, after every three units) or
   `checkpoint` (the full pacing's unit gate). Both stand in a legacy dungeon and test what was taught. The
   dungeons' own authored encounters (Ta Prohm from "Other places") are unchanged.
2. **Always strict.** The server grades a gate's answer whatever the client asks for (`light` is ignored), with the
   gate's own grader; the client sends a gate's answers for strict checking and shows the gate's hearts and note
   whatever the setting.
3. **Hearts.** A gate has 3 (`GATE_HEARTS`; a new attempt has them all). An answer costs one heart when it holds a
   real mistake: an objective the grader says was tried and neither passed nor understood. One heart an answer,
   however many mistakes. The objective stays open (no correction closes it, unlike beginner mode) and the narrator
   is told to invite the player to say it again without giving the answer. An answer that tries nothing costs
   nothing.
4. **Small slips cost nothing.** Three layers: (a) the gate grader passes an objective despite accents, capitals,
   punctuation, apostrophes, plain typos, a pronoun left out, an unusual but clear order, an agreement slip outside
   what the objective asks, or another correct way of saying it; (b) a pass whose words the server cannot verify (a
   typo is not in the vocabulary) is "understood" (round 177) and closes without a heart; (c) a correction that only
   mends accents forgives what was tried. In a gate (c) is narrower than round 177's: the correction must change at
   least one accent (`mendsAccents`). A correction identical to the answer, or one that only adds punctuation or
   capitals, means the grader failed it on meaning, and forgiving it let a wrong answer through in the playtest.
5. **The correction is shown.** After a mistake the card shows what the player meant, in correct target language,
   with "−1 ♥" and "To get past, say it again in your reply. N hearts left."; it has no "Put it in the reply box"
   button, so the player writes it. After a small slip: "Only small slips: no heart lost."
6. **No limit of replies.** A gate is complete only when every objective is met (round 174's third-reply end does not
   apply); the client shows no "Reply 1 of 3".
7. **Out of hearts** (amended, below). As first built, the last heart lost ended the attempt (a `failed` state and
   **Try again**). Replaced the same day: the gate goes on with no hearts.
8. **The score.** An objective that cost a heart before it was met counts as corrected (half) in the conversation's
   score (`slippedObjectiveIds`). A streamlined gate counts whatever the score, as before. A checkpoint keeps its pass
   at 80 % (docs/curriculum.md, rule 7): completing it is needed, not sufficient. (A version that passed any
   completed checkpoint was made and reverted, journal row 7.)

## Amendment 2026-11-30: no reset at 0 hearts; a bonus for hearts kept

On the owner's word ([`trail/interview.md`](trail/interview.md)): "make sure you can still complete the dungeon with 0
hearts it doesnt reset. You just get a bonus for keeping hearts and extra for full hearts."

- The `failed` state, its narrator note and the client's "Out of hearts" and Try again are removed. With no hearts
  left a mistake costs nothing more (`heartsUsed` never passes 3) and its objective still stays open; the correction
  card says "No hearts left to lose. To get past, say it again in your reply." (after the last heart: "That was the
  last heart. To get past, say it again in your reply: the gate goes on without hearts."). The correction carries
  `mistake`, so a mistake with no heart lost is not shown as a small slip.
- Passing a gate's conversation earns `GATE_BONUS`: 10 XP for each heart kept, and 20 more for all three (0, 10, 20 or
  50), added to the turn's experience and shown under the assessment ("All hearts kept: +50 XP bonus", "2 of 3 hearts
  kept: +20 XP bonus", "Passed with no hearts left: no bonus this time"). For scale, a gate conversation of three
  objectives earns 55 XP without it.

## Tests

`npm test` in `server/`; `npm exec --workspace client -- vitest run`; `npm run build -w client`;
`node client/scripts/gate-strict-check.mjs` and `node client/scripts/gate-check.mjs` (headless Chromium, scripted
provider); `node server/scripts/gate-grading.js docs/playtests/2026-11-30-gate-tolerance/cases.json` (live model).
