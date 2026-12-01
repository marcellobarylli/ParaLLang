# Round 255 architecture: the descent into the Hollow

**Conversational round. Draft for the owner, not frozen; nothing is built yet.** Opened 2026-12-01 on the owner's
request ([`trail/interview.md`](trail/interview.md)); events in [`trail/journal.md`](trail/journal.md). It builds on
the pulls and the followers of the void ([round 243](../243/architecture.md)), the sinking character
([round 211](../211/architecture.md)), the default view at a site ([round 247](../247/architecture.md)) and the lore
book's "Under the world" ([`docs/lore-book.md`](../../lore-book.md)), which is not built until this round.

## Goal

1. A follower of the void comes up after **every** stitching, with certainty, and at no other time.
2. After the stitching from A2 to B1 only: the follower's conversation ends with "follow me"; it goes down its hole,
   the hole stays open, and the camera follows it down, looking straight down, into the dark; spores stream past;
   black fog opens on the inside of a world tree; the camera stops at a great vertical crack and tilts up to show the
   follower's silhouette against the pale blue Hollow; a second conversation there ends with "Do you wish to continue
   the stitching? Well, either way, you have no choice."; the camera rises back to the surface, and the road goes on.

## Decided with the owner (the request, 2026-12-01)

- A stitching and a follower encounter after every curriculum transition ("within A1, A1 -> A2, A2 -> B1").
- Followers appear exactly after a stitching, with a probability of 1, and only then.
- The first followers appear, talk and disappear.
- After A2 -> B1 only: the encounter ends with "follow me"; it sinks back, the hole stays open; the camera slowly
  enters the hole facing straight down, the hole in full frontal view; black with small spores floating past; a
  smooth transition by black fog into the inside of a great world tree, at its midpoint; a large vertical crack shows
  the Hollow: trees at the map's node positions, inverted roots on the ceiling along the edges, fog far enough out to
  feel the vastness, Ash Lake's pale blue hue; the camera descends, stops at the crack, tilts back up to show it; the
  tree's inside fully dark, the follower's silhouette at the crack's centre, the only light the blue behind it; a
  second encounter on the followers' beliefs about the void, ending "Do you wish to continue the stitching? Well
  either way, you have no choice."; the rise back to the surface; then Continue or choose the next site on the map.
- The Hollow is rendered cheaply and only when it is needed.

## Acceptance criteria

1. Over a whole curriculum, exactly one follower conversation after each of the five stitchings, none at any other
   time, the A2 -> B1 one included.
2. The A2 -> B1 sequence plays as described above, ends on the surface at the same site with Continue and the map,
   and survives a reload at any point.
3. The Hollow's code is not in the main bundle and its scene does not exist outside the sequence; the road's frame
   rate is unchanged elsewhere.

## Assumptions and risks

- The client already has the server's graph and pulls (`client/src/land.js`), so the Hollow needs no server data.
- A world-tree cut is hidden by a fully black frame; this needs the hole to fill the frame for any screen aspect.
- The live model can be held to fixed closing lines by the prompt.
- Risk: the Hollow's look is taste; hence pictures before wiring.

## Alternatives considered

- A pre-rendered image or video of the Hollow: cheapest, but not the player's own map, which the owner asked for.
- A separate page or WebGL context for the Hollow: simpler isolation, but costly on iOS Safari and a visible seam.

## What is there today (round 243)

<table>
<tr><th>Stitching</th><th>Pull</th><th>Follower (<code>content/world/void.yaml</code>)</th><th>This round</th></tr>
<tr><td>A1.1 → A1.2</td><td>1</td><td>Hub</td><td rowspan="3">Appears, talks, goes down. Unchanged but for the certainty fix</td></tr>
<tr><td>A1.2 → A2.1 (Angkor Wat)</td><td>2</td><td>Valley</td></tr>
<tr><td>A2.1 → A2.2</td><td>3</td><td>Root</td></tr>
<tr><td>A2.2 → B1.1 (Angkor Wat)</td><td>4</td><td>Vessel</td><td><b>The descent</b>: two conversations, the Hollow</td></tr>
<tr><td>B1.1 → B1.2</td><td>5</td><td>Still</td><td>Unchanged</td></tr>
</table>

