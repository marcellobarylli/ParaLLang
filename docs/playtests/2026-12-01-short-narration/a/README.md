# Playtest: the short narration (round 254), A1 Italian

Two A1 conversations against the live model (claude-cli, sonnet), Italian, beginner mode: `origins` (Silas Pocket, Border Official) and `likes` (Leopold Blotting, Critic of Everything). Each played to its end, then one "keep chatting" turn. Transcripts are in `transcripts/`, the saves in `saves/`.

## Word counts

| # | Conversation | Moment | Narrative | Footnote | Dialogue native |
|---|---|---|---|---|---|
| 1 | origins | greeting | 24 | none | 31 |
| 2 | origins | middle | 20 | none | 25 |
| 3 | origins | ending (resolved) | 24 | 13 | 21 |
| 4 | origins | keep chatting | 17 | none | 34 |
| 5 | likes | greeting | 22 | 14 | 29 |
| 6 | likes | middle | 17 | none | 27 |
| 7 | likes | middle | 20 | 12 | 18 |
| 8 | likes | ending (resolved) | 22 | none | 24 |
| 9 | likes | keep chatting | 22 | 15 | 24 |

Narrative: mean **20.9**, median **22**, max **24**; **0 of 9** over 25 words. Against the baseline (mean 41, median 41, max 73) that is a 49% cut in the mean and a 67% cut in the maximum, so the 50% cut holds. Every narrative is two sentences. Footnotes: 11 to 15 words. The one at 15 (row 9) is one word over "under 15", but it passes the server's 120-character limit. Dialogue native: mean 25.9, median 25, max 34, against a baseline of about 30.

The harness transcripts do not record footnotes. I took them from the saves, so they are the footnotes the server kept, not every one the model wrote.

## The narratives

- origins, greeting: "You reach the Outer Glade under a grigio sky. Silas Pocket sits at a tavolo, stamping a form gently, as though tucking it in."
- origins, middle: "Silas stamps the air beside you, politely, for the benefit of the confine. The cielo stays grigio and says nothing."
- origins, ending: "Silas finds the timbro, stamps the wrong carta with great care, and glances at the grey cielo as though it owed him a form."
- origins, keep chatting: "You watch Silas stamp the empty aria, then the tavolo, to be safe. The cielo is grigio."
- likes, greeting: "You find Leopold crouched under a vast ombrello at The Greater Spinney, writing a review of the notte with a damp pencil."
- likes, middle: "Leopold holds an ombrello over his quaderno and none over you. The pozzanghera between you ripples, unreviewed."
- likes, middle: "Leopold holds up two identical tazze in the pioggia, one per hand. The pencil is apologised to, quietly, per sicurezza."
- likes, ending: "Leopold writes on a soaked page and apologises to it. In the notte, the left tazza steams and the pioggia goes unreviewed."
- likes, keep chatting: "The pioggia drums on his notebook. He apologises to the pencil, then looks down the strada, frowning at something that isn't there."

## Judgement

**It makes sense.** Both greetings set the scene well: a place, the character, and a comic action ("stamping a form gently, as though tucking it in"). The middle lines connect to the dialogue. The umbrella held "over his quaderno and none over you" comes before a question about the coffee, and the two identical *tazze* set up the "which do you prefer" question exactly. Line 4 of likes (frowning down the *strada*) sets up the dialogue's road-mystery hook. Nothing is truncated, and nothing contradicts the dialogue.

**It is dry and often funny.** The best lines: the umbrella, "tucking it in", "as though it owed him a form", and "the pioggia goes unreviewed".

**Weaknesses:**
1. **The endings do not see the player off.** Both resolved narratives describe the character's business (the wrong *carta* stamped, the left *tazza* steaming), and only the dialogue says goodbye.
2. **Repetition at this length.** "Cielo grigio" is in all four origins narratives, and Silas stamps something in all four. The keep-chatting line ("The cielo is grigio.") is flat filler. In likes, someone apologises to the pencil or the page in three of the five lines, and "unreviewed" comes twice. With only about 20 words, one repeated image takes half the line.
3. "For the benefit of the confine" is slightly opaque if the player does not know *confine*.

**The dialogue looks unaffected in quality.** The lines have a bit of target language, English glue, a joke and a question, and the goodbyes are clean. Their length (mean 26, against about 30) is a little shorter, but with 9 lines that is within noise, and the A1 beginner lines are short by nature.
