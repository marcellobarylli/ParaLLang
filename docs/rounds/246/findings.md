# Round 246 findings

## Question

Can the road's endless land have more kinds of country (a desert, redwoods, very high mountains and others), and
villages and towns that are part of the landscape: founded only where the fractal land is flat enough, levelling
their own plot, their streets a square grid hooked into the graph with a site and a conversation at every crossing,
drawn in the level in a medieval manner (thatch and a shrine for a village, the old temples' stone for a town) and on
the road's map, with characters who know they are in one?

## Finding

Yes, in tests and in headless Chromium at a phone's size. **Not on a phone, and no model was called.**

- **Biomes.** Nine where there were three: over twelve seeds, within 12 km of the origin, Jungle 22.5 %, High Peaks
  13.3 %, Desert 12.1 %, Redwood Forest 10.7 %, Steppe 10.4 %, Savanna 9.2 %, Emberwood 7.8 %, Blossom Groves 7.7 %,
  Woodland 6.3 %; every one of six test seeds has all nine within 12 km. Every road still starts in the jungle. The
  highest ground found for seed 4242 within 14 km is 250 m (it was 118 m at most; the rule allows about 310 m).
  ([desert](shots/level-01-desert-meadow.jpg), [an oasis](shots/level-02-desert-forest.jpg),
  [redwoods](shots/level-03-redwood-forest.jpg), [emberwood](shots/level-04-emberwood-forest.jpg),
  [blossom](shots/level-05-blossom-forest.jpg), [savanna](shots/level-06-savanna-meadow.jpg),
  [peaks](shots/level-07-peaks.jpg); on the map: [desert](shots/map-4242-desert.png),
  [redwoods](shots/map-4242-redwood.png), [emberwood](shots/map-4242-emberwood.png),
  [blossom](shots/map-4242-blossom.png), [savanna](shots/map-4242-savanna.png), [peaks](shots/map-4242-peaks.png).)
- **Where settlements are.** Over the same twelve seeds, 0.21 settlements a region of 704 m (regions of open sea and
  of mountains have none), about two villages to a town (1070 and 537 in 7500 regions). The nearest town to the
  origin is 5 to 34 sites away over twenty seeds, 13 at the median. 178 of 200 seeds have the village near the start
  (89 %), two or three sites from it; the rest start on ground with no plot for one.
- **Flat enough, then levelled.** Every settlement outside the home region stands on land whose own heights differed
  by at most 13 m (a village) or 20 m (a town), all between 2.5 m and 35 m over the water; under it the ground keeps
  13 % of that, and the land returns to its own over 80 m with no step.
- **The grid in the graph.** A settlement's sites are its cells' middles; every two crossings side by side are joined
  by a `street` and none diagonally; every settlement has a way out to the country; no way within two cells of a
  settlement passes through a house or a feature; nothing grows on a street, a house or a field. No cell that had a
  site lost it, and reading the first two rings of a new graph is still inside the old test's 400 ms.
- **The level.** [A village's shrine from its crossing](shots/level-08-village-shrine-from-its-crossing.jpg),
  [a lane](shots/level-09-village-lane.jpg), [the village from above](shots/level-10-village-from-above.jpg);
  [a town's street](shots/level-11-town-street.jpg), [its temple](shots/level-12-town-temple-from-the-street.jpg),
  [its market](shots/level-13-town-market.jpg), [from above](shots/level-14-town-from-above.jpg),
  [at dusk](shots/level-15-town-at-dusk.jpg). The level holds 27 000 to 40 000 triangles in these pictures (simple
  trees) and 47 400 in the game at the village with the tree models, inside the style's 64 000.
- **The map.** [The start and its village](shots/map-4242-start.png), [the village](shots/map-4242-home-village.png),
  [a town](shots/map-4242-town.png), [from the farthest scale](shots/map-4242-town-far.png). A picture is painted in
  90 to 300 ms.
- **The game.** A learner walked on the server from the start to the village's nearest crossing (two walks, seed
  4242); the browser then opened that game: the hub reads "Tallow Way at Turnip Lane, Marrowbridge" and "Village of
  Marrowbridge · Jungle" ([hub](shots/20-game-hub-at-a-village-crossing.jpg)), the level has the cottages down the
  lane ([level](shots/21-game-the-village-in-the-level.jpg)), the map shows the village under the sites' marks
  ([map](shots/23-game-the-map-at-the-village.jpg)), and the greeting's prompt carried the setting
  ([conversation](shots/22-game-a-conversation-in-the-village.jpg)).

## Method

- `server/test/towns.test.js` (12 tests) and `biomes-dungeons.test.js` (rewritten for nine biomes), over several
  seeds each; the measures above are from scans of the same functions (`createTerrain(seed).towns`, `biomeAt`).
- `client/scripts/level-shots.mjs`: the level alone in headless Chromium (software WebGL, 960 by 600), the camera
  put at places found on the same land in Node. `client/scripts/map-shots.mjs`: the map's picture in Node.
- `client/scripts/town-check.mjs`: the built client against the real server code with the scripted provider, at
  390 by 844.
- The road's older browser checks were run again on the new land: see Results.

## Results

| Suite | Result |
|---|---|
| `npm test -w server` | 680 of 680 (668 before; 12 new) |
| `npx vitest run` in `client/` | 447 of 447, 50 files |
| `npm test -w aesthetic` | 98 of 98 |
| `node client/scripts/town-check.mjs` | 6 checks, 0 problems |
| `npm test --prefix mobile` | not run: the app reads none of the changed code |

**After the merge with `main`** (rounds 244 and 245, the boid flocks and the follower of the boids): server 684 of 684,
client 447 of 447, aesthetic 106 of 106; `town-check.mjs` 6 checks, `boids-check.mjs` 6 and `boidwatcher-check.mjs` 8,
all passing. Three of round 244's tests had looked for bare ground within 1200 m of seed 4242's origin, where the new
biomes leave none; their search now goes on further out.

**The deploy** (`main` at `c3e9784`): CI and the Pages workflow succeeded on GitHub, where the whole of `npm test`
runs (the mobile app's tests too), and Render's deployment reports success. Read from GitHub's API; the live page and
the hosted server were not opened (`tools/check_hosted.py` needs the server's token).

The road's older browser checks, run on the new land (seed 4242):

| Check | Result |
|---|---|
| `pull-check.mjs` (round 213) | 30 checks pass |
| `abyss-check.mjs` (round 243) | 27 checks pass |
| `travel-check.mjs` (round 176) | 3 checks pass, once the library's way to the road answers the title's level question (it had stopped at the title since round 216: a new game's journey button waits for that answer) |
| `models-check.mjs` (round 162) | 3 pass, 1 fails: the level at the first site holds 68 377 triangles against the style's 64 000. Round 195 recorded the same failure at 70 732 on `main`; it is not this round's. The check now goes in by the library's way too |
| `road-shots.mjs` (round 144), `dungeon-node-check.mjs` (round 160) | not run to any check: both look for the world map's "Enter" button, which the title has not had since round 175. Left as they are |

## Decision

Kept as built; see [`architecture.md`](architecture.md) for the nine decisions. Three things were corrected on the
way: the peaks first covered 29 % of the land (the noise's cut was read off its quantiles, and is now 13 %); a town
was first as far as 51 sites from the start for some seeds (a town's relief went from 17 to 20 m and more regions
try for one); and a crossing looked bare from where the camera stands in a conversation (the houses along a street
start 19 m from a crossing), so each open corner plot of a crossing now has a house; these, the well and the fountain
were then moved out of the line a walk takes when it turns at a crossing (it is rounded off, about 9 m inside the
corner).

## Evidence

- Pictures: [`shots/`](shots/) (`level-*.jpg` the level alone, `map-*.png` the map's picture, `2*-game-*.jpg` the
  game).
- Tests and checks: as under Results. `client/src/scene/__tests__/townWalk.test.js` holds the camera's circle round
  a crossing and its rounded walk through one clear of every house and feature.

## Claim boundary

- Headless Chromium with software WebGL, **not a phone**: the cost of a town on a real phone is not measured.
- **No model was called**: that a character speaks as someone at home in a village is what the prompt asks, not
  something heard.
- A town was looked at in the level alone and on the map; **in the game only a village was walked to** (the nearest
  town is a median 13 sites from the start).
- The High Peaks were seen from the ground at one place and on the map; no walk was made through them. Few ways
  there are natural, so the graph in them is mostly its forced ways.
- Settlements cannot be told apart on the map at the scale of the whole journey (about 30 km across).
- A game already under way gets the new land (decision 9). No such save was opened: that its sites stay valid is
  tested; how its walked country looks now is not seen.
- The new trees have no models: near the camera a redwood or an ember tree is the simple shape beside modelled
  trees.
- The mobile app is untouched; its tests ran only in CI, where they pass.

## Open items

- **The faith's sign.** The gilded disc on the shrine and the temple is this round's invention; the owner has not
  said what the one faith's sign is.
- **Names.** The settlements' and streets' names come from pools written this round in the style guide's voice; the
  owner has not read them.
- A walk through a town in the game, and a conversation in one against the live model.
- Models for the five new trees, if the owner wants them near the camera.
- `road-shots.mjs` and `dungeon-node-check.mjs` have not run since the title changed in round 175; the road has no
  end-to-end check of a new game from the title to a second site until one is repaired.
- The first site of seed 4242 is over the triangle budget with the tree models (68 377), as before this round.
- The boid flocks (round 244) keep out of the trees and the great mushrooms; nothing keeps them out of a house or a
  temple's towers. Not looked at.
