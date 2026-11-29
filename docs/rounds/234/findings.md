# Round 234 findings

## Question

Does Word Pop sound its throws, slides, rebounds and pops, and say the popped word in the language without the two
overlapping?

## Finding

Yes, on a fake audio context in the unit tests and in headless Chromium with the page's speech and Web Audio recorded;
nothing was listened to.

## Results

| Check | Result |
|---|---|
| Test suites | server 643, client 430, aesthetic 96, mobile 320 pass |
| Events | a throw, one rebound and a bank-shot pop are told, the pop with the word's Italian form (unit test) |
| Sounds | the pop lasts under 0.15 s and the word waits 150 ms; the bank adds two chimes over 2 kHz; no tock under 60 px/s; nothing made and nothing broken with no audio playing (fake context) |
| Said | on the page, the word is said 150 ms after the pop, not before (component test) |
| Browser | the pop makes its tone, then "buonasera" is said in it-IT ([shot](shots/sound-01.jpg)) |

## Claim boundary

Not heard: how the sounds feel and how loud they are against the music were not judged, and nothing was tried on a
phone. Not deployed.

## Open items

- Deploy, when the owner asks.
