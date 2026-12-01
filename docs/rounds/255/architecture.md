# Round 255 architecture: the descent into the Hollow

**Conversational round, recorded before the run.** Designed on 2026-12-01 with the owner, not through the round
pipeline. Sections marked *pre-run* must not be edited after the commit that holds them. Changes go into dated
Amendments; results go into the dated Outcome section, added later. The full record (interview, drafts, raw
critiques, timeline) is in `trail/`; it is not needed to implement this round.

- **Design source:** the pulls and the followers of the void ([round 243](../243/architecture.md)), the sinking
  character ([round 211](../211/architecture.md)), the default view at a site ([round 247](../247/architecture.md)),
  villages and towns ([round 246](../246/architecture.md)) and the lore book's "Under the world"
  ([`docs/lore-book.md`](../../lore-book.md)), which is not built until this round. The draft Codex read is
  [`trail/plan-v1.md`](trail/plan-v1.md).
- **Findings:** to be written after the run (`findings.md`).
- **Artifact:** `server/src/road/` (service, characters, encounters, graph, towns, pulls, mushrooms),
  `server/src/content-loader.js`, `content/world/void.yaml`, `content/languages/*/`, `prompts/`,
  `aesthetic/src/scene/hollow.js` (new), `client/src/scene/roadView.js`, `client/src/stores/roadSlice.js`,
  `client/src/components/`, `client/src/pullEvent.js`, `client/src/roadMap.js`.

## Goal (pre-run)

1. A follower of the void comes up after **every** stitching, with certainty, and at no other time.
2. After the stitching from A2 to B1 only: the follower's conversation ends with "follow me"; it goes down its hole,
   the hole stays open, and the camera follows it down, looking straight down, into the dark; spores stream past;
   black fog opens on the inside of a world tree; the camera stops at a great vertical crack and tilts up to show the
   follower's silhouette against the pale blue Hollow; a second conversation there, continuing the first, ends with
   "Do you wish to continue the stitching? Well, either way, you have no choice."; the camera rises back to the
   surface, and the road goes on.

## Owner decisions (pre-run)

The request (2026-12-01, [`trail/interview.md`](trail/interview.md)):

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

The owner's answers to the draft (Q1, Q2):

- **Automatic** follow and **automatic** rise: no buttons for either.
- **Trees follow the node placement.** The owner adds that the graph's sites could be spaced further apart in its
  generation, so that the trees keep their massiveness.
- **Spacing: both ways, as developer settings, to compare** (Q3, Q4; offered: a Hollow-only spread (recommended) or
  a wider graph; then 220 m, 176 m or 264 m): "both settings in dev mode actually (widen graph and only spread in the
  hollow. Pls try 2.5 and 2x for dev mode too". So: the graph's spacing (1×, 2×, 2.5× of 88 m) and a spread of the
  Hollow alone (1×, 2×, 2.5×), each a developer setting.
- **Towns keep their 88 m streets**, untied from the graph's cell (offered: keep (recommended), or stretch).
- **Saves move over** to a new spacing (offered: old saves keep 88 m (recommended), move over, or start over).
- **Walks get longer** at the same glide speed (offered: about as long as now (recommended), or longer): "longer walks
  is good, so long as the next encounter is loaded in the background".
- **The crack faces away from the journey.** Turning round to see it is for the end of the game; not this round.
- **The writing on the trees is there** this round.
- **A solid handoff:** the Hollow's conversation follows on from the surface one, with no second greeting.

## Acceptance criteria (pre-run)

1. Over a whole curriculum, exactly one follower **meeting** after each of the five stitchings and none at any other
   time; the A2 -> B1 meeting is two conversations (surface and Hollow). *(Second opinion 1.4.)*
2. The A2 -> B1 sequence plays as described above, ends on the surface at the same site with Continue and the map,
   and survives a reload at any point; the map cannot be used to leave it.
3. The Hollow's code is not in the main bundle and its scene does not exist outside the sequence; the road's frame
   time is unchanged elsewhere, by a matched before and after measurement. *(Second opinion 1.6.)*

## Assumptions and risks

- The client already has the server's graph and pulls (`client/src/land.js`), so the Hollow needs no server data.
- The cut into the shaft is hidden by a fully black frame; this needs the hole to fill the frame for any screen aspect.
- Risk: the Hollow's look is taste; it is seen in pictures before the sequence is wired.

