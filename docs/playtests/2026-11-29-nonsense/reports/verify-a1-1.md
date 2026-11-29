# Verify pass 3: a1-1

Port 3103, all `--mode light`. Each conversation had 3 replies and 1 keep-chatting turn.
Transcripts are in .../scratchpad/pt3/transcripts/<learner>.jsonl.

## Headline
The target bug did not come back. Every objective in the five conversations had a fair setup that matched its curriculum `setup`, and all 13 objectives were met.
- No question pointed at something the scene never set up. No "what number is it?" kind of line.
- The weather and time of day held across all lines in every conversation.
- Every translation that was shown matched the Italian and added nothing.

What is left: two "raise it when replies run short" misses (one clear, one borderline), one vague greeting, two continuity slips in the narration, and keep-chatting turns that drop in a stock lore line no matter the topic.

## 1. numbers / gate, learner 2f1eec72-2eab-4a8f-ac70-580597623ab4 (Theodora, Ash Gate)
| Objective | Set up? | Met? |
|---|---|---|
| Number 4-10 | Yes. Greeting: "I must light lanterns for the road tonight, between four and ten. Che numero scegli?" (What number do you choose?). The number has a clear referent: a good fix of the owner's bug. | Yes ("Sette lanterne") |
| Ask her age | Yes. She did not give her age first, as the `setup` says. | Yes |
| Too expensive | Yes. "Your seven lanterns cost ninety gold coins, plus the fee for the dark." The price is absurd and builds on the player's own answer. | Yes |

Verdict: good. Minor issues:
- Close: "enjoy your seven lanterns". The player had just called them too expensive, and nothing was agreed or paid. This is a small contradiction.
- Keep-chatting: "Last week the guild assessor measured nothing and left pleased." This is a stock aside unrelated to the topic (see Patterns). The rest held together: "Una lanterna costa dodici monete, the rest being the fee for the dark" fits 7 x 12 + fee = 90.

