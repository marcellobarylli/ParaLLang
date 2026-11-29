# Round 240 findings

## Question

Can German be played on the hosted game, as Italian, French, Spanish, Japanese and Chinese are?

## Finding

Yes, in tests and in headless Chromium against a local server playing German with a scripted provider. Not yet seen
on the hosted page, not played with a model, and not read by a native speaker.

## Method

The pack written by seven subagents (the entrance and Gerald; Mortimer with Flick's slow walk; the fountain, the lotus
and Eduardo; the bookshop and the lore; curriculum A1, A2, B1), each group checked alone with
`tools/check_pack.mjs de --only`; then one for the Rift's Errata with the whole market loaded, and one to merge the
curriculum stages. Then the whole pack through the server's own loader, the test suites, the production build and a
German game in headless Chromium.

## Results

| Check | Result |
|---|---|
| German pack | 16 encounters, 84 market entries, 499 curriculum entries (36 units, 108 lessons), 10 fragments, 6 inscriptions, 13 truths; no shared form in the market or the curriculum |
| Curriculum examples | every accepted example of every objective matches each required group (the road test, now run on it, es, de) |
| Lore | the lore answer checks of the server tests, run by script on German: no fragment, inscription or annex gives an answer away |
| Matching | `strasse` finds Straße, `muede` and `mude` find müde, the excerpt is the source text; „ “ are punctuation (test) |
| Tests | server 655, client 434, aesthetic 96, mobile 320, all pass |
| In the browser | the title asks "How much German do you speak?" and reads "Learning German" ([shot](shots/01-title.jpg)); the road's first conversation shows "German target" and the DE microphone; an answer is sent ([shot](shots/04-answered.jpg)) |
| Curriculum merge | 23 later definitions removed, 2 ids merged, about 20 forms left to the earlier stage, 1 id renamed (`auf_jeden_fall` to `jedenfalls`), 1 example rewritten |

## Claim boundary

- Deployed: the Pages client (run 146, success). Render's auto-deploy of the server from `main` was not seen: this
  session cannot reach Render (network policy).
- Authored by Claude, not checked by a native speaker; dictionary URLs follow the sites' patterns and were not opened.
- No conversation was played with a model in German. In the browser check the character's line is the scripted
  provider's fixture text (Spanish), not German.
- The encounter-specific tests (rift boss, containment, annex) run on Italian and Spanish only, as for French,
  Japanese and Chinese; the subagents ran their checks on German by script. Two would need German allowances:
  CM-002's shared English line "It reads anyone whose name it learns." holds "name", the German target `Name`; the
  annex translations' "i", "you" and "again".
- Gaps in matching: a bare number ("Drei!") passes the fountain's word check and only the grammar rule turns it down;
  "Ich mag Bier nicht" reads as "I like"; folding makes "ich mochte" match `ich_moechte`. Bare forms kept although
  they are English words: `gut`, `elf`, `links`. A2 has a bare `denn`. `warum` (A1) is cited by no lesson.
- Speech: German voices are preferred by name; not heard. The iPhone app sends no language and plays the server's
  default.

## Open items

- A native speaker reads the pack, starting with the curriculum and the lore.
- The owner plays a German game on the hosted page.
- Run the rift-boss, containment and annex tests on German, with the allowances above.
