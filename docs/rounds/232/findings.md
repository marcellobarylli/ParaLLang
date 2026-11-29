# Round 232 findings

## Question

Does Word Pop go through the Spellbook as a stack (a popped word to the bottom, the least recent next), carried over
from game to game?

## Finding

Yes, by unit tests and in headless Chromium at phone size.

## Results

| Check | Result |
|---|---|
| Test suites | server 643, client 425, aesthetic 96, mobile 320 pass; the client suite four more times, all pass |
| Stack | six words popped in turn are each asked once, newest first; then the first again (unit test) |
| Carried over | a pop is kept in the save slot; after a reload the next game asks a word not yet popped (component test) |
| Browser | the popped word is kept as popped and a different word is asked next ([shot](shots/03-pop.jpg)); the rest of round 228's checks pass |
| Run 131 | failed on a Word Pop component test: its throw (unseeded) could miss, come back off the top wall and pop as a bank shot, where the test wanted a plain pop; it now takes either. The client suite then passed five times |
| Round 231's deploy | failed (run 130) on the road-screen hub test, which read the card before the pacing mode was applied; fixed here, so round 231 goes out with this round |

The check's aimed throws now set the box's speed on the game (1400 px/s); scripted touches arrived at whatever
speed the loaded machine allowed (about 300 px/s), so the boxes stopped short. The thumb's own flick is still played
once, with pointer events, for the wrong answer.

## Claim boundary

Not tried on a phone. The stack is kept in the browser, not in the save on the server: another device starts its own.

## Open items

None.
