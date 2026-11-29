# Round 228 findings

## Question

Is Word Pop the default wait for a reply, played with the Spellbook's words as the owner described (pong word,
air-hockey boxes, pass-through, pop, a grander bank shot, the game ending only at a pop), and is the walk between
conversations left to the meditation?

## Finding

Yes, as seen in headless Chromium at phone size (390 x 844) with the real server code, a scripted grader and
scripted touches.

## Results

| Check | Result |
|---|---|
| Test suites | server 643, client 419, aesthetic 96, mobile 320 pass (after the amendment) |
| Default | Word Pop, not the meditation, over the first answer; a word at the top and three answers, one right ([shot](shots/01-playing.jpg)) |
| Wrong answer | flicked at the word, it passes through and rebounds; the word stays ([shot](shots/02-passing.jpg)) |
| Right answer | pops the word with its pair shown; a new word comes ([shot](shots/03-pop.jpg)) |
| Bank shot | flicked off a side wall into the word: sparks, stars, letters, "Bank shot!" ([shot](shots/04-bank-shot.jpg), [later](shots/05-bank-shot-later.jpg)) |
| Reply ready | the game goes on (still there 3 s on), the status says pop to read it ([shot](shots/06-reply-ready.jpg)); at the next pop it fades, the reply shows and the panel is back at 0.7 ([shot](shots/07-back.jpg)) |
| Settings | "While you wait" reads Word Pop; four choices ([shot](shots/08-settings.jpg)) |
| Road | Word Pop over the conversation's wait ([shot](shots/road-01-word-pop.jpg)); over the walk on, the meditation, after its first-time card ([card](shots/road-02-walk-intro.jpg), [shot](shots/road-03-walk-meditation.jpg)) |
| Words | in an encounter none of the line under way, by id or form; due cards left out; newest first; curriculum words only for a Spellbook under three (server tests) |
| Recency (amendment) | over 1500 games of a 20-word deck, the 5 newest are asked, and offered as wrong answers, more than five times as often as the 5 oldest, which still come (client test) |
| See-through (amendment) | the panel keeps the player's opacity under the game (its background at full, the field none), the text faded ([shot](shots/01-playing.jpg)) |

Found on the way: the first scripted flick left the box at 190 px/s (the check's own slowness); the check now flicks
faster. A decoy could be right too ("how is it going" for "come stai"): near-synonyms are now taken last. Friction was
lowered from 0.9 to 0.55 a second, since on a phone the word is some 600 px from the boxes.

## Claim boundary

Not tried on a phone, and no thumb of a person threw a box: how a flick feels, and whether the pops satisfy, were not
judged. The shots are taken some tenths of a second after a pop, past its first flash. No real model was called.

## Open items

None.
