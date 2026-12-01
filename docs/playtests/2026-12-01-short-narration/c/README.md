# Playtest c: the goodbye and the repeats (round 254 fix), live model

The model was `claude-cli` (sonnet). I played two conversations, each to the goodbye and then one keep-chatting turn. The first was Italian `cafe` (A1, Eudora Bracket, Landlady of the Travelling Inn). The second was Spanish `weather` (A2, Perpetua Hatchment, Weather Clerk), which resolved after two replies. The footnotes come from `saves/`.

| Conversation | Reply | Narrative | Footnote | Dialogue native |
|---|---|---|---|---|
| cafe | greeting | 25 | 12 | 18 |
| cafe | 1 | 19 | none | 21 |
| cafe | 2 | 21 | none | 26 |
| cafe | 3 (ending) | 18 | 12 | 21 |
| cafe | keep chatting | 21 | none | 22 |
| weather | greeting | 20 | 14 | 37 |
| weather | 1 | 20 | none | 47 |
| weather | 2 (ending) | 22 | none | 32 |
| weather | keep chatting | 20 | none | 37 |

Narrative words: mean **20.7**, median **20**, max **25**. None is over 25, but one is exactly 25.

## Narratives

Cafe:
- greeting: "Under the stelle, you find a tavolo that was somewhere else a moment ago. Eudora stands over it with the patience of the hourly paid."
- middle: "Under the stelle, Eudora hovers by your empty piatto with a pencil, while the inn shuffles one passo onward."
- middle: "You take the tavolo by the finestra, under the stelle. Eudora sets down the bowl; the inn drifts one step nearer."
- ending: "You leave the tavola and step onto the strada. Behind you, the inn follows piano, under the stelle."
- keep chatting: "Eudora wipes a clean tazza with great attention. Outside the finestra, the inn shifts a step, quite piano, under the stelle."

Weather:
- greeting: "Perpetua sits behind a small mesa by the Old Stone, guarding a pile of formularios under a cielo suspiciously azul."
- middle: "Perpetua licks her lápiz and consults the cielo, then a form with a ring of té where the sol goes."
- ending: "Perpetua files the form in a cajón. You step through la puerta into the clear mañana, and the camino carries you on."
- keep chatting: "Perpetua squints at the cielo, then at a formulario, and lowers her voz. The window, wide open, offers no objection."

## Verdicts

1. **The ending now sees the player off.** It does in both conversations. "You leave the tavola and step onto the strada. Behind you, the inn follows" works well. The Spanish ending opens with half a clause about Perpetua's business, then "the camino carries you on".
2. **The repetition is not fixed in Italian.**
   - "Under the stelle" appears in **all 5** cafe narratives.
   - The inn moves a step in 4 of the 5 ("one passo onward", "one step nearer", "follows piano", "shifts a step, quite piano").

   Spanish is better but not clean:
   - The cielo appears 3 times, and checking the sky twice ("consults the cielo", "squints at the cielo").
   - The form or formulario appears in all 4 narratives.
   - The weather comes up in every line, which a weather unit may excuse.
3. **The lines still make sense and are funny.** The best are "the patience of the hourly paid", "a ring of té where the sol goes" and "The window, wide open, offers no objection". There are small slips:
   - The ending says *tavola* where the earlier lines say *tavolo*.
   - In the outdoor dell there is a "puerta" and a "window".
   - The plate is "empty" before anything has been ordered.
4. **The dialogue is unaffected.** Italian A1 lines average 22 words and Spanish A2 lines 38. The mixing is right, and each line has a joke and a question. The Spanish goodbye is clean.

The three footnotes have 12 to 14 words, all within the limit. One side note: the weather objective "say yesterday's weather" was not credited on reply 1, although the player said it.
