# Codex critique 2: round 256's plan, draft 2, against the built code

- **Dispatched:** 2026-12-01T15:02:3x (third run of this critique; the two before it, rows 6 and 11 of the journal, were cancelled without output)
- **Returned:** 2026-12-01T15:19 (file time)
- **Model:** codex-companion 1.0.6, `task --effort high`, read-only; thread 01a23221-2818-7c11-a991-b0f8aba193e4
- **Prompt:** the codex-critique template, with "this checkout holds the plan's implementation as built; check the plan and that code"
- **Reviewed input:** `plan-v2.md`, sha256 5beb33c63735499354d4954be69d305c72334b84032ef621936dc5629c0f4764, in the worktree `claude/b2-finale` at 01b6b67, working tree: `docs/rounds/256/trail/journal.md` changed
- **Findings:** 13 (7 Errors, 6 Cuts)

## Raw output (verbatim)

```text
[codex] Starting Codex task thread.
[codex] Thread ready (01a23221-2818-7c11-a991-b0f8aba193e4).
[codex] Turn started (01a23221-300e-7860-864d-29bc3d3069bc).
[codex] Assistant message captured: I’ll read the plan and round context, then check each step and acceptance criterion against t...
[codex] Running command: /bin/zsh -lc 'cat STATUS.md; cat /Users/bary/.agents/skills/codex-critique/SKILL.md'
[codex] Command completed: /bin/zsh -lc 'cat STATUS.md; cat /Users/bary/.agents/skills/codex-critique/SKILL.md' (exit 0)
[codex] Running command: /bin/zsh -lc 'wc -l docs/rounds/256/{architecture.md,findings.md,trail/plan-v2.md}; cat docs/...
[codex] Command completed: /bin/zsh -lc 'wc -l docs/rounds/256/{architecture.md,findings.md,trail/plan-v2.md}; cat docs/... (exit 0)
[codex] Running command: /bin/zsh -lc "git status --short; rg -n 'finale|isLed|finished|stageRose|walk:' server/src/ro...
[codex] Command completed: /bin/zsh -lc "git status --short; rg -n 'finale|isLed|finished|stageRose|walk:' server/src/ro... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba client/src/scene/finalePath.js; nl -ba aesthetic/src/scene/voidRoad.js; ...
[codex] Command completed: /bin/zsh -lc "nl -ba client/src/scene/finalePath.js; nl -ba aesthetic/src/scene/voidRoad.js; ... (exit 0)
[codex] Assistant message captured: The implementation includes revisions appended to the plan, so I’m checking those as the inte...
[codex] Running command: /bin/zsh -lc "nl -ba client/src/scene/roadView.js | sed -n '45,69p;459,639p;646,714p;840,884p...
[codex] Command completed: /bin/zsh -lc "nl -ba client/src/scene/roadView.js | sed -n '45,69p;459,639p;646,714p;840,884p... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba server/src/road/service.js | sed -n '455,470p;690,790p'; nl -ba server/s...
[codex] Command completed: /bin/zsh -lc "nl -ba server/src/road/service.js | sed -n '455,470p;690,790p'; nl -ba server/s... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba client/src/scene/roadView.js | sed -n '145,195p;300,330p;695,712p'; nl -...
[codex] Command completed: /bin/zsh -lc "nl -ba client/src/scene/roadView.js | sed -n '145,195p;300,330p;695,712p'; nl -... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba client/src/stores/roadSlice.js | sed -n '285,330p;410,455p;557,583p'; nl...
[codex] Command completed: /bin/zsh -lc "nl -ba client/src/stores/roadSlice.js | sed -n '285,330p;410,455p;557,583p'; nl... (exit 0)
[codex] Running command: /bin/zsh -lc "node --input-type=module -e 'import {createTerrain} from \"./server/src/road/te...
[codex] Command completed: /bin/zsh -lc "node --input-type=module -e 'import {createTerrain} from \"./server/src/road/te... (exit 0)
[codex] Assistant message captured: I’ve confirmed two failures: a site that was previously lowered by spread gets a different st...
[codex] Running command: /bin/zsh -lc "nl -ba docs/rounds/256/trail/plan-v2.md | sed -n '65,120p;145,205p;217,229p'; n...
[codex] Command completed: /bin/zsh -lc "nl -ba docs/rounds/256/trail/plan-v2.md | sed -n '65,120p;145,205p;217,229p'; n... (exit 0)
[codex] Running command: /bin/zsh -lc "rg -n 'streamlined' client/src/components/{Settings,DungeonScreen,Road}.jsx ser...
[codex] Command completed: /bin/zsh -lc "rg -n 'streamlined' client/src/components/{Settings,DungeonScreen,Road}.jsx ser... (exit 0)
[codex] Running command: /bin/zsh -lc "cat server/test/runner.test.js; nl -ba server/src/road/encounters.js | sed -n '...
[codex] Command completed: /bin/zsh -lc "cat server/test/runner.test.js; nl -ba server/src/road/encounters.js | sed -n '... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba server/src/road/service.js | sed -n '179,211p;793,860p'; rg -n 'setStrea...
[codex] Command completed: /bin/zsh -lc "nl -ba server/src/road/service.js | sed -n '179,211p;793,860p'; rg -n 'setStrea... (exit 0)
[codex] Running command: /bin/zsh -lc "rg -n 'extra|pullPoints|depth|spread' client/src/scene/pullEvent.js; nl -ba cli...
[codex] Command completed: /bin/zsh -lc "rg -n 'extra|pullPoints|depth|spread' client/src/scene/pullEvent.js; nl -ba cli... (exit 0)
[codex] Running command: /bin/zsh -lc "node --input-type=module -e 'import {createFinalePath} from \"./client/src/scen...
[codex] Command completed: /bin/zsh -lc "node --input-type=module -e 'import {createFinalePath} from \"./client/src/scen... (exit 0)
[codex] Running command: /bin/zsh -lc "rg -n 'function pathPoints|pathPoints|const edge|function edge' server/src/road...
[codex] Command completed: /bin/zsh -lc "rg -n 'function pathPoints|pathPoints|const edge|function edge' server/src/road... (exit 0)
[codex] Running command: /bin/zsh -lc "cat client/src/pullEvent.js; nl -ba server/src/road/graph.js | sed -n '292,321p...
[codex] Command completed: /bin/zsh -lc "cat client/src/pullEvent.js; nl -ba server/src/road/graph.js | sed -n '292,321p... (exit 0)
[codex] Running command: /bin/zsh -lc "nl -ba client/src/components/Road.jsx | sed -n '254,295p'; nl -ba client/src/st...
[codex] Command completed: /bin/zsh -lc "nl -ba client/src/components/Road.jsx | sed -n '254,295p'; nl -ba client/src/st... (exit 0)
[codex] Running command: /bin/zsh -lc "node --input-type=module -e 'import {createRoadSlice} from \"./client/src/store...
[codex] Command completed: /bin/zsh -lc "node --input-type=module -e 'import {createRoadSlice} from \"./client/src/store... (exit 0)
[codex] Running command: /bin/zsh -lc "rg -n 'start.*stage|startStage|stage.*start|jumpProgress|starting.*level|startL...
[codex] Command completed: /bin/zsh -lc "rg -n 'start.*stage|startStage|stage.*start|jumpProgress|starting.*level|startL... (exit 0)
[codex] Running command: /bin/zsh -lc "rg -n 'cefr|starting|entryLevel' server/src/road/service.js client/src/slots.js...
[codex] Command completed: /bin/zsh -lc "rg -n 'cefr|starting|entryLevel' server/src/road/service.js client/src/slots.js... (exit 0)
[codex] Running command: /bin/zsh -lc "node --input-type=module -e 'import {loadGameContent} from \"./server/src/conte...
[codex] Command completed: /bin/zsh -lc "node --input-type=module -e 'import {loadGameContent} from \"./server/src/conte... (exit 0)
[codex] Running command: /bin/zsh -lc "node --input-type=module -e 'import {createTerrain} from \"./server/src/road/te...
[codex] Command completed: /bin/zsh -lc "node --input-type=module -e 'import {createTerrain} from \"./server/src/road/te... (exit 0)
[codex] Assistant message captured: The failure probes also found that a failed request for the final conversation reopens the re...
[codex] Running command: /bin/zsh -lc "nl -ba server/src/road/graph.js | sed -n '348,402p'; nl -ba server/src/road/ser...
[codex] Command completed: /bin/zsh -lc "nl -ba server/src/road/graph.js | sed -n '348,402p'; nl -ba server/src/road/ser... (exit 0)
[codex] Running command: /bin/zsh -lc "node --input-type=module -e 'import {createTerrain} from \"./server/src/road/te...
[codex] Command failed: /bin/zsh -lc "node --input-type=module -e 'import {createTerrain} from \"./server/src/road/te... (exit 1)
[codex] Running command: /bin/zsh -lc "node --input-type=module -e 'import {createTerrain} from \"./server/src/road/te...
[codex] Command completed: /bin/zsh -lc "node --input-type=module -e 'import {createTerrain} from \"./server/src/road/te... (exit 0)
[codex] Running command: /bin/zsh -lc "node --input-type=module -e 'import {createTerrain} from \"./server/src/road/te...
[codex] Command completed: /bin/zsh -lc "node --input-type=module -e 'import {createTerrain} from \"./server/src/road/te... (exit 0)
[codex] Assistant message captured: A further probe found a more serious sinking error: on seed 4242, stitching the dry neighbour...
[codex] Running command: /bin/zsh -lc "rg -n 'ROAD.walk|finaleWalk' server/src/road/service.js; nl -ba server/src/road...
[codex] Command completed: /bin/zsh -lc "rg -n 'ROAD.walk|finaleWalk' server/src/road/service.js; nl -ba server/src/road... (exit 0)
[codex] Assistant message captured: 1. **Error · Critical — Stitching a previously lowered neighbour can raise it.** **Evidence:*...
[codex] Turn completed.
1. **Error · Critical — Stitching a previously lowered neighbour can raise it.**  
   **Evidence:** Step 1’s amendment adds two displacement fields, but promotion to a stitched site uses only `spreadDepths`’ bookkeeping: `server/src/road/pulls.js:177`, `:192`, `:301`.  
   **Failure:** In an in-memory probe on seed `4242`, five 26 m pulls at `22,20` lower neighbouring `22,19` by **142.871 m**. Its original height is 169.083 m, so it remains dry and accessible. Stitching that neighbour next changes its displacement to **81.900 m**: the sinking raises it **60.971 m**. The old hollow’s contribution disappears from its new constraint.  
   **Smallest fix (0):** Reuse the previous resolved displacement at a newly stitched site, then add the pull depth; replace the bookkeeping-only target. Compare the existing depth test against the previous terrain, rather than only against the newly computed `point.depth`.

2. **Error · Critical — A failed final-conversation request reopens the completed surface conversation.**  
   **Evidence:** `roadFinaleStart` retains the surface encounter; request failure retains it too. `maybeOpen` accepts any encounter at the same node, without checking its part or step: `client/src/stores/roadSlice.js:120`, `:323`, `:538`.  
   **Failure:** After “Follow me”, let `startEncounter` reject with a timeout. At landing, the store enters `roadPhase: 'encounter'` with the **resolved surface encounter**, not the final conversation. I reproduced this directly against `createRoadSlice`. The UI then displays “Writing it down…” because the server still has the final part current (`client/src/components/Road.jsx:275`).  
   **Smallest fix (0):** Clear the previous encounter when starting the final part and narrow the opening condition to the current final encounter. Reuse the existing start-error/retry handling.

3. **Error · Critical — The completion trigger misses a supported way of finishing the curriculum.**  
   **Evidence:** Turning Streamlined off replaces an owed gate with ordinary pacing (`server/src/road/service.js:805`). `finished` ignores owed gates when Streamlined is off (`server/src/road/pacing.js:185`); the finale triggers only on a false-to-true transition inside `finishRoad` (`server/src/road/service.js:730`).  
   **Failure:** Finish the last streamlined unit, then turn Streamlined off before its final gate. The same progress changes from `finished: false, next: gate` to `finished: true, next: review`. Subsequent conversations start with completion already true, so no final pull or Return encounter occurs. The setting is exposed at `client/src/components/SettingsSheet.jsx:231`.  
   **Smallest fix (0):** Narrow the existing mode-switch operation so it cannot discard the owed final gate.

4. **Error · Critical — The follower rises during its landing, then teleports onto the road.**  
   **Evidence:** The landing displacement is `landFrom * (1 - (1 - (1 - landed) ** 3))`, followed by switching to the grounded standing figure: `client/src/scene/roadView.js:591`.  
   **Failure:** At landing progress 0, the flying figure is already at ground height. Halfway through, it is 21 m above the road; immediately before completion, almost 24 m above it. It then snaps to the standing figure. Every normal finale produces this reversal.  
   **Smallest fix (0):** Replace that expression with the existing cubic descent form, `landFrom * (1 - landed) ** 3`.

5. **Error · High — The centroid pipeline does not eliminate back-and-forth cusps.**  
   **Evidence:** Nearby centroids are discarded, but retraced runs remain; spatial averaging then preserves their reversal: `client/src/scene/finalePath.js:50`, `:123`. The smoothness test exercises only one wandering route (`client/src/scene/__tests__/finalePath.test.js:36`).  
   **Failure:** On seed `4242`, after clearing a route from `0,0` to `9,-6`, the frontier permits alternating unfinished destinations `-1,1` and `10,-6`. Ten such alternations produce a **π-radian turn between adjacent path segments**. This contradicts the promised smooth path and the claim that back-and-forth runs collapse. Smoothing the camera’s facing does not smooth its position through that cusp.  
   **Smallest fix (0):** Narrow the existing centroid reduction to collapse retraced runs before interpolation; do not rely on the moving average to remove reversals.

6. **Error · High — Owner decision: the join height contradicts the fixed 50 m requirement.**  
   **Evidence:** The owner’s decision and lift/join stages specify 50 m above the site’s ground. The implementation derives the joined height from the **unpulled** terrain instead: `client/src/scene/roadView.js:852`, `:865`; `client/src/scene/finalePath.js:128`.  
   **Failure:** On otherwise level ground lowered by one 26 m pull, the camera joins 76 m above the current ground. Earlier sinking or nearby high terrain increases that discrepancy. This is a different reference height, not an interpolation tolerance.  
   **Smallest fix (0):** Reuse `fin.ground + 50` for the lift/join destination, then reuse the existing flight blend to reach the clearance height. Keep the owner’s 50 m criterion.

7. **Error · High — Owner decision: the recorded checks do not satisfy acceptance criterion 4.**  
   **Evidence:** The plan requires passing server, aesthetic and client tests (`docs/rounds/256/trail/plan-v2.md:185`). The round’s result records **717 server tests passing and three failing** (`docs/rounds/256/findings.md:44`).  
   **Failure:** The recorded server-suite run fails the stated acceptance criterion. Calling the failures pre-existing does not turn that result into a pass. I did not rerun this suite because its tests create temporary files, contrary to this review’s read-only instruction.  
   **Smallest fix (0):** Reuse the existing full-test deployment job to establish a passing result for the reviewed revision. Retain the criterion; do not substitute the recorded baseline exception for it.

8. **Cut · Critical — Remove the lossy journey limits used by the finale.**  
   **Evidence:** Step 2.5 assumes the first retained walk ID is the journey’s beginning. Travel keeps only the last 20,000 IDs (`server/src/road/service.js:652`), and the amendment thins those again to 4,000 (`:464`).  
   **Removable complexity and failure:** After more than 20,000 moves, “This is where your journey began” identifies a later site. Independently, an 8,000-entry walk makes thinning select original indices 0 and 2 as its first pair. Those need not be adjacent, so `graph.pathPoints` returns null (`server/src/road/graph.js:304`) and the floating road silently uses a generic straight segment (`aesthetic/src/scene/voidRoad.js:50`). Reviews and leaving conversations unfinished permit arbitrarily many moves before the final gate.  
   **Smallest fix (−):** Reuse the existing walk array without rolling truncation or finale-specific thinning, removing the corresponding walk-length restriction in `server/src/learning-storage.js:142`. Let the existing centroid reducer perform the flight’s reduction.

9. **Cut · Critical — Remove spread constraints from the shared stitched-site budget.**  
   **Evidence:** Step 1 puts stitched constraints first and applies one 4,000-point limit to both fields: `server/src/road/pulls.js:188`.  
   **Removable complexity and failure:** With 4,000 retained stitched sites, **zero spread constraints survive**. The second field disappears entirely. Growing the stitched set towards that limit also evicts previously active spread constraints, allowing surrounding terrain to rise. Such counts fit the saved-data interface and can accumulate through reviews before progressing.  
   **Smallest fix (−):** Apply the existing stitched-site cap to the stitched field alone; remove the shared truncation that discards the spread field.

10. **Cut · Medium — Remove the separate, whole-route far-land instance.**  
    **Evidence:** Step 5 builds another far-land instance around the route, but caps its radius at 4,800 m: `client/src/scene/roadView.js:699`. An existing far-land instance and recentering logic already exist at `:675` and `:905`.  
    **Removable complexity and failure:** A journey spanning more than 9.6 km cannot fit inside the capped sheet. Near its ends, the flight shows only the locally streamed ground beyond that sheet’s boundary. Removing the radius cap alone makes construction scale with the area of the entire journey.  
    **Smallest fix (−):** Reuse the existing far-land instance and recentering behavior around the flight camera. Remove `fin.flightLand` and its separate construction/disposal path.

11. **Cut · High — Owner decision: remove the blocking end card.**  
    **Evidence:** Acceptance criterion 2 requires the sequence and return to the surface without a button. The implementation stops at `roadFinale: 'ended'`; only “Back to the road” calls the return action: `client/src/components/Road.jsx:228`, `client/src/stores/roadSlice.js:550`.  
    **Removable complexity:** The end card was explicitly decided without the owner. It adds another state, overlay and required interaction after the final encounter, and prevents the automatic return required by the criterion.  
    **Smallest fix (−):** Remove the blocking card and `ended` state. Reuse the fade-completion callback to return directly to the surface.

12. **Cut · Medium — Remove the flight’s maximum-duration clamp.**  
    **Evidence:** The plan describes length divided by speed, but `client/src/scene/finalePath.js:133` caps duration at 150 seconds and then recomputes speed to cover the full distance.  
    **Removable complexity and failure:** An 8.8 km path flies at **61.11 m/s**, despite the configured 22 m/s speed. Longer journeys accelerate without bound, undermining both “fly slowly” and the assumption that ordinary chunk streaming keeps up.  
    **Smallest fix (−):** Remove the upper-duration clamp. Reuse the configured speed and existing acceleration/deceleration ramps.

13. **Cut · Medium — Remove the premature `finaleWas` suppression.**  
    **Evidence:** `client/src/components/RoadView.jsx:104` records the finale prop even while the renderer is loading. When loading finishes, the same prop is treated as already handled. Landscape changes recreate the renderer (`:50`).  
    **Removable complexity:** A finale supplied during loading, or retained across renderer recreation, can lose its start command. The scene already rejects duplicate starts with `if (fin || cine) return` (`client/src/scene/roadView.js:847`), making the additional suppression redundant and fragile.  
    **Smallest fix (−):** Remove `finaleWas`; reuse the readiness-dependent effect pattern already used for descent and the scene’s existing duplicate-start guard.
```
