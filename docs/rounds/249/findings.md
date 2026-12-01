# Round 249 findings

## Question

Can Micromort Mountain (Eduardo) and Bambieshart from Zanzibart be easter eggs of the endless road, placed as the
owner described, once per save slot and found on the map; and can the On rails switch go, leaving Continue and See
map?

## Finding

Built. The first site of mountain ground among the sites ahead becomes Micromort Mountain before the player can walk
there, and walking there enters the legacy dungeon with Eduardo's figure and encounter. Bambieshart appears with a
chance of 0.2 after each walk, plays the High Gate's conversation, is gone, and from ten walks later (never before) is
back at a site ahead, dying in The Kiln, in a new encounter in six languages. Neither is ever the rails' site; both
count on the road and mark nothing in the curriculum; a new landscape does not bring either back. The switch is gone:
Continue comes first, See map second. The map's marks: [map-eggs.png](shots/map-eggs.png) (the three eggs forced onto
one map: the wobbling wanderer, the fallen one lying on his side, the mountain with its pennant).

## Method

- `server/test/road-eggs.test.js` (new): the placement rules on the graph of seed 4242 (Micromort on a mountain site
  ahead, never the rails'; kept; placed again when out of reach; never again once helped); Bambieshart's roll (424 of
  2000 rolls over 40 seeds under 0.2, expected 400 ± 60) and his return (not after 0 to 9 walks, surely after 10); and
  the whole story through the HTTP API with the road tests' scripted grader: Eduardo in Micromort Mountain (figure
  `hiker`), the step counted and the curriculum untouched, Bambieshart on the open road with his revelation, nine
  walks with nobody, the tenth with him dying in The Kiln (figure `fallen`), and a new landscape with no egg.
- The suites: server (`node --test`), client (vitest), aesthetic (`node --test`, the figure limits for `fallen`),
  mobile (jest, the ambience loop of the new location).
- The browser pane, the dev client against the real server code with the scripted grader, where every egg is forced
  onto the sites ahead (a scratch script, not committed): the map's marks, their labels, and the card when Micromort
  is picked ("Enter Micromort Mountain").
- The five other packs of The Last Wall were written by a subagent from the Italian file and checked by the loader,
  the answer check on every accepted example and the pack tests.

## Results

- Server: the egg tests pass (3 of 3), and every content and road test passes. Of 659 server tests, 19 failed in the
  full run, none from this round: the real-CLI adapter and runner tests (they call the installed CLIs and time
  process groups; the runner ones fail on unchanged `main` on this Mac), the two that need `@anthropic-ai/sdk`, which
  is not installed here, and one long walk (below).
- Client: 437 pass in the first full run after the eggs; after the switch was removed, the edited and timed-out files
  pass when run again.
- Aesthetic: 29 pass (the nine figures, `fallen` within the limits).
- Mobile: no jest suite can start on this Mac (`expo-audio` is not installed, in the main checkout either). The
  ambience test's rules were checked by hand for the new loop: nine locations, the app's and the generator's ids
  equal to them, the committed `the_last_wall.wav` the generator's bytes, average level −30 dBFS, peak −15.7 dBFS.
- The 100-walk curriculum walk (`road-walk.test.js`) passes in both packs when run alone.
- The machine stalled during the runs: one walk of a 100-walk loop took 909 s where the others took about 50 ms, and
  tests that ran over a stall timed out. They were run again alone.

## Decision

Kept as built. Merged to `main` with rounds 243 to 251 and deployed, on the owner's word ("Yes, go ahead", after a
status that offered to commit and go on). The round was renumbered from 244: `main` had its own 244.

## Evidence

- [`shots/map-eggs.png`](shots/map-eggs.png): the map with the three eggs.
- [`trail/interview.md`](trail/interview.md): the owner's words and answers.
- [`trail/journal.md`](trail/journal.md): the events.

## Claim boundary

- Not seen on a phone, and not played with a live model: what the model does with Bambieshart's dying lines and the
  High Gate's encounter on the open road is not seen.
- The five other languages of The Last Wall were written by a subagent and **not read by native speakers**. Chinese
  asks for yǒngbié ("farewell for ever"), not zàijiàn; German for "leb wohl".
- How soon a real walk meets mountain ground depends on the landscape; on seed 4242 there are mountain sites within
  14 cells of the start. Not measured over seeds.
- The 3D view of the road shows an egg site ahead as a stand-in figure or, for Micromort and The Kiln, the dungeon's
  landmark, as for a gate; only the map has the eggs' own marks.

## Open items

- The owner to read the Chinese and German choices above, and the new figure in The Kiln on a phone.
- The Last Wall is also a place on the market's map (the loader needs every encounter held by a location), opened
  once Bambieshart is met at the High Gate. Say if it should not be.
