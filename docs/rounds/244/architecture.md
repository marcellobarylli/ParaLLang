# Round 244 architecture

**Conversational round.** Opened 2026-11-30 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It adds
flocks of boids to the road's 3D level (Journathan Returns, [round 144](../144/architecture.md)), steering round the
fairy rings' mushrooms of [round 239](../239/architecture.md).

- **Artifact:** `aesthetic/src/scene/boids.js` (new: `BOIDS`, `BOID_SHAPES`, `boidShape`, `pastel`, `flockSize`,
  `createBoids`), its export in `aesthetic/src/index.js`; `client/src/scene/roadView.js` (the flocks made with the
  level, updated every frame, `flocks`, `boids` and `boidStats` for the scripts); tests in
  `aesthetic/test/boids.test.js`; `client/scripts/boids-check.mjs` (browser).

## Decisions

1. **Where.** The road's level only, round the camera, as the weather's clouds are. The legacy levels (Angkor Wat, Ta
   Prohm, The Kiln, Micromort Mountain) are unchanged.
2. **How many.** 3 flocks at once (`BOIDS.flocks`).
3. **Size.** Each flock's size is a draw from a normal distribution, mean 20 and SD 10 (Box–Muller), rounded; a draw
   under 1 is 1 (about 3 % of draws).
4. **Colour.** One pastel colour per flock: a hue drawn uniformly round the rainbow, saturation 0.72, lightness 0.8.
   The material's tint is that colour × 1.25, as the flowers are made a little brighter than life (round 192), since
   the light and the fog take some away. The boids are lit as the rest of the level is, so they darken at night.
5. **Shape.** One solid per flock, drawn among 13: tetrahedron, cube, octahedron (stretched along the flight),
   dodecahedron, icosahedron, rhombohedron (a sheared cube), rhombic, triangular and pentagonal bipyramids, square
   pyramid, triangular and hexagonal prisms, cuboid. About 0.9 m across, flat-shaded, the long ones along the flight.
6. **Flight.** Reynolds' rules within a flock (separation within 2.8 m, alignment and cohesion within 10 m) and a seek
   towards the flock's goal; speed 2 to 4.4 m/s (cruise 3.2); acceleration at most 1.6 m/s² for the rules, so turns
   are gentle. Each boid faces its velocity and banks a little into its turn. Steps of at most 0.05 s.
7. **Goals.** A flock's goal is picked 30 to 110 m from the camera, three times in four within about 63° of the way
   it looks, 10 to 28 m over the ground or the water, and picked again when reached or after 28 s.
8. **Swoops.** Every 20 to 45 s a flock swoops for 10 to 16 s: its goal is 30 to 55 m away and 2.5 to 5 m over open
   ground (among trees, just over their tops).
9. **Collisions.** The ground and the water (looked at 1.4 s ahead: pushed up within 3.6 m; never below 0.9 m over
   them); the trees (`terrain.treesIn`, a cylinder to each top, radius a third of its height) and the great mushrooms
   (a stem to under the cap and the cap above), each with 2.5 m to spare, looked at along the velocity up to 3 s ahead:
   the boid turns aside, harder the sooner it would be in; under a mushroom's cap it levels off beneath it. Goals and
   new flocks are not put in an obstacle.
10. **Following the walk.** A flock whose middle is more than 240 m from the camera is replaced by a new flock (size,
    colour and shape drawn afresh) 120 to 175 m from the camera, in the fog. Each view of the road (a reload, a pull)
    draws new flocks (`Math.random` seeds the view's flocks; the package itself is deterministic for a seed).
11. **Drawing.** A flock is one mesh in the PS1 material (the shader has no instancing); its vertices and normals are
    written each frame. Three draw calls; about 0.3 to 0.8 ms of steering a frame on the session's machine for ~60
    boids.
12. **Reduce motion.** Not consulted (the owner's rule of round 212).

## Tests (pre-run)

`npm test -w aesthetic` (`boids.test.js`: the size distribution, pastel colours, the shapes, one colour and shape per
flock, 90 s of flight over open ground and over forest with a mushroom: nothing under the ground, in a tree or a
mushroom, too fast or too slow, or strayed from its flock, and a swoop low; flocks replaced when the camera walks
away); `npm exec --workspace client -- vitest run`; `npm run build -w client`; `node client/scripts/boids-check.mjs`
(headless Chromium at phone size, scripted provider).

## Amendment 2026-11-30 (in round 245): flocks kept in view

Built in round 245 ([its findings](../245/findings.md)): after round 243's merge, `boids-check.mjs` saw no boid on the
screen in two runs of three. The flocks were first placed round the title screen's camera, high over the land, and
then drifted behind the hub's camera, 100 to 190 m off in the fog. Now: three goals in four became 0.85 in front of
the camera (`BOIDS.facing`); a camera moving faster than 45 m/s (the arrival from the sky, a cut) has every flock
placed again in front of where it is (`BOIDS.jump`); and a flock more than 130 m off and more than 100° round from
the way the camera looks is replaced by a new one in the fog ahead (`BOIDS.behind`), as one left 240 m behind is.

## Amendment 2026-12-01 (round 248): smoother avoidance and hunters

Round 248 replaces decision 9's avoidance (a 2.5 m margin, half-second samples of the path) with a continuous one, 5 m
clear, and eases the steering in; and adds two hunters that chase the flocks. See [round 248](../248/architecture.md).