**Why it is not yet "a probability of 1".** `followerAfter` (`server/src/road/service.js`) puts nobody at the site
when a conversation is already current there, or when a review finds no objectives to ask (`composeReview` empty).
Rare, but both are silent. The follower of the boids (round 245) is another character and not affected.

## Decisions (proposed)

1. **Certainty.** `followerAfter` always places the follower: a current conversation at the site is put back after
   it (not dropped), and an empty review falls back to the stage just finished's own objectives. Tests: over a
   scripted journey through all five stage changes, exactly one follower after each watched pull and none at any
   other time (no hop, jump or reload makes one).
2. **The descent is keyed on levels, not on a number.** It follows the pull whose `from` is an A2 stage and whose `to`
   is a B1 stage (`levels` in `finishRoad`), so a change to the curriculum's stages cannot move it.
3. **Two conversations, one follower.** The meeting of that pull gets a `descent` part. The surface conversation
   (`activity: { kind: 'void', pull, picks, descent: true }`) says less than Vessel does today and its last line asks
   the player to follow. When it is finished, the server makes the next current conversation at once, at the same
   site: `{ kind: 'void', pull, part: 'hollow', picks }` (a fresh review). In the Hollow the follower puts the
   followers' belief (lore book: "Whether the followers are right", "What grows in the void", the cycle as *their*
   doctrine), and its last line asks whether the player wishes to continue the stitching and answers itself: either
   way, there is no choice. Still (pull 5) is unchanged. None of the questions left open on purpose is answered.
4. **The fixed last lines are held by the prompt and checked.** The model writes them in the target language (B1, so
   mostly target language); `prompts/system/void.txt` gets a rule for a meeting's closing line, and
   `server/scripts/void-talk.js --pull 4` is played live for both parts to see that the lines come.
5. **The player cannot walk away mid-descent.** While the hollow part is current the map is closed to them, and the
   surface conversation's result panel has one button, **Follow**, in place of Continue and the map. The hollow
   conversation's panel has one button, **Go back up**. After the rise the site's panel is the ordinary one:
   Continue, or Choose next destination from map.
6. **Reloads.** The server's state is enough: a reload with the hollow part current opens straight on the crack shot
   (a fade from black, no descent replayed); a reload after it is finished is the surface, as after any conversation.
   No save migration: the new fields are additive.

### The sequence on the page

New road phases in `client/src/stores/roadSlice.js`: `descent`, `hollow`, `ascent`. Timings are constants to tune.

<table>
<tr><th>Beat</th><th>What is seen</th><th>About</th></tr>
<tr><td>1. Follow</td><td>The follower goes down its hole as the others do (round 211/243), but the hole stays open, widened to about 2.5 m</td><td>2.5 s</td></tr>
<tr><td>2. Over the hole</td><td>The camera moves over the hole and pitches to straight down; then sinks slowly until the hole fills the frame</td><td>4 + 4 s</td></tr>
<tr><td>3. The cut</td><td>When the black disc covers the whole frame (from the field of view and the screen's aspect), the surface stops being drawn and the shaft takes over: no seam can be seen, because the screen is already black</td><td>instant</td></tr>
<tr><td>4. The shaft</td><td>Black; a few small white spores stream up past the camera. <b>The Hollow is built here</b>, out of sight</td><td>6–8 s</td></tr>
<tr><td>5. Black fog</td><td>The trunk's inside comes out of a black fog that thins (the fog's far distance grows from nothing)</td><td>3 s</td></tr>
<tr><td>6. Down the trunk</td><td>Still looking down, slowing, spores passing; stops at mid-height</td><td>5 s</td></tr>
<tr><td>7. The crack</td><td>The camera tilts from straight down to level; the crack swings into the frame: dark trunk, the follower's silhouette at the crack's centre, pale blue Hollow behind, framed into the part of the screen the panel leaves free (<code>insets.js</code>)</td><td>3.5 s</td></tr>
<tr><td>8. Second conversation</td><td>The ordinary conversation panel; slow spores, the gentle sway of round 247</td><td>—</td></tr>
<tr><td>9. Go back up</td><td>Tilt to straight up, rise; black fog closes; spores now fall past; a pale disc of daylight grows overhead; the cut back to the surface when it fills the frame; up out of the hole, tilt to level, the hole closes</td><td>about 12 s</td></tr>
</table>

