# Playtest report: reviews (mixed objectives from different units)

**Caveat on version.** The playtest server on port 3101 (pid 548) started at 09:03 and loaded content and code then. While
I played (about 09:05-09:42), the curriculum (`01_a1_1.yaml` 09:09, `02_a1_2.yaml` 09:09, `03_a2_1.yaml` 09:12) and
`server/src/road/encounters.js` (09:18) were edited, and they were committed as f9dd5a7 at 09:38: the round 236 `setup:` fields and the
rewritten asks. All five conversations below therefore ran on the **pre-round-236** content and prompt, where these picks
had no `setup` and no `cue`. The failures match what those edits target. They need re-checking on a restarted server.

**Harness note.** `--picks` needs the *qualified* objective id, `lesson:lesson__objective` (e.g.
`origins_from:origins_from__react`). With the bare id (`origins_from:react`), `objectivesOf` finds nothing, `wholeRoad`
nulls `road.current`, and `start` fails with the misleading `NOTHING_HERE` ("Nobody is waiting here any more").
The brief's example ids have this problem, and other playtesters may hit it.

Transcripts: `/tmp/claude-0/-home-user-ParaLLang/601d4901-96a9-55a2-8f6f-031b4cdc231c/scratchpad/pt/transcripts/<learner>.jsonl`

## The main finding
In reviews, the context-dependent objectives were mostly **not set up at all**. The character did not invent a weak
pretext. It ignored the objective and chatted about something else (where you are from, the rain). The result was
missed objectives the learner could not have met. Across conversations 1-4, 5 of 12 objectives were never given a
reason. Two more passed only because I, the player, improvised the scene myself. I saw no "What number is it?"-style
nonsense question in reviews. The failure here is silence rather than nonsense.

