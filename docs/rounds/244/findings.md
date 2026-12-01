# Round 244 findings

## Question

Can slow, peaceful boid flocks fly round the road's sky, swooping low now and then and keeping out of what they could
hit, with flock sizes drawn from N(20, 10), one pastel colour and one solid shape per flock?

## Finding

Built. Three flocks fly round the camera on the road, each one colour of the pastel rainbow and one of 13 solids
(cubes, rhombohedra, bipyramids, prisms, the Platonic solids…), its size drawn from N(20, 10) (at least 1). They
cruise 10 to 28 m up at about 3 m/s, swoop to a few metres over open ground every half a minute or so, and keep off
the ground, the water, the trees and the great mushrooms. A flock the walk leaves behind is replaced by a new one in
the fog. Seen in headless Chromium, **not on a phone**. Shots: [blue cuboids over the trees](shots/01-blue-cuboids-over-the-trees.jpg),
[pink octahedra over a meadow](shots/02-pink-octahedra-over-a-meadow.jpg),
[lavender dodecahedra under a mushroom's cap at golden hour](shots/03-a-flock-under-a-mushroom-cap.jpg) (shots 1 to 3
from a scratch page with the camera put by the flock: the level, the boids and the PS1 pipeline as the game has them),
[the road in the game, at night](shots/04-the-road-at-night.jpg) (the hub over it; the boids are there but dark).

## Method

- `aesthetic/test/boids.test.js` (new, 7 tests): 20,000 size draws; the colours; every shape; one mesh, colour and
  shape per flock; 90 s of flight at 20 frames a second over open ground and over forest (159 trees in the 3 × 3
  chunks round the camera) with a 65 m mushroom 40 m off, read every quarter second; a camera walking 1.2 km.
- Simulation runs in Node before the tests (seeds 1 to 7, 120 s each, open ground and forest), to tune the swoops and
  the avoidance.
- `client/scripts/boids-check.mjs` (new): the built client in headless Chromium at phone size, scripted provider; the
  road opened from the title and the flocks read from the view for 8 s.

## Results

| Check | Result |
|---|---|
| Size draws | mean 20.1 and SD 9.7 (the 3 % of draws under 1 raised to 1); all whole numbers ≥ 1 |
| Flight, 90 s, open and forest | nothing under the ground or the water, in a tree or a mushroom, outside 2 to 4.4 m/s, or more than 40 m from its flock's middle; a swoop under 7 m over open ground, under 12 m over forest (it stays over the treetops) |
| Tuning runs | first run: 2,299 readings of boids inside the mushroom (a flock placed in its stem, and avoidance that only pushed outwards, which slows a boid flying at it but does not turn it); after avoidance along the path, placement clear of obstacles and levelling off under the cap: none in 7 seeds. Swoops first stayed 7 to 10 m up; the swoop height was lowered (2.5 to 5 m) and the vertical damping eased |
| Game, headless Chromium | 0 problems: three flocks (1 octahedron, 33 icosahedra, 14 cuboids in the last run), whole sizes, three colours, every boid over the ground (lowest 13.8 m in 8 s), fastest 3.46 m/s, boids on the screen. In a first run none was on the screen in 8 s (goals all round the camera, many above the frame): goals and new flocks are now mostly in front of the camera |
| Suites | aesthetic 103 pass (7 new); client 437 pass; client build. Merged onto the round 243 branch: aesthetic 105, client 440 pass |
| Steering cost | 0.3 to 0.8 ms a frame for 50 to 70 boids in Node on the session's machine; three draw calls |

The project's shared browser helper (`client/scripts/lib/play.mjs`, `toRoad`) no longer reaches the road: a new game's
title asks for a level first (round 218's picker), and the start button stays disabled. `sink-check.mjs` stopped
there with or without this round's change; `boids-check.mjs` picks a level itself. Round 243's branch fixes
`sink-check.mjs` the same way.

## Decision

Keep. Pushed to the session branch `claude/bold-ptolemy-luuggd`; **not merged to `main`**, waiting for the owner's
word and for round 243 (another session) to land first.

**Merged to `main`** on the owner's word ("Merge to main when done, the final agent will deploy"), 2026-11-30, by
fast-forward from the session branch after round 243 had landed. The push starts the Pages deploy and Render's
auto-deploy by itself; confirming and recording the deploy is left to the final agent.

## Open items

- To confirm with the owner: 3 flocks at once; a boid 0.9 m across; the 13 shapes; a draw under 1 made 1; new flocks
  drawn for each view and for each flock left behind; the road only (not the legacy levels).
- The boids are lit as the land is: at night they are dark shapes. A faint glow at night is possible if wanted.
- Not seen on a phone. The steering cost on a phone is not measured.
- The shared helper's `toRoad` should pick a level (or the scripts that use it be brought up to date).
