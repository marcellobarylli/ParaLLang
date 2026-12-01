# Codex critique 1: the public demo, the Word Pop fallback and the player count

- **Dispatched:** 2026-12-01T17:05:07Z
- **Returned:** 2026-12-01T17:15 approx. (the background job's completion; output read at 17:15:57)
- **Model:** codex-companion `task --effort high`, read-only; thread 01a23291-7a10-72a3-be2d-63acdd3ff12d
- **Prompt:** the codex-critique template, with the goal: let visitors without the friend code play a public demo (3 model conversations, then every encounter is Word Pop with 5 pops of the encounter's unit words, then the next site, story progression kept, no further model use), use that same air-hockey-only mode as the fallback for everyone when the Claude API credit runs out, keep the friend code unreadable, and count unique players by a salted hash of their IP.
- **Reviewed input:** `plan-v1.md`, sha256 d39f89f6715201af85e209d2965458efac17e663f0cccdfee8c2e476a805fa6a, HEAD 60f122d, working tree: `docs/rounds/257/` new at dispatch; client and server edits of this round were written during the review (Codex says so)
- **Findings:** 15 (12 Errors, 3 Cuts)

## Raw output (verbatim)

```text
Reviewed plan v1 against commit `60f122d`; the working tree changed during review.

1. **Error · critical — Claude exhaustion can remain invisible to the fallback.**

   **Evidence:** Plan lines 60 and 101–108 retain Claude→Gemini routing but detect exhaustion in `callProvider`. [`friend-router.js:19`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/llm/friend-router.js:19) catches Claude’s error and returns Gemini’s successful response.

   **Failure:** Claude returns “credit balance is too low”; Gemini succeeds. `callProvider` sees success, never latches, and subsequent encounters keep using models instead of Word Pop.

   **Smallest fix (0):** Reuse the proposed exhaustion classification inside the existing router, before its Gemini fallback. Propagate spent errors; retain Gemini fallback for transient failures.

2. **Error · critical — One friend’s bad Gemini key disables healthy service for other visitors.**

   **Evidence:** Plan lines 102–110 classify `model-key-invalid` and `model-quota` as shared guest-route failures while promising personal-key recovery remains unchanged. [`friend-router.js:47`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/llm/friend-router.js:47) selects a supplied personal key separately; [`gemini.js:59`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/llm/adapters/gemini.js:59) produces those categories.

   **Failure:** A friend submits an invalid personal key. The plan replaces `MODEL_KEY_INVALID` with `LLM_UNAVAILABLE` and latches every friend and demo visitor into Word Pop, although the server’s Claude account remains usable.

   **Smallest fix (0):** Narrow the shared guest latch to failures of server-funded credentials. Preserve personal-key `MODEL_*` handling before that classification, using the existing request’s `geminiKey`.

3. **Error · critical — The proposed central guard misses atmosphere calls.**

   **Evidence:** Plan lines 43–44 claim all gameplay model calls pass through `callProvider`; lines 75–76 rely on that claim. [`learning-service.js:1916`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/learning-service.js:1916) calls `this.provider.structuredChat` directly. [`app.js:115`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/app.js:115) exposes it through `/api/world/atmosphere`.

   **Failure:** With the supported `PARALLANG_ATMOSPHERE=on` setting, a demo visitor who has spent all three conversations requests an uncached atmosphere line. A model call still happens.

   **Smallest fix (0):** Reuse `getAtmosphere`’s existing no-atmosphere return for demo requests and latched routes. Correct the centralization claim.

4. **Error · critical — The word-selection rule uses the wrong vocabulary for eggs and cannot always start Word Pop.**

   **Evidence:** Plan lines 80–83 select curriculum vocabulary for road encounters. Eggs instead retain authored market definitions: [`eggs.js:200`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/road/eggs.js:200). The Last Wall’s targets are `acqua`, `amico`, and `addio`, which are absent from the curriculum lookup. Separately, [`old_bookshop_bookworm.yaml:21`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/content/languages/it/encounters/old_bookshop_bookworm.yaml:21) supplies only `casa` and `nessuno`. [`wordPop.js:128`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/client/src/wordPop.js:128) rejects a two-word deck.

   **Failure:** At The Last Wall, curriculum lookup loses the encounter’s words. A fresh learner can walk to the Old Bookshop without completing conversations; with the route exhausted, its two targets, absent curriculum unit and empty Spellbook cannot produce a playable encounter.

   **Smallest fix (−):** Reuse `LearningService.lookup` for objective IDs. For authored encounters, reuse their existing `narrationEntries` to fill the deck; these already contain the encounter’s vocabulary files. Remove the road-versus-market lookup split and unrelated Spellbook top-up.

5. **Error · critical — Choosing the demo after a rejected code can leave the visitor locked out.**

   **Evidence:** Plan lines 63–65 say the button stores `demo: true`, but send the demo header only when no token exists. The rejected token remains stored: [`AccessGate.jsx:38`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/client/src/components/AccessGate.jsx:38), [`settings.js:26`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/client/src/api/settings.js:26).

   **Failure:** Enter a wrong friend code, receive the gate again, then select Play the Demo. The nonempty invalid token suppresses the demo header; the server returns another 401.

   **Smallest fix (0):** Make selecting the demo replace the stored token with an empty value in the same settings write.

6. **Error · critical — Node and step do not identify a conversation.**

   **Evidence:** Plan line 67 exempts starts sharing a node and step. [`road/service.js:747`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/road/service.js:747) allows a curriculum jump that changes the activity while retaining both. The existing session identity includes seed, activity and unit: [`road/service.js:369`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/road/service.js:369).

   **Failure:** Open one demo conversation, then use the existing Developer jump to another unit and start again. Repeat without resolving. These are different model conversations at the same node and step, so the proposed key treats them as free restarts.

   **Smallest fix (0):** Reuse the complete existing `roadSession` identity for the grant key, as `_startRoad` already does when recognizing its own session.

7. **Error · critical — The 12-turn limit has no progression-preserving outcome.**

   **Evidence:** Plan lines 73–75 cap model turns; its pop conversion conditions cover conversation-budget exhaustion and provider failure only. Gates deliberately remain unresolved until every objective passes: [`learning-service.js:1554`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/learning-service.js:1554). Existing Developer controls can put a fresh demo at a gate before spending its three grants.

   **Failure:** Jump to a gate, open it as a granted conversation, and submit twelve incorrect answers. Further model turns are forbidden, but the encounter is unresolved and no Word Pop transition is specified. Restarting also resets `committedPlayerTurns` to zero under [`learning-service.js:1184`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/learning-service.js:1184), defeating the stated spending bound if the limit follows the session.

   **Smallest fix (+):** Reuse the proposed grant ledger for the turn allowance across restarts, and reuse the pop conversion when that allowance is exhausted.

8. **Error · critical — “Everyone” conflicts with leaving mobile unchanged.**

   **Evidence:** Plan lines 16 and 126 conflict. The mobile app renders dialogue and a text input, with no Word Pop path: [`mobile/App.js:75`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/mobile/App.js:75). Its error handling displays failures rather than restarting into another mode: [`mobile/src/stores/gameStore.js:453`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/mobile/src/stores/gameStore.js:453).

   **Failure:** An existing mobile player encounters exhausted credit. Mid-conversation they remain on the error; a subsequent pop-session start supplies an empty transcript and an encounter whose dialogue endpoint rejects every answer.

   **Smallest fix (+):** **Owner decision: fix adds a component.** The universal fallback and unchanged-mobile scope cannot both hold.

9. **Error · critical — The offline fallback still spends on a model narrator.**

   **Evidence:** Plan lines 58–59 prohibit `/api/narrate` only for demo access. For owners and friends, [`app.js:54`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/app.js:54) independently invokes the hosted narrator; [`narrator-voice.js:104`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/narrator-voice.js:104) makes a Gemini generation request.

   **Failure:** A friend finishes a pop encounter during an exhausted-route fallback and continues to a new narrated passage. With narration enabled and that passage uncached, Gemini is called. This is not the promised same no-model mode.

   **Smallest fix (+):** Reuse the planned `NARRATOR_UNAVAILABLE` response for latched owner/friend routes too; the existing client already falls back to device speech.

10. **Error · high — The anti-rollback guarantee does not survive the stated deployment.**

    **Evidence:** Plan lines 69–70 promise that restoring an older save cannot reset spending, but lines 121–125 make durable storage optional and acknowledge disk loss. [`road/service.js:785`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/road/service.js:785) accepts an older exported save when the server no longer holds that learner.

    **Failure:** Export before spending, consume three conversations, let the disk-only Render instance restart, then restore that export. Both server counters are gone and the restored counter is old; the same learner receives another allowance.

    **Smallest fix (+):** **Owner decision:** require the already proposed durable ledger for the hosted anti-rollback guarantee, and reuse its write path to persist spending before granting model access. Optional persistence cannot support the stated guarantee.

11. **Error · medium — The server test runner is misidentified.**

    **Evidence:** Plan line 138 specifies Vitest. [`server/package.json:9`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/package.json:9) runs `node --test test/*.test.js`; the server does not declare Vitest.

    **Failure:** Following the stated framework produces tests that the stated server command does not run as Vitest tests.

    **Smallest fix (0):** Specify and reuse the existing Node test runner and server test conventions.

12. **Error · medium — The browser recipe assumes configuration reaches a harness that bypasses production setup.**

    **Evidence:** Plan lines 147–149 rely on environment flags enabling the demo in `breath-play.mjs`. [`breath-play.mjs:12`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/client/scripts/breath-play.mjs:12) constructs a test runtime directly. [`server/test/helpers.js:174`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/test/helpers.js:174) constructs the service and token-protected app without forwarding demo configuration.

    **Failure:** Merely launching the named harness with those environment variables does not establish that Play the Demo is authorized or that its one-conversation limit is applied. The claimed browser check depends on unstated configuration wiring.

    **Smallest fix (+):** Pass the already proposed demo settings through the existing harness and runtime helper explicitly.

13. **Cut · critical — Remove the additional IP/day and global conversation budgets. Highest-value cut.**

    **Evidence:** Plan lines 71–72 add two allowance systems beyond the owner’s three-per-game decision. Two visitors behind one IP share three conversations; after 100 starts, unrelated new visitors receive none. Creating separate games is supported by [`app.js:97`](/Users/bary/LocalDocs/Code/ParaLLang/.claude/worktrees/public-demo/server/src/app.js:97).

    **Removable complexity:** Daily resets, cross-game IP accounting, a global cap, configuration and associated enforcement. These mechanisms also contradict the stated three-conversation allowance for each demo game.

    **Smallest fix (−):** **Owner decision:** retain three conversations per game and remove these additional shared budgets. Keep IP hashing for the requested unique-player count.

14. **Cut · medium — Remove behavioral analytics beyond the unique-player count.**

    **Evidence:** Plan lines 118–120 add access histories, conversation-type totals, furthest progress, first-day cohorts and completion buckets.

    **Removable complexity:** Completion hooks, progress aggregation and several report dimensions. None is needed to count distinct salted IP hashes or enforce the per-game demo allowance.

    **Smallest fix (−):** Keep the unique-hash count and the spending records required by the retained demo policy; remove the additional analytics fields and outputs.

15. **Cut · medium — Remove alternative salt-generation schemes.**

    **Evidence:** Plan lines 114–115 derive a salt from the owner token or generate one per process, although lines 17–18 and 130 already specify a dedicated environment salt.

    **Removable complexity:** Two fallback branches and their different identity behavior across token changes and restarts.

    **Smallest fix (−):** Use the already specified `PARALLANG_STATS_SALT` exclusively.
```
