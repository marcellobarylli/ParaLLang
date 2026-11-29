# Round 234 findings

## Question

Why does Word Pop ask only "hello", "good morning" and "salve" with 36 cards in the Spellbook?

## Finding

The server left out every due card, and a card is due from the moment it is found until it is reviewed. With all 36
due, no card was offered and the curriculum's first three words were dealt instead. Reproduced in a server test: 36
due cards gave three curriculum words before the change, and give the 36 cards, newest first, after it.

## Results

| Check | Result |
|---|---|
| Test suites | server 644, client 425, aesthetic 96 pass; mobile not run (jest not installed here; the change is server-only) |
| 36 due cards | all 36 offered, each with its meaning, no curriculum word (server test) |
| After an encounter | its new cards, due, are offered; the route answers the same (server test) |

## Claim boundary

Not seen in the browser or on a phone, nor against the hosted server: the owner's save is there, not here. That all
36 of the owner's cards were due is inferred from the three words seen, not read from the save.

## Open items

- None.
