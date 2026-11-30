# Round 243 architecture

**Conversational round.** Opened 2026-11-30 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It builds
on the pulls ([round 213](../213/architecture.md), [round 215](../215/architecture.md)), the sinking character
([round 211](../211/architecture.md)) and the fairy rings ([round 239](../239/architecture.md)), and puts the lore
book's followers of the void in the game for the first time. The round-log skill is not installed in the cloud
session this round was built in: the records are written by hand in its form.

- **Artifact (server):** `server/src/road/pacing.js` (`stageAt`, `stageLabel`, `stageRose`, the `void` kind),
  `pulls.js` (`ABYSS`, `seaDip`, `abyssOf`, the pulled terrain's `underAt`, `waterAt`, `abyssAt`), `service.js`
  (`followerAfter`, `seeRoadEvent`, `finishRoad`, `streamline`), `encounters.js` (`voidWorld`, `describeActivity`),
  `characters.js` (`followerFor`), `server/src/content-loader.js` (`followers`), `server/src/llm/prompt-builder.js`
  (`world.template`); `content/world/void.yaml`, `prompts/system/void.txt`; tests in `server/test/void.test.js` and
  `pulls.test.js`; `server/scripts/void-talk.js` (a follower's conversation on the live model).
- **Artifact (level and page):** `aesthetic/src/scene/world.js` (the `void` material), `endless.js` (the abyss in
  `buildChunk`, `chunkHeightAt`, `createFollower`, `createHole`, `mushroomCap`); `client/src/scene/roadView.js` (the
  hole, `appear`, `setVeiled`), `client/src/roadMap.js`, `pullEvent.js`, `stores/roadSlice.js` (`voidKey`,
  `roadAppear`, `onRoadRisen`), `components/RoadView.jsx`, `DungeonScreen.jsx`, `Road.jsx`, `SettingsSheet.jsx`,
  `index.css`; checks `client/scripts/abyss-check.mjs` (new), `pull-check.mjs`, `gate-check.mjs`, `sink-check.mjs`.

## Decisions

1. **A pull at every change of stage.** The curriculum has six stages (A1.1, A1.2, A2.1, A2.2, B1.1, B1.2), so five
   pulls where there were two. `finishRoad` compares the stage before and after (`stageAt`, `stageRose`); a pull's
   `from` and `to` are now the stages' labels ('A1.2', 'A2.1'). Streamlined, a stage is six units and its last gate's
   last conversation pulls; in the full pacing, the passed gate of its last unit. A save that passed a stage's end
   before this round is not pulled for it. The depth of a pull (26 m), the limit a site sinks to (78 m) and the fairy
   rings are as they were: a ring after every pull.
2. **The abyss** (`pulls.js`). One number answers for it: `underAt(x, z)`, how far under the sea's level the surface
   the land had now lies. That surface is the ground, or the sea over ground that was already under it, so the
   measure is continuous across a shore and natural deep water is not abyss by itself. Where it is `ABYSS.depth`
   (25 m, the owner's measure) or more, there is the abyss; its black surface is at that sunken height.
3. **The sea bends into it.** Over the last `ABYSS.lip` (10 m) before the abyss the sea's surface is drawn down
   (`seaDip`): nothing at the lip's start, all of the depth at the abyss's edge, where the water meets the black and
   ends; never more than the depth it covers, so water is always over what it covers. It stays nearly level over most
   of the lip and plunges at the edge (the fourth power of the way across), so a site drowned by one pull, 16 to 22 m
   under, has the sea lowered over it by a few metres at most. The sea and its bed darken to black across the lip.
4. **Where things stand.** A site in the abyss stands on its black surface (`abyss`; it is not `drowned`); a drowned
   site on the water where the water now is. The camera, the tracks and the hole follow the same surface.
5. **The abyss in the level.** A chunk the abyss or its lip has reached builds its sea a cell at a time, at the
   terrain's `waterAt`, cut off along the abyss's edge; and a black sheet, cut along the same line, in a new `void`
   material that takes no light and no fog, so it is black at any hour and distance. A cell wholly in the abyss has
   no ground. Other chunks are built as before.
6. **The abyss on the map.** `prepareMap` reads `underAt` before and after a pull; `paintMap` paints the abyss black,
   with no light and no haze on it, drawn as deep as it is, and the sea darker and lower as it nears the edge, every
   frame of the event, so the abyss is seen to open while the land sinks. A picture with nothing that deep is
   painted exactly as before. `project` no longer lifts a height under the sea to the sea.
7. **The hole.** A black disc, 1.15 m in radius, laid on the ground as the chunk's mesh has it (so it follows a
   slope), 0.2 m over it and over the tracks that meet at a site. Under a character who is left it opens in 0.8 s,
   the character goes down as in round 211, and it closes in 0.7 s; then the cairn shows and the walk begins.
8. **The follower's conversation** (server). When a pull is reported seen, `road.current` becomes a conversation of
   kind `void` at the learner's site, `{ kind, pull, picks }`, and the learner is out of the old place the gate stood
   in. Every time: nothing is drawn. Its objectives are a review's (three of lessons already finished, one hint
   each), so it is graded, corrected, hinted and waited through like any other; it counts as a conversation, records
   as a review does, and pulls nothing. Streamlined mode does not replace it with the next unit's. The player may
   walk away from it by the map, as from any conversation.
9. **Who the follower is** (`content/world/void.yaml`). One authored meeting a pull, in order, and the last for any
   pull beyond: what this one knows, what it lets fall (six short sayings), what it keeps back, its manner and its
   farewell. The model is told with `prompts/system/void.txt` in place of the road people's world block: both threads
   run through the conversation (the exercise's question about the player, and before it one short saying of the
   follower's own), calmly, never a lecture. The lore book's order is kept: the first two give almost nothing away
   (the first names the mushrooms, as the owner asked, and hints that the ground went down where the player talked);
   the third names the void; the fourth puts the case as a belief; the fifth says what the white points are and names
   the choice. None answers the questions the lore book leaves open on purpose.
10. **The follower's coming** (page). A phase of its own, `apparition`: no bar, no card, no words (`.phase-apparition`),
    the camera as in a conversation. The view opens the hole at the site and holds it for 5 s (`HOLE.watch`); the
    follower then rises out of it over 3.2 s, as the others go down, and the hole closes; the view reports it
    (`onRisen`) and the conversation, written meanwhile, opens. It is played once for each follower in a page's life:
    after the pull's event at once, and again after a reload while the follower still waits. If the conversation
    could not be started, the site's card says why once the follower is up.
11. **The figure** (`createFollower`). A pose mannequin built in code (an oval head, chest, pelvis, limbs in two
    parts with a ball at each joint), 1.95 m tall, wearing the fairy rings' own cap (`mushroomCap`, the same function
    the mushrooms are capped with) scaled to its head. All of it is black in the `void` material, cap included, with
    nine small white points on it.

## Amendment (2026-11-30): the pulls add up; a dry pit with fog; each follower reveals more

The owner, after the first build ([`trail/interview.md`](trail/interview.md)). It replaces decisions 2 to 6 where
they speak of a black surface, and the limit in decision 1.

1. **The stitchings add up without limit.** `PULL.limit` (three pulls, 78 m) is gone: a site of the first stitching
   has sunk N pulls after N of them (130 m after the curriculum's five).
2. **The abyss is where the sea is gone.** `ABYSS.depth` is 50 m ("remove the sea after 50m below sea level"); the
   measure is the same `underAt`. There the pulled ground itself shows, dry: bare rock in the level, darker the
   deeper it lies, and a bed's colour on the map, lit as land is and drawn as deep as it is. Nothing is a black
   sheet. A site in the abyss stands on its ground.
3. **The sea comes down to the ground at the pit's edge** (`seaShare`, `seaAt`): over the last 10 m before the abyss
   its surface is drawn towards its bed, all the way at the edge, so it ends on the ground and not in the air. It
   dims a little as it goes.
4. **The fog.** Its top (`abyss.fogTop`, `fogTopOf`) is `ABYSS.fog.band` (5 m) over the lowest pulled site, so it
   sinks a pull lower with every stitching; there is none until that site is in the abyss, and none under the sea.
   In the level it is five translucent black sheets one under another (the `mist` material, 24 % each, seen from
   over and from under), each over the ground lower than itself; on the map the same darkening by depth.
5. **When it shows.** With starting sites 4 to 12 m over the sea: one pull drowns them; two leave the sea over them,
   leaning down a little; from the third the sea is gone from them and the fog lies at the bottom.
6. **The followers.** The five meetings are steps of one telling: `voidWorld` gives the model the earlier meetings'
   sayings as already told to this foreigner, and the meeting's own as one step further; no saying is in two
   meetings. What they say of the land follows what is now seen (the second: "What went down once has gone down
   twice. It adds up."; the third: "The sea has left the deepest ground."). The hole and the follower are in the
   `void` material as before; with no black sheet under them they are seen wherever they stand.

## Second amendment (2026-11-30): the map's black, the web cut off, the journey since the last stitching

The owner, on seeing both maps ([`trail/interview.md`](trail/interview.md)). It replaces what the first amendment
says of the map (its points 2 and 4); the level is as the first amendment has it.

1. **The map paints the abyss black**, as the first build did: no light and no haze on it, the sea darkening to
   black across the lip. The threshold is the first amendment's 50 m, so the map's black is where the level's sea is
   gone.
2. **So that the black shows** (`ROAD_MAP.sunk`, `drawnHeight`): a height under the sea's level is drawn at 0.3 of
   itself and the abyss no deeper than its edge. Drawn at its true depth with the land's relief (three times), a pit
   hides its own floor behind its near rim: 18 black pixels where there are now 459. The overlay's points are placed
   by the same rule (`project`).
3. **The web is cut off where it drops** (`dropped`, `PULL_EVENT.brink`). Nothing is drawn on a surface more than
   1.5 m under the sea's level: that is the sea's fall into the abyss and the abyss itself. A way ends at the brink,
   and as the land sinks the web is cut back with it; it is no longer dragged down the fall. The same holds for the
   journey's line and marks. (The brink is where the sea begins to fall, a little before the 50 m the owner named:
   cut at 50 m itself, a line would still run down the whole fall.)
4. **The journey since the last stitching.** The first stitching traces the whole journey in black, as before. A
   later one traces only the walks since the stitching before it: from the site that pull was made at (the last of
   its sites) to where the player stands. The frame still holds the whole journey, so all the land that sinks is in
   the picture.
5. **The follower's shoulders.** A bar through the top of the chest from shoulder to shoulder, and shoulder joints
   no higher than it: no light shows between the shoulders and the torso.

## Third amendment (2026-11-30): dragged down into the dark

The owner, comparing the first build's map with the second amendment's ([`trail/interview.md`](trail/interview.md)):
the first warps the land smoothly, the second "almost looks like it was cut with a knife", and its web is not dragged
down. It replaces points 2 and 3 of the second amendment and the lip of the first.

1. **The sea is dragged down with the land in one curve.** `ABYSS.lip` is 40 m (it was 10): the sea begins to sag
   where the land's surface is 10 m under it and comes down to the ground at the abyss's edge by the square of the
   way across (it was the fourth power: level, then a fall). One pull sags it by under a metre over its sites; two by
   some tens of metres, with no abyss yet. The level has the same surface.
2. **The dark is a depth, not an edge** (`depthShade`). On the map whatever lies under the sea's level has a
   blackness over it that thickens with its depth: none at 3 m under, all of it at the abyss's 50 m. The sagging sea
   is lit as a slope is, so the warp shows, and has no haze. The abyss itself is black as before.
3. **Sunken heights are drawn at half** (`ROAD_MAP.sunk`, it was 0.3), the abyss still no deeper than its edge, so
   the slopes into it and its black both show.
4. **The web and the journey are dragged down and fade** (`veil`). They lie on the sagging surface, are drawn where
   it now is, and fade by the same measure as the picture under them, in six steps (a line is kept as six paths, so a
   frame still strokes the whole web in a few calls); at the abyss's depth they are gone. Nothing is cut at a brink.

## Decided without the owner

- **What a transition is** (decision 1), and that Angkor Wat stays where round 218 put it: at the gates that end a
  level, not at every stage's end.
- **The names** Hub, Valley, Root, Vessel and Still, after the images of the followers' book, and their roles on the
  screen ("who came up out of the ground" for the first two, "a follower of the void" from the third). What the
  followers call themselves is not settled in the lore book.
- **What each meeting says and keeps back** (decision 9), within the lore book.
- **The lip** of 10 m and the shape of the sea's dip; the hole's size and timings; that the cap is black.
- **The fog's band** (5 m), its five sheets, and bare rock for the pit's floor.
- **The level keeps the dry pit and the fog** while the map is black again; and the map's road panel (not the event)
  still draws its ways and the journey down into the abyss.
- **Reduce motion is not read** (CLAUDE.md's rule). Nothing flashes.

## Tests

`npm test -w server`, `npm exec --workspace client -- vitest run`, `npm test -w aesthetic`, `npm run build -w client`,
then `node client/scripts/abyss-check.mjs docs/rounds/243/shots`, `node client/scripts/pull-check.mjs
docs/rounds/243/shots/first-pull`, `node client/scripts/sink-check.mjs <dir>`, `node client/scripts/gate-check.mjs
<dir>`. A follower's conversation on the live model: `node server/scripts/void-talk.js --pull 1 "..." "..."`.

## Status

Built on the branch `claude/youthful-dijkstra-acw4yn`; seen in headless Chromium at phone size, not on a phone.
Merged to `main` on the owner's word, after the third amendment ("Looks beautiful. Merge to main, the other agent will
deploy when theirs is in"). A push to `main` is itself what deploys (GitHub Pages builds the page, Render the
server), so the round went out with the merge; the session of rounds 244 and 245, which build on this one, lands
after it.
