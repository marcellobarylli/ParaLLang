# Round 232 architecture

**Conversational round.** Opened 2026-11-29 on the owner's message ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It
replaces the recency weighting of round 228's amendment ([architecture](../228/architecture.md)).

- **Artifact:** `stackOf`, `game.stack`, `game.popIds` in `client/src/wordPop.js`; `seen` and `onPop` in
  `WordPop.jsx`; `popSeen`, `markPopped`, `POP_SEEN_KEY` in `gameStore.js`; the props in `DungeonScreen.jsx`;
  `waitWords` (`most` 500) in `server/src/learning-service.js`. Tests in `wordPop.test.js`, `word-pop.test.jsx`;
  the road-screen hub test; `client/scripts/word-pop-check.mjs`.

## Decisions

1. **The Spellbook is a stack.** The word asked is the one at the top: a word never popped (newest first, as the
   route gives them), else the one popped longest ago. A popped word goes to the bottom, so the game goes through the
   whole Spellbook, word by word, game after game. Only the right answer moves a word; a wrong one does not.
2. **Kept per save slot.** The time each word was last popped is kept in this browser under the save slot
   (`parallang.popSeen`), so the stack carries over from one wait to the next and across reloads.
3. **The whole Spellbook.** The route gives up to 500 words (was the 40 newest), so none is left out of the stack.
   The wrong answers are drawn from all of them at random.
4. **The flaky hub test.** The road-screen test of the hub waits for the lesson's title, which comes once this
   browser's pacing mode is applied; it had read the card before, and failed round 231's deploy.

## Tests

`npm test` (server 643, client 425, aesthetic 96, mobile 320); `npm run build -w client`;
`node client/scripts/word-pop-check.mjs docs/rounds/232/shots encounter` and `... road`.
