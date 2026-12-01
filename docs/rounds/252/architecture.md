# Round 252 architecture

**Conversational round.** Opened 2026-12-01 on the owner's message ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md).

- **Artifact:** `client/src/components/Road.jsx` (`MAP_CHOICE`), `client/src/stores/roadSlice.js` and
  `server/src/road/eggs.js` (comments), `README.md`, `client/src/components/__tests__/road-screen.test.jsx`.

## Decisions

1. **Built on round 249.** The owner asked another session for the same change; its round 249 (on `main`) made the road
   always on rails and removed the switch (`RailsSwitch`), `display.rails`, `setRails`, `WaysAhead` and the
   `.rails-switch`/`.road-ways` styles, with Continue first and "See map" second. This round does not redo it.
2. **The owner's wording.** The second button reads **"Choose next destination from map"** (`MAP_CHOICE` in
   `Road.jsx`). It opens the existing map panel, where any site ahead can be picked and walked to. Under a finished
   conversation it is a secondary button below Continue; where nobody waits and the pacing has no site, it is the only
   button.
3. **The sweep.** What still described rails as something that could be switched off: the store's header comment
   (`roadSlice.js`: "a display preference, on by default") and the easter eggs' ("or by taking the rails off",
   `eggs.js`), both rewritten. The README names the new button. A do-nothing assertion (`ahead.length >= 0`) and its
   variable went from the map test. `road.rails` itself stays: it is the pacing's choice that Continue takes, and the
   map marks it. Nothing else of the old mode is left in `client/src`, `server/src` or `mobile/`.

## Tests

`vitest run` in `client/`; the button and the map seen in the browser pane at phone size.

## Status

Built on branch `claude/map-choice`, merged into the local `main` without a push: the narration session (round 254)
makes the final push and deploy once every session is done.
