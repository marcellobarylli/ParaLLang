# Playtest d: `earlier_narration` (round 254 fix), live model

The model was `claude-cli` (sonnet). I played Italian `cafe` (A1) twice as an A1 learner, each conversation to the goodbye and then two keep-chatting turns:

- **A:** Silas Inkpen, Tea Lady of the Crossroads, at The Hopeful Stile (rain). The conversation resolved after 2 replies.
- **B:** Ignatius Tallow, Cook Who Does One Dish, in The Reluctant Hollow (clear sky). The conversation resolved after 3 replies.

The footnotes come from `saves/`.

| Conv | Reply | Narrative | Footnote | Dialogue native |
|---|---|---|---|---|
| A | greeting | 24 | 13 | 24 |
| A | middle | 25 | none | 21 |
| A | ending | 20 | none | 27 |
| A | chat 1 | 23 | none | 20 |
| A | chat 2 | 20 | none | 28 |
| B | greeting | 19 | none | 27 |
| B | middle | 21 | none | 19 |
| B | middle | 17 | none | 25 |
| B | ending | 21 | **17** | 20 |
| B | chat 1 | 20 | none | 36 |
| B | chat 2 | 20 | none | 17 |

Narrative words: mean **20.9**, median **20**, max **25**. None is over 25, but A's middle line is exactly 25.

The B ending's footnote has 17 words, which breaks the rule of under 15.

## Narratives

A (Silas):
- greeting: "Rain hammers the tettoia above The Hopeful Stile, where Silas stands over a covered vassoio with the patience of someone paid by the hour."
- middle: "Your piatto is empty now, and rain drums on the awning. Silas hovers beside it with a matita, holding a small biscotto at the ready."
- ending: "You pocket the approval and step out, a borrowed ombrello overhead, and the strada takes you on, wetter than advertised."
- chat: "Silas lifts the coperchio off a dented teiera, subito. Behind her, a small porta to the cellar stays shut, like an unfilled form."
- chat: "Silas fills a tazza with steaming tè, one eye on the botola. The rain falls forte, like an overdue invoice."

B (Ignatius):
- greeting: "You reach a tavolo under a clear cielo. Ignatius Tallow looms over it, smiling with great effort, ledger open."
- middle: "Ignatius writes your order in his libro, smiling under protest. The pentola beside him keeps its lid shut with a mattone."
- middle: "A piatto arrives and is subito empty, a forchetta laid across it. Ignatius hovers nearby, smile holding."
- ending: "You step onto the strada, pieno and unhurried, under the bright sole. Behind you, a pencil ticks once against a page."
- chat: "After a pausa, Ignatius lowers his voce and takes the sedia beside you. The smile, for once, is left unattended."
- chat: "Ignatius turns to a fresh pagina and writes lentamente, as for a pacco. A mosca on the panca watches, unsigned."

Footnotes:
- A greeting: "Rain, in these parts, is treated as a regular who never orders anything."
- B ending: "A cook who checks his own ledger is rarely disappointed, which is the point of the ledger."

## Verdicts

1. **Repetition is partly fixed.**
   - What is fixed: no Italian word comes back within a conversation, across 34 different words. No phrase is repeated word for word, where playtest C had "under the stelle" in 5 of 5 lines.
   - What is not fixed: some images still recur, against the rule that the weather and a character's habit are mentioned once.
     - In A, the rain appears in 3 lines ("hammers the tettoia", "drums on the awning", "falls forte"), and the ending implies it a fourth time.
     - In B, the forced smile appears in 4 of 6 lines. The writing in the ledger also appears in 4 of 6, though the dialogue keeps bringing it up.
     - B has "under a clear cielo" and later "under the bright sole".
     - A uses the same simile twice: "like an unfilled form" and "like an overdue invoice".
2. **The goodbye sees the player off in both conversations.** A has "step out … the strada takes you on". B has "You step onto the strada … Behind you, a pencil ticks", which is a look back.
3. **The lines make sense and are funny.** The best are "wetter than advertised", "like an overdue invoice", "The smile, for once, is left unattended" and "A mosca on the panca watches, unsigned". There are slips:
   - In A, the plate is "empty now" right after the player asked what there is to eat, the same slip as in playtest C.
   - B's first keep-chatting line seats Ignatius beside a player who has just left.
   - "As for a pacco" is obscure.
4. **The dialogue is unaffected.** The lines have 17 to 36 native words, a mean of 24 (playtest C: 22). The mixing suits A1, each line except the goodbyes ends with a question, and the goodbyes are clean.
