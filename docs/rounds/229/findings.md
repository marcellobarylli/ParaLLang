# Round 229 findings

## Question

On a new game, is the road's first conversation written while the hub is read, so that Talk opens it without a wait?

## Finding

Yes, in headless Chromium at phone size with the real server code and a scripted model whose start is held back 4 s.

## Results

| Check | Result |
|---|---|
| Test suites | server 643, client 421, aesthetic 96, mobile 320 pass |
| Hub up | one start sent before Talk is pressed; the button still reads "Talk to" and can be pressed ([shot](shots/01-hub-writing-ahead.jpg)) |
| Written | it waits behind the hub, not opened |
| Talk | opens it in about 0.5 s, with no second start ([shot](shots/02-talking.jpg)) |
| Talk pressed early | opens it as soon as it is written, with no second start (store test) |

## Claim boundary

Not tried on a phone or with a real model; a player who never talks to the character costs one greeting written for
nothing.

## Open items

None.
