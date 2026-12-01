# Round 256 architecture: the finale after the B2 test, and a void that spreads

**Conversational round, owner away.** The owner gave the request at 11:04 CET on 2026-12-01 for a wake-up four hours
later and asked for it to be structured, implemented and deployed; nothing could be asked. The plan was drafted, sent
to Codex (twice: the first run stopped at Codex's usage limit) and built while the critique was out, on the owner's
standing instruction. Sections marked *pre-run* hold the plan as it was sent (`trail/plan-v1.md`, `trail/plan-v2.md`);
what building changed is in the dated Amendments. The full record (the request verbatim, drafts, raw critiques,
timeline) is in `trail/`.

- **Design source:** the pulls and the followers of the void ([round 243](../243/architecture.md)), the descent into
  the Hollow and its two-part meeting ([round 255](../255/architecture.md), which this round extends and is built on),
  the far land ([round 175](../175/architecture.md)), the fairy rings ([round 239](../239/architecture.md)), the lore
  book ([`docs/lore-book.md`](../../lore-book.md): "The followers of the void", "Their own book can be read against
  them").
- **Findings:** [`findings.md`](findings.md).
- **Artifact:** `server/src/road/pulls.js`, `mushrooms.js`, `pacing.js`, `service.js`, `characters.js`,
  `encounters.js`, `server/src/content-loader.js`, `content/world/void.yaml`, `content/languages/*/language.yaml`,
  `content/narration/passages.yaml`, `aesthetic/src/scene/endless.js` (the T-pose), `aesthetic/src/scene/voidRoad.js`
  (new), `client/src/scene/finalePath.js` (new), `client/src/scene/roadView.js`, `client/src/scene/farLand.js`,
  `client/src/stores/roadSlice.js`, `client/src/components/` (RoadView, DungeonScreen, Road).

## Goal (pre-run)

The owner's words (verbatim in [`trail/interview.md`](trail/interview.md)): "The final story progression happens
after the B2 test. Actually it is the B2 test." The follower of the void comes up as usual and tells a bit more; says
"follow me"; rises slowly into the air with the camera following (not in tilt-to-look); the player joins it 50 m up;
they turn round to the way they came, the void in view ("time to go back to the beginning"); side by side they fly
back over the journey on a smooth, locally averaged curve through its aggregate centroids, the follower in a T-pose;
over the first encounter's site "this is where your journey began"; down together for a minute, spores drifting past,
the follower told from the void only by its spores; the narrator: "In the darkness, you find the road, or what is
left of it. Tangled and broken root fragments are floating in the space around you."; a segment of the road is drawn,
the follower lands on it, and the game's final encounter, where the Taoist philosophy should shine. And the sinking
spreads: the neighbours of lowered sites sink a little too, a chain reaction with decreasing effect, by k-hop
proximity to stitched sites first and to lowered sites second.

## The request, in order of execution (pre-run)

<table>
<tr><th>Step</th><th>What</th><th>Why in this order</th></tr>
<tr><td>1</td><td><b>The spreading void</b> (<code>pulls.js</code>)</td><td>Independent and testable without pictures; the flight is worth watching only once the void has spread</td></tr>
<tr><td>2</td><td><b>The story on the server</b>: the B2 test pulls; the finale's meeting; its two conversations; the closing lines; no way out; what the page needs</td><td>The contract the page builds on; with it a reload opens on the road</td></tr>
<tr><td>3</td><td><b>The content</b>: the sixth meeting, Return (surface and final part), the pack lines in six languages, the narrator's passage</td><td>Text, needed before the play</td></tr>
<tr><td>4</td><td><b>The floating road</b> (a small scene of its own)</td><td>The final encounter's set; what a reload opens on</td></tr>
<tr><td>5</td><td><b>The sequence on the page</b>: rise, join, turn, fly, look down, fall, narrator, land, final encounter, fade, end card</td><td>Depends on 2 and 4</td></tr>
<tr><td>6</td><td><b>Checks, records, deploy</b></td><td>Last</td></tr>
</table>

## Owner decisions (pre-run)

The request only (the owner was away): every line of the Goal above is the owner's. "Implement and deploy" (the push
to `main` deploys to GitHub Pages).

## Design (pre-run, as sent in `trail/plan-v1.md`; changes below)

1. **The spread.** At each pull of depth *d*, a site that is not stitched sinks
   *d* · min(most, near · fall^(h−1) + chain · (depth of its deepest neighbour) / *d*), *h* its hops (1 to 3) from
   the nearest stitched site, the depths those the pulls before left; under `least` of a pull is nothing (where the
   chain dies out). `spreadDepths(graph, pulled)`; `pullPoints` returns the stitched sites first, then the spread.
2. **The B2 test pulls.** The conversation that finishes the curriculum (every unit complete and, streamlined, the
   last gate played: `finished` in `pacing.js`) makes a pull `{ from: 'B1.2', to: 'B2', finale: true }`
   (`finalePull`). The world event, its watch and the follower are the ordinary ones.
3. **The finale's meeting** is marked `finale: true` in `void.yaml`, chosen for the finale's pull whatever its number
   (`meetingFor`), never by any other pull.
4. **Two conversations, one meeting** (round 255's mechanism): the surface one `{ kind: 'void', pull, picks, finale:
   true }` ends on the authored "Follow me."; finished, it makes the final one current at once at the same site,
   `{ kind: 'void', pull, part: 'road', picks, handoff }`, which goes on from the first (no second greeting) and ends on
   the pack's `follower_lines.end`. `result.finale` is `'follow'` or `'end'`. The walk away is refused from the first
   until the last is finished (`isLed`).
5. **What the page needs** is in the road view while the finale's meeting is current (`road.finale`: the two lines in
   flight, `back` and `began`; the narrator's passage, `finale_road`; the journey's sites, `walk`).
6. **The way back** (`client/src/scene/finalePath.js`): the walk reversed, cut into runs of about 320 m whose
   centroids are kept (the ends exact, the player's site and the journey's first site), a centripetal Catmull-Rom
   spline through them, resampled and smoothed (moving average, ends held); the height 50 m over the highest land as it
   was within 160 m along it; a trapezoidal speed, 35 to 150 s.
7. **The floating road** (`aesthetic/src/scene/voidRoad.js`, its own chunk): 34 m of the first way walked (its own
   bends), broken off at both ends, pieces of it drifting, clusters of tangled broken roots with the inscriptions'
   writing, black fog; the follower standing on it 6.5 m from the camera, and its T-pose for the landing.
8. **The sequence** (`roadView.js` `finale`): lift 9 s, join 7 s, turn 6 s and "Time to go back to the beginning" 5
   s, the flight, look down 4 s and "This is where your journey began" 5 s, 60 s down (through the land's pit, then
   black, spores up past), the narrator, the road comes up out of the dark and the follower lands (10 s), the final
   conversation; after its last line, a fade, the end card, back to the site's card. The fog stands back and a far
   land is built round the whole way back for the flight.

## Second opinion (pre-run)

Critique 1 (`trail/critique-1.md`, on `plan-v1.md`) stopped at Codex's usage limit before any finding; two remarks
in passing (the journey history is capped; the far land clamps sunk ground to the sea's level) were acted on: the
journey is `road.walk` (20,000 sites), and `farLand.js` draws the sunk surface. Critique 2: see the Amendment of the
critique below.

## Acceptance criteria (pre-run)

1. One pull after the B2 test, its follower as usual, its surface conversation ending "Follow me."; the final
   conversation follows at once at the same site with the handoff; neither can be left by the map.
2. The sequence plays in order without a button; a reload during the final conversation opens on the road; after it
   the player is back on the surface with the road going on.
3. Stitched sites keep their exact depth; their neighbours sink less, by hops, and more after later pulls.
4. Tests pass; the build passes; it is deployed.

## Decided without the owner (pre-run)

- The round number, 256; built on round 255's branch (`claude/hollow-descent`, not yet merged), whose two-part
  meeting and spores it reuses; **deploying it deploys round 255 too.**
- "The B2 test" is the curriculum's last gate (the gate of B1.2's last three units); the pull it makes is called B1.2
  to B2.
- The finale's follower is a sixth, named **Return** ("Returning is how the Way moves"); its lines, the closing line
  ("Rest now. The road does nothing, and yet nothing is left undone.", *Tao Te Ching* 37), the flight's captions and
  the six packs' translations are Claude's, **not read by native speakers**.
- The flight's lines are captions (the language over its English), not voiced; the narrator's passage is read by the
  narrator's voice when the narrator is on.
- "50 m above the ground" is 50 m over the land as it was before the pulls (the sunk ground is far lower), and higher
  over a fairy ring's mushroom (65 m tall).
- After the final conversation: a fade, an end card that answers the welcome card ("In the beginning was the Word"),
  and back to the site on the surface; the road goes on as review.
- Reduce motion is not read (CLAUDE.md); nothing flashes.

## Amendment (2026-12-01): as steps 1 to 3 were built

1. **The spread is a field of its own.** Pinning every spread site exactly in the one solve was ill-conditioned (a
   0.75 m step in half a metre) and left the ring beside a walk shallower than the stitched hollow had. The stitched
   sites' field is as before, exact at each; the spread is a second field over the sites it reaches (1.3 cells, well
   conditioned), added on top and shut within 0.45 cell of a stitched site. `SPREAD`: near 0.25, fall 0.45, chain
   0.15, most 0.5, least 0.02, hops 3, reach 1.3, shut 0.45. After six pulls the rings round the first walk stand
   about 85, 63, 43 and 24 m down (hops 1 to 4; the walk itself 156 m).
2. **The fairy rings stand beyond the spread** (`ringAround` takes each lowered site with its own reach), still on the
   first ground that did not move.
3. The tests that assumed an unspread land were brought up to it (the fairy ring's first sites, a walk's eye height
   over land three pulls have sunk, the meetings' order with the finale's set apart).

## Amendment (2026-12-01): as steps 4 and 5 were built and seen in the browser pane

Seen in the desktop app's browser pane at phone size (375 × 812) with the scripted server
(`client/scripts/descent-play.mjs`), the whole curriculum played through (76 walks, six stitchings), the frames
stepped from the console (the pane was not on screen).

1. **Clear of the mushrooms.** A 65 m fairy-ring mushroom stood 12 m from the site where Return came up; it would have
   risen through the cap, and a 50 m flight would hit the caps. The follower steps aside from under any cap as it
   rises, and the flight's height clears every cap near the way back.
2. **The follower in a phone's view.** Beside the camera it is 7.5 m ahead, 1.1 m to the right and 1.1 m below (a
   portrait phone sees about 15° either way); the flight looks 0.32 rad down, so more of the sunk country shows.
3. **The roots read**: paler (the only pale things beside the road) and nearer (7 to 22 m).
4. **A finale started before any frame** (a hidden page) takes the camera from the director.

## Status 2026-12-01: built, merged with `main`, to be deployed

Steps 1 to 5 built on `claude/b2-finale` (round 255 under it), `main` merged in. Tests pass but for the three
`runner` timing tests (which fail on this Mac on `main` too). Played end to end in the browser pane: the B2 test's
pull, Return, "Follow me", the rise, the turn and its caption, the 4.1 km flight through 17 centroids (150 s), "This
is where your journey began" over a first site now 152 m down, the minute's fall (22 s through the pit, then black),
the narrator, the landing, the final conversation ending on the pack's last line, the fade, the end card, back to the
site with Continue. Not seen on a phone; not played against a live model.

## Amendment (2026-12-01): Codex's critique 2 and the owner's decisions

Critique 2 (`trail/critique-2.md`, on `plan-v2.md` and the code as built) gave 13 findings. The owner took the
recommendations as they stood ("Yes, as recommended").

### Second opinion

| # | Type | Finding | +/−/0 | My recommendation | Owner disposition | Where it landed |
|---|---|---|---|---|---|---|
| 2.1 | Error, critical | Stitching a site the land round it had already lowered raises it (142.9 m down, back up to 81.9 m) | 0 | Accept: its previous real depth plus the pull | **Accepted** | `sunkBefore` in `pulls.js`: a newly stitched site keeps what it had really sunk (read off the land of the pulls before it, kept by terrain and list of pulls) and goes a pull lower. Reproduced (105.8 m before, 81.9 m after), fixed (131.8 m); over 60-site walks on three seeds no lowered site rises; six pulls about 29 ms (19 before) |
| 2.2 | Error, critical | A failed start of the final conversation reopens the finished surface one at the landing | 0 | Accept | **Accepted** | The finale's start clears the encounter; the landing opens only the final part (`part: 'road'`), otherwise the card and its retry (`roadSlice.js`) |
| 2.3 | Error, critical | Streamlined turned off before the last gate finishes the curriculum with no conversation: no finale | 0 | Accept, narrower fix | **Accepted as recommended** | The first conversation (not a follower's) once the curriculum is finished makes the pull if no finale pull exists yet (`service.js`); the mode switch untouched |
| 2.4 | Error, critical | The follower rises during its landing | 0 | Reject: the expression equals landFrom·(1−l)³, which falls | **Rejected** | Written in that simpler form (`roadView.js`) |
| 2.5 | Error, high | Back-and-forth walks leave reversal cusps in the way back | 0 | Accept | **Accepted** | A centroid the way turns back at by more than 1.75 rad goes, sharpest first (`finalePath.js`): ten times back and forth, the worst turn a sample 2.29 rad before, 0.10 after |
| 2.6 | Error, high | Owner decision: "50 m above the ground" read as over the land as it was | 0 | Accept: rise to the ground there + 50, then climb | **Accepted** | The rise and join end 50 m over the ground's surface where Return stood; the flight climbs at 5 m/s to 50 m over the land as it was (`roadView.js`) |
| 2.7 | Error, high | Owner decision: three failing server tests break "tests pass" | 0 | Reject: the `runner` timing tests fail on `main` on this Mac | **Rejected** | Criterion 4 stands |
| 2.8 | Cut, critical | The journey's caps (20,000 ids, thinned to 4,000) lose the first way | − | Accept in part: the first two ids exact; defer the 20,000 cap | **Accepted in part** | `finaleView` keeps the first two sites exact (`service.js`); the cap deferred (findings, Open items) |
| 2.9 | Cut, critical | One 4,000-site cap shared by the stitched sites and the spread | − | Accept | **Accepted** | Separate caps: `PULL.sites`, `SPREAD.sites` (4,000) |
| 2.10 | Cut, medium | The flight's own far land, capped at 4.8 km | − | Defer | **Deferred** | Findings, Open items |
| 2.11 | Cut, high | Owner decision: the end card needs a tap | − | Owner's call; keep the card | **Kept** | — |
| 2.12 | Cut, medium | The 150 s cap flies a long journey fast | − | Owner's call; raise the cap to 240 s | **Cap raised to 240 s** | `FINALE_PATH.duration` 35 to 240 s |
| 2.13 | Cut, medium | `finaleWas` notes the finale before the renderer is ready | − | Accept | **Accepted** | Noted only once acted on, and per renderer (`RoadView.jsx`) |

Tests added: the no-rise test (`server/test/pulls.test.js`), the finale after Streamlined is turned off
(`server/test/finale.test.js`), the failed start (`client/src/stores/__tests__/finaleStart.test.js`), the
back-and-forth way back (`client/src/scene/__tests__/finalePath.test.js`). Replayed in the browser pane on a fresh
road (a short journey, the developer's jump to the B2 test): the rise ends 50.0 m over the surface, the flight climbs
to 70.5 m (50 over the land as it was) within about 4 s, every stage in order, the final conversation opens on
landing, then the fade, the end card and the road again.

## Outcome (2026-12-01)

Built as planned, in the planned order, with the changes in the Amendments above: the spread a field of its own;
the mushrooms' caps cleared; the follower placed in a phone's view; and Codex's critique 2 taken as the owner decided
(seven fixes; 2.4 and 2.7 rejected; 2.10 deferred; the end card kept; the flight's cap 240 s). Acceptance criteria 1
to 3 met as played in the browser pane. Criterion 4: the tests pass but for the `runner` timing tests that fail on
`main` on this Mac; CI on `main` passed. Merged to `main` with `main`'s latest (the trailer, the hunters) and deployed
to GitHub Pages, round 255 under it. Not seen on a phone, not played with a live model: [findings.md](findings.md).
