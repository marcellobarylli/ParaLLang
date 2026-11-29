# Round 234 findings

## Questions

1. Why does Word Pop ask only "hello", "good morning" and "salve" with 36 cards in the Spellbook?
2. Where has the narration between encounters gone?

## Finding

The server left out every due card, and a card is due from the moment it is found until it is reviewed. With all 36
due, no card was offered and the curriculum's first three words were dealt instead. Reproduced in a server test: 36
due cards gave three curriculum words before the change, and give the 36 cards, newest first, after it. The owner
then had every rule that held a card back removed: the Spellbook is a pool, ordered only by round 232's stack.

The narration between encounters went in two steps: round 217 took the travel caption away and played the
meditation over the walk; round 231 played nothing over the walk under Word Pop, leaving it bare. It is back under
Word Pop and Nothing: in headless Chromium at phone size the walk after the first conversation reads the narrator's
passage ending "On the way to The Reluctant Thicket…" ([shot](shots/road-02-walk.jpg)), and the next conversation
opens as before ([shot](shots/road-03-next-conversation.jpg); Word Pop over the first wait:
[shot](shots/road-01-word-pop.jpg)).

## Results

| Check | Result |
|---|---|
| Test suites | server 645, client 427, aesthetic 96 pass; mobile not run (jest not installed here; the change is server-only) |
| 36 due cards | all 36 offered, each with its meaning, no curriculum word (server test) |
| After an encounter | its new cards, due, are offered; the route answers the same (server test) |
| In an encounter | every card offered, the word the character's line asks among them (server test) |
| Empty Spellbook | topped up to three from the curriculum (server test) |
| Walk, Word Pop | the passage and "On the way to …" in the caption, nothing played over it (`word-pop-check.mjs road`) |
| Walk, meditation | no caption (unit test) |
| Ta Prohm's first conversation | Word Pop played, wrong box passes, right one pops, bank shot (`word-pop-check.mjs encounter`, 0 problems) |

## Claim boundary

The Spellbook change is not seen in the browser or on a phone, nor against the hosted server: the owner's save is there, not here. That all
36 of the owner's cards were due is inferred from the three words seen, not read from the save.

## Open items

- None.
