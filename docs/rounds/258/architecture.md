# Round 258 architecture

**Conversational round.** Opened 2026-12-01 on the owner's message ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md).

- **Artifact:** `prompts/encounter/first_greeting.txt` (new), `server/src/road/encounters.js` (`opening`),
  `server/src/learning-service.js` (`greetingMessages`), `server/src/llm/prompt-builder.js` (`opening`),
  `server/test/first-greeting.test.js` (new).

## Decisions

1. **What "the first encounter of a run" is.** The road's first conversation: `step` (conversations finished on the
   road) is 0 for a new road (`freshRoad`) and after a reset. A developer's jump keeps the road's step, so it does not
   count. A follower of the void or the boidwatcher (`meeting`) is never flagged.
2. **The flag.** `buildRoadDefinition` sets `opening: true` on that definition; `greetingMessages` passes it to
   `buildNarrationMessages`, which then takes `encounter/first_greeting.txt` for the greeting's turn instead of
   `encounter/greeting.txt`. A prefetched greeting is built by the same `greetingMessages`, so it gets it too.
3. **Only the greeting.** The new turn prompt tells the model to set aside the wit, the absurdity and the character's
   quirks for this one line, in the dialogue and the narrative: a plain hello, the name, one sentence about the moment
   and the exercise asked plainly. The system prompt (the character's sheet and quirks) is unchanged, so the first
   reply is in character again, as the owner asked. Every other prompt is byte for byte as before.

## Tests

`server/test/first-greeting.test.js`: the first greeting uses the plain prompt; its reply and the next conversation's
greeting do not. Five live greetings against Sonnet through the claude CLI ([`live-greetings.md`](live-greetings.md)).

## Outcome (2026-12-01)

Built as decided. All five live first greetings were ordinary introductions, and every first reply had the character's
quirk back (its list of names). Merged to `main` and deployed on the owner's word. See [`findings.md`](findings.md).
