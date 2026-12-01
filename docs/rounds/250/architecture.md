# Round 250 architecture

**Conversational round.** Opened 2026-12-01 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It builds
on the landscape ([round 144](../144/architecture.md)) and its biomes ([round 160](../160/architecture.md),
[round 246](../246/architecture.md)). Rounds 249, 251 to 254 were under way in other sessions, which were told what
this round touches (`terrain.js`, `towns.js`, `graph.js`, `endless.js`, `boids.js`, `textures.js`, `palette.js`,
`world.js`, one line of `service.js`, one passage in `passages.yaml`); none of them edits those files except
`service.js` and `passages.yaml`.

- **Artifact (land):** `server/src/road/terrain.js` (`BIOME.plateau`, the `mesa` biome, `plateauMask`, `canyonOff`,
  `plateauAt`, `canyonAt`, the plateau and canyons in `baseHeightAt`, rock walls in `coverAt`), `towns.js` (`open`),
  `graph.js` (a site's `plateau`), `service.js` (a site's `biomeName`), `content/narration/passages.yaml`
  (`mesa_red_rock`).
- **Artifact (level):** `aesthetic/src/scene/endless.js` (layered rock on steep walls, `STRATA`),
  `aesthetic/src/ps1/textures.js` (`strata`), `palette.js`, `scene/world.js` (the `strata` material),
  `scene/boids.js` (two speed guards).
- **Tests:** `server/test/plateau.test.js` (new), `biomes-dungeons.test.js`; `client/scripts/map-shots.mjs` (a
  plateau's canyon and the Red Rock Desert, `$MAP_SHOTS`).

## The owner's request

"A cool additional biome would be 'chasm plateau', which essentially raises the heightmap to a uniform level, creating
plateaus and then digs long, deep riverine valleys into it. This should be independent of whether it's a desert, or
not. Of course if the plateau is high enough to trigger no trees it should follow the rule (we have a believable
biosphere here), but desert plateaus should also exist, which are rather brown like in old westerns."

## Decisions

1. **A plateau is an overlay on the land, not a cell of the biome table.** Round 246 reads a biome from how wet and
   how warm the country is, and the High Peaks from a third noise. A fourth very low noise (`BIOME.plateau.scale`,
   1.9 km) says where the chasm plateaus are; where it is over `cut` the land is drawn to the plateau's level, whatever
   the biome. So a plateau is jungle, woodland, steppe, redwood, emberwood, blossom or savanna country as the land
   around it is, and keeps that biome's trees, tints and name. About 15 to 23 % of the land within 12 km is plateau,
   by seed. There are none within 1.5 km of the origin (they come in over 600 m), so a new road starts in the country
   it always did, and none in the High Peaks.

2. **One level per plateau, in flat tiers, with a cliff at its edge.** The level is read from a fifth noise 3.2 km
   across, between 16 and 66 m, in tiers 12 m apart, each flat and stepping up to the next over a tenth of its share of
   the noise; so most of a plateau is level within a metre or two, and where two tiers meet there is a step. The noise
   is shaped so that most plateaus are low enough to be wooded (16 to 36 m), some are bare highland (36 to 58 m) and a
   few are under snow (over 58 m). This is the round's reading of "follow the rule": a plateau's ground takes the
   cover every ground takes at its height (`coverAt`, unchanged), so a high plateau is highland, firs on its high
   ground but not in the hot biomes, and snow over 58 m. Where the plateau noise comes in (over `soft`, about 70 m) the
   land rises to the level in a cliff. Out at sea there is no plateau; at a coast it stands over the water in a cliff.
   The land keeps a little of its own shape on the plateau (4 % of its hills, 60 % of its fine roughness).

3. **The canyons: long valleys cut down to a river, in two steps, as wide everywhere.** Where a sixth noise crosses its
   middle a canyon is cut: the river's bed (10 m either side of the line) at 1.6 m under the water, a lower wall to a
   bench at 55 % of the depth (10 to 22 m out), the bench (22 to 36 m), and an upper wall to the rim (36 to 50 m). The
   noise is stretched 2.4 times along a direction drawn from the seed and read through two warps, a broad one (600 m,
   2.4 km across) that swings the valleys round and a small one (80 m) that makes them meander; so the line runs in
   long valleys about 470 m apart, not rings. **The distance to the line is a true distance** (`canyonOff`): Newton
   steps from the point to the line, so a canyon is as wide where the noise is steep as where it is flat. Two earlier
   tries are in [`findings.md`](findings.md): the noise's offset alone gave canyons of every width and stripes, and a
   direction that turned over the land swept the whole pattern round the world's origin. The canyons reach a little
   past the plateau's foot (`reach`), so a river runs on out of the plateau and fades into the lowland.

4. **The walls are bare, layered rock.** On a plateau (or where its canyons reach) a face steeper than 1.1 (rise over
   run) is `highland` at any height, as the High Peaks' steep faces are bare rock (round 246). No new cover: every
   reader of `coverAt` sees the six covers it knew. The level lays such a cell, where its corners differ by more than
   0.8 of its side, with a new texture of level beds of pale, buff and dark stone (`strata`), its rows by height (14 m
   to the texture) and its columns along the wall, so the beds run level along a canyon's walls; its tint is the
   biome's for high ground or a warm grey. The map draws the walls in the colour of high ground (a cliff of grey, or
   red in the Red Rock Desert).

