# Round 243 findings

## Question

Why did the Angkor Wat gate show one conversation? Can the gate that ends a level be five conversations across the
level's units, at five points of a route that starts outside the temple, passes places with views and ends at the most
epic spot?

## Finding

Built. The gate that ends a level (A1 to A2, A2 to B1) is five conversations covering all the level's units (A1's
twelve in runs of 2, 3, 2, 3, 2, three objectives each), played at five sites of Angkor Wat in order. The route runs
from the landing outside the moat to the Bakan's west door, through the gopura, up the west stairs and through the
gallery pavilions (now open passages). Before this, the level gate was the ordinary three-conversation gate of units 10
to 12, and the developer jump stood the learner before its third, which shows one conversation.

| Stop | View (phone size, afternoon pinned) |
|---|---|
| 1. The Lion Terrace | [the moat, the naga causeway, the gopura, the five towers](shots/01-the-lion-terrace.jpg) |
| 2. The Reflecting Pool | [the gallery and the towers, and their reflection](shots/02-the-reflecting-pool.jpg) (shot before `look_up: 1` was added) |
| 3. The Terrace of Honour | [the first gallery's open door, the towers rising](shots/03-the-terrace-of-honour.jpg) |
| 4. The Foot of the Bakan | [the Bakan's corner and its north-west tower overhead](shots/04-the-foot-of-the-bakan.jpg) |
| 5. The Top of the Bakan | [over the palm crowns to the gopura and the jungle horizon](shots/05-the-top-of-the-bakan.jpg) |

The first conversation as it opens: [The A1 gate, 1 of 5](shots/00-the-a1-gate-1-of-5.jpg) (with an earlier first-stop
placement behind it).

## Method

- Server: `pulls.test.js` plays the A1 gate's five conversations through `gateDue`, `composeLevelGatePart` and `record`
  (every A1 unit once, in order; three lessons each; the level A1 until the fifth, then A2); the jump, the pull and the
  full pacing as before. `biomes-dungeons.test.js`: the five parts at the five sites in order.
- Client: `dungeon-file.test.js` checks every site, stand and walk against Angkor's plan (dry ground except the pool's
  keeper, the gopura's passage only, in the temple the west stairs, the passages and the second tier's court) and that
  the climbs never drop. `director.test.js` walks the five, checking no jump, each hold at its stand at eye height,
  looking at its site, the summit level and facing out, and the stairs taking longer than their plan.
- In the desktop app's browser pane: the real client against a scripted server (a scratch script in the session's
  scratchpad, the real server code with `RoadProvider`), a learner jumped to the A1 gate's first conversation. "Enter
  Angkor Wat" walked in and opened "The A1 gate, 1 of 5: Hello and goodbye, Where you are from" at The Lion Terrace.
  The level view was then stepped site to site from the console (`setPhase`, `step`), the panel hidden for the shots.
  The pane ran at a few frames a second, so the walks were stepped, not watched in real time.

## Results

- Three placements were changed after looking: the first stop moved from the causeway (no moat in view) to the landing;
  the pool's stop from its north bank (a palm trunk beside the camera, the water hidden) to its north-west corner, the
  keeper over the water; the fourth from the foot of the Bakan stair (the camera jammed against it, the marker filling
  the view) to the second tier's court; the summit from inside the doorway (half the view the passage wall) to its
  mouth, 14.5 up.
- At the summit the second gallery's west pavilion roof shows in the lower right, and the palms along the inner causeway
  hide the causeway itself; the moat line, the gopura and the horizon show. In play the conversation panel covers the
  lower half.
- The gate's keeper is the beacon (the road's characters have no model); at the summit it stands below the frame, its
  light shaft above.

## Decision

Kept as built; the owner decides whether to merge and deploy.

## Claim boundary

Seen in the desktop app's browser pane at phone size with a scripted grader, the walks stepped from the console, **not
on a phone and not played through five real conversations in the browser**. `client/scripts/gate-check.mjs` was updated
to five conversations but not run (no Playwright on this Mac). Test runs on this Mac stalled for about 1,000 seconds at
a time (the machine pausing), which failed timing-bound tests at random; every file that failed was run again alone
(see the journal).

## Open items

- The full-pacing mode's level checkpoint is still one conversation at Angkor Wat's start (now The Lion Terrace).
- The A2 to B1 gate uses the same five sites.
- A phone check of the walk's pace on the stairs, and whether the summit's turn reads well.
