# Round 250 findings

## Question

Can the endless land have chasm plateaus: land raised to one level and cut by long, deep river valleys, in any biome,
following the land's rules for trees and snow, with a desert variant that is brown like a western?

## Finding

Built. Chasm plateaus cover about 15 to 23 % of the land beyond 1.5 km of the origin, in every biome but the High
Peaks. A plateau is level (within 4 m over 120 m in at least 70 % of patches; the rest take in a 12 m step between
tiers), stands over the land in a cliff, and is cut by long, meandering canyons about 470 m apart: a river 20 m wide at
the bottom, a wall, a bench, a wall, about 100 m rim to rim, walls of layered rock. Most plateaus are wooded, some bare
highland, a few snowy, by the land's own rule. The desert on a plateau is the Red Rock Desert: rust earth, red layered
rock, cacti and scrub, no dunes and never snow. Seen in pictures of the level and the map; **not played in the game,
not on a phone**.

## Method

- Scratch scripts (not kept): a hillshaded top view of a seed's land coloured by cover and biome, and statistics over
  five seeds (1, 7, 42, 4242, 77): the share of plateau, the flatness of 120 m patches, plateau tops by cover.
- `server/test/plateau.test.js` (new, 8 tests) and the updated `biomes-dungeons.test.js`.
- The level's pictures: `client/scripts/lib/level-entry.js` bundled and served from a scratch server, opened in the
  desktop app's browser pane, each picture posted back from the canvas (Playwright is not installed on this Mac).
- The map's pictures: `client/scripts/map-shots.mjs 4242` with `MAP_SHOTS` set.

## Results

| Seed | Land within 12 km that is plateau | Red Rock Desert | Level patches: median spread / 90th percentile | Plateau tops wooded / highland / snow (points) |
|---|---|---|---|---|
| 1 | 17 % | 2.5 % | 1.0 m / 12.5 m | 985 / 313 / 55 |
| 7 | 16 % | 2.7 % | 1.0 m / 7.4 m | 910 / 361 / 70 |
| 42 | 16 % | 2.1 % | 1.0 m / 11.4 m | 1002 / 187 / 44 |
| 4242 | 24 % | 4.0 % | 1.0 m / 12.4 m | 1529 / 353 / 144 |
| 77 | 20 % | 3.3 % | 1.1 m / 11.4 m | 964 / 485 / 96 |

(The share and the tops were measured before the dry cap of decision 5, which lowers only hot, dry plateaus over 50 m.)

**The canyons, three tries.**

| Try | What | What it did |
|---|---|---|
| 1 | The canyon where a warped fBm crosses 0.5, its width by the noise's offset | Rings round lakes; widths of every size |
| 2 | The noise stretched along a direction that turns over the land | Parallel stripes, then canyons 8 times too narrow: a turning direction rotates the whole pattern round the world's origin, so 15 km out a metre of walking swept it by about 34 m |
| 3 | A fixed direction of the seed's and two warps; the distance to the line by Newton steps, in the world's own coordinates | Long meandering valleys of one width; a step of 3 m changes the distance by no more than 3 m at 98 % of points (tested) |

| Check | Result |
|---|---|
| `npm test -w server` | 696 pass; the 2 or 3 `runner …` tests fail under the whole suite's load and pass alone, as on unchanged `main` |
| `server/test/plateau.test.js` | 8 pass: none near the origin; in 7 or more biomes, not the peaks; level; canyons to water with rock walls and a true distance; a river followed 600 m and more; the Red Rock Desert's look, trees, no dunes, no snow; the land's rules; sites |
| `npm test -w aesthetic` | 113 pass (the flight test failed before decision 8) |
| `vitest run` (client) | 452 pass |
| A town across a canyon | Mudley (seed 7) had filled a river in; with `open` no settlement stands within 62 m of a canyon's middle |

## Decision

Kept as built ([architecture](architecture.md)). The snow line is the land's own (58 m) on every plateau but a hot,
dry one, which stays under 50 m so that the desert plateaus are brown and red, as asked.

## Evidence

- [A canyon from its river](shots/01-a-canyon-from-its-river.jpg): layered walls, a grassed bench, the river.
- [Across a canyon from its rim](shots/02-across-a-canyon-from-its-rim.jpg) (savanna and steppe country, seed 4242).
- [A canyon from above](shots/03-a-canyon-from-above.jpg): the plateau's highland top, two walls and the bench.
- [The Red Rock Desert's canyon](shots/04-red-rock-desert-canyon.jpg) and [its top](shots/05-red-rock-desert-top.jpg).
- [A red rock plateau over the dunes](shots/06-red-rock-plateau-over-the-dunes.jpg): the desert's sand below, the
  plateau's cliff behind.
- The map: [the Red Rock Desert](shots/07-map-red-rock-desert.png), [a wooded plateau and its canyon](shots/08-map-wooded-plateau.png).
- [Seed 7 from above, 24 km](shots/09-seed-7-from-above-24km.png) (the scratch hillshade: blue water, greens by cover,
  grey highland, white snow, sand for the desert, rust for the Red Rock Desert).

## Claim boundary

- Pictures of the level alone and of the map; the game was not played, the walk along a forced way down a canyon's wall
  was not seen, and nothing was seen on a phone.
- The cost of the height function grew where the canyons' noise is near its middle (up to about 13 extra noise reads
  a point); the server's graph test (`the first two rings of a new graph`, under 400 ms) passes, but a chunk's build
  time in the game was not measured.
- No Codex critique.

**Deployed** (2026-12-01): `main` at `f1f77d1`; the Pages deploy (run 166) and CI (run 426) succeeded. Render's
deploy of the server was not checked.

## Open items

- A forced way across a canyon goes straight down and up its walls (slopes of 1 to 3). The graph has no rule against
  it; whether the walk looks right was not seen.
- The narrator has a passage for the Red Rock Desert only; an arrival on another plateau is told as its biome is.
