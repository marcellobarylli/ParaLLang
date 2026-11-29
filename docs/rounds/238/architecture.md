# Round 238 architecture

**Conversational round.** Opened 2026-11-29 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It gives
Word Pop (rounds [228](../228/architecture.md), [237](../237/architecture.md)) the first-time card the meditation has
had since [round 214](../214/architecture.md).

- **Artifact:** `content/narration/guidebook.yaml` (`word_hockey`), `CLIENT_EVENTS` in `server/src/narration.js`
  (`pop_wait`), `startBreath` and the `pop-telling` state in `client/src/components/DungeonScreen.jsx`; tests in
  `server/test/guidebook.test.js` and `client/src/components/__tests__/guidebook.test.jsx`; the card in
  `client/scripts/word-pop-check.mjs`.

## Decisions

1. **The owner's words, on the meditation's card.** The first time in a game an answer is sent with Word Pop as "While
   you wait", a card titled **Word Hockey** reads: "Shoot the word using its matching translation. Hold to pick up,
   release to throw. Try bank shots and adding spin for extra points." Begin starts the game. ("ising" is read as
   "using", and "bankshots" is written as the game's own labels have it.)
2. **A guidebook entry the page tells.** As with "A breath while you wait": every view carries the entry ahead until
   the page enters it (`pop_wait`, a client event); shown, it is entered as read, so it is told once per game (save)
   and can be read again in the guidebook.
3. **The game keeps its name in Settings.** The card and the entry say Word Hockey, as the owner wrote; the "While you
   wait" choice still reads "Word Pop".

## Tests

`npm test`; `npm run build -w client`; `node client/scripts/word-pop-check.mjs docs/rounds/238/shots encounter` (and
`road`, `curve`, which press Begin on the card).
