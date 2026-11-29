# Journal: round 232

Append only. Times are UTC.

| # | Occurred | Recorded | Event | Actor | What | Record |
|---|---|---|---|---|---|---|
| 1 | 2026-11-29 02:00 approx. | 02:40 | round-opened | Owner | Word Pop's words as a stack: a popped word goes to the bottom, the least recent comes next; deploy | `interview.md` |
| 2 | 2026-11-29 02:05 | 02:40 | decision | Claude | `stackOf` (never popped first, then popped longest ago); the time of each pop kept per save slot; the route gives the Spellbook to 500 | `../architecture.md` |
| 3 | 2026-11-29 02:10 | 02:40 | finding | Claude | Round 231's deploy (run 130) failed on the road-screen hub test reading the card before the pacing mode applied; the test now waits for it | `../findings.md` |
| 4 | 2026-11-29 02:35 | 02:40 | run | Claude | `npm test` (server 643, client 425, aesthetic 96, mobile 320; the client suite four times more); both `word-pop-check.mjs` runs pass, its aimed throws set on the game (scripted touches came at the machine's speed) | `../findings.md` |
| 5 | 2026-11-29 02:27 | 02:45 | deploy-failed | Claude | Pages run 131 failed on `word-pop.test.jsx`: a test throw that missed came back off the top wall and scored a bank shot where the test wanted a plain pop; both checks now take either | `../findings.md` |