### The Hollow, and how it stays cheap

A new module `aesthetic/src/scene/hollow.js` (scene) with a host in `client/src/scene/hollowView.js`. Nothing of it is
in the page's main bundle.

- **Loaded only when needed.** A dynamic `import()`, fetched in the background when the A2→B1 follower's surface
  conversation opens, so it is there by beat 4. Never loaded on a road that has not reached B1.
- **Built only when needed, in the dark.** Its geometry is made during the shaft (beat 4), whose screen is black
  anyway, spread over frames if it takes longer than a frame; it is disposed after the rise.
- **One renderer.** The road's `WebGLRenderer` and PS1 pipeline draw it (same look, and no second WebGL context, which
  iOS Safari makes costly). While underground the endless world is paused, not torn down: no chunk building, boids or
  weather, no draw. The return is instant.
- **Only what the crack can see.** The crack looks one way, so only the sites in a wedge of about ±55° round that way,
  out to where the fog is full, are built.
- **About ten draw calls.** All trunks in one `InstancedMesh` (a lathe of about 12 sides, flared at ceiling and floor);
  all roots merged into one mesh; ceiling, floor, a far backdrop, the trunk's inside, the follower, the spores. No real
  lights and no shadows: colour by height baked into vertex colours, and fog.
- **Optional, only if a phone needs it:** the camera is still during the conversation, so the vista behind the crack
  can be drawn once into a render target and reused, with only the spores and the follower drawn each frame. Not done
  unless a measurement on an iPhone asks for it.

**What it is made of** (lore book, "Under the world").

- **Trees at the map's sites.** Every site of the graph in the wedge (`graph.nodesNear`) is a world tree from ceiling
  to floor, at its own position. The player's tree is the site they stand at.
