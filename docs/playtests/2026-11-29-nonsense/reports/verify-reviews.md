# Verification report: reviews

Five conversations on port 3102, all `--mode light`, 3 replies plus 1 keep-chatting turn each.
Transcripts are in /tmp/claude-0/-home-user-ParaLLang/601d4901-96a9-55a2-8f6f-031b4cdc231c/scratchpad/pt2/transcripts/<learner>.jsonl

**Headline: the new `setup`s work.** 14 of 15 objectives were set up fairly, each with a clear referent right before
the player had to act. The last one was set up and then undercut by a second question. None of the lines was
nonsensical in the "Che numero è?" way. The faults left are all in the scene: lines that contradict earlier ones,
ambient non sequiturs in the closing and keep-chatting turns, and two wrong `[correction]` translations.

## 1. review / numbers — learner f3a7d502-2fcc-4500-a10d-24a7c21f7c00
Objectives: origins_from:react, cafe_food:also, numbers_price:deal. Lazlo Lintel, Wandering Examiner. Verdict: **PASS**.
- react — FAIR. Greeting: "Sono di Poggio Stretto, and I say so with great pride. What do you make of that?" The place is named and the question asks for the reaction.
- also — FAIR. "Ecco un caffè, with an official biscuit. È tutto?" The scene puts an order on the table, and "Is that all?" invites a second item. (The player never ordered the coffee; it is served. That is acceptable.)
- deal — FAIR, a good example. "Acqua, certo. Il totale è tre euro … Allora?" It names a concrete price for the very things just ordered, then waits for the player.
- Keep-chatting (minor non sequitur): "Il cartello here says its message twice, and nobody can read the second one. A Londra, un cartello dice una cosa?" / "In London, does a sign say one thing?" No sign had come up before, and the question is hard to answer.
- Small continuity slip: the greeting has him already sitting "at a small tavolo", and the next narration has him "set a tavolo and one sedia".
- Time and weather: night (stelle, notte, buonanotte) all the way through. Consistent.

## 2. review / origins — learner c35ebffd-6c41-4313-ab83-799ce0d94a91
Objectives: courtesy_sorry:no_problem, likes_prefer:me_too, origins_live:near_far. Barnaby Fennel. Verdict: **PASS**, with small slips.
- no_problem — FAIR. Greeting: "Mi dispiace, I kept you waiting while I apologised to my pencil. Is that a problem?" The ask text still says "Barnaby apologises **too**", although the player never apologised. That is harmless, but the "too" could go.
- me_too — FAIR. "Mi piace il mattino, since nobody has filed anything yet. Ti piace?" The like is plain. But "Ti piace?" invites "Sì, mi piace" rather than "anche a me", so a learner could answer correctly and still miss the objective. (I said "anche a me" and it was met.)
- near_far — FAIR. "La tua casa, how far is it from here?"
- Problem (contradicts an earlier line, and a grammar slip by the character): the system corrected me to "La mia casa è lontan**a**", then in keep-chatting the character said "Londra è lontan**o**, eh." It made the very error it had just corrected.
- Odd line: "The pencil forgives you too." The player did nothing to the pencil. Also, the pencil was tucked into his breast pocket, and one line later it is "behind his ear".
- Narration mixing that reads as nonsense: "tucks his pencil into a pocket piano". Here "piano" is Italian for "gently", but in English it reads as "a pocket piano".
- Stock line, which shows up again in conversation 5: "This road is straighter than last spring, and nobody mended it."
- Translation: the correction's translation adds words. "La mia casa è lontana. Abito a Londra." became "My house is far **from here**. I live in London." The Italian does not say "from here".
- Time and weather: dawn and a clear sky, then the sun barely over the hedge, then the street lamp still lit. Consistent.

