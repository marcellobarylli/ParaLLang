# Round 247 architecture

**Conversational round.** Opened 2026-12-01 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It builds
on the road's camera ([round 144](../144/architecture.md), [round 176](../176/architecture.md),
[round 191](../191/architecture.md), [round 199](../199/architecture.md)), the pulls and the abyss
([round 213](../213/architecture.md), [round 243](../243/architecture.md)) and the frontier's rule
([round 215](../215/architecture.md)). The round-log skill is not installed in the cloud session this round was built
in: the records are written by hand in its form.

- **Artifact (page):** `client/src/scene/roadDirector.js` (`ROAD_CAMERA.frame`, `sway`, `clearance`; `frame()`,
  `framing`), `client/src/scene/roadView.js` (the free share of the screen and the tilt's state given to the
  director; `stats.frame`), `client/src/scene/roadPath.js` (`isSunk`, `ROAD_PATH.sunk`); tests in
  `client/src/scene/__tests__/roadDirector.test.js` and `townWalk.test.js`; checks `client/scripts/view-check.mjs`
  (new), and `sink-check.mjs`, `travel-check.mjs` run again.
- **Artifact (server):** `server/src/road/service.js` (`frontierOf`'s `sunk`, `sunkOn`, `ROAD.through`),
  `server/src/road/graph.js` (`route`'s `weigh`); `server/test/sunk.test.js` (new).

## What was found before anything was changed

Measured on three seeds, a walk of fifteen sites, with none to three pulls of it (`trail/journal.md`, row 3):

- **A walk's camera flew.** The height it kept was the mean of the *highest* ground as far as its smoothing reached,
  and on a long walk that reach is about 190 m each way. On land no pull had touched it rode 14 to 25 m over eye
  height across ordinary valleys; over land the pulls had sunk, up to 92 m.
- **Sunk sites were walked to.** Two to eight of the eleven to thirteen sites ahead stood on ground that was under
  the sea (once, in the abyss), and most walks between sites ahead went through sunk sites.
- **At a site, the end of a conversation lost the figure's feet.** The camera stood 5.2 m back and stepped in to
  3.4 m as objectives closed, which is where it stood while a character went down through its hole.

## Decisions

1. **The default view is framed by what it must hold** (`ROAD_CAMERA.frame`). From half a metre under the figure's
   feet to 4.6 m over them must fit the part of the screen that no panel covers, so the camera stands back
   `5.1 / (the view's height one metre out, times that share)`, between 6.5 m (the whole screen) and 14 m (three
   tenths of it). It stands a little higher than eye height (0.09 of the distance), so the ground round the figure is
   seen from above and the hole under a character is a disc, and looks at the middle of that span, so the horizon
   lies inside the view: ground under it, and sky, the mushrooms and the flocks over it. The slow turn round a site
   where nobody is talked to is framed the same (it circled at 9 m, 2.6 m up, looking down). The step in as objectives
   close is 12 % of the distance at most (it was 34 %). The same place is kept when the tilt does turn the look.
2. **A very gentle sway** (`ROAD_CAMERA.sway`): when the tilt is not turning the look, the line of sight itself turns
   by up to 0.03 rad to either side and 0.01 rad up and down, over periods of 13, 29 and 19 seconds, beside the slow
   drift of the camera's place that was there before. With "Tilt to look" on there is none.
3. **A walk is a walk: eye height over the ground at every step** (`ROAD_CAMERA.clearance`). The height a glide keeps
   is the ground's own mean over a short stretch (0.3 s of the glide at its top speed, 5 to 18 m), which on a slope is
   the ground itself, held softly between half a metre under eye height (over a bump) and 2 m over it (across a
   dip). The ground is the surface of the land the learner has been shown, pulls and all (`surfaceAt`), as before:
   nothing else needed changing for sites, tracks and figures on pulled land, which already stood on it.
4. **Sunk country is not walked into** (`frontierOf`, `sunkOn`). A site is sunk when, on the land with the pulls the
   learner has watched, its ground is under the sea there (`drowned`) or in the abyss. Such a site is not in the
   frontier. The frontier reaches through it, and through up to eight sunk sites beyond it, to the first sites on
   dry ground, each offered from the site it was reached by. Should everything within that reach be sunk, the sunk
   sites are the way on after all, so a walk is never boxed in. A walk to a sunk site is refused as any site not
   ahead is. The learner's own sunk sites are theirs still: after a pull they stand in sunk country (round 243's
   follower comes up there) and walk out of it. The server keeps the pulled land of a road by seed and pulls (a
   pull's field is solved once).
5. **A walk goes round sunk country** (`roadPath.js`, `graph.route`'s `weigh`). In the camera's route a way into a
   sunk site counts six times its length, so the walk between two sites on either side of sunk country goes round
   it, and a walk that starts in it leaves by the shortest way. The pull event's own drawing of the journey asks for
   routes without the weight and is unchanged.

## Tests

See [`findings.md`](findings.md).

## Status

Built on `claude/modest-euler-40z2rx`. **Merged to `main` and deployed** on the owner's word ("Then deploy"): `main`
is at `1cf96af`; CI runs 46602848522 and 46602845500 and the Pages run 46602848434 succeeded, and Render's deployment
"main - parallang" reports success (GitHub's API; the live page and server were not opened).
