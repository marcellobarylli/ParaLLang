# Verification report: b1 (port 3103, new prompts and curriculum)

All 5 conversations were played in `--mode light`: 3 replies plus 1 keep-chatting turn each. **15 of 15 objectives were met**, every one within the 3 replies. Each objective had a setup line in the scene before the player needed it. I saw no line like the "Che numero è?" bug: no question pointed at a referent that did not exist. The weather stayed fixed in all 5. Every `(translation)` line matched its Italian and added nothing. What remains is minor: small continuity slips and a few pretexts or asides.

## 1. problems / gate: learner 0f2ca5fc-0659-4d74-a76d-93ea2fd9287e (Fitzroy, Toll Collector)
Verdict: **PASS.**
- **inside** (what was in a lost bag): set up in the greeting, "Se hai perso una borsa, che cosa avevi nella borsa?" ("If you lost a bag, what did you have in it?"). Met at reply 1.
- **why** (missed train, something late): set up at reply 1, "Ieri ti ho visto alla stazione, quando il treno era già partito. Perché hai perso il treno?" ("Yesterday I saw you at the station when the train had already left. Why did you miss the train?"). It assumes the player missed a train, which nobody had said, but it ties into "lost the bag yesterday" and the player can answer it. Met at reply 2.
- **not_ordered**: a good setup at reply 2. The narration has the bill underlined "zuppa di chiodi, due porzioni", and Fitzroy says "Ecco il conto della stazione, con una zuppa di chiodi per due persone. Qui non abbiamo mai servito una zuppa... Che cosa mi dici di questo conto?" ("Here is the station bill, with nail soup for two. We have never served soup here... What do you say about this bill?"). Met at reply 3. **Positive example:** a concrete odd item, then an open question.
- Minor problems:
  - The role card says "Toll Collector", but the greeting says "I keep the lost property". The persona drifts to fit the objective's setup.
  - Keep-chatting turn: "Hai un passaporto, quindi sei uno straniero" ("You have a passport, so you are a foreigner"). This is a small contradiction: the player had said the passport was in the lost bag.

## 2. polite_requests / gate: learner eea125bd-3306-4f17-a1a2-fd4120b0b479 (Hepzibah, Toll Collector)
Verdict: **PASS.**
- **would_prefer**: set up in the greeting, "Il pedaggio è due monete, oppure una frase giusta... Allora, quale vuole dare?" ("two coins or a correct sentence; which will you give?"). Met at reply 1.
- **no_time**: set up at reply 1, "Mi aiuta a guardare il casello fino a sera?" ("Will you help me watch the tollhouse until evening?"). Met at reply 2.
- **would_you_mind** (window or waiting): a good setup at reply 2, raised as the last open objective. The narration has "a shut finestra", and she says "Qui fa caldo e la finestra vicino a me è chiusa, but I will not complain" ("It is hot here and the window by me is shut"). Met at reply 3. **Positive example.**
- Minor problems:
  - Greeting: "Parlo piano, because this is a secret." Nothing secret follows; the toll is announced openly.
  - Reply 2 ends with "Perché deve andare a Ta Prohm?" ("Why must you go to Ta Prohm?") while the scene is already at The Face Gate, Ta Prohm. My own line invited this.
  - The closing "non dimentichi il cappello!" ("do not forget your hat!") mentions a hat nobody had brought up.
  - The empty chair is a "sedia" in one line and a "sgabello" (stool) in the next.

## 3. comparisons / gate: learner 661aacf9-e647-4b40-96bb-2ffafffa4ca5 (Wilhelmina, Gatekeeper of the Next Bit)
Verdict: **PASS.**
- **same**: set up in the greeting, "Ecco due lanterne... I maintain with confidence that they differ. Allora, come sono queste due lanterne?" ("Here are two lanterns... how are these two lanterns?"). Met at reply 1. **Positive example:** it follows the `cue` exactly.
- **bigger_than**: set up at reply 1, "Com'è la lanterna a casa tua, rispetto a queste due?" ("How is the lantern at your home, compared with these two?"). This is a slight pretext, but answerable. Met at reply 2.
- **worse**: set up at reply 2, "La tua lanterna vecchia fa luce come queste due?" ("Does your old lantern give light like these two?"). Met at reply 3.
- Minor problems:
  - After the player says the lanterns are the same, the narration adds "the sinistra one visibly taller". This is in character for her, but the world now overrules the player.
  - Reply 2 has a non sequitur aside: "Io risparmio per un cappello nuovo, because my old hat has firm opinions about rain" ("I am saving for a new hat").
  - "Waiting for a successor who has not arrived" appears in nearly every narration line of this conversation (and of conversation 2). It is becoming a tic.

