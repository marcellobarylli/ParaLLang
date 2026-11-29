# Round 231 architecture

**Conversational round.** Opened 2026-11-29 on the owner's messages ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It takes
back round 230 ([architecture](../230/architecture.md)) but for its speed, and changes rounds 228's bank shot and
walk ([architecture](../228/architecture.md)).

- **Artifact:** `client/src/wordPop.js` (`WORD_POP.throwScale`, `maxThrow`, `release`, the bank shot),
  `WordPop.jsx`, `walkBreathed` in `client/src/stores/roadSlice.js`, `RoadBreath` in `DungeonScreen.jsx`, the Word
  Pop line in `SettingsSheet.jsx`. Round 230's `WordPopTuning.jsx`, its store state, Settings button, CSS, tests and
  `word-pop-tuning-check.mjs` are removed. Tests in `wordPop.test.js` and `road-flow.test.js`;
  `client/scripts/word-pop-check.mjs`.

## Decisions

1. **Round 230's tuning is gone; its speed stays.** The box leaves at half the thumb's speed, at most 1400 px/s, as
   fixed values (`WORD_POP.throwScale`, `maxThrow`); friction, bounce and the word's speeds are round 228's.
2. **Only a single bank shot is rewarded.** A right box that came off exactly one wall pops as a bank shot (the
   grander burst, "Bank shot!", a ★); two or more rebounds pop as a direct hit does.
3. **The walk is played over only when chosen.** Something is played over the walk between two conversations only
   when "While you wait" is Meditation or Space Invaders. With Word Pop (the default) or Nothing, nothing is: the
   camera walks and the next conversation opens when it is there.

## Tests

`npm test` (server 643, client 423, aesthetic 96, mobile 320); `npm run build -w client`;
`node client/scripts/word-pop-check.mjs docs/rounds/231/shots encounter` and `... road`.
