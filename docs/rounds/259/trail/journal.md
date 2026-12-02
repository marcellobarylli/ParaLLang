# Journal: round 259

Append only. Times are UTC. Occurred is when the event happened; Recorded is when the row was written.

| # | Occurred | Recorded | Event | Actor | What | Record |
|---|---|---|---|---|---|---|
| 1 | 2026-12-02 unknown | 11:58 | round-opened | Owner | Ways to the 1-hop neighbours at once; ten road textures by clusters of 50, changing mid-edge; deploy | `interview.md` |
| 2 | unknown | 11:58 | answer | Owner | Celery Man from the 20th conversation; no cairns; drag to look with an eye pointer; Bambieshart's figure | `interview.md` |
| 3 | unknown | 11:58 | answer | Owner | Bambieshart dies at Micromort's festival; the place's map in Angkor and Micromort too | `interview.md` |
| 4 | unknown | 11:58 | answer | Owner | AskUserQuestion: the map walk "On the road (Recommended)" | `interview.md` |
| 5 | unknown | 11:58 | answer | Owner | The camera keeps to the shortest graph walk; one gate site, not in a village, entered only from the map | `interview.md` |
| 6 | unknown | 11:58 | built | Claude (Opus 5.5) | Decisions 1 to 10 and their tests | `../architecture.md` |
| 7 | unknown | 11:58 | run | Claude (Opus 5.5) | Browser pane: tracks, drag look, one gate site, Enter from the map; the place's map opened only in the hub, fixed to open during a conversation too | `../findings.md` |
| 8 | unknown | 11:58 | answer | Owner | Ta Prohm in the land once its gate is passed, between the ways, flat ground, its own trees; three seeds; deploy | `interview.md` |
| 9 | unknown | 11:58 | built | Claude (Opus 5.5) | Decision 11: `road.ruins`, `createTaProhmRuin`, `ruinSite.js`, `rebuildNear` | `../architecture.md` |
| 10 | about 11:45 | 11:58 | run | Claude (Opus 5.5) | Ta Prohm on three seeds in the browser pane, one through the real gate | `../findings.md` |
| 11 | about 11:50 | 11:58 | run | Claude (Opus 5.5) | Client 503/503, aesthetic 133/133, server 726/732 (six environmental) | `../findings.md` |
| 12 | 11:58 | 11:58 | outcome | Claude (Opus 5.5) | Findings and Outcome written | `../findings.md` |
| 13 | 11:54 | 11:54 | closed | Claude (Opus 5.5) | Status addendum and index row; committed, then merged to `main` and pushed (deploys Pages and Render) | `../../../../STATUS.md` |
| 14 | 11:54 | 11:54 | amended | Claude (Opus 5.5) | Correction: rows 1 to 12 were recorded at about 11:53, not 11:58 as written; row 12's outcome also occurred about 11:53 | — |
| 15 | 11:59 | 12:05 | amended | Claude (Opus 5.5) | The Pages deploy failed: `townWalk.test.js` timed out at 5.04 s of vitest's 5 s on the CI runner (1.7 s here, the same with the old camera path); given 30 s. Redeployed: Pages and CI green | `../../../../client/src/scene/__tests__/townWalk.test.js` |
| 16 | 12:10 | 12:10 | amended | Owner | Ta Prohm in the land off for now: `RUINS_SHOWN = false`; nothing built, the ground unchanged (checked on seed 482082288); deploy | `../architecture.md` |
| 17 | 12:10 | 12:10 | amended | Claude (Opus 5.5) | Client 504/504; committed on `main` and pushed | `../architecture.md` |
| 18 | 12:39 | 12:39 | amended | Owner | The eye shows on the title screen and not in the legacy dungeons: `useDragLook.js` shared by RoadView (off on the title) and DungeonView; checked in the browser pane; client 513/513; deploy | `../architecture.md` |
