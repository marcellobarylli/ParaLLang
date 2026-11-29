# Round 241 architecture

**Conversational round.** Opened 2026-11-29 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It guards
the narrator's hosted voice ([round 202](../202/architecture.md)) against a clip that reads its text twice, and adds to
Word Hockey's card ([round 238](../238/architecture.md)).

- **Artifact:** `server/src/narrator-voice.js` (`longestSeconds`, `AUDIO_TOKENS_PER_SECOND`, the retake),
  `client/src/api/narrate.js` (`details.skip`), `content/narration/guidebook.yaml` (`word_hockey`); tests in
  `server/test/narrator-voice.test.js`, `server/test/guidebook.test.js` and `client/src/__tests__/speech.test.js`; the
  card in `client/scripts/word-pop-check.mjs`.

## Decisions

1. **The cause looked for on both sides.** On the page, a passage is read once per site and text, the server keeps
   the passage by id, and a line waits behind a passage being read; a browser run read every text once. The likely
   cause is the voice model: Google's developer forum reports `gemini-3.8-flash-tts` re-reading its text (see
   findings). Within one clip that is heard as the narration twice.
2. **A bound on a clip's length.** Each text may take at most `characters / 7.5 + 3` seconds (about one and a half
   times a slow narrator's reading). The request caps the output at that many seconds at 32 audio tokens a second
   (`maxOutputTokens`, the forum's workaround; 32 is the higher of the rates Google gives, so a cap never cuts a
   single reading short). A clip longer than the bound (measured from its PCM), or ending at the cap
   (`finishReason: MAX_TOKENS`), is asked for once more.
3. **A second long clip is not played.** The server answers `NARRATOR_UNAVAILABLE` with `details.skip`, the page reads
   that narration with the device's voice and asks the hosted voice for the next one at once (no five-minute pause).
   Nothing is kept of a long clip, and the health check's `last` says what happened.
4. **The card says when it is played.** Word Hockey's card reads: "Play this while the reply is loading. Shoot the word
   using its matching translation. Hold to pick up, release to throw. Try bank shots and adding spin for extra points.
   Once the reply is ready, the next pop shows it." The owner's lines are kept as they were; the last sentence is
   round 228's rule (the game ends at a pop).

## Tests

`npm test`; `npm run build -w client`; `node client/scripts/word-pop-check.mjs docs/rounds/241/shots encounter` (and
`road`, `curve`).
