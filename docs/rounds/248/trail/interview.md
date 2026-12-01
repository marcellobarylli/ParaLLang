# Interview: round 248

The owner, 2026-12-01 (verbatim): "The boids actually move jarringly when they get close to trees, they dont avoid
them well. We could allow for a larger margin to be avoided. Sky interactions would be cool: let's add single, larger
boids (3x the size) that chase the boids, they should be 1.3 times as fast to make it work. This shiuld result in cool
flock dynamics around this (obstacle)"

- **Read as:** two changes to round 244's flocks. (1) The avoidance of trees (and mushrooms) is smooth and keeps a
  wider margin. (2) Hunters: boids flying alone, three times a boid's size and 1.3 times its speeds, that chase the
  flocks; the boids treat a hunter as a moving obstacle and flee it, so the flock opens round it and closes again.
- **Not said, decided by Claude:** how many hunters (2); the margin (5 m, from 2.5); that a hunter has the same
  acceleration as a boid, so at its higher speed it turns wider and a boid can out-turn it; that a chase ends when the
  hunter is within 4 m of a boid or after 10 to 22 s within striking range, and nothing is caught or eaten; that a
  hunter rests 8 to 22 s between chases; its colour (a deeper tone than the pastel flocks) and a random solid shape;
  that two hunters prefer different flocks and keep 12 m apart.
- **Coordination:** round 247 (the "Medieval biomes and procedural villages" session) reached `main` while this was
  built; this round is 248 and `main` was merged in before the records.
