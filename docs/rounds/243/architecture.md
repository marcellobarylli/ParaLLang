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

## Decided without the owner

- **What a transition is** (decision 1), and that Angkor Wat stays where round 218 put it: at the gates that end a
  level, not at every stage's end.
- **The names** Hub, Valley, Root, Vessel and Still, after the images of the followers' book, and their roles on the
  screen ("who came up out of the ground" for the first two, "a follower of the void" from the third). What the
  followers call themselves is not settled in the lore book.
- **What each meeting says and keeps back** (decision 9), within the lore book.
- **The lip** of 10 m and the shape of the sea's dip; the hole's size and timings; that the cap is black.
- **The player's own site can be in the abyss** right after a pull (a site less than a metre over the sea), and from
  the third pull many are. There the hole and the follower are black on black: only the white points show.
- **Reduce motion is not read** (CLAUDE.md's rule). Nothing flashes.

## Tests

`npm test -w server`, `npm exec --workspace client -- vitest run`, `npm test -w aesthetic`, `npm run build -w client`,
then `node client/scripts/abyss-check.mjs docs/rounds/243/shots`, `node client/scripts/pull-check.mjs
docs/rounds/243/shots/first-pull`, `node client/scripts/sink-check.mjs <dir>`, `node client/scripts/gate-check.mjs
<dir>`. A follower's conversation on the live model: `node server/scripts/void-talk.js --pull 1 "..." "..."`.

## Status

Built on the branch `claude/youthful-dijkstra-acw4yn`; seen in headless Chromium at phone size, not on a phone. Not
merged to `main` and not deployed: the owner did not ask for it.
