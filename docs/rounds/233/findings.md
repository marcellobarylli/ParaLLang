# Round 233 findings

## Question

Does the road's hub start its conversation ahead when the app is reopened?

## Finding

Yes, in headless Chromium: after a reload from the title, with the road preloaded and read in 1.5 s, the start is sent
before Talk is pressed ([shot](shots/03-reopened-hub.jpg)). But round 229's code passes the same check, so the owner's
screenshot is not reproduced, and this round's changes close gaps found in the code rather than a fault seen.

## Results

| Check | Result |
|---|---|
| Test suites | server 643, client 425, aesthetic 96, mobile 320 pass |
| New game | start sent with the hub up; Talk opens the conversation in about 0.5 s with no second start ([shot](shots/01-hub-writing-ahead.jpg), [shot](shots/02-talking.jpg)) |
| Reopened | start sent before Talk ([shot](shots/03-reopened-hub.jpg)); round 229's code: the same |

## Claim boundary

Not tried on a phone or against the hosted server. "… is getting ready to talk…" is also what the button says when
Talk is pressed while the conversation is still being written ahead (a model's greeting can take ten seconds or more),
so the screenshot may show the start-ahead working with the greeting not yet written. A hosted server asleep (the free
plan) may fail the start ahead; Talk then starts it again.

## Open items

- If the wait is still seen on the phone after a reopen, the order of events there (how long the page sat on the
  title, whether the app was reloaded or only resumed) would tell which case it is.
