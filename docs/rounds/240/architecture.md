# Round 240 architecture

**Conversational round.** Opened 2026-11-29 on the owner's message ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md).

- **Design source:** the owner's message; round 181 (French, one server for several languages), round 223 (Japanese
  and Chinese, `tools/check_pack.mjs`), round 003 (packs), round 144 (curriculum).
- **Artifact:** `content/languages/de/` (the pack), `server/src/language-engine.js` (`foldLigatures`, low quotes),
  `server/src/content-loader.js`, `server/src/road/curriculum.js`, `server/src/learning-service.js` (ß in the folds),
  `client/src/practice.js` (ß in the practice's fold), `client/src/speech.js` (German voices), `content/world/knowledge.yaml`,
  `Dockerfile`, `render.yaml`; `server/test/german.test.js`, `server/test/language-packs.test.js`,
  `server/test/romanized.test.js`, `server/test/road.test.js`, `client/src/__tests__/practice.test.js`;
  `client/scripts/german-check.mjs`.

## Decisions

1. **A German pack like French.** `content/languages/de/` (German, `de-DE`, Latin letters, no `writing`) has the
   Italian pack's files, encounter, objective, lesson, unit, fragment, inscription and truth ids and English prose;
   vocabulary and reference ids are ASCII with umlauts as ae/oe/ue and ß as ss (`ich_moechte`, `kaffee_schwarz`);
   references are Duden, DWDS and Wiktionary, by URL pattern, not opened. Written by subagents from the Italian (the
   French as a model of adaptation), not reviewed by a native speaker.
2. **Adapted, not translated.** du and Sie both accepted where the Italian accepts tu and Lei; `ich möchte` and `ich
   hätte gern`; Kaffee schwarz at Gerald's; Schinken, Salami, Wurst and Hähnchen by Gramm, Pfund and Kilo at
   Mortimer's; the clock with halb and Viertel; `Niemand` (Voss) as the Cyclops' Nobody; "Später, später, morgen!"
   as the fountain's jingle; the curriculum teaches the Perfekt with haben and sein (A2), Konjunktiv II, the passive
   with werden, the genitive and two-part conjunctions (B1). Forms are the parts of a phrase that stay together
   (participles, inverted forms), since German word order splits verb phrases.
3. **ß folds to ss** wherever œ folds to oe (round 181): the matcher (keeping excerpt offsets), curriculum forms, lore
   words, `sameLetters` and the practice's fold. Umlauts already fold (ü to u); the packs add the ae/oe/ue spellings
   as forms. German low quotes („ ‚) are punctuation in answers.
4. **Around the language.** Speech prefers de-DE voices (Anna, Petra, Markus, Yannick…); the road's region acts as
   Bavaria in German (the prompt reads "this world's <region>", so a name without an article).
5. **The Errata reviews the hours.** The German fountain's clock objective targets the hours two to twelve, defined in
   Flick's file; the Errata lists them as ambient vocabulary so it still reviews every location's words (61, as the
   boss test counts for Italian and Spanish).
6. **Curriculum merge** as round 223's: the earliest definition of an id kept; two words under two ids merged
   (`gefaellt_dir` into `magst_du`, `jahre` into `jahre_alt`); a form claimed by two stages left to the earlier.
7. **Deploy.** The Dockerfile and `render.yaml` set `TARGET_LANGUAGES=it,fr,es,ja,zh,de`.

## Tests

`npm test` at the root: server 655 (new `server/test/german.test.js`; the road's curriculum test now checks German
too), client 434, aesthetic 96, mobile 320; `vite build`; `client/scripts/german-check.mjs` in headless Chromium.

## Status

Built, tested, seen in headless Chromium; merged to `main` and pushed on the owner's word ("Please add German and
deploy").