## 3. review / time — learner c9470423-cb3b-46a4-8b52-c03c66847392
Objectives: family_describe:character, shopping_try:take_it, time_when:part_of_day. Silas Dimwiddy, Rememberer. Verdict: **PASS on setup, weak on continuity**.
- character — FAIR. "My aunt forgets me. Com'è una persona della tua famiglia?"
- part_of_day — FAIR, a good example. "A funny sister, I will write that down … Quando parli con tua sorella?" It follows naturally from my answer.
- take_it — MOSTLY FAIR, but the pretext is abrupt. "This jumper was left with me, and I forgot whose. Ecco il maglione azzurro. Che cosa decidi?" It is in character (he mislays other people's things). But nothing says it is for sale or on offer, so "What do you decide?" is vague. The setup asks the character to wait to see whether the player will buy it, and he never says that.
- Contradiction: after "Lo prendo" he says "I shall forget who paid." No price had been named and no money changed hands. When I asked the price in keep-chatting, he said "Costa dieci monete" (it costs ten coins), after the sale was already closed.
- Contradiction: Gerald is first "a pencil called Gerald", then "his borsa, whom he calls Gerald".
- Keep-chatting non sequitur, with no question: "A milestone here has no number. It passed twice."
- Bad correction: I wrote "Mia sorella è molto simpatica. E divertente!", which is correct ("And funny!"). It was "corrected" to "… È divertente!" ("She is funny!"), but the translation kept "And funny!". So the correction is unnecessary, and its translation does not match its own Italian.
- Time and weather: night throughout. Consistent.

## 4. review / health — learner 66aad36d-34f8-427b-9628-ed4c62479141
Objectives: past_did_bought:paid, weather_seasons:in_season, health_help:how_often. Thaddeus Gumboot. Verdict: **PASS on setup, with a competing question on how_often**.
- paid — FAIR, but asks two things at once. "Hai un pacco, and it looks recently acquired. Che cosa hai comprato, e quanto hai speso?" The referent is created well (a parcel). It is a double question, though "what and how much" is natural here.
- in_season — PARTLY FAIR. "Quale stagione ti piace di più?" This is exactly the setup, but the question asks only which season. The objective needs the weather *where you live*, and a learner would naturally answer just "L'estate" and miss it. I volunteered "A Londra in estate fa caldo" to meet it.
- how_often — SET UP, THEN UNDERCUT. "Ecco una bottiglia di sciroppo for your nose … Da quanto tempo hai il raffreddore?" The handover is good, with no dosage given. But it ends with a different question ("how long have you had the cold?"), which draws the player away from asking how often. I had to answer it and then ask the frequency in the same reply.
- Contradiction: first "La pioggia taps his bare testa" (his bare head), then "his borrowed cappello". The final line brings in "the hat fund … remains a disgrace", which was never mentioned, so the referent is missing. When I asked "quale cappello? Non capisco", he recovered well: "Risparmio per un cappello nuovo, ma il fondo è vuoto."
- Contradiction: "Londra is a word I have never heard". He had said "Londra" twice himself in the two turns before.
- Small slip: the label is "soaked through", then "dry enough now".
- Time and weather: night and light rain throughout. Consistent.

## 5. gate / courtesy — learner 047f8cfe-9e03-4646-ae23-d55376938948
Objectives (gate picks): courtesy_please:thank_you, courtesy_sorry:sorry, courtesy_repeat:repeat. Wilfred Brisket, Toll Collector. Verdict: **PASS, the best of the five**.
- thank_you — FAIR. "Psst, I have stamped your pass, free of charge. Now, cosa dice?" It is a real favour, and "what do you say?" prompts the thanks.
- repeat — FAIR, a good example. "Psst, the stamp is good until mmf-mmf-mmf giovedì. Capisce?" The line actually mumbles the key word.
- sorry — FAIR, a good example. The narration has the player's elbow scatter his counting stones, then: "your elbow has just scattered my counting stones … Cosa dice?" The narration acts for the player, but that is what the setup allows, and it reads naturally.
- Small slips: the furniture grows from a ledger, to a tavolo, to a carretto, to a bancone. In keep-chatting the stock line "la strada è più dritta di primavera, and nobody mended it" comes back.
- Time and weather: clear morning throughout. Consistent.

## English translations
Translations come only on the closing and keep-chatting turns (none on the greeting or turns 1–2), and in all 10 they
match the Italian. None adds a sentence. The one addition is in a correction translation: "from here" in conversation 2.
The one mismatch is also in a correction: "È divertente" translated as "And funny!" in conversation 3.

## Patterns
1. **The setups land.** Each objective got a concrete referent (a named price, a handed-over bottle, a mumbled word,
   scattered stones) right before its turn. The rewritten asks plus `setup` fixed the original bug in all 15 cases.
2. **A competing or narrow question at the hand-off.** Twice the character set up the objective and then asked a
   question that does not lead to it. In 4 (how_often) a new question pulled the player away. In 4 (in_season) and
   2 (me_too) the question was narrower than the objective needs.
3. **The scene does not remember itself.** Props, names and states change from turn to turn: Gerald the pencil then
   the bag, a bare head then a hat, a soaked label then a dry one, "who paid" with no price, "never heard of Londra".
   The model makes up colour each turn without checking what it said before.
4. **Ambient filler in the closing and keep-chatting turns.** Once no objective is open, the character fills with
   random whimsy, often with no question: signs, milestones that "passed twice", a hat fund. A stock line ("road
   straighter than last spring, nobody mended it") repeats across characters, which points to a shared lore or
   ambient seed.
5. **The correction step** sometimes "fixes" correct Italian (E → È) and does not keep its translation in step with it.

## Suggestions
- Prompt rule for the hand-off: "When a setup puts an objective in front of the player, end your line on that
  objective's opening (e.g. wait for their question about the remedy). Do not ask an unrelated question in the same
  line." For how_often specifically, a setup like: "{name} hands the player a remedy, says nothing about how often to
  take it, and waits."
- `weather_seasons.in_season` setup: "{name} asks which season the player likes and what the weather is like then
  where the player lives". Alternatively, rewrite the ask so a season-only answer cannot count as meeting it.
- `likes_prefer.me_too` setup: add "and asks whether the player feels the same (and you?), not 'do you like it?'".
- `courtesy_sorry.no_problem` ask: drop "too", e.g. "{name} apologises: say that it is no problem".
- `shopping_try.take_it` setup: "{name} offers a garment for sale and asks whether the player will take it" (and a
  price, if one is named, must be stated before the sale closes).
- Continuity rule: "Keep every prop, name and state you have mentioned. Do not rename, re-dress or contradict them.
  Do not refer to a thing (a fund, a payment, a sign) that has not been mentioned in this conversation."
- Rule for closing and keep-chatting turns: "Stay on what the player just said, and end with one simple question
  about it. No new unexplained objects." Also look for the source of "the road is straighter than last spring" and
  vary it.
- Correction step: "Do not change a sentence that is already correct. The translation must translate the corrected
  Italian, adding nothing."
