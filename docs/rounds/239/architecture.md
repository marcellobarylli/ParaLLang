# Round 239 architecture

**Conversational round.** Opened 2026-11-29 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It builds
the lore book's "What grows in the void" (added the same day) into the pull of round 213 and 215.

- **Artifact:** `server/src/road/mushrooms.js` (`MUSHROOM`, `ringAround`, `mushroomsOf`), `client/src/land.js`
  (`land.mushrooms`), `client/src/mushroomMark.js` (the map's mushroom), `client/src/pullEvent.js` (`mushrooms`,
  `PULL_EVENT.ring`), `client/src/components/PullEvent.jsx` (the `ring` phase), `client/src/components/Road.jsx` (the
  map), `aesthetic/src/scene/endless.js` (`createMushrooms`), `client/src/scene/roadView.js` (the level); tests in
  `server/test/mushrooms.test.js`; the ring's checks in `client/scripts/pull-check.mjs`.

## Decisions

1. **Which sites.** A pull moves the ground only within its radius (2.4 cells, 211 m) of a pulled site: each site's
   bump is compactly supported (pulls.js). The ring of a pull is found by walking the ways out from every site pulled
   so far, through the sites that moved, and stopping at the first that did not: those are the "first adjacent nodes
   that have not experienced a height change".
2. **Every pull its ring, for good.** The mushrooms are a pure function of the graph and the save's `pulled`, as the
   ground is: ring k is worked out from the pulls up to k, and a site already ringed is not ringed again. An earlier
   ring that a later pull reaches sinks with the ground and stays. Nothing is saved; the server is unchanged.
3. **Size.** 5 × the tallest tree (`TALLEST_TREE`, 13 m): 65 m tall, cap about 23 m across the radius, stem about
   4.9 m. On the map, where a tree is 2 pixels, a mushroom is 10 pixels.
4. **Off the site.** A mushroom stands 2.4 stem-radii (about 12 m) off its site, in the direction with the most room
   between the site's ways, leaning outward from the pulled land, so the place where a character waits and its ways
   stay clear. Its cap overhangs the site.
5. **The asset is built in code**, as the road's own trees are (ASSETS.md): a stem in three rings that swells and
   narrows, a domed cap in three bands with a crown, and dark gills under it; pale, as the lore book's mushrooms are;
   about 150 triangles each, all of a level's in one mesh. No model file was found or made.
6. **The animation.** A new phase `ring` between `buckle` and `after` (amended: it was between `web` and `rest`): the ring goes round from the east in 3.6 s, each
   mushroom pushing out of the ground over 1.5 s (a dark patch opens first; it shakes, overshoots and settles; nothing
   below its foot is drawn). The rings of earlier pulls stand from the start, coming up with the map.
7. **Permanent.** On the road's map (the SVG, under the sites' marks) and in the 3D level (the endless world's scene,
   not its chunks, so they are not rebuilt as the camera moves; the fog hides those beyond it).

## Amendment (2026-11-29): after the land sinks

The owner, after the deploy: "the order is that they should emerge after the ground sinking". The order is now: the
map, the web, the journey, the land sinking, then the ring; then the way on. The ring stands on the sunken land.

## Tests

`npm test`; `npm run build -w client`; `node client/scripts/pull-check.mjs docs/rounds/239/shots`.