## 1. Review, unit numbers (A1.1 mix): missed 2 of 3
- Learner `18399ba4-ea76-44bf-86b3-9f08147792a7`, Gwendolen Ladle (Collector of Second Tellings), Thicket at dawn.
- Objectives: origins_from__react, cafe_food__also, numbers_price__deal.
- **Verdict: bad.** Only `react` was set up. The other two had no scene: no food, no order, no price, ever.
  - Greeting (good for `react`): "Buongiorno! Sono Gwendolen Ladle. Sono di qui. I collect things said twice, so I shall
    tell you again on Thursday. What do you make of that?" This gives a clear referent for "that's interesting".
  - Reply 1, open: *also*, *deal*: "Interessante, dici? Lo scrivo nel libro, sotto giovedì. E tu, sei di qui?" ("Interesting,
    you say? I'll write it in the book under Thursday. And you, are you from here?"). **Category:** objective impossible to fulfil.
    She switched to an already-passed objective's topic. There is no order to add to and no price to agree to.
  - Reply 2, open: *also*, *deal*: "Londra, primo punto. Inglese, secondo punto... Londra è grande?" Same problem. This
    was the last chance and still no café or price.
  - Close: resolved with also/deal **missed**, which the learner could not have prevented.
  - Keep chatting: native "Arrivederci! Sì, c'è un caffè qui, vicino al mercato." The translation adds sentences that are not in the
    Italian: "...Strangers like you, inglese, never wait long there: doors open and cups arrive. I have it in the ledger,
    but I never mention it." **Category:** translation does not match. The narration also makes a café appear in a
    thicket ("the porta of the caffè opens", "A cup is already waiting").

## 2. Review, unit origins (A1.1 mix): missed 2 of 3
- Learner `9fa53b8c-c078-4ef6-9388-2e2ae4f442c9`, Ebenezer Bobbin (Wandering Examiner), an inn at night.
- Objectives: courtesy_sorry__no_problem, likes_prefer__me_too, origins_live__near_far.
- **Verdict: bad.** Only `near_far` was set up. Nobody ever apologised, and the me-too setup was backwards.
  - Greeting (good for `near_far`): "...I like being told things I already know. Dove abiti?" ("Where do you live?").
    It lets "È lontano da qui" follow naturally.
  - Reply 1, open: *no_problem*, *me_too*: "Londra! Suona come un posto con moltissimi moduli... Ti piace abitare a Londra?"
    There is no apology for *no_problem*.
  - Reply 2, open: *no_problem*, *me_too*. I had said "non mi piace la pioggia". He echoed it: "Non mi piace la pioggia! Rain is like a
    clerk with a sieve... Piove molto a Londra?" **Category:** objective impossible. *He* agreed with *me*, so a "me
    neither" from me makes no sense. The old ask ("{name} agrees with you: say 'me too'") is backwards: you say
    "anche a me" when the *other* person states a like first. It also asks a second question in the same line.
  - Reply 3: "No, il mio cappello non è bagnato." The translation adds "It does not exist yet; I am saving up, and the fund is very
    nearly a button." **Category:** translation does not match, plus a **contradiction**: the narration of reply 2 said "A
    battered cappello sits on the bench beside him", and now he pats his "bare testa" and has no hat.
  - Keep chatting (I pointed out the hat): "Quello non è il mio cappello. I am still saving for one. Con la pioggia, the
    ferry runs anyway, and nobody hired the ferryman." He recovers on the hat, but the ferry sentence is a **non sequitur**.

## 3. Review, unit time (A1.2 mix): 3 of 3, one only by player improvisation
- Learner `5a2d34ec-20bc-459a-87ee-ca4adf23ac17`, Wilhelmina Thimble (Ferryman of the Short Way Back), pasture.
- Objectives: family_describe__character, shopping_try__take_it, time_when__part_of_day.
- **Verdict: mixed.** The family and time objectives were set up well. "Take it" was never set up.
  - Greeting: "Tell me about someone you know: com'è, e quando la vedi?" ("what is she like, and when do you see her?").
    **Category:** two things at once. It covers two objectives in one line, and "la" assumes the person is a woman before anyone is named.
    Otherwise it gives "that person" a referent.
  - Reply 1 (good for `part_of_day`): "Il sabato? Then Anna may be in last week twice. A che ora la vedi?" This leads
    naturally to "alle otto, di sera".
  - Reply 2, open: *take_it*: "Alle otto di sera! Anna is very punctual, I checked last week. La vedi a casa?" There is no
    garment and nothing offered in the dialogue. Only the narration has her slide a biscuit across "and keep one finger on it". I
    passed `take_it` only by improvising "E il biscotto? Lo prendo, grazie!" A learner who answered the question asked
    would have missed it.
  - **Contradiction (weather):** the greeting narration has "pioggia comes down sideways", reply 1 has "under a clear sole", and the close has
    "piccola pioggia taps on the ferry roof".
  - Keep chatting: "La barca va nella settimana scorsa, not far. Anna's road has a milestone with no number. È lontana la
    casa di Anna?" The milestone sentence is a **non sequitur**.

## 4. Review, unit health (A2.1 mix): missed 1 of 3
- Learner `4003c649-4876-4066-980f-561a11f2eb8f`, Osbert Scuttle (Wandering Examiner), thicket at night in rain.
- Objectives: past_did_bought__paid, weather_seasons__in_season, health_help__how_often.
- **Verdict: mixed.** `paid` was set up well, `in_season` mechanically, and `how_often` never.
  - Greeting: "...Tonight's weather is plain to anyone, but I like to be told things twice. Choose a season where you live:
    com'è il tempo lì?" It gives "that season" a referent only by instruction ("Choose a season"). That reads like an exercise,
    not a conversation, but it is answerable.
  - Reply 2 (a **good positive example** for `paid`): "Un ombrello nuovo, eh? Sono sospettoso. Il mio si chiama Gertrude, ed è
    molto vecchio. Scusa, Gertrude. Quanto costava il tuo ombrello?" The bought thing came from the player, then he asked the price.
  - `how_often`: there is never a medicine in the scene. It is missed, and the player could not have met it. "Ask how many times a day you must take it"
    has no "it" in a rainy thicket.
  - **Contradictions:** he "crouches under an ombrello", then "the rain is on my hat", then "Under his braccio waits an old
    ombrello, closed". The rain at night becomes "Le stelle are out" at the close.
  - Keep chatting: "Hai ragione, non piove più. Scusa, cappello. The rain goes into the ground, and I have dug many post
    holes, but I have never seen hell. Ti piacciono le stelle di Londra?" This is a **non sequitur** (post holes, hell). He also asks about
    "the stars of London" though we are not in London.

## 5. Checkpoint, unit cafe: 4 of 4, one only by player improvisation
- Learner `5f96ba6b-034a-43b2-846c-68a13d04fd12`, Ambrose Mudlark (Guild Assessor), The Ash Gate, The Kiln.
- Objectives (4, in a 3-reply light exchange): cafe_order__i_would_like, cafe_food__some_food, cafe_bill__pay,
  numbers_count__a_number.
- **Verdict: mostly good.** The card payment was never set up, and the character ignored my direct question.
  - Greeting: "...this gate also serves food, apparently. My form has a box for it. Che cosa ordini?" This is a fine setup.
  - Reply 1 (a **good positive example** for `a_number`): "Un panino, va bene. The cook makes them in batches, for the whole
    guild table. Quanti panini?" It gives a sensible reason to say a number.
  - Reply 2, open: *pay*: "Sei panini e molta fame. My form has no box for that. Sono tutti per te?" There is no bill and nothing owed.
  - Reply 3: I asked "Posso pagare con la carta?" and he answered "Va bene, sei panini. Buon appetito e buonanotte!"
    **Category:** the character ignores the player's direct question. It passed on my initiative.
  - Keep chatting: "La carta va bene. Costa niente, which is odd." He answers once asked again.
  - Note: 4 objectives in a light exchange of 3 replies forces doubling up. It worked here only because the player combined two in one reply.

## Patterns
1. **Silent omission of out-of-context objectives (main).** When an objective's `ask` needed a scene the character
   was not in (a café order, a price, an apology, a garment, a medicine), the model chatted about the easy topic
   (origins) and never built the scene. In 3 light replies, the objectives that needed a scene were the ones dropped.
   Before round 236, this was the review counterpart of the owner's "What number is it?": the same missing referent, with the
   model choosing silence rather than a fake question.
2. **Backwards or ambiguous asks.** "{name} agrees with you: say 'me too'" set up the reverse turn order: the character
   echoed my opinion. The rewritten ask ("{name} says what they like: say 'me too'") fixes this, if the server runs it.
3. **The referent is supplied by instruction** ("Choose a season...", "Tell me about someone you know: com'è...") rather
   than by the conversation. It is answerable, but it reads like an exercise. This happens when the ask's "that" is set up in the same line as the
   question.
4. **The translation has extra sentences** not in the Italian (convs 1, 2, 5 keep chatting). These are often the lore line
   ("Strangers like you...") or a joke. The translation field is used as an extra channel.
5. **Scene and weather drift across turns** (rain, then sun, then rain; a hat that exists, then doesn't; umbrella open, then closed).
   Round 236's "keeps the weather of its start" commit targets the weather.
6. **Non sequiturs in keep-chatting turns**: the lore seed is injected as a stray sentence ("ferry runs anyway, nobody hired the
   ferryman", "milestone with no number", "post holes... never seen hell").
7. **Two questions in one line** in the greeting when two objectives can be bundled.

## Suggestions
- Re-run these picks on a **restarted** server so the round 236 `setup` lines are live. All 9 picked asks now have one,
  and they describe exactly the scenes that were missing here.
- Prompt rule for unordered (review/gate/checkpoint) conversations: "Each reply sets up at least one still-open objective
  whose scene is not yet in the conversation. By the last reply (reply N of N), every open objective has had its setup.
  Do not spend a reply on a topic whose objective is already passed." Add an escalation for the last reply: when an
  objective is open and the reply limit is near, the turn prompt names it as urgent and repeats its `setup`.
- Prompt rule: "Answer the player's direct question before moving on" (conv 5's ignored card question).
- Prompt rule: "`translation` translates `native` exactly; it never adds sentences." Or validate it: flag a translation
  much longer than the native line.
- Prompt rule: "Keep the objects and weather established in earlier narration. Do not remove a thing you introduced."
- Prompt rule: "Ask one question per line." Bundling is allowed only when the two objectives share one answer.
- Lore-seed lines in keep-chatting turns should be tied to what was just said, or dropped.
- Light-mode checkpoints with 4 objectives and 3 replies: give a 4th reply, or cap picks at 3.
- Harness: accept bare objective ids in `--picks` (qualify as `lesson__id`), or fail loudly in `/playtest/place` when
  `objectivesOf` returns nothing, instead of the generic `NOTHING_HERE`.
