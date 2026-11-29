# Round 234 architecture

**Conversational round.** Opened 2026-11-29 on the owner's report ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It
replaces round 228's decision 5 (the words held back) ([architecture](../228/architecture.md)), and brings back round
166's travel caption ([architecture](../166/architecture.md)) where round 217 took it away
([architecture](../217/architecture.md)).

- **Artifact:** `waitWords` in `server/src/learning-service.js`; `spellbookWords` in `client/src/wordPop.js`;
  `server/test/wait-words.test.js`, `client/src/__tests__/wordPop.test.js`. `RoadCaption` in
  `client/src/components/Road.jsx`; `client/src/components/__tests__/narration.test.jsx`; the road run of
  `client/scripts/word-pop-check.mjs`.

## Decisions

1. **The Spellbook is only a pool** (the owner). Word Pop's words (`GET /api/spellbook/pairs`) are every card of the
   Spellbook, newest first, each with its meanings from the word list. Nothing is held back: not a due card, not a
   card whose form is in a due card, not the words of the line under way or of the open objectives (round 017's
   protected answers, which round 228 applied here), and no cap of 500. Before, a due card's meaning was withheld,
   a new card is due at once, so a Spellbook not yet reviewed gave no word and the route topped the game up from the
   curriculum's first words (ciao, buongiorno, salve). Round 232's stack worked, on a deck of three.
2. **The order is the stack's.** Round 232's stack (the word never popped, newest first, else the one popped
   longest ago; kept in the browser per save slot) is unchanged. The page's own fallback (`spellbookWords`) no
   longer leaves out due cards either.
3. **One thing kept:** a Spellbook of fewer than three cards, too few to play, is topped up from the curriculum, so a
   new game still has Word Pop at its first conversation; without it the meditation would be played there. A pop
   shows the pair, so a card's meaning can be seen in the game before its review asks for it.
4. **The walk is told again when nothing is played over it.** Round 217 (the owner) removed the travel caption, with
   the meditation played over the walk in its place; round 231 played nothing over the walk under Word Pop, so the
   walk had no text. With Word Pop or Nothing, `RoadCaption` is round 166's again: the narrator's passage (still
   written by the server) stays until the character is ready to talk, ending "On the way to …", "Entering …" (a
   dungeon on the road) or "… is getting ready to talk…", and is read aloud when the narrator's voice is on. Under
   the meditation or Space Invaders (`roadBreathing`) the walk stays without text, as round 217 asked.

## Tests

`npm test` (server 645, client 427, aesthetic 96; mobile not run here); `npm run build -w client`;
`node client/scripts/word-pop-check.mjs docs/rounds/234/shots road` and `... encounter`.
