# Round 259 findings

## Question

Do the owner's ten requests work in play: the ways to the neighbours at once, ten road looks by neighbourhood, Celery
Man from the 20th conversation, no cairns, drag to look, Bambieshart's figure and his death at Micromort, the place's
map in a legacy dungeon on the road, a camera that keeps to the road, one gate site entered from the map, and Ta Prohm
in the land once its gate is passed?

## Finding

Yes for everything checked in the browser pane (below). Ta Prohm stood between the ways, clear of them, on level
ground, with its own trees, on three seeds: once through the real flow (its gate's third part passed, then out onto the
road) and twice placed with the view up.

## Method

The web client in the browser pane against the scripted server (`client/scripts/breath-play.mjs`: the real server code
with a passing grader), plus unit tests. Ta Prohm was looked at with the camera held still on it from the console
(the director's pose replaced), at midday with no rain (the weather pinned).

## Results

- **Ways and looks.** A new game shows the tracks to every neighbour on its first site; a way's look changes half way
  (pearl, pebbles, rutted and others seen).
- **Drag to look.** A mouse drag turns the view; the eye pointer shows.
- **Gate.** After a developer's jump to the courtesy gate: one gate site on the map, away from the village, reviews on
  the other ways; the card says to choose it on the map; Enter Ta Prohm from the map works.
- **Place map.** Inside Ta Prohm on the road, Map opens the place's map, also during the conversation; Walk here took
  the camera to The Library and The Sunlit Court at eye height and back; the conversation waited and went on.
- **Ta Prohm in the land.**
  - Seed 850924511: the gate's third part passed (`road.ruins` = `ta_prohm` at site 1,-1), out onto the road: the ruin
    was there with the new view, whole (scale 1), 84,-30; from above it lies inside a five-sided face of ways, its
    crowns clear of every one.
  - Seed 995359553: placed with the view up: whole, at 66,66; the face tower, gallery and giants on level ground.
  - Seed 482082288: placed with the view up: scaled to 0.73 to fit between two ways, both clear.
  - The placement rules on seeds 1, 7 and 4242 (`ruinSite.test.js`): clear of every way by the ruin's reach and a
    tree's width, the flattening ending before any way, dry, out of settlements, never on a site, the same place asked
    again. About 17 ms a placement; the ruin about 19,000 triangles (the densest forest's ground is about 38,000 of
    the style's 64,000 in Node).
- **Tests.** Client 503 of 503, aesthetic 133 of 133. Server 726 of 732: the six that fail are the environment's
  (`@anthropic-ai/sdk` is not installed in this checkout: `anthropic.test.js`, `friend-access.test.js`; and the CLI
  runner's timing and parser tests), none in the road's code.

## Decision

Keep it; merge to `main` and deploy, as the owner asked.

## Evidence

[`architecture.md`](architecture.md) for the design; the tests it lists; the owner's requests in
[`trail/interview.md`](trail/interview.md).

## Claim boundary

- Checked in the browser pane on a desktop-sized window, **not on a phone** and not in the iOS app.
- Not seen in play: Bambieshart at the festival (tested in `road-eggs.test.js` and `withSpot.test.js`), Celery Man's
  floor (tested), and the camera's road-keeping over a long walk (tested in `roadPath.test.js`; watched only briefly).
- A save that passed Ta Prohm's gate before this round has no `road.ruins`: Ta Prohm shows from the next time its gate
  is passed.
- Only Ta Prohm is drawn; the other dungeons are recorded in `road.ruins` but not drawn.

## Open items

- The triangle count of a road scene with the trees' models in the browser was about 69,000 near Ta Prohm (over the
  style's 64,000, which the Node test counts without models); watch the frame rate on a phone near it.
- The scripted server's conversation fell back to Word Pop (a 503 from the model's stand-in); not this round's.
