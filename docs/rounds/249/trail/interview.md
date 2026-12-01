# Interview: round 249

The owner, 2026-11-30 (verbatim): "We have some assets lying around on Micromort Mountain, with a single encounter with
Eduardo. This is fun. We should have it be a sem-easter egg encounter in the world. It works as follows: The first time
the player's walk leads to the graph generation producing a node on the 'mountain' classified terrain (I think it's
height-based, it turns grey on the map, this node should turn into micromort mountain. so it has to be set before the
player walks there. On the map, its icon should be a mountain. the player can then start an encounter with Eduardo who
has twisted his ankle.
Furthermore, let's make Bambieshart from Zanzibart be a semi-easter egg as well. He has a 0.2 chance of spawning each
node until he spawns. Once spawned, the encounter should follow the bambieshart lore.  I think it's in the repo. He
should use bambieshart lines. Once he spawned on a node and his first encounter finishes, he will spawn again after 10
graph hops with chance 1, but not before. This should complete his encounter. His map icon should also look funny.
Another agent is currently working so you have to coordinate."

- **Read as:** two easter eggs on the road. Mountain ground is the map's grey highland (and the snow above it,
  `terrain.js` `coverAt`: highland above 36 m, snow above 58 m). The first site of it among the sites ahead becomes
  Micromort Mountain, placed before the player can walk there, and holds Eduardo's authored encounter
  (`micromort_eduardo`) in the legacy dungeon's 3D level. Bambieshart: after each walk a chance of 0.2 that he appears
  at a site ahead; his first conversation is the High Gate's (`high_gate_bambieshart`: the Brocade, the mountain, his
  half-invented English); ten walks after it he is back, surely, and that second conversation ends his story. The
  lore (round 113's greentext): he gives an item, vanishes, and is found later dying in a legacy dungeon.
- **Coordination:** the other session (Angkor Wat gates) took round 243 and named its files; this round works in its
  own worktree and branch and keeps out of them, but for small hooks in `server/src/road/service.js` and
  `client/src/components/Road.jsx`.

Questions asked (AskUserQuestion), with the owner's answers:

| Question | Options offered | Answer |
|---|---|---|
| On rails, should the rails ever lead to Micromort Mountain or Bambieshart? | Never, with a hint line (recommended); Map only; Rails take them | **Map only** |
| Bambieshart's second, dying encounter: where? | In a legacy dungeon (recommended); On the open road | **In a legacy dungeon** |
| Do the easter eggs belong to a landscape, or to the whole game? | Per landscape (recommended); Once per game | "Not sure what a landscape is. It should happen once per save slot in both cases" |
| Run a Codex critique of the design first? | Skip, build it; Run Codex critique | **Skip, build it** |

The owner, 2026-12-01, during the build (verbatim): "Also one quick addition: on or off rails does not exist anymore as
a road rather on rails is the standard setting and instead of it being a toggle for the user at each end of each
encounter it should be to say continue as the first option and see map for choose next destination on map which should
already allow the user to open the map view that already exists and walk from there. Please also clean up all the
rails settings code and unleaded components so that we can keep the code base clean"

- **Read as:** the On rails switch goes; the way on is always on rails. Under a finished conversation (and at a site
  where nobody waits) the first button is Continue (the pacing's site) and the second See map, which opens the
  existing map, where a site is picked and walked to. The `rails` display setting, its store action, the switch, the
  list of ways ahead shown off the rails and their styles are removed ("unleaded" read as "unneeded").

The owner, 2026-12-01 (verbatim, a message cut off while it was being answered, then confirmed with "Yes, go ahead"):
"Once that's done, we can make a framework out of it. Special characters appearing with chance X as one-offs, then
again for the final encounter. The second special shar should be Celery Man, a man in a silver suit and dark brown
hair. Then deploy / The micromort level I think has a wine festival as part of this assets. But it might not be wired
into the level yet so there's only the Eduardo we have to complete it so first encounter and Eduardo then the camera
moves to the wine festival and completes their on like a wine based mission / be careful btw, main has moved in the
meantime / btw another agent is also working so pls coordinate"

- **Read as:** this round is committed, merged onto the moved `main` and deployed; the framework, Celery Man and the
  wine festival are the next round (253).