## Alternatives considered

- A pre-rendered image or video of the Hollow: cheapest, but not the player's own map, which the owner asked for.
- A separate page or WebGL context for the Hollow: simpler isolation, but costly on iOS Safari and a visible seam.

## What is there today (round 243)

<table>
<tr><th>Stitching</th><th>Pull, normally</th><th>Follower (<code>content/world/void.yaml</code>)</th><th>This round</th></tr>
<tr><td>A1.1 → A1.2</td><td>1</td><td>Hub</td><td rowspan="3">Appears, talks, goes down. Unchanged but for the certainty fix</td></tr>
<tr><td>A1.2 → A2.1 (Angkor Wat)</td><td>2</td><td>Valley</td></tr>
<tr><td>A2.1 → A2.2</td><td>3</td><td>Root</td></tr>
<tr><td>A2.2 → B1.1 (Angkor Wat)</td><td>4</td><td>Vessel</td><td><b>The descent</b>: two conversations, the Hollow</td></tr>
<tr><td>B1.1 → B1.2</td><td>5</td><td>Still</td><td>Unchanged</td></tr>
</table>

**Why it is not yet "a probability of 1".** `followerAfter` (`server/src/road/service.js`) puts nobody at the site
when a conversation is already current there, or when a review finds no objectives to ask (`composeReview` empty).
Rare, but both are silent. The follower of the boids (round 245) is another character and not affected.

## Design (pre-run)

### Server and story

1. **Certainty.** `followerAfter` always places the follower: a current conversation at the site is put back after
   it (not dropped), and an empty review falls back to the stage just finished's own objectives. Tests: over a
   scripted journey through all five stage changes, exactly one follower meeting after each watched pull and none at
   any other time (no hop, jump or reload makes one).
2. **The descent is one predicate, used twice.** A pull is the descent's when its `from` is an A2 stage and its `to`
   a B1 stage (`levels` in `finishRoad`). The same predicate chooses the meeting: the descent's pull gets the meeting
   marked `descent` in `void.yaml` (Vessel), whatever its number; the other pulls keep choosing by number
   (`followerFor`, `characters.js`), skipping the descent's meeting. So a developer's jump or a reset that makes
   A2 -> B1 the first pull still plays the descent with its own story. *(Second opinion 1.2.)*
3. **Two conversations, one meeting.** The surface conversation is `{ kind: 'void', pull, picks, descent: true }`. When
   it is finished, `finishRoad` makes the next current conversation at once, at the same site:
   `{ kind: 'void', pull, part: 'hollow', picks, handoff }`, `picks` a fresh review.
4. **The handoff** (the owner: no second greeting). `handoff` holds the surface conversation's dialogue lines
   (speaker, target-language text, translation) and which of the meeting's sayings it used, taken from the finished
   session in `finishRoad`; it lives in the save, so a reload keeps it. The Hollow conversation opens with a
   continuation template in place of `encounter/greeting.txt`: it is given those lines, carries on where they stopped
   (no greeting, no introduction), and puts the sayings not yet used.
5. **The content.** The descent's meeting has an optional `hollow` part in `void.yaml` (its own `knows`, `says`,
   `keeps`), validated by the existing meeting schema in `server/src/content-loader.js` (an optional field there).
   *(Second opinion 1.3.)* The surface part keeps to the land, the mushrooms and the follower's interest in the player;
   the Hollow part puts the followers' belief (lore book: "Whether the followers are right", "What grows in the void",
   the cycle as *their* doctrine). Still (pull 5) is unchanged. None of the questions left open on purpose is
   answered.
6. **The setting.** `prompts/system/void.txt`'s surface lines (came up out of a hole where the player stands; the
   narration of the hole and the sunken ground) are said of the surface part only. The Hollow part is set inside a
   world tree, at a crack looking out on the cave, through the existing scene fields (`scene.name`, `scene.place`).
   *(Second opinion 1.7.)*
7. **The closing lines are authored, not generated.** "Follow me." and "Do you wish to continue the stitching? Well,
   either way, you have no choice." are written in each of the six language packs, with an English translation. When
   a part is finished, its closing line is the follower's last line of dialogue, shown and voiced like its others
   (the model's own last reply still says goodbye as the shared rules ask, and is followed by this line); the descent
   or the rise begins once it has been heard. Tests check the line is there at completion. The packs' lines are
   written by Claude and **not read by native speakers**. *(Second opinion 1.9.)*
8. **No way out of the meeting.** From the moment the descent's surface conversation is current until the Hollow
   part is finished, the map's walk away is refused by the server (the move method's `leave`) and not offered by the
   page. *(Second opinion 1.1.)*