## 4. feelings / unit: learner 7fa260ad-0175-44bc-8681-54414b066010 (Cuthbert, Keeper of the Cheerful Disposition)
Verdict: **PASS, with one contradiction.**
- **happy**: set up in the greeting, "E tu, come stai oggi?" ("And you, how are you today?"). Met at reply 1.
- **whats_wrong**: set up at reply 1, "Io non so che succede con la strada: ieri era più corta, e adesso sono un po' preoccupato." ("I do not know what is going on with the road: yesterday it was shorter, and now I am a bit worried."). The setup says he should look worried "and not say why". He half-says why, but asking "che cosa c'è che non va?" is still natural. Met at reply 2.
- **understand**: set up at reply 2, where he tells his trouble at length. Met at reply 3.
- Problems:
  - **Contradiction (reply 2):** "la strada di ieri era più corta... Nobody at the Lesser Hollow has a form for a road that shrinks" ("yesterday's road was shorter... a road that shrinks"). If it was shorter yesterday, it has grown, not shrunk.
  - The role card says the lantern is "lit in broad daylight". The narration says "A lantern sits unlit", then the next line has it "lit più o meno".
  - He sits on a "cassa", then on a "panchina".

## 5. customs / gate: learner 6466f130-0d62-479e-adbf-74446dba91ae (Rosamund, Warden of the Milestone)
Verdict: **PASS.**
- **festival**: set up in the greeting, "Come passate i giorni speciali dell'anno nel tuo paese?" ("How do you spend the special days of the year in your country?"). Met at reply 1. **Positive example:** it asks without giving away the word "festa".
- **similar**: set up at reply 1, "Here in December we also eat a lot, ma i regali si danno ai vicini". Met at reply 2. The question was "Come ti sembra questa usanza?", which suits find_it more than similar, but the shared detail made "anche da noi si mangia tanto" easy to say.
- **not_used**: a good setup at reply 2, "Qui però la cena si mangia sempre in piedi, vicino alla porta... Come ti senti a una cena così, dopo le tue cene in famiglia?" ("Here dinner is always eaten standing by the door... how do you feel at a dinner like that?"). Met at reply 3. **Positive example.**
- Minor problems:
  - Reply 3: "Here the door would be quite offended, I am sure." This is a non sequitur, which she explained when I asked.
  - The keep-chatting reply ends in a second goodbye ("Arrivederci e buonanotte, e mangia seduto al tavolo!"), so it asks the player nothing. A keep-chatting turn should leave an opening.
  - A door ("porta") appears on a mountain ledge without being introduced.
  - "Io ti conosco, sono sicura, ma forse sbaglio" comes in the greeting and again at the close, and leads nowhere.

## Checks on the specific changes
- **The setup is established first:** yes, for all 15 objectives. Each time, the character created the object or situation (bill item, closed window, two lanterns, a custom of this place) before the question that needed it.
- **The asks stand alone:** I saw no orphaned referent in the gates, including the 2nd and 3rd objectives taken from their lessons (inside, why, not_ordered, worse, similar, not_used).
- **A light reply raises an open objective:** yes. In conversations 2, 3 and 5, the reply that came with only one objective left raised exactly that one.
- **Fixed weather:** yes. Clear afternoon (1, 2), starry night (3, 5), grey dusk to night (4).
- **The translation adds nothing:** yes. All translations I checked were faithful, sentence for sentence.

## Remaining patterns
1. **Continuity slips within a conversation:** sedia/sgabello, cassa/panchina, lantern lit or unlit, "shorter yesterday" vs "shrinks", passport lost vs "you have a passport".
2. **Absurd asides with no follow-up:** the secret, the hat, the offended door, "I know you". Each is fine once, but they can read as non sequiturs to a learner.
3. **Recurring tics:** "the successor who has not arrived" and the form/rulebook/guild motif appear in almost every narration line of conversations 2 and 3.
4. **Persona drift to fit a setup:** a Toll Collector introduces himself as keeper of lost property.
5. **Keep-chatting turn may end in a farewell with no question** (conversation 5).

## Suggestions
- Prompt rule: "Keep every object you have named consistent. Do not rename it (chair stays chair) or change its state (lit/unlit, bigger/smaller) unless the scene says it changed."
- Prompt rule: "Do not contradict what the player said about themselves: if they lost their passport, they do not have it."
- Prompt rule: "An absurd aside must connect to what was just said, or be dropped. Never more than one per reply."
- Prompt rule: "Use a running motif (successor, forms, guild) at most once per conversation."
- Prompt rule: "When the setup asks you to take a role (keeper of lost property, station clerk), take it as a temporary duty of your own role ('I also look after the lost property here'); do not replace the role on the card."
- Prompt rule: "In keep-chatting mode, never say goodbye; end with one question."
- Curriculum: in `customs_compare.similar`, make the setup more pointed so the question invites "similar" rather than "how does it seem": `setup: "{name} describes a custom of this place and asks whether it is the same at the player's home"`.
- Curriculum: `feelings_ask.whats_wrong` is fine as written. The model just needs to respect "does not say why" before the player asks. A prompt line could say: "If the setup says you do not say why, do not explain until the player asks."
