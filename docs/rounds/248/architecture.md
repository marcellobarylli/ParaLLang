# Round 248 architecture

**Conversational round.** Opened 2026-12-01 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It changes
round 244's flocks ([round 244](../244/architecture.md)).

- **Artifact:** `aesthetic/src/scene/boids.js` (`BOIDS.margin`, `soft`, `look`, `smooth`, `turn`, `hunters`,
  `weights.flee`, `weights.chase`; `avoid`, `flee`, `keepUp`, `obstaclesNear`, `fly`, `clear`, `face`, `write`, the
  hunters' `hatchHunter`, `placeHunter`, `restGoal`, `moveHunter`, `drawHunter`; `hunters` and `stats.hunters`,
  `chasing`, `guarded`); `client/src/scene/roadView.js` (`hunters`); tests in `aesthetic/test/boids.test.js`;
  `client/scripts/boids-check.mjs`.

## Decisions

1. **Why it jarred.** Measured before the change (`jerk`, the change of acceleration, of every boid every frame, 120 s
   at a spot with 150 trees round it, three seeds): among trees the 99th percentile was 193 m/s³, in open sky 2. The
   avoidance switched on and off: it pushed only at the first point of the path found inside an obstacle (half-second
   samples), a boid inside the margin was pushed at once at full strength, the trees were looked at only while the
   flock's middle was under 26 m, and the bank followed the acceleration of the moment.
2. **Smooth avoidance** (`avoid`). Every push grows from nothing: a field from the obstacle's side, from 4 m beyond the
   margin (`soft`) to full at the side and steeper within the margin; and a turn aside from the path by how close the
   path will pass (closest approach, 4 s ahead, `look`) and how soon. Over a tree's top the push fades out within the
   margin, so the trees are always considered; near a top it also lifts. A mushroom's stem widens into its cap over the
   margin under it, and a boid under the cap levels off.
3. **A wider margin.** 5 m (from 2.5) beside and over a tree or a mushroom; goals and new flocks are kept as far.
4. **Eased steering.** The acceleration a boid flies with follows what its rules ask over about 0.3 s (`smooth`); the
   way it faces and its bank follow its flight over about 0.25 s (`turn`). The ground keeps its push and its guard.
5. **A last guard** (`clear`), as the ground has: a flier inside a trunk, a stem or a cap is put back at its side. It
   is counted (`stats.guarded`) and should hardly ever act.
6. **The hunters** (`BOIDS.hunters`). Two, each alone, three times a boid's size (`scale`), one random solid of the
   same thirteen and one colour, a deeper tone than the flocks' (saturation 0.6, lightness 0.55). Their speeds are a
   boid's times 1.3 (2.6 to 5.72 m/s, cruising 4.16); their acceleration is a boid's, so they turn wider.
7. **A hunt.** A hunter rests 8 to 22 s, cruising to a goal near the camera 14 to 34 m up; then it picks the nearest
   flock within 90 m (else the nearest of all), one no other hunter is after when there is one, and chases that
   flock's nearest boid at full speed, aiming where the boid will be. The chase's 10 to 22 s are counted only once it
   is within 35 m (`strike`), with 40 s allowed to get there. It ends within 4 m of a boid (`catch`) or when its time is
   up; nothing is caught. Then it rests again. Hunters keep 12 m apart, keep off the ground and the obstacles as a boid
   does (wider by half their size), and are replaced in the fog when left behind, as flocks are.
8. **Fleeing.** A boid flees a hunter within 18 m (`fear`), from where the hunter will be 0.6 s on (`lead`), the
   nearer the harder (a resting hunter half as hard), and a little upward. Cohesion and alignment bring the flock
   together again behind it. A flock may stretch for a while: a boid is allowed 50 m from its flock's middle (40 before).

## Tests (pre-run)

`npm test -w aesthetic` (`boids.test.js`: the flight over open ground and forest with the jerk's 99th percentile under
15 m/s³ and the guard acting at most three times; the hunters' size, shape and colour; two minutes of hunting over
open ground and forest: their speeds within 1.3 times a boid's and reaching it, at least four chases, half of them
reaching their flock, boids fleeing, no hunter in a tree, a mushroom or the ground, the two never within 3 m),
`npm test -w server`, `npm exec --workspace client -- vitest run`, `npm run build -w client`,
`node client/scripts/boids-check.mjs`, `node client/scripts/boidwatcher-check.mjs`.
