# Round 259 architecture

**Conversational round.** Opened 2026-12-02 on the owner's messages ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md).

The round is ten requests from the owner, built one after another on `claude/hollow-descent`.

## Decisions

1. **The ways to the neighbours at once.** On arriving at a site, `roadView.js` lays the track to every 1-hop
   neighbour (`graph.neighbours(road.at)`), and nothing else. Before, a new game had no road until its first
   conversation was finished.
2. **Ten road surfaces by neighbourhood.** `aesthetic/src/ps1/textures.js` draws ten procedural road textures
   (`ROAD_SURFACES`: rutted, gold brick, flagstone, boardwalk, herringbone, runes, mosaic, pebbles, obsidian, pearl;
   materials `road0` to `road9`). `graph.js` `roadClusterAt` cuts the plane into squares of about 50 cells, each with a
   hashed centre; a point belongs to the nearest centre, and a square's style is `(3I + 5J) mod 10` through a seeded
   shuffle, so neighbouring neighbourhoods never share one. `graph.clusterOf(id)` gives a site's.
   `endless.js` `createRoadTrack` gives each half of a way its end's style, so the look changes mid-edge.
3. **Celery Man from the 20th conversation.** `eggs.js` `celery_man.find = { chance: 0.2, from: 20 }`; `settleEggs`
   takes the road's `step` and never offers a first part before `from`.
4. **No cairns.** A finished site shows nothing (the character has gone down its hole); the narration line says so.
5. **Drag to look (desktop).** `client/src/scene/dragLook.js`: a mouse drag over the world view (not the text panel)
   turns the look (grab convention, clamped to the free look's limits) through the director's look slot, as the phone's
   tilt does. The pointer is an eye (a data-URI SVG cursor), wider open while dragging.
6. **Bambieshart's figure on the road.** The road falls back to the dungeon's figures (`createFigure`) for a look it
   has no stand-in for; his first part has `look: 'wanderer'`.
7. **Bambieshart dies at Micromort.** His second part is at `micromort_mountain`, site `wine_festival`, with a `spot`:
   slumped (a new `slumped` figure, the fallen one without its wall, lying lower) against the festival's barrels at
   (-20.1, -177.7), facing his own way, with `via` points that the level's paths to the site walk on to
   (`dungeonModel.js` `withSpot`). The encounter's texts in all six packs and his character sheet name the barrels.
8. **The place's map in a legacy dungeon on the road** (the owner's answer, interview 7). Inside a legacy dungeon on
   the road, Map opens `PlaceMap` (DungeonScreen.jsx): the dungeon's sites and paths, Walk here, and a button to the
   road's map. A walk moves the camera only; the conversation stays at the road's site. A conversation under way is
   left for the walk and waits, as in the dungeon mode; going back to it walks the camera back, and once there the
   camera steps in again.
9. **The camera keeps to the road.** `roadPath.js` follows the ways of the shortest graph walk exactly and rounds only
   the corners at the sites (`roundCorners`: a quadratic curve over at most 7 m either side), then a faint smoothing.
10. **One gate site, entered from the map.** `service.js` `gateSiteOf` picks one frontier site for the gate: not in a
    settlement, not walked before, not on a mountain or plateau (relaxed in the reverse order when none is left). The
    other ways offer reviews. On the site's card the gate is not a Continue: the card says to choose it on the map,
    whose button is then the primary one.
11. **Ta Prohm in the land, once its gate is passed.**
    - The server keeps `road.ruins`: `[{ dungeon, node, step }]`, the first time a legacy dungeon's gate is passed (its
      last part finished, or its checkpoint passed), with the road's site of that conversation. The road's view sends
      it; a respaced road moves its sites.
    - `aesthetic` `createTaProhmRuin`: Ta Prohm in small, in its own materials: the innermost gallery with its gates and
      corner towers, the sanctuary, the face-tower gopura and a causeway, and its own trees (two thitpok giants astride
      the gallery, two beside it with roots over the ground, nine jungle trees, bushes, tufts, rubble). About 19,000
      triangles; it reports how far it reaches (crowns included, about 30 m) and how far what stands on the ground
      reaches (about 27 m).
    - `client/src/scene/ruinSite.js` `ruinSite`: on a 6 m grid within 160 m of the gate's site (and at least 30 m from
      it), the place whose distance to every way (all the graph's ways, laid or not) leaves the whole ruin a tree's
      width (5 m) off the way's edge; the ruin is scaled down to fit (no smaller than 0.6) where no place fits it whole.
      Not in a settlement, not on a plateau, dry, the ground's relief under it at most 7 m, off the fairy rings. Best:
      the whole ruin, then the flattest, then the nearest. Its front turns to the gate's site.
    - `withRuins`: the level's ground is flattened to the average height under the ruin, going back to the land's over
      up to 14 m, always ending before any way (the track lies on the land as it is); the land's trees and undergrowth
      give way where the ruin reaches. The graph and the camera keep the land as it is.
    - Loaded before it is seen: the road's view is not up while the player is in the dungeon, so the ruin is built with
      the next view, before its first frame. If the road learns of it with the view up, the ruin is built at once and
      the chunks around it are built again (`world.rebuildNear`). It is drawn only within the fog's reach.

## Tests

New: `server/test/road-clusters.test.js`, `server/test/road-gate-site.test.js`, `client/src/__tests__/dragLook.test.js`,
`withSpot.test.js`, `ruinSite.test.js`, `components/__tests__/place-map.test.jsx`. Updated: `road-eggs.test.js`,
`biomes-dungeons.test.js`, `streamlined.test.js` (one gate site; `road.ruins` after the third part),
`aesthetic/test/endless.test.js`, `figures.test.js` (a lying variant), `pull-event.test.jsx`, `narration.test.jsx`,
`roadPath.test.js`, `roadDirector.test.js`.

## Outcome (2026-12-02)

Built as decided and checked in the browser pane; see [`findings.md`](findings.md).

## Amendment (2026-12-02): Ta Prohm in the land, off for now

The owner: "let's actually set it to not spawn or affect the map for now". `ruinSite.js` `RUINS_SHOWN = false`: the
road's view builds no ruin, so no ground is flattened and no tree cleared. The server still keeps `road.ruins` (it
changes nothing the player sees), and the builder, the placement and their tests stay, so `true` turns it back on.
Checked in the browser pane on seed 482082288 (where Ta Prohm had stood): a passed gate builds nothing and the ground's
heights are unchanged.

## Amendment (2026-12-02): the eye off the title screen, on in the legacy dungeons

The owner: the eye showed on the title screen and not in the legacy dungeons. The drag look is now a hook,
`client/src/components/useDragLook.js`, used by the road's view (`RoadView.jsx`, off while `title` is set, so not on
the title screen) and the dungeons' (`DungeonView.jsx`, off while the camera circles the level: the title's orbit, the
world map, the overview, the victory). The level's director takes the look source as it takes the phone's tilt.
Test: `client/src/components/__tests__/drag-look-hook.test.jsx`. Checked in the browser pane: no eye on the title
screen, the eye on the road, and in Ta Prohm the eye and a drag that turns the view (desktop split, 1400 by 800).