9. **What reaches the page.** `pull`, `descent` and `part` are carried through `roadView()`'s offer and the road
   encounter's projection (`definition.road`), and the page checks them before the ordinary apparition path
   (`voidKey`, `roadSlice.js`). A surface follower already waiting in a save is a descent's when its pull is A2 -> B1,
   so no save migration is needed. *(Second opinion 1.5.)*
10. **Reloads.** With the Hollow part current, a reload opens on the crack shot (out of black, no descent replayed);
    with the descent's surface part current, on the follower as today; after the Hollow part is finished, on the
    surface as after any conversation.

### The sequence on the page

New road phases in `client/src/stores/roadSlice.js`: `descent`, `hollow`, `ascent`. Timings are constants to tune and
are minimum durations: the shaft lasts until the Hollow is ready. *(Second opinion 1.8.)*

<table>
<tr><th>Beat</th><th>What is seen</th><th>About</th></tr>
<tr><td>1. Follow</td><td>The closing line is heard; at once the follower goes down its hole as the others do (rounds 211, 243), but the hole stays open, widened to about 2.5 m. No button</td><td>2.5 s</td></tr>
<tr><td>2. Over the hole</td><td>The camera moves over the hole and pitches to straight down; then sinks slowly until the hole fills the frame</td><td>4 + 4 s</td></tr>
<tr><td>3. The cut</td><td>When the black disc covers the whole frame (from the field of view and the screen's aspect), the surface stops being drawn and the shaft takes over: the screen is already black, so there is no seam</td><td>instant</td></tr>
<tr><td>4. The shaft</td><td>Black; a few small white spores stream up past the camera. The Hollow is loaded and built here, out of sight; the shaft goes on until it is ready</td><td>6–8 s or more</td></tr>
<tr><td>5. Black fog</td><td>The trunk's inside comes out of a black fog that thins (the fog's far distance grows from nothing)</td><td>3 s</td></tr>
<tr><td>6. Down the trunk</td><td>Still looking down, slowing, spores passing; stops at mid-height</td><td>5 s</td></tr>
<tr><td>7. The crack</td><td>The camera tilts from straight down to level; the crack swings into the frame: dark trunk, the follower's silhouette at the crack's centre, pale blue Hollow behind, framed into the part of the screen the panel leaves free (<code>insets.js</code>)</td><td>3.5 s</td></tr>
<tr><td>8. Second conversation</td><td>The ordinary conversation panel, continuing the first; slow spores, the gentle sway of round 247</td><td>—</td></tr>
<tr><td>9. Back up</td><td>The closing line is heard; at once the camera tilts to straight up and rises; black fog closes; spores now fall past; a pale disc of daylight grows overhead; the cut back to the surface when it fills the frame; up out of the hole, tilt to level, the hole closes. No button</td><td>about 12 s</td></tr>
<tr><td>10. On</td><td>The site's ordinary panel: Continue, or Choose next destination from map</td><td>—</td></tr>
</table>

### The Hollow, and how it stays cheap

A new scene module, `aesthetic/src/scene/hollow.js`, driven by the existing road host (`client/src/scene/roadView.js`),
which switches scenes and pauses and resumes the surface. *(Second opinion 1.11.)*

- **Loaded only when needed.** A dynamic `import()`, begun in the background when the descent's surface conversation
  opens (or on a reload into the Hollow). Never loaded on a road that has not reached B1; not in the main bundle.
- **Built only when needed, in the dark.** Its geometry is made during the shaft, whose screen is black anyway,
  spread over frames if it takes longer than one; the reveal waits for it. It is disposed after the rise.
- **One renderer.** The road's `WebGLRenderer` and PS1 pipeline draw it (the same look, and no second WebGL context,
  which iOS Safari makes costly). While underground the endless world is paused, not torn down: no chunk building,
  boids or weather, no draw. The return is instant.
- **Only what the crack can see.** The crack looks one way, so only the sites in a wedge of about ±55° round that way,
  out to where the fog is full, are built.
