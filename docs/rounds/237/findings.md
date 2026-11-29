# Round 237 findings

## Question

Can Word Pop have curveballs from circling a held box, a drifting block to rebound off, wrapped text, a rewarded
double bank and combinations, without a box ever being jammed?

## Finding

Yes. In headless Chromium at phone size (a field 390 × 782 px), with long phrases given as the Spellbook: the block
(101 px) drifts between the word and the line, with room for the widest box (163 px) beside it
([shot](shots/curve-01-block-and-wrapping.jpg)); long translations wrap onto two or three lines. Two circles of the
thumb in about 0.6 s wind the held box up to 26 rad/s; flicked, it leaves at about 16 rad/s and its path turns by
about 1.4 rad ([shot](shots/curve-02-spinning.jpg)). A box thrown at the block rebounds off its underside, counted
as a rebound ([shot](shots/curve-03-off-the-block.jpg)). The right box, counted as off two walls (staged), thrown
with spin onto the word pops as DOUBLE BANK CURVEBALL! for three stars
([shot](shots/curve-04-double-bank-curveball.jpg)).

## Results

| Check | Result |
|---|---|
| Test suites | server 645, client 434, aesthetic 96, mobile 320 pass |
| `word-pop-check.mjs curve` | 9 checks pass, 0 problems |
| `word-pop-check.mjs encounter`, `road` | pass (the block taken away first) |

## Claim boundary

Not played on a phone, and the feel (how quick the circles must be, how much the box bends) is not tuned by a thumb:
the circles were scripted pointer events 16 ms apart. The combination in the browser was staged (the rebound count
set, the word held still); the counts themselves are checked in the unit tests. The no-jam rule is checked by a
minute of simulated random throws and a box pushed to a wall, not proven for every case.

## Open items

- The feel's numbers are in `WORD_POP` (`curveK`, `maxSpin`, `spinDecay`, `curveMin`, `blockSpeed`, `blockShare`) if
  the curve is too strong or too weak on the phone.
