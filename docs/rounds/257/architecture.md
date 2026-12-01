# Round 257 architecture

**Conversational round, run unattended.** Opened 2026-12-01 on the owner's request, made at 12:31 CET with the
start scheduled for 18:00 CET ([`trail/interview.md`](trail/interview.md)); events in
[`trail/journal.md`](trail/journal.md). One Codex critique ([`trail/critique-1.md`](trail/critique-1.md) of
[`trail/plan-v1.md`](trail/plan-v1.md)). **The owner was away: every disposition below was made by Claude and waits
for the owner's review.** Findings: [`findings.md`](findings.md). Branch `claude/public-demo`, from `main` at
`60f122d`.

- **Artifact:** `server/src/players.js` (new: the player ledger and the demo's spending), `server/src/learning-service.js`
  (`openSession`, `openPop`, `popWords`, `toPop`, `finishPop`, `resolveInto`, the spent latch in `callProvider`),
  `server/src/llm/provider-error.js` (`isSpent`), `server/src/llm/friend-router.js`, `server/src/app.js` (demo access,
  `/api/stats`, the player count, the narrator refused to the demo), `server/src/routes/encounter.js`
  (`POST /api/encounter/pop`), `server/server.js`; `client/src/components/AccessGate.jsx`,
  `client/src/api/settings.js` and `encounter.js` (the demo setting and header, `finishPop`),
  `client/src/components/WordPop.jsx` (`goal`, `note`), `client/src/components/DungeonScreen.jsx` (`PopNote`),
  `client/src/stores/gameStore.js` (`takeTurn`, `finishPop`); `client/scripts/breath-play.mjs` (a demo argument);
  `render.yaml`, `.env.example`, README ("The public demo…"). Tests: `server/test/demo.test.js` (new, 10),
  `client/src/components/__tests__/access-gate.test.jsx` (+2), `client/src/stores/__tests__/road-flow.test.js` (+1).

## Goal

The owner demos ParaLLang publicly. Visitors without the friend code play a demo: three conversations with the
model, then every encounter is Word Pop (round 228's air hockey) with words of the encounter's curriculum unit, five
pops, then the next site, the whole story kept, no more model use. The same Word Pop mode is the fallback when the
Claude API credit runs out. The friend code stays unreadable. Unique players are counted by a salted hash of their
address.

## Decisions (pre-run)

1. **The friend code.** Audited, nothing to change: the repository is public, but the code and the owner's token are
   only in Render's environment, compared by digest (`app.js` `requireToken`); no value in any tracked file or in the
   history of any branch; the Pages build bakes in only `VITE_API_BASE`. Reported, not done: making the repository
   private would take Pages down on a free GitHub plan (it holds no secret); rotate the code if it has spread.
2. **Demo access.** `PARALLANG_DEMO=on` (in `render.yaml`). A request with no code and `X-ParaLLang-Demo: 1` is
   served as `access: 'demo'`. The demo is refused the hosted narrator (`NARRATOR_UNAVAILABLE`, the device's voice
   reads) and `/api/stats`. Its model calls take the friends' route.
3. **The friend-code screen** says "Contact Marcello Barylli for the friend code." and has **Play the Demo**, which
   saves `{ token: '', demo: true }` and reloads; a friend code saved later replaces the demo.
4. **The demo's spending, on the server.** A conversation is spent when its greeting is written. Per game (learner)
   `DEMO_CONVERSATIONS` (3), per hashed address a day the same, `DEMO_DAILY_CAP` (100) a day in all. A conversation is
   known by everything it is made of (the road's session, hashed), so starting it over spends nothing. A demo
   conversation has `DEMO_TURNS` (12) answers, counted in the ledger by the conversation so starting over gives no
   more; past them it goes on as Word Pop. No "Keep chatting" in the demo. `callProvider` refuses a demo call outside
   a granted conversation; the atmosphere line is never written for the demo.
5. **Word Pop encounters.** `openSession` opens a pop session (no model) when the route is latched or the demo is
   spent, for the web client's road and dungeons only; a market or party start (the iPhone app) keeps the provider's
   error, and the demo's is refused (`DEMO_LIMIT`). Words, at most 8: the encounter's objectives' targets, then its
   curriculum unit's, then its own vocabulary files (`narrationEntries`), then the curriculum's first words if fewer
   than 3. `POST /api/encounter/pop` with 5 pops resolves it as a conversation with every objective met cleanly (a full
   score: a checkpoint or gate passes) through `resolveInto`, the resolution part of `commitTurn` shared by both, with
   a receipt. The page shows Word Pop with a goal of 5 and a status line that first says why.
6. **The spent fallback.** `isSpent`: a `ProviderError` of quota, authentication or the `model-*` categories; status
   401 or 402; 400, 403 or 429 naming credit, billing, quota or `RESOURCE_EXHAUSTED`. Such a failure of the server's
   own credentials latches its route (the owner's subscription, or the guests' API key) for 10 minutes and keeps the
   provider's error, marked `spent`. A friend's own Gemini key latches nobody. The friends' route does not fall back
   to Gemini on a spent Claude credit. Under the latch, road and dungeon starts are Word Pop; a turn under way that
   fails spent turns the conversation into Word Pop where it stands.
7. **Players.** `PlayerLedger`: `HMAC-SHA256(PARALLANG_STATS_SALT, address)`, 16 hex characters (a key made per run
   without the setting); the address is `CF-Connecting-IP` on Render, the socket's elsewhere; never stored. Per hash:
   first and last day, accesses, conversations finished (spoken, popped), furthest road step. `GET /api/stats` for the
   owner's token. Kept in `players.json` next to the saves, and on the GitHub saves' branch when those are set.

## Second opinion (pre-run)

Critiqued draft: `trail/plan-v1.md`, sha256 d39f89f6…; Codex, effort high; raw text in `trail/critique-1.md`.
Dispositions by Claude while the owner was away, **pending the owner's review**.

| # | Type | Finding | +/−/0 | My recommendation | Disposition | Where it landed |
|---|---|---|---|---|---|---|
| 1.1 | Error | A spent Claude credit is hidden by the Gemini fallback, so nothing latches | 0 | Accept | **Accepted** | Decision 6 (`friend-router.js`) |
| 1.2 | Error | A friend's own bad Gemini key would latch everyone | 0 | Accept, narrowed: only a failure of the server's own credentials latches | **Accepted** | Decision 6 |
| 1.3 | Error | The atmosphere line calls the model outside `callProvider` | 0 | Accept | **Accepted** | Decision 4 |
| 1.4 | Error | Eggs and market encounters have no curriculum words; a deck can be under 3 | − | Accept: one lookup, the encounter's vocabulary files, a fill to 3 | **Accepted** | Decision 5; test of every authored encounter |
| 1.5 | Error | Play the Demo after a refused code kept the bad token | 0 | Accept (built so) | **Accepted** | Decision 3 |
| 1.6 | Error | Node and step do not identify a conversation (a jump changes it) | 0 | Accept: the whole road session, hashed | **Accepted** | Decision 4 |
| 1.7 | Error | The turn limit had no Word Pop outcome and reset on starting over | + | Accept | **Accepted** | Decision 4 |
| 1.8 | Error | "Everyone" conflicts with the iPhone app, which has no Word Pop | + | Accept, narrowed: Word Pop for the web client's road and dungeons; the app keeps its errors | **Accepted (narrowed)** | Decision 5 |
| 1.9 | Error | The hosted narrator (Gemini) still speaks during the fallback | + | Reject: the fallback is for the Claude credit; the narrator is a separate Gemini account with its own errors, and the demo never uses it | **Rejected** | — |
| 1.10 | Error | Without durable storage a restored old save and a restart reset the demo's count | + | Owner decision: the guarantee holds only with the GitHub saves; said in the README | **Owner item** | Findings, owner items |
| 1.11 | Error | The server's tests are `node --test`, not Vitest | 0 | Accept | **Accepted** | Tests |
| 1.12 | Error | The scripted server does not take the demo settings | + | Accept: a second argument to `breath-play.mjs` | **Accepted** | Tests |
| 1.13 | Cut | Drop the per-address and daily budgets | − | Reject: without them a visitor gets three more conversations with every new game; they are what keeps the owner's spending to "the 3" | **Rejected** | Decision 4 |
| 1.14 | Cut | Drop the analytics beyond the unique count | − | Reject: "how far they got" was in the scope the owner saw; small and tested | **Rejected** | Decision 7 |
| 1.15 | Cut | Drop the salt fallbacks | − | Accept, narrowed: the key derived from the owner's token is gone; a key per run stays, since the demo's per-address count needs one | **Accepted (narrowed)** | Decision 7 |

Net change from plan v1: +2 rules (the turn count by conversation, Word Pop only on the web), −1 salt branch, words
from the encounter's own files.

## Tests (pre-run)

- `npm test -w server` (`node --test`): `test/demo.test.js` (demo conversations then Word Pop on the road with the
  unit's words and the road going on; starting over spends nothing; a second game from the same address; no chat;
  answers refused on Word Pop; the finish kept once; the narrator and the counts refused to the demo; no demo without
  the setting; counts by hash with no address in the file, read back; `isSpent`; the latch, mid-conversation and its
  end; every authored encounter's deck; the turn limit across a restart; the friends' route on a spent credit and a
  friend's own key).
- Client (`vitest`): the gate's line and Play the Demo, the demo header; a Word Pop encounter finished through the
  store and the road going on.
- Browser pane: `node client/scripts/breath-play.mjs 2 1` (one demo conversation), this worktree's client: the gate,
  Play the Demo, a spoken conversation, two Word Pop encounters, Continue.

## Amendments

- **2026-12-01 17:25:39 UTC, the owner.** The gate's line "That code did not work. Check it and enter it again." showed
  even when nothing had been entered: "just remove the whole line but keep the contact instruction". The line is gone
  in both its wordings (the first visit's "Enter the friend code you were given…" too); the contact line stays.

- **2026-12-01 18:05:42 UTC, the owner, after the deploy.** "is the hockey-only mode also a good fallback for all cases when
  LLM calls fail? So no API credits left, API cant reach models etc. We need this as a robust local-only fallback for
  all cases." It was not: only a spent credit fell back. Now **every failed model call** is marked `failed` in
  `callProvider`, and a road or dungeon start, or a turn under way there, goes on as Word Pop (a broken reply, an
  error of any kind). A player's call has a deadline (`MODEL_DEADLINE_MS`, 90 s), raced so that a provider that
  ignores its signal cannot hold the player. A model out of reach (`isDown`: unreachable, a 5xx or 408/429, a
  timeout, the CLI unable to run) is skipped for `DOWN_LATCH_MS` (2 minutes) on the web's road and dungeon starts
  only, so the iPhone app's market can still retry; a spent credit stays at 10 minutes everywhere. A broken reply skips
  nothing. Not covered: the game server itself unreachable (the road's state lives on it). Tests: two more in
  `demo.test.js`; two option-comparing tests allow the deadline's signal.

## Outcome (2026-12-01)

Built and tested; seen in the browser pane at desktop and phone width. Merged to `main` with round 256 and deployed
on the owner's word ("Merge and deploy"). See [findings](findings.md).
