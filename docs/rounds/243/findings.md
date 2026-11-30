# Round 243 findings

## Question

Can the pull come at every change of stage and add up without limit; can the abyss open where the pulled ground is
50 m under the sea, the sea gone from it and a little black fog at its bottom, lower with every stitching; can every
character go down through a black hole; and can a follower of the void come up out of such a hole after every pull
and hold an ordinary conversation about the lore, each of them revealing a bit more than the one before?

(The first build of the day had the abyss as a black surface from 25 m and a site's sinking stopped at three pulls;
the owner amended both the same evening, then took the first build's black back for the map with the journey traced
only since the last stitching, and then, finding the result cut too sharply, asked for the land and the web to be
dragged down into a dark that deepens. This is the build after all three.)

## Finding

Yes, in headless Chromium at phone size and against the live model.

- **Every stage, adding up.** The gate that closes A1.1 pulls the land ('A1.1' to 'A1.2'); the jump list names five
  gates that pull where it named two. The journey's first site, 11.6 m over the sea, stands 78 m lower after three
  pulls and 104 m lower after four.
- **The abyss.** One pull drowns the first sites; two drag the sea down over them and darken it, with nothing black
  yet. During the third, black opens in the deepest places, inside slopes of sea that darken as they go down
  ([opening](shots/02-the-abyss-opening.jpg), [after](shots/04-after-the-third-pull.jpg),
  [the road's map](shots/10-the-map-with-the-abyss.jpg)). The web is dragged down with the surface and fades into
  the dark; and only the walk since the second stitching is traced in black, 3 walks of the journey's 21
  ([before the pull](shots/01-the-walk-since-the-last-stitching.jpg)). In the level the same place is a dry pit: its
  floor is bare rock, with the fog as darker bands over its lowest part
  ([at the bottom](shots/11-the-level-at-the-bottom-of-the-pit.jpg)); from above it is a hole in the sea, dark at the
  bottom ([from above](shots/12-the-abyss-from-above.jpg)). The fog's top was at 66.2 m under the sea after the third
  pull and at 92.2 m after the fourth.
- **The hole.** A character who is left goes down through a black disc that opens under it and closes after
  ([an ordinary character](shots/14-a-character-goes-down-through-the-hole.jpg),
  [a follower](shots/first-pull/13b-going-down-through-the-hole.jpg)).
- **The follower.** After the pull's event the screen has the level and nothing written on it. A hole is open where
  the player stands and nobody is there for 5 s ([the hole](shots/first-pull/12a-the-hole.jpg)); a black mannequin
  with a mushroom's cap and a few white points then rises out of it
  ([rising](shots/first-pull/12b-the-follower-rising.jpg), [up](shots/first-pull/12c-the-follower-up.jpg),
  [the third, on the water](shots/07-the-follower-up.jpg)), and its conversation opens, about 9 s after the event
  ([talking](shots/first-pull/12d-the-follower-talks.jpg)). After a reload while it still waits, its coming is played
  again.
- **A bit more each time.** On the live model: the first (Hub) said the ground "was drawn down, like cloth", that it
  "went down where you stopped to talk", and of the mushrooms that they "are not for the pot. Leave them standing".
  The second (Valley): "what went down once has gone down twice", the sea "leans down, toward the lowest place, and
  it has found something", "The mushrooms eat what is finished". The third (Root): "The dark down there is called
  the void, by those who fear it and by us", and "Something holds each place up, and it is drawn in a little when
  you finish". The fourth (Vessel) put the case as a belief ("we think a world is the same"; "Those who say 'let us
  save the land' believe it, and they also live on it"). None said what its meeting keeps back. Transcripts:
  [`talk/1-hub.json`](talk/1-hub.json), [`talk/2-valley.json`](talk/2-valley.json),
  [`talk/3-root.json`](talk/3-root.json), [`talk/4-vessel.json`](talk/4-vessel.json).

## Method

- `client/scripts/abyss-check.mjs` (new): on the server a journey of 14 walks, the first two changes of stage played
  and watched and their followers talked to, some road between, the third change of stage played and not watched
  (scripted grader, seed 4242). In the browser: the third pull's event, the follower's coming and conversation, its
  going down, the map, the level (the camera put at the journey's first site by hand, then lifted 70 m), a fourth
  pull and a reload.
- `client/scripts/pull-check.mjs` (round 213, brought up to date): the first pull by the developer's jump, then the
  hole, the follower, its conversation and its going down. `sink-check.mjs` (round 211) and `gate-check.mjs`
  (round 218) were run on the first build; the amendment does not touch what they play.
- `server/scripts/void-talk.js` (new): the road is brought to pull N by the scripted grader; from the follower's
  greeting on, the live model writes (claude CLI, Sonnet, Italian, light mode). Pulls 2 and 3 on the amended build;
  pulls 1 and 4 on the first build, before each meeting was told the earlier ones' sayings.
- The weather is pinned to a clear morning in the pictures: the first run fell in the game's night.

## Results

| Check | Result |
|---|---|
| Test suites | server 668 (7 new: `void.test.js`, and the stages and the abyss in `pulls.test.js`), client 440 (3 new), aesthetic 98 (2 new) pass (a CLI-runner timing test and a dungeon-screen test each failed once under load and pass alone); the client builds. The mobile suite was not run (its packages are not installed in this session; `mobile/` is unchanged) |
| `abyss-check.mjs` | 26 checks, 0 problems. Black on the event's picture: 0 pixels before the third pull, 498 of 124,560 once the land is down; 601 of 47,280 on the road's map. In black, 3 walks of 21. The first site: 78 m down after three pulls, 66.4 m under the sea, in the abyss, on its dry ground; the fog's top at −66.2 m; 1,706 translucent triangles of fog in the level; after a fourth pull the site is 92.4 m under the sea and the fog's top at −92.2 m. The follower's conversation opened 9.0 s after the event |
| `pull-check.mjs` | 0 problems. It had stopped at the gate since round 242 (three answers no longer finish a gate); the gate is now answered in full |
| `sink-check.mjs` (first build) | 0 problems: the figure goes down over 36 readings, the walk begins after. It had stopped at the title since round 218 (a new game says its level first) |
| `gate-check.mjs` (first build) | 22 checks, 0 problems: after the pull that ends A1 the follower waits out of Angkor Wat and its conversation opens and ends |
| Merge and deploy | `main` fast-forwarded to `a6e7e37` on the owner's word; CI (runs 389, 390) and the Pages deploy (run 152, with the mobile suite) succeeded. The server's deploy (Render) was not checked from this session |
| Live conversations | 4 followers, 12 replies; quoted above |

## Claim boundary

- Not seen on a phone. The pictures of the abyss from the bottom and from above were taken with the camera placed by
  hand; in play the camera stands at a site at eye height.
- The live conversations are four, in Italian, with one model; the fifth meeting was not played, and the first and
  fourth were played before the amendment's change to the prompt. The followers' text is written once, in English,
  for the model: it is not content of a language pack and was not read by the owner.
- The map and the level show the abyss differently on purpose: a dark that deepens to black on the map, a dry pit
  with fog in the level. Depths under the sea are drawn at half the land's relief on the map, so that the slopes and
  the black are not hidden.
- The road's own map panel (not the event) still draws its ways and the shown journey down into the abyss.
- The title screen's far landscape colours the abyss but does not lower it.
- No save from before this round was pulled for a stage's end it had already passed.

## Open items

- Whether the gate that ends each stage should stand in Angkor Wat, as the gates that end a level do (round 218).
- The names Hub, Valley, Root, Vessel and Still, and what each meeting says, are for the owner to read and overrule
  (`content/world/void.yaml`).
- Whether the player should be able to walk away from a follower by the map, as they can now.
- The tracks across the abyss are still drawn as worn paths, and the old sites' cairns and mushrooms stand in it.
- How thick and how dark the fog should be (5 m, five sheets of 24 %).
- Whether the level should be black too, as the map is again.
- Whether the road's map panel should cut its ways and journey off at the brink, as the event does.
