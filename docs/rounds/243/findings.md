# Round 243 findings

## Question

Can the pull come at every change of stage; can the abyss open where the pulled ground is 25 m under the sea, black,
with the sea running into it; can every character go down through a black hole; and can a follower of the void come
up out of such a hole after every pull and hold an ordinary conversation about the lore, the first of them saying
little but naming the mushrooms?

## Finding

Yes, all four, in headless Chromium at phone size and against the live model.

- **Every stage.** The gate that closes A1.1 pulls the land ('A1.1' to 'A1.2'); the jump list names five gates that
  pull where it named two.
- **The abyss.** On a journey of 15 sites nothing is black after the first pull. During the second, black opens in
  the deepest places while the land sinks and the sea round it darkens and bends down
  ([the sea running in](shots/03-the-sea-running-in.jpg), [after](shots/04-after-the-second-pull.jpg)); it stays on
  the road's map ([map](shots/10-the-map-with-the-abyss.jpg)) and in the level, where a site drawn down twice stands
  on it ([from above, the sea bending into it](shots/12-the-abyss-from-above.jpg);
  [from inside](shots/11-the-level-in-the-abyss.jpg)).
- **The hole.** A character who is left goes down through a black disc that opens under it and closes after
  ([an ordinary character](shots/14-a-character-goes-down-through-the-hole.jpg),
  [a follower](shots/first-pull/13b-going-down-through-the-hole.jpg)).
- **The follower.** After the pull's event the screen has the level and nothing written on it. A hole is open where
  the player stands and nobody is there for 5 s ([the hole](shots/first-pull/12a-the-hole.jpg)); a black mannequin
  with a mushroom's cap and a few white points then rises out of it
  ([rising](shots/first-pull/12b-the-follower-rising.jpg), [up](shots/first-pull/12c-the-follower-up.jpg)), and its
  conversation opens, about 10 s after the event ([talking](shots/first-pull/12d-the-follower-talks.jpg)). After a reload
  while it still waits, its coming is played again.
- **What it says.** On the live model the first follower (Hub, A1) said that the ground "was drawn down, like
  cloth", that it "went down where you stopped to talk", that it comes "from below, where it is dark", and of the
  mushrooms that they "are not for the pot. Leave them standing", and said nothing of the void, of what the mushrooms
  are or of who it is with. The fourth (Vessel, B1) put the case as a belief and kept the question open
  ("we think a world is the same"; "Those who say 'let us save the land' believe it, and they also live on it").
  Transcripts: [`talk/1-hub.json`](talk/1-hub.json), [`talk/2-valley.json`](talk/2-valley.json),
  [`talk/4-vessel.json`](talk/4-vessel.json).

## Method

- `client/scripts/abyss-check.mjs` (new): on the server a journey of 14 walks, the first change of stage played and
  watched and its follower talked to, three more conversations, the second change of stage played and not watched
  (scripted grader, seed 4242). In the browser: the second pull's event, the follower's coming and conversation, its
  going down, the map, the level (the camera put at the journey's first site by hand, then lifted 70 m), a third pull
  and a reload.
- `client/scripts/pull-check.mjs` (round 213, brought up to date): the first pull by the developer's jump, then the
  hole, the follower, its conversation and its going down. `sink-check.mjs` (round 211) and `gate-check.mjs`
  (round 218) run again.
- `server/scripts/void-talk.js` (new): the road is brought to pull N by the scripted grader; from the follower's
  greeting on, the live model writes (claude CLI, Sonnet, Italian, light mode). Pulls 1, 2 and 4; eight replies.
- The weather is pinned to a clear morning in the pictures: the first run fell in the game's night.

## Results

| Check | Result |
|---|---|
| Test suites | server 668 (7 new: `void.test.js`, and the stages and the abyss in `pulls.test.js`), client 439 (2 new), aesthetic 98 (2 new) pass; the client builds. The mobile suite was not run (its packages are not installed in this session; `mobile/` is unchanged) |
| `abyss-check.mjs` | 25 checks, 0 problems. Black pixels of the event's picture: 0 before the pull and until the land is 14 % down, 29 at 60 %, 287 at 96 %, 318 of 124,560 once down; the follower's conversation opened 9.7 s after the event; 532 of 47,280 on the road's map; 2,894 black triangles in the level. The journey's first site, 11.6 m over the sea, is 40.4 m under it and in the abyss |
| `pull-check.mjs` | 0 problems. It had stopped at the gate since round 242 (three answers no longer finish a gate); the gate is now answered in full |
| `sink-check.mjs` | 0 problems: the figure goes down over 36 readings, the walk begins after. It had stopped at the title since round 218 (a new game says its level first) |
| `gate-check.mjs` | 22 checks, 0 problems: after the pull that ends A1 the follower waits out of Angkor Wat and its conversation opens and ends |
| Live conversations | 3 followers, 8 replies: the first of them named the mushrooms and one hint a line; none stated what the lore book keeps back at its meeting |

## Claim boundary

- Not seen on a phone. The pictures of the abyss from inside and from above were taken with the camera placed by
  hand; in play the camera stands at a site at eye height.
- The live conversations are three, in Italian, with one model; the meetings of pulls 3 and 5 were not played. The
  followers' text is written once, in English, for the model: it is not content of a language pack and was not read
  by the owner.
- A site in the abyss is black on black: the hole cannot be seen there and the follower shows only its white points.
  From the third pull on that is where many sites are.
- The title screen's far landscape colours the abyss black but does not lower it; the old sites' cairns, tracks and
  mushrooms stand in the abyss as they stood on the water.
- No save from before this round was pulled for a stage's end it had already passed.

## Open items

- Whether a hole and a follower in the abyss should have something to be seen by (a pale rim, a faint light).
- Whether the gate that ends each stage should stand in Angkor Wat, as the gates that end a level do (round 218).
- The names Hub, Valley, Root, Vessel and Still, and what each meeting says, are for the owner to read and overrule
  (`content/world/void.yaml`).
- Whether the player should be able to walk away from a follower by the map, as they can now.
- The tracks across the abyss are still drawn as worn paths.
