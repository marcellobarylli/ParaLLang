# Round 230 findings

## Question

Is there a developer's window to tune Word Pop's throw and the word's speed, live, with a line of values to report,
and is the throw slower by default?

## Finding

Yes, in headless Chromium at phone size; how the slower throw feels was not judged.

## Results

| Check | Result |
|---|---|
| Test suites | server 643, client 423, aesthetic 96, mobile 320 pass |
| Settings | developer mode shows "Word Pop tuning" under Developer ([shot](shots/01-settings-developer.jpg)) |
| Window | seven sliders with values, the line to report with the defaults, a practice game below ([shot](shots/02-window.jpg)) |
| Live | the word's speed set to 100 is the word's speed at once, and kept in this browser |
| Throw | a release of 1000 px/s at ×0.4 leaves at 400; capped by `maxThrow` (unit test) |

## Claim boundary

Not tried on a phone; the defaults are a guess until the owner reports a setting.

## Open items

- Closed in round 231: the owner kept these defaults and the window was removed.
