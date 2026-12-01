# Round 246 architecture

**Conversational round.** Opened 2026-11-30 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It builds
on the landscape and its graph ([round 144](../144/architecture.md)), the biomes ([round 160](../160/architecture.md)),
the map's picture ([round 147](../147/architecture.md)) and the pulls ([round 213](../213/architecture.md),
[round 243](../243/architecture.md)). The round-log skill is not installed in the cloud session this round was built
in: the records are written by hand in its form. Two forks of the session built the map's half and the server's half
beside the level's; rounds 243 to 245 were under way in other sessions, which were told what this round touches.

- **Artifact (land and graph):** `server/src/road/towns.js` (new: `TOWNS`, `createTowns`), `terrain.js` (`BIOMES`,
  `BIOME.table`, `BIOME.peaks`, `BIOME.dunes`, `baseHeightAt`, `towns`), `graph.js` (a settlement's crossings, the
  `street` way, `candidates`).
- **Artifact (server):** `server/src/road/characters.js` (`placeName`), `encounters.js` (the scene and its `setting`),
  `service.js` (a site's `town`, the arrival's `town` fact), `server/src/learning-service.js` and
  `server/src/llm/prompt-builder.js` (the setting in the turn's data), `server/src/narration.js`,
  `content/narration/passages.yaml`; tests in `server/test/towns.test.js` (new) and `biomes-dungeons.test.js`.
- **Artifact (level and page):** `aesthetic/src/scene/town.js` (new: `buildSettlement`), `endless.js` (the new trees,
  the desert's ground, fields and yards, a chunk's settlement), `aesthetic/src/ps1/textures.js` (`sand`, `thatch`,
  `daub`, `cobble`), `palette.js`, `world.js` (their materials, and `tiles`); `client/src/roadMap.js`,
  `client/src/components/Road.jsx` (`townLine`), `client/src/scene/roadView.js`; checks `client/scripts/level-shots.mjs`,
  `map-shots.mjs` and `town-check.mjs` (all new).

## The owner's two questions

**Are there textures and assets for deserts?** There were none. The level had eighteen textures, all made in code
(`textures.js`): the temples' stone, laterite, reliefs and roof tiles, grass, water, bark, leaves, snow and rock. Sand
was the grass texture under a tint (the shore). This round adds four textures in the same manner (wind-rippled sand,
thatch in courses, a timber-framed bay of daub, cobbles) and no image files.

**How does the graph generation work?** As round 144 built it (`graph.js`): the landscape is a pure function of the
seed, and the graph is read off it, nothing stored.

- **Sites.** The plane is cut into square cells of 88 m. In each cell ten hashed points are tried and the site is
  the flattest one on dry ground; a cell of open water has none. A site's id is its cell, `"i,j"`.
- **Ways.** Two sites in touching cells are joined when the ground between them is easy (little water, no steep
  climb): each way is the cheapest of three gently bowed lines, and it is kept when it costs little more than its
  length. At most one diagonal crosses a square of four cells, so ways never cross.
- **Forced ways.** Every site also keeps the cheaper of its ways to the next site north and the next site east,
  however hard (a ford, a pass, a ferry over cells with no site), so no walk is boxed in.

So the graph was already a lattice with a random point per cell and a rule for which lattice edges exist. That is
what makes the owner's "simplest option" very simple (decision 3).

## Decisions

1. **Six more biomes; a biome is read from two noises.** Round 160 chose among three biomes with one very low noise
   (how wet the country is). A second one, how warm, makes a table of three by three (`BIOME.table`):

   | | cool | mild | hot |
   |---|---|---|---|
   | **wet** | Redwood Forest | Jungle | Jungle |
   | **middling** | Emberwood | Woodland | Blossom Groves |
   | **dry** | Steppe | Savanna | Desert |

   Round the origin the country is the jungle as before. A third noise raises the **High Peaks** (decision 2). A
   biome may now also name the trees of one kind of ground (`treesBy`: a desert's oases and shores grow palms),
   whether its high ground is fir country (`firs`), the ground's material (`ground`: a desert is sand), its trees'
   colour on the map (`crown`) and whether it can be settled (`settled`). Five trees are new, drawn as simply as the
   first five: a redwood (27 to 48 m, a great trunk bare for half its height and a narrow crown of stacked cones), an
   ember tree and a blossom tree (the round tree in autumn's and in blossom's colours), an acacia (a thin trunk and a
   flat crown) and a cactus (a ribbed column, the tall ones with arms). They have no models in the tree file: a chunk
   with models draws them as the simple trees they are everywhere else. `TALLEST_TREE`, the measure of a pull, is
   still 13 m: it is taken from the first five trees, by name.

2. **The High Peaks change the land's heights; nothing else does.** Where the third noise is high the land rises by
   up to 190 m in sharp ridges (ridged noise on the land's own warped coordinates), so the highest ground is about
   310 m where it was 118 m. There are none within 1.3 km of the origin. Above 58 m the peaks are snow, and a face too
   steep to hold it is bare rock (`coverAt`). A desert has dunes (long crests up to 7 m, above the shore). The other
   new biomes leave the heights alone.

3. **A settlement is the landscape's own, and it levels its plot** (`towns.js`). The plane is cut into regions of 8
   by 8 graph cells. A region tries for a settlement by a hashed draw, a village (2 by 2, 3 by 2 or 2 by 3
   crossings) or a town (3 by 3 to 4 by 4), on a rectangle of whole cells that keeps one cell from the region's edge,
   so two settlements never touch. Up to sixteen hashed rectangles are tried, and the first on ground that is
   **flat enough** is taken: every height at its crossings and halfway between them (and half a cell beyond) is at
   least 2.5 m over the water and at most 35 m, and they differ by no more than 13 m for a village and 20 m for a
   town. A town that finds no ground in three quarters of its tries looks for a village's. A region with no such ground has
   no settlement, and the High Peaks have none. The ground is then **adjusted**: under the settlement and 24 m round
   it the height is drawn to the mean of those heights, keeping 13 % of its own shape, and over the next 80 m the
   land comes back to its own (`settle`). The fractal landscape still decides where a settlement can be.

   **The village near the start.** The region round the origin always looks for a village: every rectangle that
   leaves the origin's cell and its eight neighbours alone is tried and the flattest is taken, with a looser rule
   (shallows are filled in), since the land round the origin is already lifted and gentle. A new game has a village
   two or three sites from its first.

4. **The grid is hooked into the graph by the simplest rewiring** (`graph.js`). The graph is already one site a
   cell. In a settlement's cells the site is not the flattest hashed point but the cell's middle, so the sites are
   the crossings of a square grid of streets 88 m apart, and the ids do not change. Inside the rectangle the ways are
   that grid and nothing else: two crossings side by side are always joined, by a straight way of the new kind
   `street`, and no diagonal joins two crossings. **At the rectangle's edge nothing is rewired**: a crossing on the
   edge has a way to a site outside wherever the landscape's own rule gives one (an easy natural way, or the forced
   way north or east), drawn straight so that it comes in between the houses, and a diagonal leaves a settlement only
   at one of its four corners. So a settlement needs no gates and no special cases in what reads the graph: routes,
   the frontier, the pulls and the fairy rings see sites and ways as before. A crossing carries
   `town: { id, kind, name, place, feature, crossings }`.

5. **What stands in a settlement is laid out once, as positions** (`layoutOf`), and each reader gives it a look.
   Houses stand along both sides of every street, set back, with the first 19 m from each crossing left open, so the
   four corners of a crossing are a small square. The camera circles a site at 9 m, and a walk that turns at a
   crossing is rounded off to pass about 9 m inside the corner (`roadPath.js`), so what stands in a corner plot keeps
   11 m and more from both streets: a house in most of them (so a crossing has roofs round it, which the first build
   lacked), or a feature. A village has a
   **shrine** at one corner of its main crossing, a well at another and haystacks behind the houses; a town has a
   **temple** in the middle of the block beside its main crossing (the houses of the street before it leave a gap for
   the approach, flanked by two lions), a fountain, market stalls at two crossings and inscribed stones at two more.
   Strips of fields (corn, greens, ploughed earth) lie round a village, fewer round a town. Trees and undergrowth
   keep off streets, plots, features and fields; some grow in the gardens behind the houses.

6. **The look: medieval, with the temples' stone for the towns** (`town.js`). A village is cottages and barns of
   timber-framed daub under steep thatch, on earth lanes. A town is houses of two and three storeys, stone or
   laterite below and jettied timber frame above, under tiled roofs, some with their gable to the street, on cobbles.
   **The holy places are the one faith's** (the lore book's religion of the place below, round 168), and are made to
   read as holy without being a church: both stand raised on a stepped laterite plinth and carry a gilded disc at
   their tip. The shrine is a small stone cell with a relief course under a two-tiered thatched spire, with pennants
   by its steps. The temple is a walled court with a gate, a stepped platform and five lotus-bud towers in a
   quincunx, the middle one 19 m: the `prang` of `scene/temple.js`, the towers of the Angkor Wat level, in its
   sandstone, laterite and relief textures; the inscribed stones use the old temples' glowing inscription. **The
   gilded disc is this round's own invention**, a placeholder for the faith's sign until the owner names one.

7. **On the map** (`roadMap.js`): streets, fields by crop, and every house as a roof standing over its ground the
   way a tree does (straw for a village, tile red for a town), the shrine and the temple taller with a gilded tip.
   A biome's trees have its colour. Heights over 70 m are drawn at three tenths of their excess (`drawnHeight`, the
   one function every height goes through, round 243's): a peak of 310 m is drawn 142 m tall, or it would stand
   higher than the picture. Heights up to 70 m, and the abyss, are drawn as before.

8. **The characters know where they are.** A crossing's name is its corner and its settlement ("Pudding Lane at
   Tallow Row, Nether Wattle"; names are drawn from pools in the style guide's voice, fixed by the seed). The road's
   view gives a site its `town`, and the place card reads "Village of Nether Wattle · Jungle". An arrival at a
   crossing has the fact `town`, and the narrator has written passages for a village and for a town. The
   conversation's scene is the corner "in the village of Nether Wattle", and every turn's data carries a `setting`:
   what kind of place it is, its name, what stands at this crossing, and that the character lives or works here and
   speaks as someone at home in it. Authored encounters have no setting and their prompts are unchanged.

9. **Games already under way get the new land.** No version of the world is kept in a save: the land is a function
   of the seed, and this round changes that function. Every site id stays valid and no cell that had a site loses
   it; a settlement's sites move to their crossings, and beyond the home jungle the biome of a place may be another.
   Within 620 m of the origin the heights are as they were except under the village near the start. A journey
   already walked is drawn along today's ways where they still join its sites and straight between them where they
   do not, as it is for any two sites a walk jumped between.

## Tests

- `server/test/towns.test.js` and `biomes-dungeons.test.js`: see [`findings.md`](findings.md) for what they hold and
  the counts.
- `client/src/__tests__/roadMap.test.js` (heights under 70 m unchanged, a peak inside the picture, a street, a field
  and a roof at a settlement, a land without settlements as before), `narration.test.jsx` (the place line),
  `pullEvent.test.js` (a settlement's cell tries one point), `scene/__tests__/townWalk.test.js` (the camera's
  circle round a crossing and its rounded walk through one keep clear of everything built).
- `aesthetic/test/models.test.js` (the new trees are the level's own shapes).
- In headless Chromium: `client/scripts/level-shots.mjs` (the level alone: each biome, a village, a town),
  `client/scripts/map-shots.mjs` (the map's picture, in Node) and `client/scripts/town-check.mjs` (the game: a
  learner walked to the village near the start).

## Status

Built on `claude/modest-euler-40z2rx`. **Merged to `main` on the owner's word** ("Deploy when done", 2026-11-30),
after `main` (rounds 244 and 245) was merged into the branch; the deploy is `main`'s own (the Pages workflow and
Render). See [`findings.md`](findings.md) for the merged build's results. **Deployed:** `main` is at `c3e9784`;
CI runs 46539445957 and 46539442761 and the Pages run 46539445964 succeeded, and Render's deployment "main -
parallang" reports success (read from GitHub's API). The hosted check (`tools/check_hosted.py`) needs the server's
token, which the session does not have, so the live page and server were not looked at.

## Amendment 2026-11-30: the follower of the boids at a crossing (on the branch, not deployed)

The boid flocks session answered a question of this round after the deploy: its follower of the boids (round 245) is
a person of the road and should know when he stands in a village or a town; only a follower of the void should not.
The merge had left both without a setting. `settingOf` takes `{ visitor }`: at a crossing the follower of the boids
gets the scene (the corner, "the village of ...") and the setting with its last sentence changed: he does not live
here, is passing through, and knows what kind of place it is and what stands in it. A follower of the void is as
before. Server suite 684 of 684; his definition was built at a crossing of seed 4242's village and read. **On
`claude/modest-euler-40z2rx` only**: the owner's word to deploy was for the build before it.

## Amendment 2026-12-01: a sunk village's streets (on the branch, not deployed)

The owner asked how what is built behaves when the land sinks. Measured on seed 4242's village (51 houses, its
ground 18 m over the sea): a house stands on the pulled ground, lower by as much as its ground is, until that ground
is under the sea's level, and from then on it is left out, as a tree is (`standsDry`); with two of its six crossings
pulled once, 35 houses are left; with all six, none. On the map a roof rides down with its ground during the pull's
event and is no longer painted once that ground is under. **A fault was found:** a street was laid at the sea's
level over drowned ground, so after one pull the lanes lay on the water, after two they hung up to 20 m over the sea
that round 243 drags down, and after three up to 67 m over the abyss. A street now lies on the ground only, and a
length whose ground is all under the sea's level is left out (`aesthetic/src/scene/town.js`); `aesthetic/test/town.test.js`
(4 tests, new) fails on the build that is deployed and passes with this. Aesthetic suite 110 of 110. Not seen in a
browser. **Two things are as built and are the owner's to decide:** whether a drowned village should stay standing
in the water (and on the abyss's bed) instead of vanishing; and that a conversation at a drowned crossing is still
told it is in a village of thatched cottages.

## Amendment 2026-12-01: a drowned village stays standing (the owner)

The owner, on being told that a house was left out once its ground was under the sea's level: "would be cool if the
houses stay and don't disappear once they are below sea level", and that the branches be deployed.

- **In the level** (`aesthetic/src/scene/town.js`): nothing built is left out for the sea any more. A house, the
  shrine, the temple and every feature stand on the pulled ground wherever it is: in the water after a pull (the
  sea is see-through, so the village shows under it, its roofs out of the water where it is shallow), and on the bare
  bed of the abyss once the sea is gone. Lanes lie on that ground too. The shrine's plinth and the temple's walls and
  platform reach down to the lowest ground under them, since pulled ground tilts. Trees on drowned ground are still
  gone (round 215's rule, unchanged).
- **On the map** (`client/src/roadMap.js`): what is built is looked up under the sea too, and a building is painted
  for as much of it as stands over the water (`BUILT[...].tall`, metres: a cottage 5.5, a town house 8 to 10.5, the
  shrine's spire 11, the temple's middle tower 23); under deeper water, and in the abyss's black, it is not seen.
  During a pull's event a roof rides down with its ground and goes under as the water rises over it.
- **Tests:** `aesthetic/test/town.test.js` (after one, two and three pulls every roof, wall and lane of the village
  is still there, on the sunk ground), `client/src/__tests__/roadMap.test.js` (after one pull roofs show over the
  sea; after two nothing does). Server 684 of 684, client 449 of 449, aesthetic 110 of 110; `town-check.mjs` 6,
  `pull-check.mjs` 30 and `abyss-check.mjs` 27 checks pass in headless Chromium.
- **Seen** in the level alone, in headless Chromium: [after one pull, from above](shots/level-16-village-after-1-pull-from-above.jpg),
  [from its crossing](shots/level-17-village-after-1-pull-from-its-crossing.jpg);
  [after three, from above](shots/level-18-village-after-3-pulls-from-above.jpg),
  [from its crossing, on the abyss's bed](shots/level-19-village-after-3-pulls-from-its-crossing.jpg). Not seen in the
  game after a real pull, nor on a phone.
- **Still as built:** a conversation at a drowned crossing is told it is in a village of thatched cottages, with no
  word of the water.
- **The other sessions' branches:** `claude/bold-ptolemy-luuggd` (rounds 244 and 245) and
  `claude/youthful-dijkstra-acw4yn` (round 243) are wholly on `main` already; nothing of theirs was waiting. One older
  branch has a commit that is not on `main` and was left alone: `claude/great-allen-839nz3`, round 234's sounds for
  Word Pop, of 2026-11-29.
- **Deployed** on the owner's word: `main` is at `5f00c47` (this amendment, the streets' and the follower of the
  boids'). CI runs 46598380031 and 46598375857 and the Pages run 46598379927 succeeded, and Render's deployment
  "main - parallang" reports success (GitHub's API; the live page and server were not opened).