5. **The desert of a plateau is the Red Rock Desert (`mesa`), brown like a western.** Where the desert (hot and dry)
   is on a plateau, `biomeAt` gives the tenth biome, `mesa`, "Red Rock Desert": no sand and no dunes (the dunes give
   way over the plateau), but brown-orange earth (the sand texture under a rust tint), red rock where it is high or
   steep, cacti and scrub, cottonwoods (the round tree) and scrub on the river's banks, no firs, very few trees. A hot,
   dry plateau stands no higher than 50 m (`dryTop`), so it is never under snow: its top is earth or red rock. A
   savanna or steppe plateau keeps its own look. The other biomes on a plateau keep theirs.

6. **A site knows it is on a plateau.** The graph is untouched in its rules: a site is the flattest of ten points of
   its cell on dry ground (the river is water, so no site stands in one), and the ways across a canyon are the forced
   ways (a ford or a pass) that the graph already makes. A site on a plateau carries `plateau: true` (a site elsewhere
   is as it was), and its place card reads "Chasm Plateau · Woodland" (`biomeName`). An arrival in the Red Rock Desert
   has the narrator's passage `mesa_red_rock`, at the half length round 254 asks for.

7. **No settlement stands in a canyon.** A settlement's plot is read at points 44 m apart, which could step over a
   canyon's river and then fill it in levelling the plot (a town, Mudley, did on seed 7). `createTowns` takes
   `open(x, z)`, and the terrain says no within 62 m of a canyon's middle.

8. **The boids keep their least speed.** The flight test of round 248 failed on the new land: a boid pushed out of a
   trunk lost the inward part of its speed and fell under the least speed (a hunter too). A flier pushed out of a trunk
   now keeps its least speed along the trunk's side, and a flier stopped by rising ground keeps it by climbing.

9. **Games already under way get the new land.** As in round 246: the land is a function of the seed. Within 1.5 km
   of the origin nothing changes; beyond it a site may now stand on a plateau, and a few settlements that stood across
   a canyon are gone or elsewhere.

## Status

Built on `claude/chasm-plateau`, from `main` at round 248. **Not merged, not deployed.** Round 254's session asked that
no session push `main` (a push deploys) and that it be told when a round is merged.

## Amendment (2026-12-01): merged and deployed

`main` (rounds 249 to 254) was merged into the branch, the Red Rock Desert's passage cut to the halved passages'
length; on the owner's word ("Yes, merge and deploy") `main` was fast-forwarded to the branch and pushed, which starts
the deploy (the Pages workflow and Render).

## Outcome (2026-12-01)

Built as decided; see [`findings.md`](findings.md). The suites pass (the server's `runner …` tests fail under the full
suite's load and pass alone, as on unchanged `main`). Seen as pictures of the level in the desktop app's browser pane
and as the map's pictures in Node; **not played in the game, not on a phone**.