- **A handful of draw calls.** The trunks merged into one mesh with the existing `MeshBuilder`
  (`aesthetic/src/scene/geometry.js`), each a lathe of about 12 sides flared at ceiling and floor; the roots merged
  into one; the ceiling, the floor, the trunk's inside, the follower, the spores. No real lights and no shadows:
  colour by height baked into vertex colours, and fog. *(Second opinion 1.12; the cached vista of the draft is cut,
  1.13.)*

**What it is made of** (lore book, "Under the world").

- **Trees at the map's sites.** Every site of the graph in the wedge (`graph.nodesNear`) is a world tree from ceiling
  to floor, at its own position. The player's tree is the site they stand at.
- **Roots along the map's ways, on the ceiling.** For each way (`graph.neighbours`) between two built sites, a root
  runs along the ceiling from tree to tree, hugging it, with a slight sag and wander (straight between the sites, not
  the surface path). None on the floor. *(Second opinion 1.15.)*
- **Spacing.** At the map's 88 m between sites a trunk 30 m across leaves a line of sight about 250 m long on average
  (nearer than the fog begins); trees as massive as Ash Lake's want about 220 m between them. The trees stand at the
  graph's sites, whatever its spacing (the developer setting of "The graph's spacing" below), multiplied about the
  player's tree by the Hollow's own spread (a developer setting: 1×, 2×, 2.5×). The trunks' size is tuned on
  pictures at the spacings the owner tries.
- **Ash Lake's light.** Pale blue-grey fog, linear, beginning about 400 m out and full at about 3 km, so the first
  trees are sharp and dozens fade behind them; beyond the last built tree, the fog's colour. The floor a pale sheet
  that is the main light (where this world touches the other); trunks and ceiling darker, blue-grey, darker upward.
  *(The far backdrop of the draft is cut, Second opinion 1.14.)*
- **The writing.** Trunks, roots and the crack's edges carry a faint written texture: rows of small glyphs, drawn once
  into a canvas texture when the Hollow is built, legible as writing but not as words. Nothing says what it is.
- **The crack faces away from the journey** (away from the sites walked so far). Its inside: a hollow cylinder,
  unlit, near black; the crack a jagged vertical gap about 5 m wide and 60 m tall; only its edges catch a little blue.
  The follower (`createFollower`, the `void` material) stands on the crack's lower lip: pure black against the blue,
  its white points like stars.

### The graph's spacing (developer settings)

