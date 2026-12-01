# Round 248 findings

## Question

Can the boids steer round trees smoothly, with a wider margin, and can single hunters, three times a boid's size and
1.3 times as fast, chase the flocks so that the flocks open round them?

## Finding

Built. Among trees the boids now turn as smoothly as in open sky (the 99th percentile of jerk 9 m/s³, from 193) and
keep 5 m from a trunk or a mushroom. Two hunters rest, then chase the nearest flock at up to 1.3 times a boid's top
speed; the boids flee them, so the flock scatters round the hunter and closes again behind it. A chase reaches its
flock nearly every time and ends without a catch. Seen in a scratch page in headless Chromium and checked in the game
there; **not on a phone**. Shots: [a chase frame by frame](shots/01-a-chase-frame-by-frame.jpg) (top: a purple
octahedron closing on a cream flock, which opens; bottom: a green tetrahedron through a flock of blue cuboids, which
scatter round it), [the same as a clip](shots/02-a-chase.gif) (a camera behind the hunter, from a scratch page with
the level, the flocks and the PS1 pipeline as the game has them).

## Method

- A measuring script (scratch, not kept): every boid's turn rate and jerk at 30 frames a second for 120 s, three seeds,
  at a spot with more than 150 trees round it, split by whether the boid is within 8 m of a tree's side or 5 m of its
  top; and the trees each boid enters. Run before and after.
- A hunting script (scratch): 120 s at an open spot, three seeds: chases, chases that reach their flock, hunters'
  speeds, how near a hunter comes to a boid, and the steering's time a frame.
- `aesthetic/test/boids.test.js`: the flight tests now also bound the jerk and the guard; new tests for the hunters.
- `client/scripts/boids-check.mjs` (the game, phone size) now also finds the two hunters; run three times.

## Results

| Check | Before | After |
|---|---|---|
| Jerk among trees (m/s³), 50th / 99th / 99.9th percentile | 0.25 / 193 / 228 | 0.76 / 9.2 / 36 |
| Jerk in open sky (with hunters after) | 0.07 / 2.0 / 86 | 0.39 / 6.5 / 32 |
| Turn rate among trees (rad/s), 99th percentile | 1.73 | 1.45 |
| Boid-frames among trees (of about 615,000) | 221,430 | 62,007: the wider margin keeps them further off |
| Boids inside a tree | 0 | 0 |

| Check | Result |
|---|---|
| Hunting, 120 s, three seeds | 5 to 6 chases a hunter; 4 to 6 of them reached their flock; speeds 2.60 to 5.72 m/s (1.3 × 2 and 1.3 × 4.4); 0.4 to 0.6 ms of steering a frame for about 60 boids and two hunters |
| First runs | chases began from up to 90 m and their 10 to 22 s ran out before the hunter (1.3 m/s faster) arrived: the clip showed a hunter alone. The time is now counted within 35 m. Both hunters chased the same flock and met: they now prefer different flocks and keep 12 m apart. A boid grazed a mushroom's stem (4.9 m from its axis, radius 5), pressed by its flockmates while the eased steering caught up: the push now steepens within the margin, and a last guard keeps any flier out (it acted twice in eight 90 s runs) |
| A hunter and a boid | a hunter passes through the flock it reaches: the nearest a hunter came to a boid's centre was 0.4 m, for a moment, as the boid fled |
| Tests | aesthetic 113 pass (3 new; the flight tests stricter); server 691; client 452; build |
| `boids-check.mjs`, three runs | 0 problems: three flocks and two hunters, boids on the screen (51, 27 and 10 at most) |
| `boidwatcher-check.mjs` | 0 problems |

## Decision

Keep. Pushed to the session branch `claude/bold-ptolemy-luuggd`, with `main` (round 247) merged in; **not merged to
`main`** until the owner says.

**Merged to `main`** on the owner's word ("Deploy"), 2026-12-01, by fast-forward from the session branch; the push
started the deploy: Pages deploy run 161 and CI runs 416 and 417 succeeded. Render's auto-deploy of the server was not
checked (the client-side flocks do not need it).

## Open items

- To confirm with the owner: two hunters; nothing is caught; the hunters' deeper colour; a 5 m margin.
- A hunter flies through the boids at the end of a chase; a pull-up before it reaches them is possible if wanted.
- Not seen on a phone; the steering's cost on a phone is not measured.