- **Roots along the map's ways.** For each way (`graph.neighbours`) between two built sites, a root runs along the
  ceiling from tree to tree, hugging it, with a slight sag and wander (straight between the sites, not the surface
  path, which is the surface's business). The lore book has them on the floor as well; they are added there too,
  fainter, unless the owner prefers the ceiling alone.
- **Stitched trees are shorter.** The lore book: a pull draws the tree in, and the ground goes down. The ceiling is a
  coarse grid lowered over pulled sites by their pulls (`pulls.js`), so the trees of the walk are visibly shorter and
  the ceiling sags along the journey. It costs nothing extra.
- **Scale.** Sites are 88 m apart (`GRAPH.cell`). At that spacing, trunks as massive as Ash Lake's archtrees would wall
  the view in. The layout is the map's, spread by a factor about the player's tree (start at 2.5: trees about 220 m
  apart, trunks about 28 m across, the cave about 700 m high), tuned on pictures.
- **Ash Lake's light.** Pale blue-grey fog, linear, beginning about 400 m out and full at about 3 km, so the first
  trees are sharp and dozens fade behind them; the floor a pale sheet that is the main light (where this world
  touches the other); trunks and ceiling darker, blue-grey, darker upward. Beyond the built sites, a far cylinder
  painted once with a band of tree silhouettes gives "dozens into the distance" without geometry.
- **The crack faces back along the journey** (towards the sites of the first stitchings), so the shortened trees and
  the sagging ceiling are in the view. Its inside: a hollow cylinder, unlit, near black; the crack a jagged vertical
  gap about 5 m wide and 60 m tall; only its edges catch a little blue. The follower (`createFollower`, the `void`
  material) stands on the crack's lower lip: pure black against the blue, its white points like stars.

## Order of work

<table>
<tr><th>Step</th><th>What</th><th>Why here</th><th>Seen how</th></tr>
<tr><td>1</td><td><b>Server and story.</b> Decisions 1 to 6: certainty, the descent pull, the follow-on hollow conversation, meeting 4 split in two in <code>void.yaml</code>, the closing lines, the map closed, reloads</td><td>Small, testable without any picture, and it fixes the contract the page builds on</td><td>Server tests; <code>void-talk.js --pull 4</code> on the live model, both parts</td></tr>
<tr><td>2</td><td><b>The Hollow alone.</b> <code>hollow.js</code>: trees, roots, ceiling, floor, fog, palette, scale, the backdrop; a developer's view that shows it from a seed and a site</td><td>The largest unknown and a matter of taste: settled on pictures before anything depends on it</td><td>Pictures beside Ash Lake for the owner</td></tr>
<tr><td>3</td><td><b>The crack shot alone.</b> The trunk's inside, the crack, the follower's silhouette, framed above the panel at phone size</td><td>The round's hero picture; also the frame a reload opens on</td><td>Pictures for the owner</td></tr>
<tr><td>4</td><td><b>The sequence.</b> The phases, beats 1 to 9, the cut through the hole, the shaft and its spores, the black fog, the tilt; lazy loading, the paused surface, disposal</td><td>Depends on 1 to 3; the most fiddly timing work, best done once the pieces are right</td><td>Played in the browser pane at phone size</td></tr>
<tr><td>5</td><td><b>The edges.</b> Reload in each phase; the map closed; a developer's jump to the A2→B1 follower and straight into the Hollow; the surface's ambience faded out underground</td><td>Needs the whole sequence</td><td>Browser pane; client tests</td></tr>
<tr><td>6</td><td><b>Checks and records.</b> <code>client/scripts/hollow-check.mjs</code> (pictures of each beat), frame time on an iPhone once deployed, the lore book ("Under the world" partly built), findings, STATUS</td><td>Last</td><td>—</td></tr>
</table>

Steps 1 and 2–3 touch different files (server and content; `aesthetic/`) and can be built side by side.

## Open for the owner

- **Buttons or automatic** at "follow me" and at the end of the Hollow (proposed: one button each, **Follow** and
  **Go back up**).
- **Scale**: the map's spacing as it is, or spread (proposed: spread, starting at 2.5, tuned on pictures).
- **Which way the crack faces**: back along the journey (proposed) or towards the widest view.
- **The writing on the trees.** The lore book has every tree and root covered in words, "what entering the place
  under the world shows". A faint written texture on the trunks and the crack's edges this round, or later?
- **Meeting 4's split**: what the surface part keeps back for the Hollow (proposed: the belief itself; the surface
  part keeps to the land, the mushrooms and "follow me").

## Decided without the owner

- The round number, 255; "within A1" read as every change of stage, as round 243 built it.
- The new names: phases `descent`, `hollow`, `ascent`; the activity field `part: 'hollow'`; the modules `hollow.js` and
  `hollowView.js`.
- Reduce motion is not read (CLAUDE.md's rule); nothing flashes.

## Tests (planned)

`npm test -w server` (certainty over five stage changes; the descent pull by levels; the follow-on conversation; the
map closed; reload states), `npm test -w aesthetic` (the Hollow is built from a graph deterministically: one tree a
site in the wedge, one root a way between built sites), `npm exec --workspace client -- vitest run` (the phases),
`npm run build -w client` (the Hollow is its own chunk), then the browser pane at phone size and
`node server/scripts/void-talk.js --pull 4`.
