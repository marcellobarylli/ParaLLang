# Round 234 architecture

**Conversational round.** Opened 2026-11-29 on the owner's report ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It
reverses the due-card rule of round 228's decision 5 ([architecture](../228/architecture.md)), and brings back round
166's travel caption ([architecture](../166/architecture.md)) where round 217 took it away
([architecture](../217/architecture.md)).

- **Artifact:** `waitWords` in `server/src/learning-service.js`; `server/test/wait-words.test.js`. `RoadCaption` in
  `client/src/components/Road.jsx`; `client/src/components/__tests__/narration.test.jsx`; the road run of
  `client/scripts/word-pop-check.mjs`.

## Decisions

1. **Due cards are played.** Word Pop's words (`GET /api/spellbook/pairs`) were the cards whose meaning the Spellbook
   shows outside an encounter. A due card's meaning is withheld, and a new card is due at once, so a Spellbook not
   yet reviewed gave no word and the route topped the game up to three from the curriculum's first words (ciao,
   buongiorno, salve). Round 232's stack worked, on a deck of three. The meanings are now read from the entry, so
   every card of the Spellbook is played, due or not.
2. **Still left out:** round 017's protected answers, the words of the line under way and of the open objectives.
   Curriculum words are added only to a Spellbook of fewer than three cards, as before.
3. **What it costs.** A pop shows the pair, so a due card's meaning can be seen in the game before its review asks
   for it. Word Pop is a choice among three: recognition practice, as the owner asks for it.

4. **The walk is told again when nothing is played over it.** Round 217 (the owner) removed the travel caption, with
   the meditation played over the walk in its place; round 231 played nothing over the walk under Word Pop, so the
   walk had no text. With Word Pop or Nothing, `RoadCaption` is round 166's again: the narrator's passage (still
   written by the server) stays until the character is ready to talk, ending "On the way to …", "Entering …" (a
   dungeon on the road) or "… is getting ready to talk…", and is read aloud when the narrator's voice is on. Under
   the meditation or Space Invaders (`roadBreathing`) the walk stays without text, as round 217 asked.

## Tests

`npm test` (server 644, client 427, aesthetic 96; mobile not run here); `npm run build -w client`;
`node client/scripts/word-pop-check.mjs docs/rounds/234/shots road`.
