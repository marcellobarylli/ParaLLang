# Round 230 architecture

**Conversational round.** Opened 2026-11-29 on the owner's message ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md).

- **Artifact:** `TUNE`, `tuneOf`, `tuneLine`, `loadTune`, `saveTune` and `game.tune` in `client/src/wordPop.js`;
  `client/src/components/WordPopTuning.jsx`; `tune` in `WordPop.jsx`; `wordPopTune`, `setWordPopTune`,
  `wordPopTuning` in `gameStore.js`; the button in `SettingsSheet.jsx` (Developer); the mount in `DungeonScreen.jsx`;
  `index.css`. Tests in `wordPop.test.js` and `word-pop.test.jsx`; `client/scripts/word-pop-tuning-check.mjs`.

## Decisions

1. **A slower throw now.** The box leaves the thumb at half the thumb's speed (`throwScale` 0.5, was 1), at most
   1400 px/s (was 2600): the owner found round 228's "way too high".
2. **Seven values are tuned**, each with a range and a step, kept in this browser (`parallang.wordPopTune`) and used by
   every Word Pop: `throwScale` (0.1 to 1.5), `maxThrow` (300 to 3000 px/s), `friction` (0 to 3 a second), `bounce`
   (0.3 to 1), and the word's `wordSpeed` (0 to 200 px/s), `wordQuicken` (0 to 30 more per pop) and `wordMax` (0 to
   300 px/s); the word's defaults are round 228's (46, 7, 112). The word follows a change at once.
3. **The window.** With developer mode on, Settings, Developer has "Word Pop tuning": a full-screen window with the
   seven sliders and their values, the setting as one line to report (`throwScale=0.5 maxThrow=1400 …`, with Copy),
   Defaults, Close, and below them a practice Word Pop that never ends on a reply (a new one after each round), on
   the Spellbook's words or, with too few, five of its own.

## Tests

`npm test` (server 643, client 423, aesthetic 96, mobile 320); `npm run build -w client`;
`node client/scripts/word-pop-tuning-check.mjs docs/rounds/230/shots`; round 228's
`word-pop-check.mjs` (both runs), now pinned to round 228's throw (×1, 2600) since its scripted thumb is aimed for it.

## Outcome

Taken back in round 231 ([architecture](../231/architecture.md)) on the owner's word, but for the slower throw, which
is kept as fixed values.
