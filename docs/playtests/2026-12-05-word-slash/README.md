# Check 2026-12-05: legible signs and Word Slash (the owner, no round)

Browser checks in the built web client, headless Chromium at phone size (390 x 844), against the server with the
scripted judge (`RoadProvider`) and the reply held back.

## The signs of the 3D Word Pop

`word-pop-signs-before.jpg` and `word-pop-signs-after.jpg` are the same moment of `client/scripts/word-throw-check.mjs`
before and after the change. Before, the placard's word ("ciao") was a smear: the world is drawn at 240 lines and
scaled up, so a word painted in it had a few pixels. After, the sign faces are drawn over the frame at the screen's
own resolution, in a bold sans-serif on a 512-texel canvas, and the placard is 1.08 m wide in place of 0.74 m. The
word-throw check still passes (wrong word, slow flick, weak flick, wide flick, hit, curveball, last throw, one heart).

## Word Slash

`client/scripts/word-slash-check.mjs`, with "While you wait" set to Word Slash. Shots:

1. `01-word-and-answers.jpg`: "ciao" on the placard, three English answers as buttons.
2. `02-wrong-blow-gets-through.jpg`: a wrong tap. The character's blow gets through (red flash), the right answer is
   green, and the label says "Wrong: ciao = hello −1 ♥ for you".
3. `03-next-word.jpg`: the next word is English ("good morning") and the answers are Italian.
4. `04-right-sword-strikes.jpg`: a right tap. The player's sword strikes, with sparks on the character.
5. `05-after.jpg`: the reply, with the banner's strike and wound lines.

The check passes: the game opened 0.6 s after Send; the answers are 66 px high; the wound and the hit were each sent
once; the player and the character each went from 3 to 2 hearts.

## Claim boundary

Headless Chromium only, not seen on a phone. Italian, the first conversation of the road. The dungeon keepers' duels
use the same code and were not played.
