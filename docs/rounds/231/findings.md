# Round 231 findings

## Question

Is round 230's window gone with its speed kept, is only a single rebound a bank shot, and is the walk left alone
unless the meditation (or Space Invaders) is chosen?

## Finding

Yes, by unit tests and in headless Chromium at phone size with scripted touches.

## Results

| Check | Result |
|---|---|
| Test suites | server 643, client 423, aesthetic 96, mobile 320 pass (the client's road-screen hub test failed once in a full run and passed in three reruns; it failed the same way in round 228's first run) |
| Speed | a release of 1000 px/s leaves at 500; at most 1400 (unit test) |
| Bank shot | one rebound: a bank shot ([shot](shots/04-bank-shot.jpg)); two: a plain pop, no flash (unit test) |
| Walk | Word Pop chosen (or the default): no meditation, no card, no game over the walk; the next conversation opens on arrival ([shot](shots/road-02-walk.jpg)); Meditation or Space Invaders chosen: played over it (store test) |
| Settings | no "Word Pop tuning"; the Word Pop line says nothing is played over the walk |

## Deploy

Its Pages run (130) failed in `npm test` on the road-screen hub test; fixed in round 232
([findings](../232/findings.md)), whose deploy carries this round.

## Claim boundary

Not tried on a phone.

## Open items

None.
