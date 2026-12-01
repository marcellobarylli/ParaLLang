# Codex critique 1: the descent into the Hollow

- **Dispatched:** 2026-12-01T09:34:10Z
- **Returned:** 2026-12-01T09:49:36Z (output file's modification time)
- **Model:** codex-companion 1.0.6, `task --effort high`, read-only; thread 01a230f4-8cc2-7150-b402-18dc0f46d20c
- **Prompt:** the codex-critique template, with the plan path `docs/rounds/255/trail/plan-v1.md` and the goal stated in one sentence
- **Reviewed input:** `plan-v1.md`, sha256 71493673b703fc7f9983f7dc1b6c0b346dcc4d7e37838c709500c50367596c4d, HEAD 9718927, working tree: docs/rounds/255/ untracked
- **Findings:** 15 (8 Errors, 7 Cuts)

Note: the owner's answers of rows 4 and 5 of the journal came while Codex was reviewing; it did not see them.

## Raw output (verbatim)

```text
[codex] Starting Codex task thread.
[codex] Thread ready (01a230f4-8cc2-7150-b402-18dc0f46d20c).
[codex] Turn started (01a230f4-a308-7313-8940-fdaf74f96e3b).
[codex] Assistant message captured: I’ll read the plan and current round records, then check its behavior and acceptance criteria...
[codex] Running command: /bin/zsh -lc 'cat STATUS.md'
[codex] Command completed: /bin/zsh -lc 'cat STATUS.md' (exit 0)
[codex] Running command: /bin/zsh -lc 'cat docs/rounds/255/trail/plan-v1.md'
[codex] Command completed: /bin/zsh -lc 'cat docs/rounds/255/trail/plan-v1.md' (exit 0)
[codex] Running command: /bin/zsh -lc 'cat /Users/bary/.agents/skills/codex-critique/SKILL.md'
[codex] Command completed: /bin/zsh -lc 'cat /Users/bary/.agents/skills/codex-critique/SKILL.md' (exit 0)
[codex] Running command: /bin/zsh -lc 'ls docs/rounds/255; cat docs/rounds/255/architecture.md; cat docs/rounds/255/fi...
[codex] Command failed: /bin/zsh -lc 'ls docs/rounds/255; cat docs/rounds/255/architecture.md; cat docs/rounds/255/fi... (exit 1)
[codex] Running command: /bin/zsh -lc 'nl -ba docs/rounds/255/trail/plan-v1.md'
[codex] Command completed: /bin/zsh -lc 'nl -ba docs/rounds/255/trail/plan-v1.md' (exit 0)
[codex] Running command: /bin/zsh -lc "rg -n 'followerAfter|finishRoad|void|stitch' server/src/road client/src/stores/...
[codex] Command completed: /bin/zsh -lc "rg -n 'followerAfter|finishRoad|void|stitch' server/src/road client/src/stores/... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba client/src/stores/roadSlice.js | sed -n '1,450p'"
[codex] Command completed: /bin/zsh -lc "nl -ba client/src/stores/roadSlice.js | sed -n '1,450p'" (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba server/src/road/service.js | sed -n '1,230p;470,780p'"
[codex] Command completed: /bin/zsh -lc "nl -ba server/src/road/service.js | sed -n '1,230p;470,780p'" (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba server/src/road/pacing.js | sed -n '140,240p'; nl -ba server/src/road/en...
[codex] Command completed: /bin/zsh -lc "nl -ba server/src/road/pacing.js | sed -n '140,240p'; nl -ba server/src/road/en... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba server/src/road/service.js | sed -n '530,755p'"
[codex] Command completed: /bin/zsh -lc "nl -ba server/src/road/service.js | sed -n '530,755p'" (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba client/src/stores/roadSlice.js | sed -n '1,120p;220,415p'; nl -ba server...
[codex] Command completed: /bin/zsh -lc "nl -ba client/src/stores/roadSlice.js | sed -n '1,120p;220,415p'; nl -ba server... (exit 0)
[codex] Assistant message captured: The plan’s certainty fix covers creating the follower, but the client currently lets the play...
[codex] Running command: /bin/zsh -lc "rg -n 'roadPanel|roadPhase|roadAppear|map|Continue|Choose next|roadResult' clie...
[codex] Running command: /bin/zsh -lc "nl -ba prompts/system/void.txt; nl -ba content/world/void.yaml; nl -ba server/s...
[codex] Command completed: /bin/zsh -lc "rg -n 'roadPanel|roadPhase|roadAppear|map|Continue|Choose next|roadResult' clie... (exit 0)
[codex] Command completed: /bin/zsh -lc "nl -ba prompts/system/void.txt; nl -ba content/world/void.yaml; nl -ba server/s... (exit 0)
[codex] Running command: /bin/zsh -lc "rg -n 'createFollower|renderer|pipeline|update\\(|render\\(|dispose|fog|apparit...
[codex] Command completed: /bin/zsh -lc "rg -n 'createFollower|renderer|pipeline|update\\(|render\\(|dispose|fog|apparit... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba client/src/scene/roadView.js | sed -n '50,75p;138,174p;230,290p;330,363p...
[codex] Command completed: /bin/zsh -lc "nl -ba client/src/scene/roadView.js | sed -n '50,75p;138,174p;230,290p;330,363p... (exit 0)
[codex] Running command: /bin/zsh -lc "rg -n 'roadPanel|roadPhase|roadAppear|Choose next destination|Go to map' client...
[codex] Command completed: /bin/zsh -lc "rg -n 'roadPanel|roadPhase|roadAppear|Choose next destination|Go to map' client... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba server/src/learning-service.js | sed -n '68,87p;840,884p;1700,1755p'; nl...
[codex] Command completed: /bin/zsh -lc "nl -ba server/src/learning-service.js | sed -n '68,87p;840,884p;1700,1755p'; nl... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba client/src/components/Road.jsx | sed -n '105,142p;342,394p'; nl -ba clie...
[codex] Command completed: /bin/zsh -lc "nl -ba client/src/components/Road.jsx | sed -n '105,142p;342,394p'; nl -ba clie... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba client/src/components/Road.jsx | sed -n '105,142p;349,380p'; nl -ba serv...
[codex] Command completed: /bin/zsh -lc "nl -ba client/src/components/Road.jsx | sed -n '105,142p;349,380p'; nl -ba serv... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba aesthetic/src/scene/figures.js | sed -n '1,55p'; rg -n 'createFollower|c...
[codex] Command completed: /bin/zsh -lc "nl -ba aesthetic/src/scene/figures.js | sed -n '1,55p'; rg -n 'createFollower|c... (exit 0)
[codex] Running command: /bin/zsh -lc "rg -n 'export function createFollower|export function createHole' aesthetic/src...
[codex] Command completed: /bin/zsh -lc "rg -n 'export function createFollower|export function createHole' aesthetic/src... (exit 0)
[codex] Running command: /bin/zsh -lc "rg -n 'void|follower' server/test --glob '*.js' | head -85; rg -n 'record\\(|co...
[codex] Command completed: /bin/zsh -lc "rg -n 'void|follower' server/test --glob '*.js' | head -85; rg -n 'record\\(|co... (exit 0)
[codex] Assistant message captured: I found two contract issues: the acceptance criteria require one conversation per stitching, ...
[codex] Running command: /bin/zsh -lc "nl -ba aesthetic/src/ps1/shaders.js | sed -n '30,88p;175,214p'; nl -ba aestheti...
[codex] Command completed: /bin/zsh -lc "nl -ba aesthetic/src/ps1/shaders.js | sed -n '30,88p;175,214p'; nl -ba aestheti... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba server/src/road/service.js | sed -n '292,342p'; nl -ba server/src/road/p...
[codex] Command failed: /bin/zsh -lc "nl -ba server/src/road/service.js | sed -n '292,342p'; nl -ba server/src/road/p... (exit 2)
[codex] Running command: /bin/zsh -lc "node --input-type=module -e 'import {loadGameContent} from \"./server/src/conte...
[codex] Command completed: /bin/zsh -lc "node --input-type=module -e 'import {loadGameContent} from \"./server/src/conte... (exit 0)
[codex] Running command: /bin/zsh -lc "node --input-type=module -e 'import {loadGameContent} from \"./server/src/conte...
[codex] Command completed: /bin/zsh -lc "node --input-type=module -e 'import {loadGameContent} from \"./server/src/conte... (exit 0)
[codex] Running command: /bin/zsh -lc "rg -n 'resolvedMessage|revelation' client/src/components/DungeonScreen.jsx serv...
[codex] Command failed: /bin/zsh -lc "rg -n 'resolvedMessage|revelation' client/src/components/DungeonScreen.jsx serv... (exit 1)
[codex] Assistant message captured: The existing developer jump can make A2→B1 the first recorded pull, which selects Hub rather ...
[codex] Running command: /bin/zsh -lc "rg -n 'unpull|devJump|last conversation|Forget.*pull' client/src/components/Set...
[codex] Command failed: /bin/zsh -lc "rg -n 'unpull|devJump|last conversation|Forget.*pull' client/src/components/Set... (exit 1)
[codex] Running command: /bin/zsh -lc "rg -n 'RoadResolved|resolvedMessage' client/src/components/Road.jsx; nl -ba cli...
[codex] Command completed: /bin/zsh -lc "rg -n 'RoadResolved|resolvedMessage' client/src/components/Road.jsx; nl -ba cli... (exit 0)
[codex] Running command: /bin/zsh -lc "rg -n 'restartRoadConversation|restartEncounter|onRestart|Restart' client/src/c...
[codex] Command completed: /bin/zsh -lc "rg -n 'restartRoadConversation|restartEncounter|onRestart|Restart' client/src/c... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba client/src/components/DungeonScreen.jsx | sed -n '543,565p'; nl -ba clie...
[codex] Command completed: /bin/zsh -lc "nl -ba client/src/components/DungeonScreen.jsx | sed -n '543,565p'; nl -ba clie... (exit 0)
[codex] Assistant message captured: 1. **Error · Critical — The player can bypass the descent before the proposed lock starts.** ...
[codex] Turn completion inferred after the main thread finished and subagent work drained.
1. **Error · Critical — The player can bypass the descent before the proposed lock starts.**

   **Evidence:** [Plan:87](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:87) closes the map while the *Hollow* part is current. The existing map explicitly permits leaving an ongoing conversation ([Road.jsx:422](/Users/bary/LocalDocs/Code/ParaLLang/client/src/components/Road.jsx:422)); the server accepts `leave: true` and replaces the current activity ([service.js:544](/Users/bary/LocalDocs/Code/ParaLLang/server/src/road/service.js:544), [service.js:566](/Users/bary/LocalDocs/Code/ParaLLang/server/src/road/service.js:566)). An existing test verifies that followers can be abandoned this way ([void.test.js:108](/Users/bary/LocalDocs/Code/ParaLLang/server/test/void.test.js:108)).

   **Failure:** After the A2→B1 stitching, open the map during the surface conversation and walk elsewhere. The surface conversation never finishes, so the proposed follow-on Hollow encounter is never created.

   **Smallest fix (0):** Apply the proposed movement restriction from the beginning of the A2→B1 **surface** encounter through the return, using the existing activity discriminator. Enforce it in the existing move method as well as the UI.

2. **Error · Critical — The descent trigger and its story use different identities.**

   **Evidence:** [Plan:75](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:75) keys the descent by transition, but [plan:160](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:160) splits **meeting 4**. Characters and meeting content are selected solely by pull number ([characters.js:164](/Users/bary/LocalDocs/Code/ParaLLang/server/src/road/characters.js:164)). The existing developer UI offers the last A2 gate conversation ([SettingsSheet.jsx:78](/Users/bary/LocalDocs/Code/ParaLLang/client/src/components/SettingsSheet.jsx:78)); resetting the landscape also preserves curriculum progress while discarding its pulls ([service.js:676](/Users/bary/LocalDocs/Code/ParaLLang/server/src/road/service.js:676)).

   **Failure:** On a fresh road, jump to the last A2 gate conversation and finish it. This produces A2.2→B1.1 as **pull 1**, selecting Hub, whose meeting has no proposed descent part. The level-based trigger fires without the associated surface/Hollow story. Conversely, pull 4 need not be A2→B1 after resets or jumps.

   **Smallest fix (0):** Select the planned two-part meeting with the same transition predicate that selects the descent. Keep pull numbering for stitching history, not for identifying this story.

3. **Error · Critical — The proposed content shape is rejected by the loader.**

   **Evidence:** [Plan:77](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:77) gives the meeting a `descent` part. The meeting schema enumerates its permitted fields and ends in `.strict()`; it has no such part ([content-loader.js:179](/Users/bary/LocalDocs/Code/ParaLLang/server/src/content-loader.js:179)). That schema parses `void.yaml` during content loading ([content-loader.js:370](/Users/bary/LocalDocs/Code/ParaLLang/server/src/content-loader.js:370)).

   **Failure:** Add the proposed nested part to `void.yaml` and start the server. Content loading fails on the unknown key before either encounter can run.

   **Smallest fix (+):** Include validation of the already-proposed optional part in the existing meeting schema. No separate schema file or content loader is needed.

4. **Error · High — Acceptance criterion 1 contradicts the required second encounter.**

   **Evidence:** [Plan:35](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:35) requires exactly one follower **conversation** after each stitching, including A2→B1. [Plan:77](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:77) explicitly creates two conversations for that stitching.

   **Failure:** A successful whole-curriculum playthrough produces six follower conversations after five stitchings. Implementing the required Hollow encounter necessarily fails the stated count.

   **Smallest fix (0): Owner decision.** Clarify whether the count means one follower appearance/meeting per stitching, with two conversations at A2→B1. Retain both required encounters.

5. **Error · High — The proposed reload discriminator does not reach the client.**

   **Evidence:** [Plan:91](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:91) relies on the saved Hollow activity to choose the crack shot. `roadView()` projects activities into an offer that omits `pull`, `part` and `descent` ([service.js:403](/Users/bary/LocalDocs/Code/ParaLLang/server/src/road/service.js:403)). Encounter serialization likewise exposes `definition.road`, which omits those fields ([learning-service.js:866](/Users/bary/LocalDocs/Code/ParaLLang/server/src/learning-service.js:866), [encounters.js:261](/Users/bary/LocalDocs/Code/ParaLLang/server/src/road/encounters.js:261)). The current client treats every current `void` activity as a surface apparition ([roadSlice.js:55](/Users/bary/LocalDocs/Code/ParaLLang/client/src/stores/roadSlice.js:55)).

   **Failure:** Reload while `{ kind: 'void', part: 'hollow' }` is current. The road response identifies only an ordinary void encounter; the client cannot select the promised underground recovery instead of the surface apparition.

   **Smallest fix (+):** Carry the existing proposed discriminators through the existing road and encounter projections, and use them before the ordinary apparition path. Derive descent eligibility from the saved pull transition so an already-waiting surface follower does not require a save migration.

6. **Error · High — The planned performance measurement cannot verify “unchanged elsewhere.”**

   **Evidence:** [Plan:39](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:39) requires unchanged road frame rate outside the sequence. [Plan:165](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:165) specifies frame time on an iPhone **once deployed**, without a baseline or matched outside-sequence comparison.

   **Failure:** A post-deployment measurement returns, for example, 25 ms per frame. That result cannot distinguish unchanged performance from a regression from 16 ms. The acceptance criterion remains unverified even if every listed check passes.

   **Smallest fix (0):** Replace the standalone measurement with a matched before/after measurement of the same ordinary road view on the same phone, including after returning from the Hollow.

7. **Error · Medium — The second encounter still receives a surface setting.**

   **Evidence:** [Plan:79](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:79) makes the second activity another `void` conversation. Its template unconditionally says the follower has just risen where the player stands and directs narration toward the hole and sunken ground ([void.txt:3](/Users/bary/LocalDocs/Code/ParaLLang/prompts/system/void.txt:3), [void.txt:14](/Users/bary/LocalDocs/Code/ParaLLang/prompts/system/void.txt:14)). The encounter builder also assigns the surface place to its scene ([encounters.js:229](/Users/bary/LocalDocs/Code/ParaLLang/server/src/road/encounters.js:229), [encounters.js:256](/Users/bary/LocalDocs/Code/ParaLLang/server/src/road/encounters.js:256)). The proposed template change mentions only closing lines.

   **Failure:** Starting the Hollow part supplies contradictory scene instructions: the picture is inside the tree, while the narrator is told it is the surface encounter. Correct underground narration depends on the model disregarding that context.

   **Smallest fix (0):** Narrow the existing surface-specific template text to the surface part and reuse the existing scene fields for the Hollow setting.

8. **Error · Medium — Prefetch timing is treated as a readiness guarantee.**

   **Evidence:** [Plan:117](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:117) assumes background fetching during the surface conversation makes the module available by beat 4. Beats 4–6 then have timed progression ([plan:104](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:104)). A cold reload into the Hollow also has no preceding surface conversation.

   **Failure:** A slow chunk request, or cold reload, reaches the reveal before import and construction have completed. The sequence depends on download/build time fitting the animation schedule.

   **Smallest fix (0):** Make the existing black shaft/reload fade wait for import and construction readiness before revealing the scene. The timings can remain minimum presentation durations.

9. **Cut · High — Replace model-dependent mandatory endings and their live-only check with authored endings.**

   **Evidence:** [Plan:84](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:84) relies on prompting for fixed last lines. Existing shared rules instead demand a goodbye, “No question and no new subject” ([conversation_shared.txt:7](/Users/bary/LocalDocs/Code/ParaLLang/prompts/system/conversation_shared.txt:7)), and the response schema accepts any nonempty dialogue string ([schemas.js:16](/Users/bary/LocalDocs/Code/ParaLLang/server/src/llm/schemas.js:16)). The specified `void-talk.js --pull 4` command supplies no replies: the script starts one encounter, iterates only over supplied replies, and never starts the second part ([void-talk.js:53](/Users/bary/LocalDocs/Code/ParaLLang/server/scripts/void-talk.js:53), [void-talk.js:61](/Users/bary/LocalDocs/Code/ParaLLang/server/scripts/void-talk.js:61)). It therefore checks neither ending.

   **Removable complexity:** Model-generated translations of mandatory terminal lines, competing prompt rules, and a live-model run presented as proof of guaranteed wording.

   **Smallest fix (−):** Put the two required quotations in the parts’ existing `farewell`/`resolved_message` content, which the road’s result panel already displays ([Road.jsx:223](/Users/bary/LocalDocs/Code/ParaLLang/client/src/components/Road.jsx:223)). Verify that authored text at completion using the planned encounter tests.

10. **Cut · Medium — Remove the additional inspection tools.**

    **Evidence:** The plan adds a standalone developer view, two new jump destinations, and `hollow-check.mjs` ([plan:161](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:161), [plan:164](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:164), [plan:165](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:165)). The existing developer jump already reaches the last A2 gate conversation. `pull-check.mjs` already exercises a stitching, follower apparition and screenshots ([pull-check.mjs:1](/Users/bary/LocalDocs/Code/ParaLLang/client/scripts/pull-check.mjs:1)).

    **Removable complexity:** Three additional ways to enter or inspect the same short sequence, with their own setup and maintenance.

    **Smallest fix (−):** Reuse the existing gate jump and extend `pull-check.mjs` through the two encounters and return. Use the planned Hollow reload behavior for inspecting the crack shot. Retain the requested pictures and behavioral checks.

11. **Cut · Medium — Remove the separate `hollowView.js` host.**

    **Evidence:** [Plan:114](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:114) introduces another host while requiring one renderer and one pipeline. The existing road host already owns both ([roadView.js:56](/Users/bary/LocalDocs/Code/ParaLLang/client/src/scene/roadView.js:56), [roadView.js:69](/Users/bary/LocalDocs/Code/ParaLLang/client/src/scene/roadView.js:69)) and performs the frame update and draw ([roadView.js:241](/Users/bary/LocalDocs/Code/ParaLLang/client/src/scene/roadView.js:241)).

    **Removable complexity:** A second host abstraction and the renderer/camera/lifecycle interface needed to connect it to the first.

    **Smallest fix (−):** Keep the lazy scene module, but switch scenes and pause/resume surface updates inside the existing road host.

12. **Cut · Medium — Use the existing geometry merge path instead of instancing trunks.**

    **Evidence:** [Plan:126](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:126) specifies an `InstancedMesh`. The existing PS1 vertex shader transforms vertices with `modelMatrix` and never applies `instanceMatrix` ([shaders.js:35](/Users/bary/LocalDocs/Code/ParaLLang/aesthetic/src/ps1/shaders.js:35)). Reusing that material for instances would put their geometry at the same transform. The existing `MeshBuilder` already applies individual transforms and merges geometry into one mesh per material ([geometry.js:123](/Users/bary/LocalDocs/Code/ParaLLang/aesthetic/src/scene/geometry.js:123), [geometry.js:144](/Users/bary/LocalDocs/Code/ParaLLang/aesthetic/src/scene/geometry.js:144)).

    **Removable complexity:** A separate instancing/material path for static, low-poly trunks.

    **Smallest fix (−):** Merge the transformed trunks using the existing builder, as the plan already proposes for roots. This retains one trunk draw call.

13. **Cut · Medium — Remove the optional cached vista.**

    **Evidence:** [Plan:129](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:129) justifies a render-target cache because the camera is still. Beat 8 explicitly requires gentle sway ([plan:108](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:108)); that sway changes the camera’s view each frame ([roadDirector.js:351](/Users/bary/LocalDocs/Code/ParaLLang/client/src/scene/roadDirector.js:351)).

    **Removable complexity:** Another render target, compositing path and invalidation policy. A fixed cached image would not follow the specified camera motion without further work.

    **Smallest fix (−):** Delete this optional branch. Keep the bounded geometry and single rendering path already proposed.

14. **Cut · Medium — Remove the far silhouette cylinder.**

    **Evidence:** [Plan:147](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:147) builds actual graph trees until fog is full at approximately 3 km, then adds a painted tree band beyond them.

    **Removable complexity:** A backdrop mesh and painted silhouette asset duplicate the distant-tree effect. Under the stated full fog they disappear; exempting them from fog introduces visible trees unrelated to the player’s graph.

    **Smallest fix (−):** Let the actual graph trees disappear into the fog and use the fog colour beyond them.

15. **Cut · Medium — Remove floor-root geometry from this visit.**

    **Evidence:** The fixed owner request specifies inverted roots along the **ceiling** ([plan:26](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:26)). [Plan:137](/Users/bary/LocalDocs/Code/ParaLLang/docs/rounds/255/trail/plan-v1.md:137) additionally generates a fainter floor copy.

    **Removable complexity:** A second set of root geometry and its placement/appearance work. Ceiling roots already express the requested graph edges.

    **Smallest fix (−):** Render the ceiling roots only for this sequence.
```
