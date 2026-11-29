# Round 234 architecture

**Conversational round.** Opened 2026-11-29 on the owner's message ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md).
**Not deployed**: on the session branch until the owner asks.

- **Artifact:** `client/src/popSounds.js` (new); `effectsBus` in `client/src/ambience.js`; `game.sounds` in
  `client/src/wordPop.js`; `sounds` and `onSay` in `WordPop.jsx`; `popSounds` in `DungeonScreen.jsx`. Tests in
  `popSounds.test.js`, `wordPop.test.js`, `word-pop.test.jsx`; the `sound` run of `client/scripts/word-pop-check.mjs`.

## Decisions

1. **Made, not recorded.** Each sound is an oscillator or a burst of filtered noise from the Web Audio API, played on
   the ambience's effects bus: the Effects and master volumes in Settings apply, it ducks under a spoken line as the
   rain does, and nothing sounds before the player's first tap has started the audio.
2. **The sounds.** A throw: a whoosh of noise swept up, as loud as the throw is fast. The slide: a soft hiss that
   follows the fastest box on the table and fades as it slows. A rebound: a wooden tock (a triangle tone falling
   520 to 360 Hz, with a click), as loud as the box came in; none for a box barely moving (under 60 px/s). A pop: a
   bubble's pop (a tone falling 760 to 170 Hz in 85 ms, with a click); a bank shot adds two quiet chimes at 2.1 and
   2.6 kHz, above the voice.
3. **The word said.** At each pop the word is said in the language being learned (its form, whichever side was shown
   at the top), 150 ms after the pop so the two do not overlap, with the voice a word tapped in a conversation has,
   and only while the voices are on in Settings.

## Not done

- No sound for a wrong box passing through the word. The other waiting games are unchanged.

## Tests

`npm test` (server 643, client 430, aesthetic 96, mobile 320); `npm run build -w client`;
`node client/scripts/word-pop-check.mjs docs/rounds/234/shots sound`.
