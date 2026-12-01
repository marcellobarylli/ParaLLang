# Round 245 findings

## Question

Can a joke character, the follower of the boids, take a site of the map by chance (0.1 a hop) with a bird for his
sign, talk about boidwatching, and come back exactly 10 hops after the first meeting, sad, wondering whether to follow
the boids into the void, wearing the follower of the void's figure with a safari hat and a safari's colours?

## Finding

Built. Cuthbert Plover, a follower of the boids, takes an ordinary site of the frontier one hop in ten (never the
pacing's choice nor a gate); the map shows a khaki sign with a bird on it. His figure is the follower's mannequin in
khaki, long socks and boots, with a pith helmet and binoculars. After his first conversation, the tenth hop arrives at
him wherever it goes, and his second conversation (the boids flying into a hole with no bottom) ends with him wondering
whether he should follow them into the void. Then he never comes again. Played on the server with a scripted model
and seen in headless Chromium at phone size; **no conversation with him was played against a live model**, and **not
seen on a phone**. Shots: [the map with a bird](shots/01-the-map-with-a-bird.jpg),
[talking to Cuthbert](shots/02-talking-to-cuthbert.jpg), [Cuthbert at the site](shots/03-cuthbert-at-the-site.jpg)
(the dock hidden; backlit at that hour), [the boidwatcher beside a follower of the void](shots/04-the-boidwatcher-and-a-follower-of-the-void.jpg)
(a scratch page: the level, the two figures and the PS1 pipeline as the game has them, at day).

## Method

- `server/test/boidwatcher.test.js` (new, 4 tests): the content; the draw over 20,000 hops (seeds varied) and the
  sites it may take; the second meeting at hops `met + 9` only, over 200 hops; a streamlined road walked on the rails
  until he comes, walked to, talked to (the prompt read), then ten more hops, the tenth to a site that is not the
  rails', the second conversation (its prompt and farewell), and 40 hops after with no sign of him.
- `aesthetic/test/boids.test.js`: a test for the safari figure (material, colours, no white points, the helmet's
  height, the binoculars in front; the void's look unchanged).
- `client/scripts/boidwatcher-check.mjs` (new): a learner walked on the server until he takes a site (12 hops for seed
  4242), then the built client: the map, his sign, the walk to him, his conversation and his figure in the level.
- `client/scripts/boids-check.mjs` (round 244) run again after round 243's merge.

## Results

| Check | Result |
|---|---|
| Server | 672 pass (4 new); the draw took a site within one point of 10 % of 20,000 hops; only the one ordinary site of four; the second meeting at exactly one hop in 200 |
| Aesthetic | 106 pass (1 new) |
| Client | 440 pass; build |
| `boidwatcher-check.mjs` | 0 problems: he took a site after 12 hops; one sign, a bird and no letter, not the rails'; labelled "Boidwatching, A man with binoculars"; the choice names Cuthbert Plover, a follower of the boids; the walk opens his conversation; one figure `follower-safari` at the site |
| `boids-check.mjs` after round 243's merge | first: no boid on the screen in two runs of three (flocks placed round the title's high camera, then 100 to 190 m behind the hub's view). After round 244's amendment: boids on the screen in three runs of three (17, 19 and 26 at most) |
| Both together | round 243's branch, then `main` with round 243 (4bec1e8), merged into this branch: every suite above passes on the merge |

## Decision

Keep. Pushed to the session branch `claude/bold-ptolemy-luuggd` with round 244; **not merged to `main`**, waiting for
the owner's word.

**Merged to `main`** on the owner's word ("Merge to main when done, the final agent will deploy"), 2026-11-30, by
fast-forward from the session branch after round 243 had landed. The push starts the Pages deploy and Render's
auto-deploy by itself; confirming and recording the deploy is left to the final agent.

## Open items

- To confirm with the owner: the name Cuthbert Plover; that a gate's site and the pacing's choice are never his; that
  "after the first encounter" counts from its finished conversation; that every way on offers him at the tenth hop;
  that he goes down a hole after each conversation, as every road character does.
- His conversations have not been played against a live model (round 243's `server/scripts/void-talk.js` is for the
  followers of the void only).
- At some hours his figure is backlit and reads dark at the hub (shot 3).
