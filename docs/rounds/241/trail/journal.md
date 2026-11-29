# Journal: round 241

Append only. Times are UTC.

| # | Occurred | Recorded | Event | Actor | What | Record |
|---|---|---|---|---|---|---|
| 1 | 2026-11-29 19:20 approx. | 20:05 | round-opened | Owner | The narration heard twice; Word Hockey's card to say it is played while the reply loads; deploy | `interview.md` |
| 2 | 2026-11-29 19:40 approx. | 20:05 | run | Claude | The page's side traced: the walk's passage is read once per site and text (`useReadPassage`), the server's passage is stored by id, and the speaker queues the next line behind it. A headless Chromium run with a fake speech engine and a hosted clip (a throwaway script, not kept) read each text once | `../findings.md` |
| 3 | 2026-11-29 19:50 approx. | 20:05 | run | Claude | Web search: Google's developer forum reports `gemini-3.8-flash-tts`, the narrator's model, re-reading its text; the workaround given there is a `maxOutputTokens` cap at about twice the expected length | `../findings.md` |
| 4 | 2026-11-29 19:52 approx. | 20:05 | decision | Claude | A length bound per text (characters / 7.5 + 3 s), the output cap at 32 audio tokens a second of it, one retake of a clip longer than the bound or cut at the cap, and a second such clip skipped (`details.skip`: the device reads that one, the hosted voice goes on) | `../architecture.md` |
| 5 | 2026-11-29 19:55 approx. | 20:05 | decision | Claude | The card's text: "Play this while the reply is loading." first, the owner's lines, then "Once the reply is ready, the next pop shows it." | `../architecture.md` |
| 6 | 2026-11-29 20:00 approx. | 20:05 | run | Claude | All suites pass (server 656, client 435, aesthetic 96, mobile 320); client build; `word-pop-check.mjs` encounter, road, curve, 0 problems | `../findings.md` |
| 7 | 2026-11-29 20:03 | 20:08 | deploy | Claude | Fast-forwarded `main` to `230afe4` on the owner's word ("Then deploy"); the Pages deploy (run 148) and CI (run 376) succeeded. Render not reachable from this session; its auto-deploy of the server from `main` (which carries the narrator fix) is not confirmed | `../findings.md` |
