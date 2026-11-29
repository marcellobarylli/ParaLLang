# Round 236 findings

## Question

Why do the road's characters ask questions that refer to nothing ("Che numero è, per favore?" after "too
expensive"), and how often do conversations of every kind make no sense?

## Finding

An objective taken out of its lesson lost its scene. A gate asks for the second objective of each lesson, and a
checkpoint or a review for any; their asks were written to follow the lesson's first ("Say that it is too expensive"
after the price was asked; "Tell Tobias what was inside it" after the bag was lost). The character was told only the
bare ask, so it asked for the exercise ("Un numero, per favore?"), made up a pretext, or never raised the objective,
which then failed. Each objective's cue, which described the scene, had never reached the model (round 225). The
player saw the same dangling asks in the objectives box. Two further faults made conversations read as nonsense: the
time of day turned partway through (the road's day is 45 minutes and each turn read the clock again: "Sì, è mattina
adesso!" after nine in the evening), and the English translation sometimes added sentences the line did not say.

After the change, no character in 24 verification conversations asked about something not in the scene, every
objective of the gates replayed was met, and the time of day held.

## Method

`server/scripts/playtest.js` (now placing gates, checkpoints and reviews: `--kind`, `--picks`) against the live model
(claude-cli, Sonnet), light mode (the game's default). Subagents played as learners at each unit's level, about
three replies and a keep-chatting turn per conversation, and reported every line a learner would find nonsensical,
with the objectives open at that moment. Baseline on the old code (port 3101), then two verification passes on the
new code (3102, 3103), then a spot check of the final prompts (3104). Transcripts and reports:
[`docs/playtests/2026-11-29-nonsense`](../../playtests/2026-11-29-nonsense/README.md).

## Results

| Pass | Conversations | Objectives met | Set up fairly | A question about nothing |
|---|---|---|---|---|
| Baseline: gates A1.1 to B1, units, mixed reviews, a checkpoint | 30 | about two in three in the gates; 7 of 12 in the mixed reviews | many not set up (bill, price, favour, room, friend, "it") | yes: "Un numero, per favore?", "Quando torni?", "che cosa mangia dopo il primo?", "Ask Wilfred to repeat it" with nothing said |
| Verification 1: four reviews, the courtesy gate | 5 | 15 of 15 | 14 of 15 | none |
| Verification 2: gates of A1.1, A1.2, A2, B1, a unit | 16 | 46 of 46 | 44 of 46 (a vague "Che cosa vuoi adesso?" before the bill; a name never raised) | none |
| Spot check of the final prompts: the greetings gate | 1 | the name raised by "nobody has asked for it" | | none |

Examples after the change: "I must light lanterns for the road tonight, between four and ten. Che numero scegli?";
"Your seven lanterns cost ninety gold coins, plus the fee for the dark"; "Questa borsa marrone è qui da martedì … che
cosa avevi nella borsa?"; "Psst, the stamp is good until mmf-mmf-mmf giovedì. Capisce?".

The time of day stayed fixed in all 21 verification conversations; in the baseline it turned in at least six of 30.
No translation added a sentence in verification (light mode shows the translation on the closing and keep-chatting
lines only).

Tests: `npm test` (server 646, client, aesthetic, mobile) and `npm run build -w client`; the new tests are in
`server/test/road.test.js` (an objective out of its lesson stands alone and carries its setup; every later objective
has a setup, a cue or is listed as standing alone) and `server/test/road-weather.test.js` (the weather of the start
at each turn; it fails on the old code).

## Decision

The asks stand alone, a `setup` per objective says what the character puts on the table first, the conversation
rules forbid a question about nothing and a greeting that only greets, a light reply raises an open objective when
the answers left run short, and a road conversation keeps the weather of its start
([architecture](architecture.md)). Deploy on the owner's word.

## Evidence

[`docs/playtests/2026-11-29-nonsense`](../../playtests/2026-11-29-nonsense/README.md): `baseline/`, `verify-1/`,
`verify-2/` and the agents' `reports/`.

## Claim boundary

Played against Sonnet through the CLI in light mode and in Italian only; the hosted server's model for friends
(Gemini, the Claude API) and the beginner and strict modes were not played. The last refinements (the hand-off
question, the scene that keeps its props, the setups of me_too, in_season, take_it, how_often, the directions gate and
customs' similar, the raise of a question the player asks) were seen in the one spot check only. Not seen on a phone.

## Open items

- **Keep-chatting asides.** After the conversation is complete, the world's postscript (round 197) often drops in an
  oddity nothing leads to ("the guild assessor measured nothing and left pleased", "my dog walks in the grass at
  dusk"), and the same few lines recur across characters. Not changed here.
- **Props and names still drift** now and then (a lantern called Gerald, then Gino); the new rule is not yet measured.
- **The light correction** sometimes "corrects" correct Italian (formal "Come sta?" to "Come stai?", "E divertente" to
  "È divertente") and its translation does not always follow it.
- **A checkpoint of four objectives** in a light exchange of three replies leaves one to the player's initiative.
- **A word that does not exist** ("ghiado") was defined by a character when asked, once.
