# Round 229 architecture

**Conversational round.** Opened 2026-11-29 on the owner's message ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md).

- **Artifact:** `roadPrepare` and `roadTalk({ ahead })` in `client/src/stores/roadSlice.js` (state `roadAhead`,
  `roadTalkWanted`, `roadReady`, cleared with `quiet` in `gameStore.js`); `HubCard` and `busyLoading` in
  `client/src/components/Road.jsx`. Tests in `client/src/stores/__tests__/road-flow.test.js`;
  `client/scripts/talk-ahead-check.mjs`.

## Decisions

1. **The hub's conversation is started as soon as the hub is up**, not when Talk is pressed: a new game's hub is long
   to read (the narrator's arrival, the guidebook's note, the character), and the model writes the greeting
   meanwhile. `HubCard` calls `roadPrepare` whenever the hub shows a site with someone waiting and no conversation
   there is held or being written; it calls `roadTalk({ ahead: true })`.
2. **It waits behind the hub.** Written ahead, it does not open: the hub still reads "Talk to Cuthbert" and Talk
   opens it at once (`roadReady` is the site). Pressed while it is still being written, Talk is remembered
   (`roadTalkWanted`), the button reads "… is getting ready to talk…", and it opens as soon as it is written: no
   second start is sent.
3. **It holds nothing up.** While one is written ahead the map and the way on stay usable; walking elsewhere drops it
   (as a conversation under way is left, round 175), and "A new landscape" is not refused for it. A start ahead that
   fails says nothing; Talk tries again.

## Not done

- The legacy dungeons (Ta Prohm, The Kiln) start their conversations on arrival as before. The Expo app is unchanged.

## Tests

`npm test` (server 643, client 421, aesthetic 96, mobile 320); `npm run build -w client`;
`node client/scripts/talk-ahead-check.mjs docs/rounds/229/shots` (Chromium, phone size, the start held back 4 s).