- **Per road.** The graph's cell is a property of a road (`road.spacing`: 1, 2 or 2.5 times 88 m), not a constant:
  `createGraph` takes it, and the graph object carries its `cell` for what reads `GRAPH.cell` today (the pulls'
  radius, the fairy rings, the map's pull event). The players' default stays 1× (today's land) until the owner has
  tried the others.
- **Towns keep 88 m streets.** A settlement's street grid is no longer the graph's cells: it keeps today's 88 m
  crossings inside the region it claims, and its crossings are sites of the graph however wide the graph's cells are
  around it; the check in `graph.js` that ties the two is replaced.
- **A save moves over.** Changing a road's spacing maps each site the save names (where the learner stands, the
  cleared sites, the pulls' sites, the log, the eggs) to the nearest site of the new graph, and the pulls are redrawn
  on the new sites. The curriculum's progress is untouched.
- **Walks get longer** at the same glide speed; the 12 s cap on a walk grows with the spacing. The next conversation
  is prepared on the server while the walk is played (to be checked; if it is not, it is made so).
- **The Hollow's spread** is a developer setting of its own (1×, 2×, 2.5×), read when the Hollow is built.

## Order of work

<table>
<tr><th>Step</th><th>What</th><th>Why here</th><th>Seen how</th></tr>
<tr><td>1</td><td><b>Server and story.</b> Decisions 1 to 10: certainty, the descent predicate, the follow-on conversation and its handoff, the content and its schema, the setting, the authored closing lines, the walk away refused, the fields carried to the page</td><td>Small, testable without any picture, and it fixes the contract the page builds on; with it a reload opens the Hollow, which steps 2 and 3 use to be seen</td><td>Server tests; <code>void-talk.js</code> extended to play both parts on the live model, to see the handoff (no second greeting)</td></tr>
<tr><td>2</td><td><b>The Hollow.</b> <code>hollow.js</code>: trees, roots, ceiling, floor, fog, palette, writing; driven by the road host on a reload into the Hollow</td><td>The largest unknown and a matter of taste: settled on pictures before the sequence depends on it</td><td>Pictures in the browser pane at phone size, for the owner</td></tr>
<tr><td>3</td><td><b>The crack shot.</b> The trunk's inside, the crack, the follower's silhouette, framed above the panel</td><td>The round's hero picture; also the frame a reload opens on</td><td>Pictures for the owner</td></tr>
<tr><td>4</td><td><b>The sequence.</b> The phases, beats 1 to 10, the cut through the hole, the shaft and its spores, the black fog, the tilt; lazy loading with the reveal waiting on it, the paused surface, disposal</td><td>Depends on 1 to 3; the most fiddly timing work</td><td>Played in the browser pane at phone size, through the existing developer jump to the A2 gate's last conversation</td></tr>
<tr><td>4b</td><td><b>The graph's spacing.</b> The developer settings for the graph (decisions under "The graph's spacing") and the Hollow's spread; towns untied; saves moved over; walks</td><td>Independent of steps 1 to 4 (other files); best built in a session of its own, side by side</td><td>Server tests (a save moved over keeps a valid road); the map and a walk in the browser pane at 1×, 2×, 2.5×</td></tr>
<tr><td>5</td><td><b>Checks and records.</b> <code>client/scripts/pull-check.mjs</code> extended through both conversations and the return (it needs Playwright, which this Mac lacks: run where it is installed); frame time of the same road view before and after a visit to the Hollow, in the browser pane; the lore book ("Under the world" partly built), findings, STATUS</td><td>Last</td><td>—</td></tr>
</table>

Step 1 and step 2 touch different files (server and content; `aesthetic/`) and could be built side by side; step 2's
pictures need step 1 for the reload into the Hollow.

## Second opinion (pre-run)

Critiqued draft: `trail/plan-v1.md`, sha256 71493673…; Codex, effort high; raw text in `trail/critique-1.md`. The
owner's answers Q1 and Q2 came while Codex was reviewing; it did not see them.

| # | Type | Finding | +/−/0 | My recommendation | Owner disposition | Where it landed |
|---|---|---|---|---|---|---|
| 1.1 | Error, critical | The map lets the player leave the surface conversation, so the Hollow is never reached | 0 | Accept | **Accepted** | Decision 8; criterion 2 |
| 1.2 | Error, critical | The descent is keyed by levels but its meeting by pull number; a jump makes A2 -> B1 pull 1 and plays Hub | 0 | Accept | **Accepted** | Decision 2 |
| 1.3 | Error, critical | The meeting schema is strict; a new part fails the loader | + | Accept | **Accepted** | Decision 5 |
| 1.4 | Error, high | Criterion 1 counts conversations, but A2 -> B1 has two | 0 | Accept: one meeting a stitching, two conversations at A2 -> B1 | **Accepted** | Criterion 1 |
| 1.5 | Error, high | `pull`, `part` and `descent` do not reach the page, so a reload cannot tell the Hollow | + | Accept | **Accepted** | Decision 9 |
| 1.6 | Error, high | A frame time measured after deploying has no baseline | 0 | Accept, narrowed: matched before and after in the browser pane; the iPhone a spot check by the owner | **Accepted as recommended** | Criterion 3; step 5 |
| 1.7 | Error, medium | The Hollow part would be told the surface's setting | 0 | Accept, with the handoff | **Accepted** | Decisions 4, 6 |
| 1.8 | Error, medium | Prefetch timing is not readiness; a cold reload has none | 0 | Accept: the shaft and the fade wait for it | **Accepted** | "The sequence on the page"; "Loaded only when needed" |
| 1.9 | Cut, high | Authored closing lines in place of prompted ones; `void-talk.js` checked neither | − | Accept authored lines, spoken as the follower's last line in six packs (not in `farewell`, which is narration, and with no result panel to wait on); the live run kept for the handoff | **Accepted as recommended** | Decision 7; step 1 |
| 1.10 | Cut, medium | No standalone view, new jumps or `hollow-check.mjs`; extend `pull-check.mjs`, use the reload | − | Accept; the browser pane in place of Playwright here | **Accepted as recommended** | Order of work |
| 1.11 | Cut, medium | No second host `hollowView.js` | − | Accept | **Accepted** | "The Hollow" |
| 1.12 | Cut, medium | The PS1 shader ignores `instanceMatrix`; merge with `MeshBuilder` | − | Accept | **Accepted** | "A handful of draw calls" |
| 1.13 | Cut, medium | No cached vista: the sway moves the view | − | Accept | **Accepted** | Cut |
| 1.14 | Cut, medium | No far silhouette cylinder | − | Accept | **Accepted** | Cut |
| 1.15 | Cut, medium | No floor roots | − | Accept | **Accepted** | Cut |

Net change: −1 module, −1 check script, −3 Hollow parts (cached vista, backdrop, floor roots); +1 schema field, +2
authored lines in six packs, +the handoff and the writing (owner's answers).

## Claim boundary (pre-run)

- The game is seen in the desktop app's browser pane at phone size, not on a phone; the iPhone's frame time is the
  owner's spot check.
- The closing lines in six packs are written by Claude and not read by native speakers.
- The followers' new text is English for the model and is for the owner to read and overrule.
- The live conversations are played with one model and one language.

## Deferred (pre-run)

- Turning round to see the journey's own trees in the Hollow: the owner's, for the end of the game.
- The players' default spacing: chosen by the owner once the developer settings have been tried.

## Decided without the owner (pre-run)

- The round number, 255; "within A1" read as every change of stage, as round 243 built it.
- The new names: phases `descent`, `hollow`, `ascent`; the activity fields `descent`, `part: 'hollow'`, `handoff`; the
  meeting's `descent` mark and `hollow` part; the module `hollow.js`.
- The writing is unreadable glyphs, not words of any pack.
- Reduce motion is not read (CLAUDE.md's rule); nothing flashes.

## Tests (pre-run)

`npm test -w server` (one meeting after each of five stage changes and none otherwise; the descent predicate after a
jump; the follow-on conversation and its handoff; the closing lines at completion; the walk away refused; the fields
in the road view; reload states; the schema), `npm test -w aesthetic` (the Hollow built from a graph
deterministically: one tree a site in the wedge, one root a way between built sites), `npm exec --workspace client --
vitest run` (the phases), `npm run build -w client` (the Hollow its own chunk), then the browser pane at phone size and
`node server/scripts/void-talk.js` through both parts on the live model. For the spacing: a save moved over from 1× to
2× and 2.5× keeps a valid road (where it stands, its cleared sites and its pulls are sites of the new graph); towns
keep 88 m between crossings at every spacing.

## Amendment (2026-12-01): as step 1 was built

Claude's, in building; none changes what the owner asked for.

1. **A waiting conversation gives way** (decision 1). A pull is watched before the way on, so a conversation at the
   site when it is reported seen was never started; the follower takes its place instead of being put after it.
2. **The handoff is the lines alone** (decision 4). The surface conversation's last 24 lines are kept
   (`handoff.lines`: speaker, line, translation); which sayings were used is read from them by the model, not
   recorded apart. Every turn under the ground has them (`earlier_conversation` in its turn data).
3. **The closing lines are `followerLines`** (decision 7), read from each pack's `language.yaml` (`follower_lines`)
   but kept out of the content's `language` object, which tests and prompts take whole.
4. **The model's last reply leads up to the closing line** (decision 7). `prompts/system/void.txt`'s new ending rule
   (descent meeting only) replaces the shared goodbye: no goodbye, no question, one remark towards going below (or
   towards what the player will do next); the game adds the line after it. Other meetings' prompts are byte for byte
   as before.

## Amendment (2026-12-01): as steps 2 to 4 were built

Claude's, in building; seen in the desktop app's browser pane at phone size (375 × 812), the frames stepped from the
console (the pane was not on screen).

1. **The spores are in the road's main bundle** (`aesthetic/src/scene/spores.js`, exported from the package): the
   shaft is shown before the Hollow's module has loaded. The Hollow itself is `@parallang/aesthetic/hollow`, its own
   chunk of 6.5 kB (3.1 kB gzipped).
2. **The Hollow is built in one go** when its module has loaded, in the shaft: 1,323 to 1,397 trees and about 1,000
   roots at the map's spacing (0.4 to 0.6 s in Node), 241 trees at a spread of 2.5; 7 draw calls. Far trunks
   (beyond 1.1 km) are coarser. Spreading the build over frames is left until a phone shows the hitch.
3. **The writing** is the inscriptions' own invented glyphs (`writingTexture`, sharing `glyphGrooves` with the
   inscription texture, which is byte for byte as before), pale on the trunks' grey, finer inside the player's tree.
4. **The crack shot, tuned on pictures:** the player's tree 10 m across inside, the camera near its far wall at eye
   height; the inside near black, only the crack's very edge catching the blue; the follower on a small ledge.
5. **The Hollow's spread** is read from the browser's `parallang.hollowSpread` (1, 2 or 2.5) until step 4b's
   developer setting replaces it.
6. **Below, the sheet has no Leave or Start over**, the menu no "Leave the conversation", and the header no map; its
   subtitle names "the cave under the world". The follower below has its own farewell (`hollow.farewell`).
7. **A console hook,** `peek(eye, look)`, looks round the Hollow while the camera holds (for pictures);
   `client/scripts/descent-play.mjs` is a scripted server on which "ok" meets every objective (to play or film it).

## Status 2026-12-01: built, the look to be judged

Steps 1 to 4 are built on `claude/hollow-descent` (not merged, not pushed): the server and story, the Hollow, the
crack shot, the descent and the rise; reload opens on the crack. Played end to end in the browser pane with the
scripted server: follow, shaft, trunk, tilt, the conversation below, untilt, rise, the shaft up, emerge, the site's
card with the map back. Pictures in [`shots/`](shots/). Open: the owner's look at the Hollow (trunk size, spread 1
against 2.5, [`shots/02`](shots/02-out-of-the-crack-spread-1x.jpg) against
[`shots/03`](shots/03-out-of-the-crack-spread-2.5x.jpg)); step 4b, the graph's spacing, proposed as a session of its
own; the frame time before and after; the lore book; findings and the close. Not seen on a phone.

## Amendment (2026-12-01): the owner on the crack shot (after seeing it)

The owner chose the Hollow's spread, "Spread 2.5", and then, on the crack shot: "the crack should be 2x as wide and
there should be a platform that is made of an inner root inside the tree, pls make the shape organic. the follower
should stand inside the tree in front of the player, at normal encounter distance. both you and the follower are on
the inner root, with more hollow tree below. also I see the ground that the trees are on is bright, it should be as
dark as the trees, with only the space inbetween illuminated (already looks good lighting wise), ceiling is good too"
([`trail/interview.md`](trail/interview.md), Q5 and Q6).

1. **Spread 2.5 by default** (`HOLLOW_SPREAD` in `client/src/scene/roadView.js`); the developer's setting
   (`parallang.hollowSpread`, step 4b) overrides it.
2. **The crack is 8 m wide** (it was 4).
3. **The inner root** replaces the ledge: a root of 1.8 m runs across the inside of the tree, wavering, from the wall
   behind the camera, under the camera and the follower, and out through the crack's foot into the cave; a branch
   goes into the side wall and a thinner root hangs down into the dark of the trunk below. Its top is the standing
   height; it is dark, catching a little blue towards the crack.
4. **The follower stands on the root 6.5 m in front of the camera** (the road's distance at a site, round 247),
   facing the player, between the player and the crack; the camera at eye height on the root.
5. **The floor is as dark as the trunks' feet**; the pale blue is the fog between the trees. The roof is unchanged.

## Amendment (2026-12-01): trunks twice as wide (owner, after the inner root's shot)

The owner: "looks amazing. The trunks can be 2x as wide though" ([`trail/interview.md`](trail/interview.md), Q7).

1. **The world trees' trunks are 60 m across** (radius 30, it was 15), flared at floor and roof as before.
2. **The crack may turn up to 30° from "away from the journey"** towards the direction whose line of sight runs
   farthest before a trunk (`clearestFacing` in `aesthetic/src/scene/hollow.js`). Claude's: with trunks this wide a
   tree straight ahead filled the crack ([before](shots/06-wide-trunks-a-tree-ahead.jpg),
   [after](shots/07-wide-trunks-the-crack-turned.jpg)). No tree is moved or left out.

## Amendment (2026-12-01): the roots on the roof made to read (owner, after the wide trunks)

The owner: "I dont see the inverted roots that follow the graph edges along the ceiling yet tho"
([`trail/interview.md`](trail/interview.md), Q8). They were built (one a way between built sites) but 8 m thick
against 60 m trunks and the same colour as the roof.

1. **A root is 30 m thick where it leaves a tree and half that where the two halves meet**, sags 45 m and wanders
   30 m, in a colour darker than the roof, so it shows against it
   ([looking up](shots/08-the-roots-on-the-roof.jpg)).
2. **A trunk's top flares less** (0.9 of its radius, the foot still 2.4): it runs into its roots rather than ending in
   a cap.
3. **The crack shot looks 1 m above the follower's middle**, so more of the crack and the roof shows over it
   ([the shot](shots/09-crack-with-the-roots.jpg)); 2.2 m pushed the follower behind the conversation panel.

## Amendment (2026-12-01): the roof roots without a seam (owner: "pls blend")

Each roof root is one tube from tree to tree; its radius eases from full at each tree to half midway
(`r · (0.5 + 0.5 · (2t − 1)²)`), so there is no join. `taperedTube` (`aesthetic/src/scene/geometry.js`) takes a
function of the way along for its radius; its plain taper is unchanged. Tested, not looked at again in the pane.

## Amendment (2026-12-01): as step 4b was built

Claude's, in building step 4b (the graph's spacing) on its own branch, `claude/graph-spacing`; none changes what the
owner asked for. Seen in the desktop app's browser pane at phone size (375 × 812) with the scripted server, the frames
stepped from the console.

1. **At 1× the graph is byte for byte today's.** A fingerprint of its sites, ways and a route (four seeds) is the same
   before and after; a road at 1× stores no `spacing`, a session none, and the land's key is unchanged.
2. **Wider, a settlement's crossings are sites of their own** among the graph's cells: ids `t:i,j` (`i, j` its streets'
   88 m cell; `parseNodeId` reads both, the save's check takes both). No site of the open country stands within 66 m
   of a settlement's outer streets (`GRAPH.keepOff`), and no natural way of the country runs through one (an edge
   names the settlement it would cross, `through`). Each country site within a cell of a settlement is joined straight
   to the crossing on its edge nearest to it (its **hooks**); a forced way through a settlement its site is hooked to
   gives way to them. `graph.sitesInCell(i, j)` gives every site in a cell, crossings included; the pull's web draws
   them. The Hollow (`hollowSites`) still asks `nodeAt`, so under a wider graph its trees stand at the country's sites
   only, not at the crossings.
3. **A way's climb is counted per cell's length** (`climb / (60 × spacing)`), so a wider graph's ways are as often
   natural as 1×'s; the pulls' reach (2.4 cells) and the fairy rings' are cells of the graph's own.
4. **A save moved over** (`respaceRoad`, `POST /api/road/spacing`): each site it names becomes the nearest site of the
   new graph (`graph.nearest`); two that become one are kept once (the trail and the cleared sites keep the later, the
   walk drops a repeat, a pull's site stays in the first pull that names it); the eggs move with it; a conversation
   under way on the road is dropped and the one waiting starts again. A new road (Start over) keeps the spacing.
5. **The walk's cap is 12 s times the spacing.** The next conversation was already started as the walk begins
   (`roadTravel` calls `roadTalk` after the move); seen ready 15 to 23 ms after the move at each spacing.
6. **The settings:** Settings' "Developer" has "Spacing of the road's sites" (the server's) and "Spread of the Hollow"
   (this browser's, `parallang.hollowSpread`, read through `client/src/devSettings.js`'s `hollowSpread()`).

Seen at each spacing: at 1× a walk of 222 m took 12.0 s (the cap); at 2× the map framed wider and the sites ahead
included the start village's crossings, a walk of 272 m took 16.3 s; at 2.5× seven sites ahead on long ways, a walk of
641 m (two ways) took 28.2 s. Pictures `shots/4b-*`. Back at 1× the view was rebuilt on the 88 m graph at the new site.

7. **The Hollow's spread defaults to 2.5** (the owner's choice, passed on by the main session): `devSettings.js`'s
   `HOLLOW_SPREAD`, and the setting always writes `parallang.hollowSpread`, which `roadView.js` reads itself (its own
   `HOLLOW_SPREAD` fallback); `roadView.js` no longer imports the getter. The graph's spacing stays 1× for players.

## Amendment (2026-12-01): half the spores (owner, in the trailer session)

The owner, in the session filming the trailer, which relayed it: "1/2 the number of particles when entering the
hole" ([`trail/interview.md`](trail/interview.md), Q10). The spores of the shaft and the Hollow are 75 (`SPORES.count`
in `aesthetic/src/scene/spores.js`; they were 150).
