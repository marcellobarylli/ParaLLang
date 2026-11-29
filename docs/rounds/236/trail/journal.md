# Journal: round 236

Append only. Times are UTC.

| # | Occurred | Recorded | Event | Actor | What | Record |
|---|---|---|---|---|---|---|
| 1 | 2026-11-29 approx. | 2026-11-29 | round-opened | Owner | Characters still ask nonsensical questions ("Che numero è?" after "too expensive" in a numbers test); playtest with subagents across all kinds of conversation, make the conversations make sense, deploy | `interview.md` |
| 2 | 2026-11-29 | 2026-11-29 | decision | Claude | `playtest.js` places a gate, checkpoint or review (`--kind`, `--picks`); five subagents play gates, unit conversations, reviews and a checkpoint at A1.1, A1.2, A2 and B1 in light mode (the game's default) | `../architecture.md` |
| 3 | 2026-11-29 09:10 | 09:50 | decision | Claude | The asks that leaned on an earlier objective of their lesson name what they are about; a new `setup` per objective tells the character what to put on the table first (else its cue); questions only about what is on the table; with no bridge the objective's situation arises in the scene; the greeting ends on its invitation | `../architecture.md` |
| 4 | 2026-11-29 09:15 | 09:50 | run | Claude | A replay of three gates (numbers, problems, restaurant) on the new prompts: the number is asked for a stated reason, the price named before "too expensive", lost property on the table before "what was inside" | `../findings.md` |
| 5 | 2026-11-29 09:20 | 09:50 | decision | Claude | Renumbered from 234 to 236: another session holds 234 and 235 | `../architecture.md` |
| 6 | 2026-11-29 09:45 | 09:50 | decision | Claude | The baseline transcripts show the time of day turning partway through a conversation (night to dawn): a road conversation keeps the weather of its start for every line | `../architecture.md` |
