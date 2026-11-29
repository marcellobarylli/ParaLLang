# Playtest 2026-11-29: nonsensical questions (round 236)

Road conversations against the live model (claude-cli, Sonnet) through `server/scripts/playtest.js`, in light mode
(the game's default), played by Claude subagents as learners of each unit's level: about three replies and one
keep-chatting turn each. The reading is in [round 236's findings](../../rounds/236/findings.md).

| Folder | Code | What |
|---|---|---|
| `baseline/` | before round 236 (port 3101) | 30 conversations: gates of A1.1 to B1, unit conversations, mixed reviews, a checkpoint |
| `verify-1/` | round 236's first prompts and setups (port 3102) | 3 gates replayed by hand, then 4 reviews and the courtesy gate by an agent |
| `verify-2/` | round 236 as merged, but for the last refinements (port 3103) | gates of A1.1 to B1 again, and a unit conversation |
| `reports/` | | each agent's report, with every quoted line |

Each `.jsonl` is one learner: a `start` line (the objectives and the greeting) and a `turn` line per reply.
