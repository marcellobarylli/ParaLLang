# Round 256 plan (draft 1): the finale after the B2 test, and a void that spreads

**Goal:** "The final story progression happens after the B2 test. Actually it is the B2 test." The follower of the
void comes up as usual and talks, says "follow me", rises into the air with the camera following, the player joins
it 50 m up, turns round to see the void they made ("time to go back to the beginning"), flies side by side back over
the journey on a smooth averaged curve to the first encounter ("this is where your journey began"), descends with it
for a minute through the dark with spores, the narrator finds the road ("In the darkness, you find the road, or what
is left of it. Tangled and broken root fragments are floating in the space around you."), a segment of it is drawn,
the follower lands there and the game's final encounter, Taoist, is played. And the sinking spreads: sites next to
stitched sites sink a little too, in a chain reaction with decreasing effect, by k-hop proximity to stitched sites
first and proximity to already lowered sites second.

**Decided with the owner** (the request of 2026-12-01, given at 11:04 for a wake-up at 15:04; the owner is away and
asked for it to be implemented and deployed, so nothing more could be asked):

- The finale is the B2 test: the curriculum's last gate (the gate that closes B1.2; the owner calls it the B2 test).
- The follower appears "as usual" (the hole, the rise out of it, round 243) and "tells a bit more in an encounter".
- It ends with "follow me"; it does not sink but rises slowly; the camera follows it, not in tilt-to-look mode.
- The player rises to join it, 50 m above the ground, turns round the way they came, the void in view; it says
  "time to go back to the beginning".
- Side by side they fly slowly over the world on a smooth path, a locally averaged curve of the walk, in reverse,
  through the aggregate centroids, not every site. The follower T-poses while flying.
- Over the first encounter's site it says "this is where your journey began".
- They descend together for one minute, spores drifting past; the follower's spores are the only cue that tells it
  from the void.
- The narrator says the owner's line; a segment of the road is rendered in the dark, which they reach; the follower
  lands there; the final encounter of the game, where the Taoist philosophy should shine.
- The sinking spreads: the neighbours of lowered sites are lowered slightly, a chain reaction with decreasing effect;
  primarily by k-hop proximity to stitched sites, secondarily by proximity to sites that are lowered; so the void
  spreads with each stitching and has really spread at the origin by the end. The smoothed drop (round 243's
  amendments, the map's pull event) is kept.
- "Implement and deploy" (the deploy is the push to `main`, GitHub Pages).

## What is there (round 255, on `claude/hollow-descent`, not yet on `main`)

- Pulls at every change of stage (`stageRose`, `server/src/road/pacing.js:176`); none when the curriculum finishes:
  `stageAt` is the last stage both before and after the last gate (`pacing.js:159`), so the last gate pulls nothing.
- A follower after every watched pull (`followerAfter`, `server/src/road/service.js`), its meeting by pull number
  (`meetingFor`, `server/src/road/characters.js:163`), the descent's meeting by a `descent` mark in
  `content/world/void.yaml`.
- Round 255's two-part meeting: a surface conversation ending on an authored line (`follower_lines.follow`, each
  pack's `language.yaml`), then a second conversation at once at the same site (`part: 'hollow'`) with the first's
  lines as a handoff (`encounter/continuation.txt`), the walk away refused (`FOLLOWER_LEADS`), the page's phases
  `descent` / `ascent` (`client/src/stores/roadSlice.js`) and the camera's scripted `cine` in
  `client/src/scene/roadView.js` (a black `shaftScene` with spores, `aesthetic/src/scene/spores.js`).
- The sinking: `pullPoints` (`server/src/road/pulls.js`) puts one constraint per stitched site (`siteDepths`), and a
  smooth field through them (Wendland bumps, conjugate gradients). Sites that are not stitched get no constraint:
  only the bumps' reach (2.4 cells) lowers the ground round a walk. Every user of the pulled land (server's graph,
  the client's `land.js`, the map's pull event `pullEvent.js`) goes through `withPulls` → `pullPoints`.

## Order of execution

<table>
<tr><th>Step</th><th>What</th><th>Why in this order</th></tr>
<tr><td>1</td><td><b>The spreading void</b> (<code>pulls.js</code>)</td><td>Independent of the rest and fully testable without pictures; the flight is only worth watching once the void has spread</td></tr>
<tr><td>2</td><td><b>The story on the server</b>: the B2 test pulls; the finale's meeting; its two conversations; the closing lines; no way out; the fields the page needs</td><td>Fixes the contract the page builds on; with it a reload can open on the floating road</td></tr>
<tr><td>3</td><td><b>The content</b>: the sixth meeting (surface and final part, Taoist), the pack lines in six languages, the narrator's passage</td><td>Text, independent of the page; needed before the live play</td></tr>
<tr><td>4</td><td><b>The floating road</b> (a small scene: the road segment, root fragments, spores, the follower)</td><td>The final encounter's set; the frame a reload opens on</td></tr>
<tr><td>5</td><td><b>The sequence on the page</b>: rise, join, turn, fly, hover, sink, narrator, land, the final encounter, the end</td><td>Depends on 2 and 4; the timing work</td></tr>
<tr><td>6</td><td><b>Checks, records, deploy</b></td><td>Last</td></tr>
</table>

## Step 1: the spreading void (`server/src/road/pulls.js`)

`pullPoints(graph, pulled)` today returns the stitched sites with their depths. It will also return the sites round
them, each with a smaller depth, worked out pull by pull, oldest first, so that the spread of each pull builds on the
ground the pulls before it left:

For pull *n* (depth *d*), with *S* the sites stitched by pulls 1..*n* (each pull draws them all down again) and
*D*(v) the depth of every site after pulls 1..*n*−1 (stitched and spread alike):

- **Primary, k-hop proximity to a stitched site.** A site *h* hops (graph ways, `graph.neighbours`) from the nearest
  site of *S*, 1 ≤ *h* ≤ `SPREAD.hops` (3), sinks *d* · `SPREAD.near` · `SPREAD.fall`^(*h*−1): 0.35, 0.14, 0.06 of a
  pull (9.1, 3.6, 1.5 m at a pull of 26 m).
- **Secondary, proximity to sites already lowered.** Any site not in *S* next to sites already lowered sinks besides
  *d* · `SPREAD.chain` · (mean over its neighbours of *D*(u)) / (the deepest *D*): 0.2 of a pull beside the deepest
  ground, less beside shallower. This is the chain reaction: a ring that sank at one pull pulls its own outer
  neighbours at the next, so the dark spreads outward a ring a pull, faster where it is deepest.
- A spread site's sinking at one pull is at most `SPREAD.most` (0.5) of *d*, so a stitched site is always the lowest
  point of its hollow, and the constraint "exactly −depth at each stitched site" still holds.
- The spread sites join the stitched ones as constraints of the same smooth field (the same solve, the same bumps,
  the same noise gated shut at each point), so the hollow widens smoothly; nothing else in `withPulls` changes. The
  oldest sites of a very long walk are let go first, as now (`PULL.sites`); stitched sites come before spread ones.

Everything downstream follows by itself: the server's pulled graph (sites in sunk country are routed round, round
247), the client's land, the map's pull event (which draws before and after through `withPulls`), the abyss and its
fog. Tests: a stitched site is still exactly −depth; its 1-hop neighbours are lowered by about 0.35 *d* after one
pull and more after two (the chain); a site 4 hops out is untouched after one pull and lowered after three; the
depths are deterministic; the solve still converges at the cap.

