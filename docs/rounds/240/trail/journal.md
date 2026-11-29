# Journal: round 240

Append only. Times are UTC.

| # | Occurred | Recorded | Event | Actor | What | Record |
|---|---|---|---|---|---|---|
| 1 | 2026-11-29 18:40 | 18:50 | round-opened | Owner | German, then deploy | `interview.md` |
| 2 | 2026-11-29 18:48 | 18:50 | decision | Claude | A `de` pack like French (de-DE, Latin letters, no `writing`); ids ASCII with umlauts as ae/oe/ue and ß as ss; references Duden, DWDS and Wiktionary by URL pattern; ß folds to ss wherever œ folds to oe; the road's region acts as the Black Forest; the hosted server plays `it,fr,es,ja,zh,de` | `../architecture.md` |
| 3 | 2026-11-29 18:55 | 18:58 | correction | Claude | The road's region acts as Bavaria, not the Black Forest: the prompt reads "this world's <region>", and a name with an article reads badly there | `../architecture.md` |
| 4 | 2026-11-29 18:52 | 18:58 | delegated | Claude | The pack written by seven subagents from the Italian (with the French as a model of adaptation): the entrance and Gerald; Mortimer with Flick's slow walk; the fountain, the lotus and Eduardo; the bookshop and the lore; curriculum A1, A2, B1. Brief: `scratchpad/brief.md` (summarised in `../architecture.md`) | `../architecture.md` |
| 5 | 2026-11-29 19:00 approx. | 19:20 | run | Claude | Each group checked alone (`--only`); the Errata with the whole market; the lore answer checks by script | `../findings.md` |
| 6 | 2026-11-29 19:10 approx. | 19:20 | run | Claude | Curriculum stages merged (earliest definition kept); the whole pack loads with no shared form | `../findings.md` |
| 7 | 2026-11-29 19:15 approx. | 19:20 | run | Claude | All suites pass (server 655, client 434, aesthetic 96, mobile 320); client build; `german-check.mjs` in headless Chromium, 0 problems | `../findings.md` |
| 8 | 2026-11-29 19:20 | 19:20 | closed | Claude | Records, status addendum; merged to `main` and pushed on the owner's word ("Please add German and deploy") | `../architecture.md` |
| 9 | 2026-11-29 19:21 | 19:25 | deploy | Claude | Merged to `main` (`74e526c`); the Pages deploy (run 146) succeeded. Render not reachable from this session (network policy, 403 on CONNECT); its auto-deploy from `main` is not confirmed | `../findings.md` |
