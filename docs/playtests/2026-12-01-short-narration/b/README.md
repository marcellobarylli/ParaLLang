# Playtest b: short narration (round 254), Spanish, live model

Two full conversations on the `claude-cli` provider (sonnet), `--language es`: unit `restaurant` (A2, Peregrine Oddsock, Head Waiter of the Full House) and unit `family` (A1.2, Wilhelmina Dimwiddy, Portrait Painter by the Yard). Each was played to its resolution, then one "keep chatting" turn. The player made grammar slips (two corrections came back), asked the character its own question twice, and gave one odd answer (a brother who lives with "a very serious duck").

Footnotes are not logged by `server/scripts/playtest.js`, so the play used a scratch copy of it that also logs `npc.footnote` (the harness itself was not changed). Transcript `8fa0985f-….jsonl` is an abandoned restaurant greeting from the unpatched harness (footnote unknown); it counts for the narrative figures only. One family reply failed once with `CLI_INVALID_RESPONSE` and worked on retry.

## Word counts

| Conversation | Reply | Narrative | Footnote | Dialogue native |
|---|---|---|---|---|
| restaurant | greeting | 21 | 16 | 30 |
| restaurant | 1 | 23 | none | 37 |
| restaurant | 2 | 16 | none | 44 |
| restaurant | 3 (ending) | 21 | 13 | 37 |
| restaurant | keep chatting | 19 | none | 38 |
| family | greeting | 20 | none | 25 |
| family | 1 | 20 | none | 29 |
| family | 2 | 20 | none | 23 |
| family | 3 (ending) | 22 | none | 23 |
| family | keep chatting | 23 | none | 28 |
| restaurant (abandoned) | greeting | 22 | ? | 38 |

Narrative over the 11 replies: **mean 20.6, median 21, max 23; none over 25.** Against the baseline (mean 41, median 41, max 73), that is a cut of 50% on the mean and 69% on the maximum, so the halving holds, and the spread is tight (16 to 23). Dialogue native: mean 32, median 30, max 44, in line with the ~30-word baseline. One footnote (16 words) broke the "under 15" rule.

## Every narrative

Restaurant:
- greeting: "Under a striped toldo this tarde, Peregrine guards a vast book while the lluvia hammers and a relámpago inspects the cutlery."
- middle: "Peregrine writes your nombre in the libro, beneath several thousand others, none yet collected. Rain hammers the ventana; a mesa for two waits."
- middle: "Rain hammers the ventanas. A bowl of sopa arrives on a bandeja, past forty empty mesas."
- ending: "The tormenta rattles every window. Peregrine carries a new sopa across the room, past the mesa laid for two, con calma."
- keep chatting: "The lluvia drums on the tejado as Peregrine lowers a plato of flan onto the mesa, beside a vela."
- abandoned greeting: "Under a grey cielo at dusk, you find Winifred guarding an enormous libro beside a lone mesa. The book is slightly damp."

Family:
- greeting: "You arrive under a clear sol where four caminos meet. Wilhelmina Dimwiddy, easel up, is painting a very patient burro."
- middle: "Wilhelmina enters your answer in her libro, then squints at the cielo above your head with her lápiz raised, measuring."
- middle: "Her pencil stops above the libro. A pato has been entered as one cabeza, crossed out, then entered otra vez."
- ending: "Wilhelmina Dimwiddy enters your answer in the ledger, under a fresh línea. The tarde stays clear, the sol unhurried, the lienzo blank."
- keep chatting: "You turn to go, but Wilhelmina opens her libro and licks the lápiz. The tarde stays clear, and the pato is already entered."

## Judgement

The narration still makes sense. Greetings set the place, weather and character in one breath. Middle lines follow the action: the name goes in the book, the soup arrives, the duck is counted and recounted. Every line is a complete sentence; nothing is cut off. It is dry and often funny: "a relámpago inspects the cutlery", "a very patient burro", the duck "entered as one cabeza, crossed out, then entered otra vez" (the best line, a straight response to the player's odd answer).

Weak points:
- The endings do not see the player off. The goodbye lives only in the dialogue ("¡buen provecho y hasta luego!", "Adiós"). Both closing narratives describe more action (a new soup carried in; a ledger entry), and the family ending's "the lienzo blank" reads flat.
- The lines repeat themselves. "Rain hammers" opens three restaurant lines in a row, and "enters your answer in her libro / the ledger" appears twice in family. Weather filler takes some of the 20 words.
- One small contradiction: the family keep-chatting narrative says "You turn to go, but…", then Wilhelmina quotes a price, which fits. The restaurant greeting's footnote is 16 words, one over the limit.

The dialogue looks unaffected: the same length (~30 words), mixing and quality as before, and it handles the player's questions and slips well. Two oddities belong to the dialogue, not the narration: "A duck digs mud and finds only mud, never hell" and "los viajeros llegan siempre, even those who have stopped choosing a road" both read like lore or proverb text dropped in, and they make little sense in context.
