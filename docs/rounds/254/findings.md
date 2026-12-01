# Round 254 findings

## Question

Can the narrator's text around a conversation (the scene set at the start, the narration between lines, the ending)
be cut by half, short and funny, without touching the character's dialogue, and does it still make sense?

## Finding

Yes. Over four live playtests (40 replies, Italian and Spanish, A1 to A2) the generated narrative is **20.8 words a
reply on average (median 21, max 25, none over 25), against 41.3 before** (283 replies of the playtests of 2026-11-27
to 11-30; max 73): a cut of 50 %, and of 66 % at the maximum. The written passages went from 31.0 to 16.8 words. The
dialogue's length is unchanged (native line 26 to 32 words against 29.8). The narration still sets the scene, leads
into the character's line and, after an amendment, sees the player off at the goodbye; the playtesters found it dry and
often funny ("the patience of the hourly paid", "wetter than advertised", "a relámpago inspects the cutlery").

## Method

- Baseline measured from the saved transcripts (`docs/playtests/2026-11-2*`, `2026-11-30-*`).
- The rules changed in the style guide and the prompts ([architecture](architecture.md)); the passages rewritten.
- Four playtests by subagents with `server/scripts/playtest.js` (the claude-cli provider, Sonnet), each played to the
  goodbye and one or two "keep chatting" turns: A (Italian A1 `origins`, `likes`), B (Spanish A2 `restaurant`, A1.2
  `family`), C (Italian A1 `cafe`, Spanish A2 `weather`), D (Italian A1 `cafe` twice).

## Results

| Playtest | Replies | Narrative mean | Median | Max | Over 25 | Dialogue native mean |
|---|---|---|---|---|---|---|
| Baseline (before) | 283 | 41.3 | 41 | 73 | most | 29.8 |
| A | 9 | 20.9 | 22 | 24 | 0 | 25.9 |
| B | 11 | 20.6 | 21 | 23 | 0 | 32 |
| C | 9 | 20.7 | 20 | 25 | 0 | 29 |
| D | 11 | 20.9 | 20 | 25 | 0 | 24 |

- **The ending.** In A and B neither goodbye's narrative saw the player off (it went on with the character's
  business). After the amendment (the goodbye is about the player leaving) all four endings of C and D did ("You step
  onto the strada, pieno and unhurried, under the bright sole").
- **Repetition.** A to C: one image in every line ("under the stelle" in all five Italian lines of C, "rain hammers"
  three times). The cause: the history the model is given holds only the character's lines, never the narratives.
  After the amendment (`earlier_narration` in a reply's turn data) no target-language word or phrase came back within
  a conversation in D; images still recur less strongly (rain in 3 of 5 lines, a forced smile in 4 of 6).
- **Footnotes.** 11 to 15 words mostly; two of 16 and 17 words passed the server's 120-character cap.

## Decision

Ship the halved narration with both amendments. The remaining recurrence of an image is the character's habit or the
weather coming back, which the rule asks against but a short line often reaches for; it is left as an open item.

## Evidence

- Playtest reports and transcripts: [`a`](../../playtests/2026-12-01-short-narration/a/README.md),
  [`b`](../../playtests/2026-12-01-short-narration/b/README.md),
  [`c`](../../playtests/2026-12-01-short-narration/c/README.md),
  [`d`](../../playtests/2026-12-01-short-narration/d/README.md).
- Tests: `npm test -w server` passes but for tests that fail on `main` too on this Mac (`anthropic`, `friend-access`)
  and CLI runner tests that fail only under load and pass run alone.

## Claim boundary

Forty replies on one model (Sonnet through the claude CLI); the hosted server's provider was not played. Lengths are
whitespace words. "Funny" and "makes sense" are the playtesting agents' judgement, not the owner's. The written
passages were measured, not played in the app.

## Open items

- An image (the weather, a character's habit) still recurs within a conversation; a stronger rule or fewer weather
  mentions in the turn data could follow if the owner minds it.
- Footnotes now and then run to 16 or 17 words; the cap could drop to about 100 characters.
- Small slips seen in passing (not caused by this round): a plate empty before anything was ordered; the Spanish
  weather objective "yesterday's weather" not credited once; two dialogue lines that read like lore dropped in.
