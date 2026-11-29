# Round 228 architecture

**Conversational round.** Opened 2026-11-29 on the owner's message ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique: the design is the owner's. Findings:
[`findings.md`](findings.md).

- **Artifact:** `client/src/wordPop.js` (the game alone) and `client/src/components/WordPop.jsx` (canvas, thumb);
  `EncounterSheet` and `RoadBreath` in `client/src/components/DungeonScreen.jsx`; `display.js` (`WAIT_MODES`, the
  stored `wait`); `gameStore.js` (`loadWaitWords`); `api/encounter.js` (`getWaitWords`); `SettingsSheet.jsx`;
  `index.css`; `waitWords` in `server/src/learning-service.js` and `GET /api/spellbook/pairs` in `server/src/app.js`.
  Tests: `server/test/wait-words.test.js`, `client/src/__tests__/wordPop.test.js`,
  `client/src/components/__tests__/word-pop.test.jsx`; `client/scripts/word-pop-check.mjs`.

## Decisions

1. **Word Pop, the default of "While you wait".** The dropdown reads Word Pop, Meditation, Space Invaders, Nothing.
   The choice is now stored as `wait`: a `waitMode` of `'meditation'` kept by round 227 was its default, not a
   choice, so it reads as Word Pop; a stored `'invaders'` is kept.
2. **The game.** A word drifts left and right at the top like pong's ball (46 px/s, 7 more per pop, at most 112),
   in the language or in English, at random. Three boxes rest at the bottom, each a translation the other way; one
   is right. A box is dragged in the lower half only (a dashed line and a circle mark it, as on an air-hockey table)
   and let go with the thumb's speed over its last 90 ms (at most 2600 px/s). It slides (friction 0.55/s), rebounds
   off the four walls (0.86 of its speed kept) and stops below 7 px/s. The right box meeting the word pops it; a
   wrong one passes through, drawn faint while inside, and goes on rebounding. A new word comes 0.55 s after a pop.
3. **A bank shot.** A right box that has rebounded off a wall (above 60 px/s) since it was let go pops the word as a
   bank shot: 40 coloured sparks and stars (24 gold for a plain pop), the word's letters flying apart, two more
   rings, a light over the field, a short shake, and "Bank shot!" ("Double bank!", "Triple bank!" for more rebounds).
   Every pop shows the pair ("come stai = how are you") rising from it. The score shows pops and ★ bank shots.
4. **The game ends at a pop.** When the reply is ready the status says so ("Gerald has answered. Pop this one to read
   it.") and the game goes on until the next pop; it then fades and the reply is shown, read and followed as after
   the meditation. A failed request counts as ready. There is no other way out (the owner's "not interrupted"),
   save "Nothing" in Settings, which ends it at once as before.
5. **The words.** `GET /api/spellbook/pairs` gives the learner's cards as the Spellbook reads outside an encounter
   (no due card, nor one whose form is in a due card), less round 017's protected answers: the words of the
   character's line under way and the target words of the open objectives, by id and by form. With fewer than eight,
   the curriculum's words (or the pack's) are added, first stage first. The page asks for them when the game opens
   ("Opening the Spellbook…"); an older server, or a failure, falls back on the meanings the page's own Spellbook
   shows. With fewer than three words, the meditation is played instead. Wrong answers that share a word with the
   right one ("how is it going" beside "how are you") are taken only when no other will do.
6. **Not over the walk.** The walk between two conversations keeps the meditation when Word Pop is chosen (the
   owner); Space Invaders, chosen, is still played there (round 227, unchanged).

## Not done

- No sound. No guidebook entry or first-time card for the game. The Expo app in `mobile/` has none of it.
- A screen reader or keyboard can throw each answer straight at the word (hidden buttons); it was not tried with one.

## Tests

`npm test` (server 642, client 418, aesthetic 96, mobile 320); `npm run build -w client`;
`node client/scripts/word-pop-check.mjs docs/rounds/228/shots encounter` and `... road` (Chromium, scripted grader,
touches by CDP); `node client/scripts/wait-game-check.mjs` (round 227's, now with Meditation chosen in its first run).

## Amendment 2026-11-29: the owner's follow-up

1. **Wrong answers from the Spellbook.** They already were other entries of the same list (nothing is generated);
   the list is now the Spellbook alone once it has three usable cards (`least` 3, was 8): curriculum words are added
   only to a Spellbook too short to play.
2. **Recency.** The route gives the Spellbook newest first (at most 40). Both the word and its wrong answers are drawn
   by a weighted random order (`byRecency` in `wordPop.js`): each card weighs 0.82 to the power of its rank from the
   newest, never below 0.06, so older words still come now and then.
3. **Translucency.** The game has no background of its own and the panel keeps the player's own opacity (it was
   opaque, as round 227's Space Invaders is): only the conversation's text under it fades (`.sheet.popping`).
4. **Quick to open.** The words are asked for as each character's line arrives (`prefetchWaitWords`), so the game
   opens at once when the answer is sent.
