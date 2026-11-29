# Round 233 architecture

**Conversational round.** Opened 2026-11-29 on the owner's question ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It
hardens round 229's start-ahead ([architecture](../229/architecture.md)).

- **Artifact:** the `roadPrepare` effect in `HubCard` (`client/src/components/Road.jsx`); `roadAheadFailed`,
  `aheadRequest` and `dropped` in `roadTalk` (`client/src/stores/roadSlice.js`); `client/scripts/talk-ahead-check.mjs`.

## Decisions

1. **The hub tries again when it can.** Round 229 started the conversation ahead only when the hub's site or phase
   changed. If the hub came up while something held the start back (the road being read again from the title, the
   connection, another load), nothing tried later. The hub now tries again whenever one of those changes.
2. **One try ahead per site.** A start ahead that fails is not tried ahead again at that site (`roadAheadFailed`), so
   a failing server is not called in a loop; Talk tries again as before.
3. **A start ahead dropped elsewhere lets the hub go.** A developer's jump or a new landscape that fails could leave a
   start ahead abandoned with the hub stuck on "getting ready"; it is now cleared unless another start has taken
   over, and a Talk pressed meanwhile is pressed again.
4. **Word Pop's stack stays in the browser** (the owner), per save slot, as in round 232.

## Tests

`npm test` (server 643, client 425, aesthetic 96, mobile 320); `npm run build -w client`;
`node client/scripts/talk-ahead-check.mjs docs/rounds/233/shots` (now with a reload from the title, the road
preloaded and read in 1.5 s).