## Step 2: the story on the server

1. **The B2 test pulls.** In `finishRoad`, the conversation that finishes the curriculum (before: not finished;
   after: every unit complete and, streamlined, no gate owed: `position(...).complete && !gateDue(...)`) makes a
   pull `{ from: 'B1.2', to: 'B2', finale: true }` (`from` the stage label as now). `finalePull(pull) =
   pull?.finale === true`. The world event, the watch and the follower are the ordinary ones (rounds 213, 243): the
   follower "appears as usual".
2. **The finale's meeting.** A meeting marked `finale: true` in `void.yaml`, chosen for a finale pull whatever its
   number (as round 255's `descent`); the other pulls skip it. `meetingFor(followers, { pull, descent, finale })`.
3. **Two conversations, one meeting** (round 255's mechanism, a second user of it). The surface conversation is
   `{ kind: 'void', pull, picks, finale: true }`; it ends on the authored "Follow me." (`follower_lines.follow`).
   When finished, `finishRoad` makes `{ kind: 'void', pull, part: 'road', picks, handoff }` current at once at the
   same site, `picks` a fresh review. The final conversation ends on an authored line of its own
   (`follower_lines.end`). `result.finale` is `'follow'` or `'end'` (as `result.descent`).
4. **The flight's lines are authored and in the road view**: "Time to go back to the beginning." and "This is where
   your journey began." (`follower_lines.back`, `follower_lines.began`), and the narrator's passage (a written
   passage, `content/narration/passages.yaml`, event `finale_road`, the owner's words), sent with the final part's
   activity in the road view (`road.current.finale: { back, began, narration }`) so a page has them without a request.
5. **The way back.** The page needs the walk to fly it: the road view sends the journey's sites when the final part is
   current (`road.current.finale.walk`, from `road.walk`, the whole journey as ids, the start first), cut to its last
   `ROAD.walk` entries as now.
6. **No way out** from the finale's surface conversation until the final one is finished (the existing
   `FOLLOWER_LEADS` refusal and the page's hidden map, widened from `isDescent` to `isLed` = descent or finale).
7. **Reloads.** The final part current → the page opens on the floating road out of black (no flight replayed).
   After it is finished → the site's card on the surface, as after any conversation; the road goes on as review
   (the curriculum is finished, `plan`'s existing branch).
8. **What reaches the page**: `finale` and `part` in the road view's `current` and the encounter's `road` projection,
   as round 255 carries `descent` and `part`.

## Step 3: the content

- **The sixth meeting**, `finale: true`, named **Return** (the old book: "Returning is the motion of the Way"). Its
  surface part "tells a bit more" after Still: the spread (the dark has gone out from the walk to the places beside
  it, and from them to theirs); that the player has finished what they came to learn; it ends leading towards going
  up. Its `road` part, on the broken road in the dark, is where the Taoist philosophy shines: the word for road is
  the word for the Way (*tao*); the way that can be walked is not the lasting way; returning is how the Way moves;
  going far means coming back; a journey of a thousand miles began beneath your feet; the soft outlasts the hard;
  acting without forcing (*wu wei*), against the followers' own forcing (the lore book's "Their own book can be read
  against them"); the questions left open on purpose stay open. Sayings from the *Tao Te Ching* chapters 1, 16, 25,
  40, 64, 76 in their common sense, not one translator's text.
- **Pack lines** in six packs (`follower_lines`: `back`, `began`, `end`), Claude's, not read by native speakers.
- **The narrator's passage**: "In the darkness, you find the road, or what is left of it. Tangled and broken root
  fragments are floating in the space around you." (the owner's words).

## Step 4: the floating road (`aesthetic/src/scene/voidRoad.js`, new)

A small scene drawn by the road's renderer and PS1 pipeline, made when the descent's dark begins and thrown away
after: black background and black fog; a segment of road about 40 m long (the first way of the journey's own shape,
`graph.pathPoints(walk[0], walk[1])`, flattened to a level strip), its surface the track's colours, broken off at both
ends in jagged edges, with a few broken pieces of it floating off the ends; tangled, broken root fragments (tapered
tubes, `taperedTube`, `aesthetic/src/scene/geometry.js`) floating round it, turning slowly; a faint cold light from
below so the road reads; the spores. The follower on the road 6.5 m in front of the camera (round 247's distance).

## Step 5: the sequence on the page

The phases: the finale's surface conversation is an ordinary follower meeting (apparition, conversation). Its
"Follow me." is heard; after `readTime` the store's `roadPhase` becomes `finale` and the view plays its stages; the
final conversation is written meanwhile and opens when the camera holds on the road. Tilt to look is off for all of
it (the view ignores the tilt while `cine` runs).

<table>
<tr><th>Stage</th><th>What is seen</th><th>About</th></tr>
<tr><td>lift</td><td>The follower spreads its arms (T-pose) and rises slowly from its site to 50 m over the site's ground; the camera stays and tilts up after it</td><td>9 s</td></tr>
<tr><td>join</td><td>The camera rises to join it, ending beside it, 50 m up, a few metres apart, both facing on</td><td>7 s</td></tr>
<tr><td>turn</td><td>Both turn round to face the way they came: the sunk country and its dark spread out below; "Time to go back to the beginning." as a caption (target language over the translation)</td><td>6 s + 5 s</td></tr>
<tr><td>fly</td><td>Side by side along the way back (below), the follower T-posed on the camera's right, the camera looking ahead and a little down; a far view (the fog pushed out, round 175's far land under the built ground)</td><td>length ÷ speed, 40 to 150 s</td></tr>
<tr><td>over</td><td>Over the first encounter's site they slow and stop, the camera looking down at it; "This is where your journey began."</td><td>6 s</td></tr>
<tr><td>sink</td><td>Down together for 60 s: through the land's dark (the pit, its black fog), then black; spores drift up past; the follower beside, black on black but for its spores</td><td>60 s</td></tr>
<tr><td>road</td><td>The narrator's passage; out of the dark below, the broken road comes up to meet them; the follower lands on it, arms down, and turns to the player; the camera lands at the encounter distance</td><td>8 s</td></tr>
<tr><td>final</td><td>The final conversation, the panel as usual, the gentle sway (round 255's hold)</td><td>—</td></tr>
<tr><td>end</td><td>Its last line ("follower_lines.end") is heard; the view fades to black; an end card (the narrator's last words, "Back to the road"); the player is back at the site on the surface, the road going on as review</td><td>—</td></tr>
</table>

**The way back** (`client/src/scene/finalePath.js`, new, pure, tested): the journey's sites (the walk, start first)
as points; reversed; cut into runs of about `w` metres of walk (300 m) and each run's centroid taken (the aggregate
centroids, so a back-and-forth or a loop collapses to one point); consecutive centroids closer than half `w` merged;
the first point the player's site, the last the first encounter's site (exact, so "this is where your journey began"
is over it); a centripetal Catmull-Rom spline through them, resampled by arc length, then a few passes of a moving
average (endpoints held) so it has no kinks. Its height: 50 m over the smoothed maximum of the land's unpulled
surface along it (so it never dives into the pits and never meets a hill), eased between samples. The speed eases in
and out; the facing follows the path's tangent, smoothed.

**Cheap enough.** The flight streams the endless world's chunks round the camera as a walk does (2 a frame); the far
land (`farLand.js`) is built once, centred on the path, large enough to hold it, and shown under the built ground for
the flight only; nothing new stays after the finale.

## Acceptance criteria

1. One pull after the B2 test, its follower "as usual", its surface conversation ending "Follow me."; the final
   conversation follows at once, at the same site, with the handoff; none of it can be left by the map.
2. The sequence plays in order, as above, without a button; a reload during the final conversation opens on the
   floating road; after it the player is back on the surface with the road going on.
3. Stitched sites keep their exact depth; their neighbours sink less, by hops, and more after later pulls; tests
   prove it.
4. Tests pass (`npm test -w server`, `npm test -w aesthetic`, client vitest); the build passes; it is deployed.

## Assumptions and risks

- The walk (`road.walk`) holds the whole journey (20 000 entries; round 161), so the start is its first id.
- Risk: the spread grows the number of constraint points several times (every site within 3 hops), which slows the
  solve and every `pullAt` (more points near each query). Measured before and after on a whole curriculum's walk.
- Risk: the far view over a long flight: chunk building keeps up at the flight's speed (16 m/s is the walk's own).
- Risk: the look is taste; seen in pictures in the browser pane.

## Alternatives considered

- The spread as a wider bump radius: one number, but no chain reaction and no dependence on hops or on what has
  already sunk, which the owner asked for.
- Flying through every site of the walk: the owner asked for the aggregate centroids.
- A pre-rendered flight: not the player's own world.

## Out of scope

- A choice to help or prevent the collapse (the lore's open question): not asked for; the final conversation leaves
  it open.
- Voicing the flight's captions with the dialogue voice (they are shown; voiced only if the existing line voice can
  take a single line as it is).

## Decided without the owner

- The round number, 256; built on round 255's branch, which it extends (the follower's two-part meeting, the shaft's
  spores); deploying it deploys round 255 too.
- The finale's meeting is a sixth follower, named Return; the final line, the captions and their translations are
  Claude's.
- After the final conversation: an end card, and back to the surface, the road going on as review.
- Reduce motion is not read (CLAUDE.md); nothing flashes.

## Changed since draft 1 (while the first critique was stopped by Codex's usage limit; steps 1 to 3 built)

- **The spread is its own field.** Pinning every spread site exactly (one solve over all sites) was ill-conditioned:
  a 0.75 m step in half a metre, and the ring next to a walk ended shallower than the stitched hollow had left it. Now
  the stitched sites' field is as before (exact at each), and the spread is a second field over the sites it reaches
  (`SPREAD.reach` 1.3 cells, well conditioned), added on top and shut within `SPREAD.shut` (0.45 cell) of a stitched
  site. `SPREAD`: near 0.25, fall 0.45, chain 0.15 times the deepest neighbour's depth over the pull's depth, most 0.5,
  least 0.02. After six pulls the first walk's rings sit roughly 85, 63, 43, 24 m down (hops 1 to 4; the walk 156 m).
- **The fairy rings** (`mushrooms.js`) stand beyond the spread too (each lowered site with its own reach).
- **The far land** must draw the sunk surface, not clamp it to the sea (Codex's remark in passing):
  `terrain.surfaceAt` in `farLand.js`.
- The road view's `finale` is sent while either part of the finale is current; `walk` thinned to at most 4000 sites.
