# Round 235 architecture

**Conversational round.** Opened 2026-11-29 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It
changes when round 126's voice reads a new line, after round 221's follow brings the correction box to the top.

- **Artifact:** the voice effect and `atBottom` in `EncounterSheet` (`client/src/components/DungeonScreen.jsx`);
  `client/scripts/voice-gate-check.mjs`.

## Decisions

1. **A reply is read once the text is at its bottom.** After an answer (and after Word Pop or the meditation) the
   follow brings the correction to the top of the panel. The character's reply is now read aloud only when the
   panel's scroll reaches its bottom (within 12 px), by the player's own scrolling; until then it is silent.
2. **What is not a reply is read at once.** The opening line of a conversation, a conversation resumed, a line read
   again because voices were switched back on, and a reply whose text already shows its bottom (nothing below the
   view) are read as before.
3. **The bottom is the panel's bottom.** On the last line of a conversation that is below the way on (the road's
   banner, "Keep chatting"), as the owner asked: the scroll's limit, not the end of the line.
4. **Coordinated.** Round 234 (Word Pop's due cards) and round 236 (the encounter questions, server and content)
   were under way in other sessions; neither touches this file.

## Tests

`npm test`; `npm run build -w client`; `node client/scripts/voice-gate-check.mjs docs/rounds/235/shots`. A new
client test in `camera-wiring.test.jsx`: a reply below the view waits, half-way is not enough, the bottom reads it
once, and a short text reads it at once.
