# Round 247 findings

## Question

With "Tilt to look" off, does the road's view at a site hold the whole figure, the ground it stands on and the sky
behind it, with a very gentle sway? And on land the pulls have sunk: can a walk still go into sunk country, and does
the camera still walk on the ground?

## Finding

- **Before:** the camera flew 14 to 25 m over eye height on long walks over ordinary land and up to 92 m over sunk
  land; two to eight of the eleven to thirteen sites ahead of a walked country were sunk after one to three pulls,
  and could be walked to; and by the end of a conversation the camera stood 3.4 m from the figure.
- **Now, the view** (headless Chromium at phone size, a new game of seed 4242, tilt off): at the hub and in a
  conversation the camera stands 6.5 m back and looks 2.5 to 2.9 degrees down; the figure's feet are at 684 of 844
  down the screen, its head at 463, and a point 4 m over the ground at 236: the figure is 28 % of the view's height
  with ground under it and sky over it ([the hub](shots/01-the-hub.jpg),
  [a conversation](shots/02-a-conversation.jpg), [the level behind the panel](shots/03-a-conversation-the-level-behind-the-panel.jpg)).
  A character going down is seen with its hole whole ([sinking](shots/sink/01-sinking.jpg),
  [nearly gone](shots/sink/02-nearly-gone.jpg)). The look sways by under six degrees from side to side; with the tilt
  on, not at all.
- **Now, the walk** (the same three seeds and pulls): over a whole glide the camera is never more than 0.5 m under
  eye height, and at most 1.0 to 1.6 m over it on unpulled land and 1.4 to 4.6 m on pulled land. The largest of those
  are in a glide's first moments, while the camera is still leaving the place it stood at on a steep slope; after
  them a glide on land three pulls have sunk stays within 2.4 m of eye height (the test's bound).
- **Now, sunk country:** no sunk site is ahead after one, two or three pulls; the dry sites ahead are still ahead,
  and sites beyond the sunk ones are offered in their place; a walk to a sunk site is refused. Between the sites
  ahead on either side of seed 4242's sunk country after two pulls, no walk crosses a sunk site (the shortest walks
  did). A walk that starts in sunk country still crosses it to get out: after a pull that is where the learner
  stands.

## Method

- A scan in Node of three seeds (4242, 7, 99): a walk of fifteen sites, none to three pulls of it, glides from the
  last site to every site ahead and between sites ahead on opposite sides, read twenty times a second.
- `client/src/scene/__tests__/roadDirector.test.js` (10 tests: the frame for five shares of the screen, the sway, a
  glide on land three pulls have sunk), `townWalk.test.js` (the camera's new distances are clear of every house and
  feature at a crossing), `server/test/sunk.test.js` (7 tests).
- `client/scripts/view-check.mjs` (new), `sink-check.mjs`, `travel-check.mjs`, `abyss-check.mjs`, `pull-check.mjs`,
  `town-check.mjs`, `free-look-check.mjs`, `boids-check.mjs`, `boidwatcher-check.mjs` in headless Chromium.

## Results

| Suite or check | Result |
|---|---|
| `npm test -w server` | 691 of 691 (684 before; 7 new) |
| `npx vitest run` in `client/` | 452 of 452, 50 files |
| `npm test -w aesthetic` | 110 of 110 |
| `view-check.mjs` | 10 checks, 0 problems |
| `sink-check.mjs` | 5 pass |
| `travel-check.mjs` | 3 pass (the sharpest turn 0.21 rad in a tenth of a second; it was 0.36, over its limit, until leaving a hold was given 1.3 s) |
| `abyss-check.mjs`, `pull-check.mjs` | 27 and 30 pass |
| `town-check.mjs`, `free-look-check.mjs` | 6 and 8 pass |
| `boids-check.mjs`, `boidwatcher-check.mjs` | 6 and 8 pass |

## Decision

Kept as built: see [`architecture.md`](architecture.md), decisions 1 to 5.

## Evidence

Pictures in [`shots/`](shots/) and [`shots/sink/`](shots/sink/); the tests and checks under Results.

## Claim boundary

- Headless Chromium with software WebGL at 390 by 844, **not a phone**. On that screen the panel lies over the whole
  view and the level shows through it, so the free share is the whole screen under the top bar and the camera stands
  at its nearest, 6.5 m; the further distances (a panel that covers part of the screen: a wide screen, a dragged
  sheet) are tested as numbers and were not looked at.
- The walk on pulled land and the frontier's rule were tested in Node and through the service with pulls put into a
  save; **no walk was made in a browser on land a real pull had sunk** beyond what `abyss-check.mjs` and
  `pull-check.mjs` play, which pass.
- A walk out of sunk country still goes over the water's surface, or the abyss's bed, where the ground is under the
  sea: there is no other way out of a site that has sunk under the learner.
- A conversation that was waiting ahead at a site which then sank is no longer offered there; nothing was done for
  one already walked to.
- How gentle the sway feels is the owner's to say: it was measured, not felt.

## Open items

- A sunk site's character: nothing says what became of somebody who was waiting where the ground went under.
- The legacy dungeons' camera is as it was.
