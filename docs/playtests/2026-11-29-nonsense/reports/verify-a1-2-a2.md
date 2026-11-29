# Verify pass 3: a1-2-a2

Six gates, all `--mode light`, 3 replies plus 1 keep-chatting turn each. Port 3103, dir `.../scratchpad/pt3`.

**Overall:** all 18 objectives were met. 16 of the 18 were set up fairly. Two were weak:
- directions `how_to_get` was raised through a contradiction.
- travel `nights` was only implied, because the greeting asked nothing.

The weather held within every conversation: clear morning, clear dusk, rain, clear dawn, sun, noon sun. Every translation shown matched the Italian and added nothing. Note that only closing and keep-chatting lines print a translation in light mode.

What is left:
- the first keep-chatting turn brings in random lore with no anchor (3 of 6);
- one conversation contradicts itself where two setups conflict (directions);
- a few minor problems.

## 1. family gate — learner 0a51686b-61d8-4ae6-b960-401da8bced7b (Bettina, Guild Assessor)
| Objective | Set up? | Met? |
|---|---|---|
| parents (mother/father's name) | Yes. Greeting: "Your family tree has a blank... Come si chiama, your mother or your father?" | Yes, "Mia madre si chiama Anna." |
| looks (describe a relative) | Yes. "Anna! Un bel nome... Com'è tua madre?" A good follow-on from the player's own answer | Yes, "alta... non è giovane" |
| friend_lives | Mostly. "Now the form wants un amico. Dove sta il tuo amico?" | Yes, "Marco abita a Roma." |

Minor:
- "Now the form wants un amico" reads the form out loud, though her description says she "would never be so crude as to read the questions out". The switch of topic is also announced rather than motivated.
- "Dove sta" is ambiguous for an A1 learner (where is he now / how is he). "Dove abita il tuo amico?" would match the objective.
- Keep chatting: "Ho un cane e una cugina. Il cane cammina nell'erba al tramonto, never on the road." This is whimsical but harmless, and it ends on a real question.

**Verdict:** good.

## 2. time gate — learner c46657b6-c6a8-440b-a61d-159efda576d0 (Leopold, Warden)
| Objective | Set up? | Met? |
|---|---|---|
| time on the hour | Yes. "Three clocks here disagree, and I have lost a day this week. Che ora è, e che giorno è?" | Yes, "Sono le sette." |
| today_is | Yes, in the same line | Yes, "Oggi è lunedì" |
| come_back time | Yes. "I close the milestone now, and must open it again for you. A che ora torni?" A plausible pretext | Yes, "Torno alle otto." |

Problems:
- Greeting asks two things at once: "Che ora è, e che giorno è?" Both are fair, and the reason ("three clocks disagree, I have lost a day") is a good positive example. Category: two things at once (mild).
- Keep chatting: "Sì, fa molto freddo, e il cielo è chiaro. The assessor measured nothing in this cold, and left pleased." The translation is the same. **No assessor exists in this conversation.** Category: no referent / non sequitur.

**Verdict:** good, apart from the keep-chatting line.

## 3. directions gate — learner df8defea-5d87-45e6-9312-22889a6dcb13 (Henrietta, Guild Assessor)
| Objective | Set up? | Met? |
|---|---|---|
| how_to_get (ask the way to station/centre) | **Weak.** See below | Yes, but forced: "Non so... Come arrivo al centro?" |
| straight (tell her to go straight on) | Yes, good. "I am lost... I think that light is the station. Dov'è la stazione, per favore?" The narration puts the light "at the end of the strada" | Yes, "Vai sempre dritto!" |
| how you travel | Yes. Greeting: "Dove vai con questa pioggia, and how are you getting there?" | Yes, "a piedi" |

Problems:
- **The setups contradict each other.**
  - Greeting: "Sono Henrietta Marrow, and I know every road here." This is the `how_to_get` setup.
  - Reply 1: "I am lost, which is awkward for an assessor of roads." This is the `straight` setup.
  - Reply 2: "I know every road to the centro, but not this one. La tua casa è vicino al centro?"

  The character contradicts herself across three lines, and then has to patch it.
  - Open at reply 2: `how_to_get`.
  - Category: contradiction with earlier lines; weak pretext.
  - Cause: the gate drew two objectives whose `setup` texts are opposites (one says she knows the roads, the other says she is lost).
- **The raise does not lead to the objective.** "La tua casa è vicino al centro?" is a yes/no question. The player is walking home, so has no reason to ask the way to the centre. The objective can only be met by forcing it. Her closing reply then answers with the player's own earlier directions ("Il centro? Sempre dritto, I have written it down, so it must be true"), which is a nice joke.
- Greeting asks two things ("Dove vai... and how are you getting there?"). It is natural as a pair. Mild.
- Keep chatting: "You walk home, but the road moves at night. I have proof, a casa." ("I have proof, at home.") An odd lore hook with no anchor, though it ends on a real question ("Ti piace la pioggia?").

**Verdict:** all three met, but the setups conflict and `how_to_get` was raised weakly.

## 4. restaurant gate — learner 40a3359c-1f96-407d-bb5a-1f38791a6a4d (Sidonie, Gatekeeper)
| Objective | Set up? | Met? |
|---|---|---|
| people at the table | Yes. "I take bookings for tables, even before breakfast. Per quanti è il tavolo?" | Yes, "per due persone" |
| main course | Yes, very good. "La pasta è quasi pronta. E dopo la pasta, che cosa mangiate?" | Yes, "il pesce" |
| missing (fork/knife/glass/bread) | Yes, good. "Ecco il piatto... and I am quite sure I forgot nothing. Va bene tutto sul tavolo?" | Yes, "manca la forchetta" |

Minor:
- The narration never shows what is missing. It says "The tovaglia is very white". The player has to invent the missing item. Showing it ("no forchetta beside the plate") would make the objective fairer for A1 to A2.
- Her closing "Buon pesce a voi due" correctly remembers the table for two.
- Keep chatting (grandmother sings while cooking fish) is on-topic and ends on "Mangi spesso il pesce a casa?". Fine.

**Verdict:** good. This is the best conversation of the six.

## 5. travel gate — learner a4eab815-0074-4bd6-a07c-b01a5643732f (Tobias, Gatekeeper)
| Objective | Set up? | Met? |
|---|---|---|
| nights | **Implied only.** The greeting is "Buon pomeriggio, io sono Tobias! Ho una camera libera, e per te è pulita." | Yes, "per due notti" |
| no hot water / noise | Yes. "Ecco la chiave, e questa è la camera. Com'è, secondo te?" | Yes, "non c'è acqua calda" |
| checkout time | Fair. "Domani mattina, che cosa fai?" A reasonable nudge toward leaving | Yes, "A che ora devo lasciare la camera?" Answered "Alle dieci" |

Problems:
- **The greeting asks nothing.** "Ho una camera libera, e per te è pulita." ("I have a free room, and for you it is clean.") There is no question and no prompt, so a learner does not know what is expected. Category: greeting not inviting anything. The `nights` setup ("has a room free") was stated, but the ask was not raised.
- Keep chatting: "Sulla strada c'è una pietra senza numero: they have checked it twice and passed it both times." "They" and the stone have no referent. Category: no referent / non sequitur. It is followed by a fine question ("Che cosa ti piace mangiare?").

**Verdict:** all met. The greeting is the weak point.

## 6. invitations gate — learner c15ed4f8-22a5-48d3-abcb-69de51ab26db (Eudora, Warden)
| Objective | Set up? | Met? |
|---|---|---|
| suggest a plan | Yes. "Ho un'ora libera e un panino triste. Cosa facciamo oggi?" | Yes, "Andiamo al mercato?" |
| good_idea | Yes. "Io propongo pane e formaggio sotto l'albero, dopo il mercato. Cosa pensi del piano?" | Yes, "è una buona idea" |
| excuse (decline with a reason) | Yes, good. "Domani sera, alle otto, misuro la pietra con la lanterna. Vieni con me?" | Yes, "domani sera non posso. Ho già un impegno." |

Problems:
- Small contradiction about the sandwich.
  - Reply 2: "My sad sandwich will survive until tomorrow, I think."
  - Keep chatting: "Andiamo all'una, after the sad sandwich has been dealt with."
- Keep chatting: "Al mercato i banchi hanno molti pali, e io ho scavato molte buche. Dicono che l'inferno è sotto i piedi, but I have never seen it." ("At the market the stalls have many posts, and I have dug many holes. They say hell is under our feet...") This is a **strong non sequitur**: a lore hook dropped into a lunch plan. Category: abrupt subject change / non sequitur.

**Verdict:** objectives were set up well. The keep-chatting line is the worst line of this pass.

## Patterns
1. **The keep-chatting turn injects lore with no anchor** (time, travel, invitations, and mildly directions): "The assessor measured nothing", "they have checked it twice", "ho scavato molte buche... l'inferno è sotto i piedi", "the road moves at night. I have proof". These look like world or rumour seeds being worked into the first free turn, with no referent in the scene. The objective turns are now clean. This is where the nonsense has moved to.
2. **Conflicting `setup` texts in one mixed conversation** (gates). `directions_ask.how_to_get` says "{name} knows the roads around here and says so", while `directions_turn.straight` and `which_street` say "{name} is lost and asks the player the way". The character honours both and contradicts itself.
3. **A raise that is a yes/no question unrelated to the ask.** "La tua casa è vicino al centro?" was meant to lead to "ask how to get to the centre", but nothing in it gives the player a reason to ask.
4. **A greeting with no question** (travel). The setup was stated but nothing was asked.
5. Two-in-one questions in greetings (time, directions). They are mild, and both parts were fair.

## Suggestions
- **Prompt (keep chatting):** "In keep-chatting turns, any world detail must attach to something already in this conversation's scene or lines. Never use 'they', 'the assessor', 'the stone' or a rumour the player has not seen. At most one new detail, and it must lead into the question you ask."
- **Curriculum:** make the `how_to_get` setup compatible with the lost-character setups. For example: "{name} mentions the station or the centre, which the player will need to find". Or have the gate composer skip pairs whose setups contradict each other (knows the roads vs is lost). A cheap check would be to tag setups with a stance (`npc_knows_way` / `npc_lost`) and never mix the two in one conversation.
- **Prompt (raising an open objective):** "When you raise an open objective, make the player the one with the need: give them a reason they would have to say or ask it (for `how_to_get`: 'you'll want the centre for the inn; ask me how to get there'). Do not ask a yes/no question that the player can answer without meeting the objective."
- **Prompt (greeting):** restate as a hard rule that "the greeting ends with exactly one question or request to the player". Tobias's greeting broke it.
- **Curriculum `missing`:** extend the setup to "...and forgotten something on the table; the narration shows what is missing", so the player is not left to guess.
- **Curriculum `friend_lives`:** the ask is fine. Optionally add a hint to say "dove abita" rather than "dove sta".
