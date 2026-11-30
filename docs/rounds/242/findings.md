# Round 242 findings

## Question

Can the gates in the legacy dungeons be always strict, with hearts lost for real mistakes and none for small slips,
and passed only when every objective is met? What passes and what costs a heart with the live model?

## Finding

Built. A gate (streamlined `gate`, full-pacing `checkpoint`) is graded strictly whatever the setting, has 3 hearts, keeps
a mistaken objective open until it is said right, has no limit of replies, and is lost (Try again) with its last heart.
Against the live model, with the final prompt and rules, no small slip cost a heart in 25 cases (accents, typos,
capitals, punctuation, apostrophes, a missing article), and 24 of 25 real mistakes did. Two answers expected to cost
nothing cost a heart and are arguable (below). Shots: [the gate opens](shots/01-gate-opens.jpg),
[a mistake costs a heart](shots/02-a-mistake-costs-a-heart.jpg), [said right](shots/03-said-right-and-passed.jpg),
[out of hearts](shots/04-out-of-hearts.jpg), [tried again](shots/05-tried-again.jpg).

## Method

- `server/scripts/gate-grading.js` (new): each case is one answer graded by the gate's grader on the live model
  (claude-cli, Sonnet) against every objective of its unit's gate conversation, then by the server's rules, as a turn
  of the game is. 78 cases from nine units, A1 and A2, Italian; three runs. Cases, outputs and a summary:
  [`docs/playtests/2026-11-30-gate-tolerance`](../../playtests/2026-11-30-gate-tolerance/README.md).
- `client/scripts/gate-strict-check.mjs` (new): headless Chromium at phone size, scripted grader, light checking on:
  the first gate of the road (Ta Prohm), a mistake, the answer said right, then three mistakes in the second
  conversation and Try again.
- `client/scripts/gate-check.mjs` (round 218, Angkor Wat and the pull) run again.

## Results

| Check | Result |
|---|---|
| Test suites | server 662 (6 new, `gate-strict.test.js`), client 438 (3 new, `gate-strict.test.jsx`) pass; client build |
| Live grading, run 1 (first prompt) | 57 of 61 as expected: "Scusa!" cost a heart; "Il menu, per favore." for the bill cost none, forgiven by round 177's accent rule because the grader returned the answer as its own correction |
| Live grading, run 2 (final) | 73 of 78 as expected; small slips 25, no heart; real mistakes 25, 24 hearts; expected no heart 53, 2 hearts |
| `gate-strict-check.mjs` | 0 problems: light checking ignored in the gate, hearts ♥♥♥ to ♥♥♡, "−1 ♥" and "To get past, say it again in your reply. 2 hearts left.", no reply-box button, complete when said right, "Out of hearts" and Try again with all hearts, the gate still owed |
| `gate-check.mjs` (round 218) | It had stopped before any gate, waiting for the meditation (Word Pop has been the default wait since round 231). With the meditation chosen and the gate answered in full: 0 problems |

## Decision

As in [`architecture.md`](architecture.md). The round-177 rule is narrowed in gates only (`mendsAccents`); beginner
mode outside gates is unchanged.

## Claim boundary

- Italian only, one model (Sonnet through claude-cli), one grading per case; the grader is not steady on borderline
  answers ("il menu per favore" was "not tried" in one run and a mistake in the next).
- The cases were written by Claude, not by learners; their labels are Claude's judgement of "minor". Arguable
  outcomes: "Vado a treno." forgiven; "più grande che Milano" and "Mio madre" (run 1) cost a heart, the latter
  now forgiven.
- The narration after a mistake and after the last heart was not read from a live model (the browser checks use the
  scripted provider).
- Not seen on a phone. Not merged to `main` or deployed.

## Open items

- To confirm with the owner: 3 hearts; out of hearts means the gate's conversation starts again; the correct form is
  shown after a mistake (the player types it); a full-pacing checkpoint still needs 80 % even when completed.
- Whether "che" for "di" in a comparison, or asking for the wrong thing, should cost a heart.