## 2. cafe / gate, learner fec89306-4eec-40d6-bb63-657b65ef47b7 (Drusilla, Ash Gate)
| Objective | Set up? | Met? |
|---|---|---|
| Order a drink | Yes. "My tray has drinks and food... Che cosa prendi?" | Yes |
| Order food | Yes (same line) | Yes |
| Ask for the bill | Partly. She served the food, which matches the `setup`. With 1 reply left she said: "Ecco il caffè e il panino. Che cosa vuoi adesso?" (Here's the coffee and sandwich. What do you want now?) | Yes |

Verdict: good. The bill was a borderline case for the new "raise an open objective" rule. "What do you want now?" right after serving does leave room to ask for the bill, but it does not point at it. A weaker learner could easily order something else. A clearer line would be "Hai finito? ..." or a remark that her shift ends.
- Keep-chatting: "My grandmother hums a tune on long nights, and she never learned it." This is a non sequitur (stock lore line).

## 3. greetings / gate, learner b69774a2-9cff-4f5b-bb6e-482c08a39d4e (Septimus, Face Gate)
| Objective | Set up? | Met? |
|---|---|---|
| Ask how he is | Weak. The greeting was "Ciao! Benvenuto! I have waited all day, and I have so much to report. My pencil is sharp. **Dunque?**" (So?) | Yes ("Dunque... come stai?") |
| Ask his name | Yes. He did not give his name, which matches the `setup`. He did **not** raise it when replies ran short. | Yes, on the last reply, by player initiative |
| Thank him for asking | Yes. "Sto molto bene! ... E tu, come stai?" | Yes |

Problems:
- **Greeting invites nothing concrete.** "Dunque?" ("So?"). Open: all 3. Category: greeting not inviting anything. A learner does not know what is expected: report what? The objectives are player-initiated questions, so the greeting should open a gap, e.g. "Nessuno mi chiede mai niente..." (nobody ever asks me anything).
- **Open objective not raised with 1 reply left.** Reply 2: "Prego! Ti piace questo pomeriggio?" (You're welcome! Do you like this afternoon?). Open: "Ask Septimus what they are called." Category: the new light-mode raise rule was not applied. The question is fine on its own, but it pulls the player onto a new topic. The player only met the objective by ignoring it and asking anyway. Something like "Prego! Ah, scusa, non mi sono presentato..." with the name withheld would fit both the `setup` and the raise rule.
- Keep-chatting: "You like the afternoon, but my dog dislikes the road at dusk and walks in the grass." The "but" is a non sequitur, made by gluing a stock lore line onto the topic.

## 4. numbers / review, picks numbers_price:too_much, numbers_count:a_number, courtesy_please:welcome; learner fb78733c-f376-4ab1-a682-6343436a2b75 (Wilfred, Modest Clearing)
| Objective | Set up? | Met? |
|---|---|---|
| Too expensive | Yes. Greeting: "Novantanove monete, for one short trip into last week. No refunds. Allora, what do you say?" | Yes |
| Number 4-10 | Yes, but the pretext is strained. "Number one: I must step on one plank first. Number two: you choose it, from four to ten. Quale numero?" | Yes ("Sei") |
| You're welcome | Yes. "Sei, perfetto! Grazie mille." He thanks the player for something that really happened, matching the `setup`. | Yes ("Prego!") |

Problems:
- **Scene contradiction (narration).** The greeting has the boat "moored in a dry field, patting its rail and apologising to it about the **erba**" (grass). From reply 1 on it is: "The **acqua** is flat... the ponte beside the mooring", then "Below, the acqua runs a little behind schedule", then "the fiume lies flat". Category: contradiction with earlier lines. The dry-field joke was dropped, and a river and a bridge appeared to give the number a pretext (the planks).
- The plank pretext reads like a fresh setup bolted on to reach the number objective, though it is answerable and harmless. Better: tie the number to the trip itself, e.g. "how many days back?" or seats.
- Good positive example: the keep-chatting turn "Adesso? Sei monete... Va bene il prezzo?" ties the new price to the number the player chose.

## 5. origins / gate, learner 6d3cae99-b5f2-4d30-9e6d-39ad21b0506e (Thaddeus, Face Gate)
| Objective | Set up? | Met? |
|---|---|---|
| Ask where he is from | Partly. The greeting hints at it. | Yes |
| Ask where he lives | Yes. "my home is a secret". With 1 reply left he raised it: "...and my house is still a secret." | Yes ("Dove abiti?") |
| Say you are learning the language | Yes. "You speak strangely tonight." | Yes |

Verdict: good. This is the best positive example of the raise rule: "Gertrude, my lantern, finds it difficult too, and my house is still a secret." It brings the open objective back naturally, without a quiz question.

Problems:
- **Name drift (narration and dialogue).** The lantern is "called Gerald" in the greeting narration, "which he calls Gino" at reply 1, then "Gertrude, my lantern" at replies 2-3. Category: contradiction. When the player asked "Prima era Gerald, no?", he recovered with a joke ("Gerald? No, era prima, ed era meglio"), but a learner would be confused before that.
- Reply 2 asks no question. That is fine in this case, because the line is an obvious invitation.

## Patterns
1. **The stock lore aside in keep-chatting is glued on regardless of topic.** In my runs: "guild assessor measured nothing and left pleased", "grandmother hums a tune... never learned it", "my dog dislikes the road at dusk and walks in the grass". The same lines show up in other testers' transcripts in the same folder (40a3359c grandmother, 0a51686b dog, c46657b6 assessor). They read as non sequiturs, especially when joined with "but". Cause: a lore or rumour hint injected near-verbatim with no instruction to tie it to the current topic.
2. **The raise rule is applied unevenly.** Thaddeus applied it well. Drusilla's "Che cosa vuoi adesso?" was borderline. Septimus missed it with "Ti piace questo pomeriggio?". The rule seems weakest for player-initiated question objectives, where the character must leave a gap instead of asking a question.
3. **Throwaway props are not kept the same.** The lantern name and the dry field versus the river drift from turn to turn. Each turn's narration is generated fresh, and invented names and scene facts are not carried forward the way the weather now is.
4. **Vague one-word greetings ("Dunque?")** still appear when all objectives are player-initiated.

## Suggestions
- Keep-chatting lore line: "Weave the hint in only through a link to what the player just said; never join it with 'but' to an unrelated sentence; if no link exists, save it for a later turn." Or rephrase the lore seeds as situational, so they are not first-person anecdotes.
- Raise rule, for objectives where the player asks: "When the open objective is a question the player must ask (name, age, where you live, how you are), raise it by pointedly leaving a gap: mention you have not introduced yourself, or that nobody asks you, etc. Do not ask the player a new question on an unrelated topic in that reply."
- Continuity: "Names and fixed facts you invent in narration or dialogue (an object's name, whether the place is dry, where the boat sits) stay fixed for the conversation, like the weather." Keep the invented names or props from earlier lines in the history the prompt sees.
- Greeting: "If the first objectives are the player's questions, the greeting must make one of them the obvious reply (e.g. withhold your name pointedly, or say nobody has asked how you are today). Never end on a bare 'Dunque?'/'Allora?'."
- `greetings_fine` `how_are_you` (or its equivalent ask) could get a `setup` such as "{name} looks as if something has happened and is waiting to be asked about it". That would give "Ask how they are" a natural opening.
- `courtesy_please:welcome` and `numbers_count:a_number` worked. `numbers_price:too_much` with the "absurdly high" setup worked well twice, both times in the first or second line.
