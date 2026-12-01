# Round 256 findings: the finale after the B2 test, and a void that spreads

## Question

Can the game end on the owner's finale: the B2 test as the last stitching, the follower leading the player up and
back over the whole journey to where it began, down through the dark to what is left of the road, and a last,
Taoist conversation there; and can the sinking spread from each stitching, so that by the end the void has really
spread at the origin?

## Finding

Yes, as built and played in the browser pane with a scripted grader. The curriculum's last gate now pulls the land
(B1.2 to B2); Return, a sixth follower, comes up as the others do, says "Follow me" and rises in a T-pose; the camera
joins it 50 m over the ground there, turns round to the way they came ("È ora di tornare all'inizio."), and
flies beside it back over the journey through its aggregate centroids, 50 m over the land as it was (76 walks became
17 points and a 4.1 km curve; flown in 150 s in the first play, about 190 s with the cap raised to 240 s since); over the journey's first site, now 152 m down, "This is where your journey began"; a minute's fall (22 s into
the pit, the rest in black, the follower only its white spores); the narrator's passage; the broken road comes up out
of the dark, the follower lands on it, and the final conversation ends on the pack's last line ("Rest now. The road
does nothing, and yet nothing is left undone."). A fade, an end card ("Returning is how the Way moves"), and the road
goes on as review.

The void spreads: after six pulls the rings round the first walk lie about 85, 63, 43 and 24 m down (one to four
ways out; the walk itself 156 m), where before only the smooth hollow's reach (2.4 cells) lowered the land beside a
walk. A site stitched after it had sunk goes a pull lower and never back up (Codex's critique 2, finding 1).

## Method

- Server tests (`server/test/finale.test.js`, `pulls.test.js`): the B2 test's pull, Return's meeting chosen for it
  and no other pull, the two conversations with the handoff, the closing lines, the walk away refused, the road view's
  `finale`, the road going on afterwards; the spread by hops and by the chain, exact at stitched sites, the smooth
  land, the fairy rings beyond the spread.
- Aesthetic and client tests (`aesthetic/test/voidRoad.test.js`, `client/src/scene/__tests__/finalePath.test.js`):
  the broken road built from the first way, deterministic, a few draw calls; the T-pose; the way back through few
  centroids, its ends exact, no kink (under 0.12 rad a sample), clear of the highest land near it, easing in and out.
- Played in the desktop app's browser pane at 375 × 812 against `client/scripts/descent-play.mjs` (the real server, a
  scripted grader): the whole curriculum walked from a new road (76 walks, six stitchings, the Hollow at the fourth),
  then the finale stepped frame by frame from the console (the pane was not on screen), with pictures at each stage;
  a reload during the final conversation; the end card's button.

## Results

<table>
<tr><th>Check</th><th>Result</th></tr>
<tr><td>Server tests</td><td>720 pass; 2 fail, both <code>runner</code> timing tests that fail on this Mac on <code>main</code> too</td></tr>
<tr><td>Aesthetic tests</td><td>124 pass</td></tr>
<tr><td>Client tests</td><td>483 pass</td></tr>
<tr><td>Codex's critique 2 (13 findings)</td><td>Seven fixed, two rejected, one deferred, two kept as the owner's calls (architecture.md, its last Amendment); replayed in the pane after the fixes</td></tr>
<tr><td>Build</td><td>passes; the broken road is its own chunk (6.1 kB, 2.9 kB gzipped), as the Hollow is</td></tr>
<tr><td>The flight's cost</td><td>about 1.5 ms a frame stepped in the pane (not a phone)</td></tr>
<tr><td>A reload during the final conversation</td><td>opens on the road out of black, the conversation with it</td></tr>
</table>

## Decision

Deployed (the owner asked for it to be implemented and deployed), with round 255 under it.

## Evidence

The pictures were taken in the pane and are described in [architecture.md](architecture.md)'s Amendment and Status;
the timeline is in [`trail/journal.md`](trail/journal.md).

## Claim boundary

- Seen in the desktop app's browser pane at phone size, frames stepped by hand; **not on a phone**, and not watched in
  real time.
- The conversations were the scripted grader's, **not a live model's**: Return's two prompts are checked by tests
  (what it knows, lets fall, keeps back, how each ends), not by a played conversation.
- The pack lines in six languages are Claude's and **not read by native speakers**.
- The spread's numbers are from one seed's walks; how it looks over other lands is not checked one by one.

## Open items

- The owner's look at the flight's height and pace, the follower's place beside the camera, the fall's minute, and the
  road and its roots.
- A pre-existing edge (rounds 249, 253): where every way ahead holds an easter egg, Continue has nowhere to go (the map
  still offers the eggs). Seen once in the play, in the mountains, with a boxed-in walk.
- The flight's lines are shown, not voiced.
- Deferred from Codex's critique 2: the journey's 20,000-site cap (a very long journey's first site is a later one)
  and the flight's own far land (capped at 4.8 km round the way back).
- Live-model play of Return's two conversations.
