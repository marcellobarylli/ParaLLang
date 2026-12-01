# Round 253 architecture

**Conversational round.** Opened 2026-12-01 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It makes
[round 249](../249/architecture.md)'s two easter eggs a framework of special characters, adds Celery Man, and gives
Micromort Mountain its wine festival. Built on branch `claude/road-easter-eggs` beside other sessions' rounds 250 to
254.

- **Artifact:** `server/src/road/eggs.js` (`SPECIALS`, `eggPart`, `chanceRoll`; `settleEggs`, `eggSites`,
  `eggFinished`, `eggDungeon` and `eggDefinition` by part), `server/src/road/service.js` (`offersFor`'s `lead`,
  `roadEggs`' `known`, `eggOffer`'s `part` and `mark`, the result's `line`), `server/src/content-loader.js`
  (`road_only` encounters with a `place`); content: `content/world/dungeons/micromort_mountain.yaml` (the
  `wine_festival` site and the trail up to it), `content/characters/enemies/demo_celery_man.yaml`, and in six packs
  `encounters/` and `vocabulary/` `micromort_wine_festival`, `celery_man_demo`, `celery_man_final`
  (`micromort_festival.yaml` for the festival's words); `bambieshart_last_wall` made `road_only` (its market location,
  connection and app ambience loop of round 249 removed); `client/src/components/Road.jsx` (`EggMark` by `mark`, the
  result's `line`, Continue inside a dungeon), `DungeonScreen.jsx` (a special character the only figure in its level),
  `client/src/index.css`; tests in `server/test/road-eggs.test.js`, `client/src/__tests__/micromort.test.js`.

## Decisions

1. **A special character is a list of parts** (`SPECIALS` in `eggs.js`). Its first part comes by its finder: a chance
   after each walk (`find.chance`, rolled from the road's seed and the save's walks, each character with its own
   salt) or the first site of mountain ground among the sites ahead (`find.ground: 'mountain'`). Each later part
   comes `after` walks after the part before it was finished, or at once (`after: 0`); a `lead` part is the rails'
   site, so Continue goes there; every other part is never the rails' site and is found on the map. A part names its
   encounter, its sign on the map (`mark`), its title, the stand-in's hue, the line shown in place of a score
   (`result`), and optionally a legacy dungeon with a site and a figure, and a road look (`appearance`). A new special
   character is an entry there and its encounters.
2. **State on the save, once per save slot**, as in round 249 (`envelope.eggs`): `walks`, and per character `null`,
   `{ part, seed, node, met? }` placed, `{ part, met }` gone after a part, or `{ done: true }`. Round 249's saves read
   unchanged: a Micromort placement without a part is part 1, and an activity naming `bambieshart_dying` is
   Bambieshart's part 2 (`eggPart`). A part whose encounter the pack lacks is never placed.
3. **Micromort Mountain.** Part 1 as in round 249 (Eduardo on his ledge). Part 2, `lead`, at once: the wine festival,
   a new site of the legacy dungeon (`wine_festival`, on the summit plateau below the banner arch) with a path up the
   trail's own bends (aesthetic's `trailX`) and through the arch. Finishing Eduardo puts it on the rails' site; Continue
   walks there, and since the player stands in the same dungeon, the camera walks the path from the ledge to the
   festival, as between a gate's sites (round 191). The encounter, `micromort_wine_festival`: Eduardo at a long table
   with his foot on a barrel has promised the plateau a toast; ask for wine (a new word), make the toast (the pack's
   toast from Gerald's party talk), tell him the wine is good (Gerald's word). The dungeon's own run (Other places) now
   has the two sites, the festival its goal.
4. **Celery Man**, the owner's "man in a silver suit and dark brown hair": a demonstration somebody has loaded up at
   the side of the road, eager and slightly synthetic, naming his features, freezing now and then, with a small precise
   dance. A chance in five after each walk (as Bambieshart), on the open road: greet him, ask him to dance, ask for
   another one. Ten walks after, surely: the demonstration's end, his suit flickering as he is switched off; ask him to
   stay, tell him it was wonderful, say goodbye. An original character: the name and the look are the owner's, and
   nothing of any sketch is quoted.
5. **Road-only encounters.** The loader required every non-party encounter to be held by a location of the market's
   map, which is why round 249 added The Last Wall there. An encounter may now be `road_only` with a `place` (its
   scene's name) instead: The Last Wall, the festival and Celery Man's two are. A dungeon site's encounter may be one.
6. **The map's signs** (`EggMark`, by the part's `mark`): Micromort a grey peak with snow and a pennant, the festival
   the same with a red glass before it; Bambieshart the wobbling candle-faced wanderer, lying down the second time;
   Celery Man a small man in a silver suit with dark brown hair, side-stepping, and the second time fading slowly in
   and out (slow, not a flash). The result line under a finished part is the part's own, sent by the server.
7. **In the level**, a special character is the only figure: the dungeon's other sites are given to the level as
   hidden while one stands there (on the road that hides only their figures; the level builds its figures once), so
   Eduardo leaves the ledge when the camera walks up to the festival, and a standing Bambieshart is not deeper in The
   Kiln while he lies dying at its gate.
8. **The boidwatcher** (round 245) is left as it is: a special character of the same shape (a chance, then ten hops
   later), but his conversations are reviews of the curriculum with a persona, not authored encounters, and he keeps
   his state on the road. Folding him into `SPECIALS` is an open item.
9. **The lore answer checks** (`server/test/answer-check.js`) leave out the words that only road-only encounters ask
   for, as they always left out the curriculum's: the lore is the market's and the old places', and these words are
   met on the road alone. A word shared with a market encounter is still checked.

## Outcome (2026-12-01)

Built as decided. Server tests pass but for this Mac's ten (real CLIs, runner timing, a missing SDK), client 455 and
aesthetic 116 pass; Eduardo, the walk up the trail and the festival's toast were played in the browser pane with a
scripted grader. Merged into `main` locally; the push is left to round 254's session. See [`findings.md`](findings.md).
