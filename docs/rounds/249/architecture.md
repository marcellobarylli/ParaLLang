# Round 249 architecture

**Conversational round, logged after the build.** Opened 2026-11-30 on the owner's request
([`trail/interview.md`](trail/interview.md)); events in [`trail/journal.md`](trail/journal.md). No Codex critique (the
owner's choice). Findings: [`findings.md`](findings.md). Built beside round 243 (the Angkor Wat gates, another session)
in its own worktree and branch, `claude/road-easter-eggs`.

- **Artifact:** `server/src/road/eggs.js` (new); `server/src/road/service.js` (`offersFor`'s egg sites, `roadEggs`,
  `eggOffer`, the egg branches of `roadDefinition`, `moveOnRoad`, `finishRoad`, `streamline`, `wholeRoad`,
  `standingIn`'s `figure`); content: `content/world/locations/the_last_wall.yaml`,
  `content/characters/enemies/wanderer_bambieshart_fallen.yaml`, `content/languages/<code>/encounters/` and
  `vocabulary/bambieshart_last_wall.yaml` in six packs, `content/world/connections.yaml`;
  `aesthetic/src/scene/figures.js` (`fallen`); `client/src/components/Road.jsx` (`EggMark`, `EGG_RESULT`, `WayOn`),
  `DungeonScreen.jsx` (the egg's figure), `client/src/display.js`, `client/src/stores/gameStore.js`,
  `client/src/index.css`; tests in `server/test/road-eggs.test.js` (new) and lists brought up to date.

## Decisions

1. **The eggs live on the save, not the road** (`envelope.eggs`), so each happens once per save slot (the owner): a
   new landscape does not bring back one that was met. A placement names its landscape's seed; an egg placed on a
   landscape that is gone, or on a site that has fallen out of the sites ahead, is placed again on the next site that
   qualifies.
2. **Micromort Mountain.** Mountain ground is the map's grey highland and the snow above it (`coverAt`: above 36 m and
   58 m). Whenever the sites ahead are read, if Micromort has not been helped and is not placed within reach, the
   mountain site ahead with the lowest hash (never the rails' site) becomes it. So it is set as soon as such a site
   comes into the sites ahead, before the player can walk there. Walking there enters the legacy dungeon
   `micromort_mountain` at the Ankle Ledge, where Eduardo's figure (`hiker`) stands, and his authored encounter
   (`micromort_eduardo`) is played.
3. **Bambieshart.** Until he has appeared, a roll after each walk (`hash(seed, walks)`, so a read shows what the next
   write keeps) puts him at a site ahead with a chance of 0.2 (`EGGS.bambieshartChance`). His first conversation is
   the High Gate's (`high_gate_bambieshart`), on the open road, with his look rewritten for the road; his revelation
   (round 159) comes with it. When it is finished he is gone; from the tenth walk after it (`EGGS.bambieshartReturn`)
   he is back, surely, at a site ahead: in The Kiln at the Ash Gate, as a new figure (`fallen`: collapsed against a
   piece of wall, his staff fallen, the candle of his face tipped over), with a new encounter, **The Last Wall**
   (`bambieshart_last_wall`): offer him water, tell him he is your friend, say goodbye for good; his last words are
   the untranslatable `sewn_to_another`. Finishing it ends his story.
4. **Map only** (the owner). An egg's site is never the rails' site, and the rails are chosen among the other sites,
   so Continue never leads to one; the map shows them with marks of their own: a grey peak with snow and a red
   pennant for Micromort, a stooped figure in brocade with a candle for a face, wobbling, for Bambieshart, and the
   same lying on its side with its flame guttering the second time. The marks move whatever the system's Reduce
   motion says (CLAUDE.md, round 212).
5. **Off the curriculum.** An egg's conversation is a road conversation (`kind: 'egg'`): it counts on the road (the
   step, the cleared site, the journal) and marks nothing in the curriculum (`record` is skipped), and the market's
   list of completed encounters does not grow with it, as for every road conversation.
6. **The Last Wall on the market's map too.** The content loader requires every location encounter to be held by a
   location, so the encounter has one, `the_last_wall`, joined to The High Gate and opened once Bambieshart has been
   met there; like The High Gate it is outside The Rift's gate and Errata's review.
7. **Always on rails** (the owner's amendment). The On rails switch and the `rails` display setting are gone. Under a
   finished conversation and at a site where nobody waits, Continue (the pacing's site) comes first and See map
   second, which opens the map, where any site ahead is picked and walked to. Removed with it: `setRails`, the list of
   ways ahead shown off the rails (`WaysAhead`) and their styles. The server's `rails` (the pacing's choice) stays.

## Outcome (2026-12-01)

Built as decided. Server, client and aesthetic tests pass; the map was seen in the browser pane with all three eggs
forced onto the sites ahead. Not merged and not deployed. See [`findings.md`](findings.md).
