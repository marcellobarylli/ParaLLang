# Round 251 architecture

**Conversational round.** Opened 2026-11-30 on the owner's message ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md).

The owner: "Angkor wat gate had only 1 encounter? Is the camera routing and encounter placement done? It should have
5 encounters across the unit (A1, A2, B1 etc) mapped to 5 points on the map. Please choose a cool route that starts
outside, visits places with cool views and finishes at the most epic spot."

- **Artifact:** `server/src/road/pacing.js` (`PACING.levelGateParts`, `gateDue`, `endsLevel` moved here,
  `unitsOfLevel`, `levelGateGroups`, `gatePartsAt`, `composeLevelGatePart`, `jumpProgress` `first`),
  `server/src/road/encounters.js` (the gate's title), `server/src/road/service.js` (the gate's objectives, its result's
  `of`, the jump's `first`), `server/src/content-loader.js` (a dungeon site's `stand` and `look_up`);
  `content/world/dungeons/angkor_wat.yaml` (five sites, a new route); `aesthetic/src/scene/temple.js` (passages through
  the gallery pavilions); `client/src/scene/director.js` (stands, a turn on the spot, walks measured along the ground),
  `client/src/scene/levelView.js` (Angkor's stairs and tiers in `angkorHeightAt`, `climb`), `client/src/dungeonModel.js`,
  `client/src/components/SettingsSheet.jsx` and `stores/roadSlice.js` (the jump to a gate's first conversation),
  `client/src/components/Road.jsx` (the map's legend); `client/scripts/gate-check.mjs` (five conversations). Tests in
  `server/test/pulls.test.js`, `server/test/biomes-dungeons.test.js`, `client/src/__tests__/dungeon-file.test.js`,
  `client/src/scene/__tests__/director.test.js`, `client/src/components/__tests__/pull-event.test.jsx`. Shots in
  [`shots/`](shots/).

## What was there

Streamlined mode (the default) holds a gate after every three units (round 185): three conversations, one per unit, at
three sites of a legacy dungeon. Round 218 sent the gate that ends a level (after unit 12, A1 to A2; after unit 24,
A2 to B1) to Angkor Wat, but it stayed the gate of the last three units: three conversations over units 10 to 12, at
three ground-level sites (the causeway, the pool, the terrace). Settings' developer jump "the gate after 12, its last
conversation" stands the learner before the third of them, so a jump showed one conversation, which is likely what the
owner saw.

## Decisions

1. **The gate that ends a level is the level's own: five conversations over all its units.** When the gate's last unit
   ends a level (`endsLevel`), `gateDue` gives `PACING.levelGateParts` (5) conversations, the level's units cut into five
   runs in order, as even as they go (A1's 12: 2, 3, 2, 3, 2; `levelGateGroups`). The activity carries `parts`, `level`
   (`A1`) and `partUnitIds`; its title is "The A1 gate, 2 of 5: Please, thank you, sorry, Numbers and age, Ordering". A1's five: Hello and goodbye, Where you are from | Please, thank you, sorry, Numbers and age, Ordering | Likes and dislikes, Family and people | Where things are, Finding the way, Time and days | Daily routine, Shopping. Each conversation asks
   three objectives (`composeLevelGatePart`): the k-th from unit k of its run (round the run) and that unit's k-th lesson,
   so units and lessons mix, and always the third objective of a lesson, which neither the unit's conversation (the
   first) nor an earlier gate (the second) asked. Round 242's strictness and hearts apply unchanged. The level is still
   A1 until the fifth is played; the pull follows it. The other gates are unchanged (three conversations).
   Reading of the owner's "across the unit (A1, A2, B1 etc)": the level, all its units.
2. **The route** (`angkor_wat.yaml`, in the order the five are played; `legacyGateFor` takes the start, then the file's
   order). It starts outside the moat and climbs the temple to its top:

   | # | Site | The camera stands | It sees |
   |---|---|---|---|
   | 1 | The Lion Terrace | on the landing by the naga heads, outside the moat | the moat, the naga causeway, the gopura and the five towers |
   | 2 | The Reflecting Pool | on the north pool's north-west bank (the keeper waits over the water) | the gallery and the towers, and their reflection |
   | 3 | The Terrace of Honour | on the inner causeway, the keeper at the foot of the first stairs | the first gallery's door and the towers rising |
   | 4 | The Foot of the Bakan | in the corner of the second tier's court, after climbing through two galleries | the Bakan's sheer corner and its north-west tower overhead |
   | 5 | The Top of the Bakan | in the Bakan's west door, after the steep stairs, turned round | the whole site from the highest point: palm crowns, the gopura, the pool, the jungle to the horizon |

   The walks go through the west gopura, up the west stairs at the axis and through the gallery pavilions.
3. **A site may name where the camera stands.** `stand: [x, z]` (and `look_up`, metres above the character): a walk to
   that site ends at its stand rather than STANDOFF short of the site; the camera looks on past the end of its path the
   way it was going, then turns on the spot to the site (`turnPoses`, 0.8 s to 2.4 s by the angle, `turnTime`). A walk
   from such a site starts from its stand; an approach from the sky comes down to it. Sites without a stand are as
   before (Ta Prohm, The Kiln, Micromort Mountain unchanged).
4. **The temple is walked into.** Each gallery's entrance pavilion was a solid box with a painted door; it is now two
   piers under a lintel, with a passage as wide as the door was (a third of the pavilion: 2.04 on the first two tiers,
   1.5 on the Bakan) and 85 % of the gallery's height (`PASSAGE` in `temple.js`). The painted door plate is gone.
   `angkorHeightAt` has the first tier (2.4), its west stairs, the second tier (6.4), its stairs, the Bakan (12.9) and its
   steep stairs, so the camera walks on them.
5. **Stairs at a walking pace.** On a level marked `climb` (Angkor Wat), a path is cut into pieces of 0.5 and measured
   along the ground with its rise, so the Bakan stairs (6.5 up over 3.5) take about twice as long as their plan.
6. **The developer's jump** has "the gate after 12, from its first conversation (Angkor Wat, all five)" beside the
   existing "its last conversation", for each gate that ends a level (`first: true` to `/api/road/jump`).

## Tests

`npm test -w server` (the four failures are the known ones on this Mac: the `runner` timing tests and the two that need
`@anthropic-ai/sdk`), `vitest run` in `client/`, `npm test -w aesthetic`, `npm run build -w client`. The five-site
route was walked in the desktop app's browser pane with the real client and a scripted server (below).

## Status

Built on branch `claude/angkor-summit`, merged with `main` (rounds 243 to 248), renumbered 251, and merged to `main` on the owner's word ("yes"); GitHub Pages deploys the page and Render the server.
