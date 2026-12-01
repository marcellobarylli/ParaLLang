# Round 245 architecture

**Conversational round.** Opened 2026-11-30 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). A joke on
round 243's followers of the void ([round 243](../243/architecture.md)): the follower of the boids, a birdwatcher of
round 244's flocks ([round 244](../244/architecture.md)). It also amends round 244 (the flocks kept in view; see that
round's amendment).

- **Artifact (server and content):** `content/world/boids.yaml` (the figure and two meetings),
  `prompts/system/boids.txt`; `server/src/content-loader.js` (`boidwatcher`, round 243's schema);
  `server/src/road/service.js` (`BOIDWATCHER`, `boidwatcherOffer`, `offersFor`'s `boidwatcher`, `streamline`,
  `commit`, `finishRoad`'s `boidwatcher`), `encounters.js` (`boidWorld`, `describeActivity`, `buildRoadDefinition`),
  `characters.js` (`boidwatcherFor`), `pacing.js` (`hints.boids`); tests in `server/test/boidwatcher.test.js`.
- **Artifact (figure and page):** `aesthetic/src/scene/endless.js` (`FOLLOWER_LOOKS`, `pithHelmet`, `createFollower`'s
  `look`), `aesthetic/src/scene/boids.js` (round 244's amendment); `client/src/scene/roadView.js` (`figureOf`),
  `client/src/components/Road.jsx` (`KIND.boids`, `BirdMark`, the legend), `client/src/index.css`; tests in
  `aesthetic/test/boids.test.js`; `client/scripts/boidwatcher-check.mjs` (browser).

## Decisions

1. **Who.** Cuthbert Plover, "a follower of the boids": a person of the road who watches the boids as a birdwatcher
   watches birds, calls them boids and corrects anyone who says birds, with binoculars, a notebook and a life list.
   Authored in `content/world/boids.yaml` in round 243's form (figure; per meeting name, role, title, tone, quirks,
   what he knows, the six things he lets fall, what he keeps back, farewell) and told to the model with his own
   template, `prompts/system/boids.txt`, in place of the road's world block: two threads, the player's exercise and
   one remark on the boids a line.
2. **The first meeting** ("A man with binoculars"): all joy. Flocks by shape and colour, the swoops, never seeing one
   land, collective nouns he made up, writing the player down as a sighting. He keeps back that anything is wrong.
3. **The second meeting** ("The boidwatcher, again"): sad. Whole flocks flying in formation into a hole with no
   bottom, none coming back, a new column in his book ("seen going down"). His last saying and his farewell wonder
   whether he should follow them into the void; he decides nothing. He is told what he said the first time.
4. **His first coming** (`boidwatcherOffer`). At each hop (the road's `hops`), a draw from the road's seed and hops
   against 0.1 (`BOIDWATCHER.chance`); on a hit he takes one ordinary site of the frontier, drawn the same way: not
   the rails' (the pacing's choice) and not a gate's or checkpoint's (a legacy dungeon's). Its offer becomes
   `{ kind: 'boids', meeting: 1 }`. Deterministic, so a reload shows the same map. A walk away from him without
   talking leaves the draw running at the next hops.
5. **His second coming.** Finishing his first conversation keeps `road.boidwatcher = { met: hops }` and ends the
   draws. When the next walk would make the hops `met + 10` (`BOIDWATCHER.again`), every site of the frontier offers
   his second meeting, so the tenth hop arrives at him whichever way it goes; it shows on the map as a bird on every
   sign. Finishing it keeps `done: true`; he never comes again. Not finishing it: he does not come again either.
6. **His conversation** is a review's (`composeReview`, one hint an objective), as the followers' are: it records as a
   review does, pulls nothing, and streamlined mode does not replace it. He is offered only once some lesson is done.
7. **His figure** (`createFollower(materials, { look: 'safari' })`). Round 243's mannequin, built by the same code,
   with a palette by part: brown boots, long khaki socks, skin at the knees, forearms, hands, neck and head, khaki
   shorts and a lighter khaki shirt; a pith helmet (a sloping brim, a dark band, a dome and a knob) where the cap
   was; binoculars on the chest on a strap. In the plain material, lit as the land is; no white points. The void's
   look is unchanged and the default. He stands at his site on the road as the followers do, and is seen after his
   conversation going down a hole as every road character is (round 243).
8. **The map.** His sign is khaki with a small perched bird on it in place of a letter (`BirdMark`); his kind's tag is
   "Boidwatching"; the legend adds "The bird is somebody watching the boids." while he is on the map.

## Tests (pre-run)

`npm test -w server` (`boidwatcher.test.js`: the content; the draw's rate and the sites it may take; the second
meeting exactly at the tenth hop and never again; a road walked on the server until he comes, his conversation's
prompt, the second meeting reached by a site that is not the rails', its farewell), `npm test -w aesthetic`
(`boids.test.js`: the safari figure), `npm exec --workspace client -- vitest run`, `npm run build -w client`,
`node client/scripts/boidwatcher-check.mjs` and `node client/scripts/boids-check.mjs` (headless Chromium, phone
size, scripted provider).
