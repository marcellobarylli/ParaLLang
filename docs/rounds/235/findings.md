# Round 235 findings

## Question

Can the character's reply wait to be read aloud until the player has scrolled to the bottom of the text?

## Finding

Yes. In headless Chromium at phone size, after an answer the correction box is at the top of the panel (52 px down,
under the objective's bar) with 246 px of text below the view, and nothing is said; half-way down nothing is said;
at the bottom the reply is read ([shot](shots/01-correction-at-top-silent.jpg), [shot](shots/02-bottom-read.jpg)).
The opening line is still read at once.

## Results

| Check | Result |
|---|---|
| Test suites | server 645, client 428, aesthetic 96, mobile 320 pass (with round 234 merged in) |
| `voice-gate-check.mjs` | 6 checks pass, 0 problems |

## Claim boundary

Not tried on a phone. The browser's speech was a recorder: this checks when the page asks for the line, not the sound
or the hosted voice's timing. A scroll that iOS makes on its own (not the player's) is put back by round 140's pin and
does not count.

## Open items

- If the last line of a conversation should be read when its own end is in view rather than at the panel's bottom
  (below it are the way on and "Keep chatting"), that is a one-line change.
