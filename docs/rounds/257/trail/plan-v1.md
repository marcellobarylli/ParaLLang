# Round 257 plan v1: the public demo, an air-hockey fallback and a count of players

## Goal

The owner demos ParaLLang publicly on their website. Visitors without the friend code must be able to play: three
conversations with the model, then every further encounter is Word Pop (the air-hockey minigame of round 228) with
words from that encounter's lesson, five pops, then on to the next site. The whole road (curriculum, stages, pulls,
gates, eggs) stays playable with no further model calls. The same air-hockey mode is the fallback for everyone when
the Claude API credit (or any model's quota) runs out. The server counts unique players by a hashed IP address.

## Decided with the owner

- "Play the Demo" sits next to the friend-code prompt, which also says "contact Marcello Barylli for the friend code".
- A demo game gets 3 conversations with the model; after that every encounter is the air-hockey game with words from
  the encounter's curriculum unit, 5 word pops, then the next site; all story progression is kept.
- The same air-hockey-only mode is the fallback for every player when the Claude API credit runs out.
- Unique players are counted by IP; the owner is in the EU, so raw IPs are not stored (a salted hash, the salt in the
  server's environment). The privacy-notice question goes to the owner.
- The friend code must not be readable (repository, build, network); repository visibility and anything needing the
  owner's accounts are reported, not done.

## What is there now (found this session)

- **Repository:** `marcellobarylli/ParaLLang` is **public**; the web client is on GitHub Pages
  (`marcellobarylli.github.io/ParaLLang`), built by `.github/workflows/deploy.yml` with only `VITE_API_BASE`
  (the Render URL) baked in. The server is on Render's free plan (`render.yaml`, `autoDeploy: true`), behind
  Cloudflare (`server: cloudflare`, `cf-ray`), saves on the **disk only** (`/api/health` says `"saves":{"kind":"disk"}`),
  so every spin-down or deploy loses the disk.
- **The friend code** (`PARALLANG_FRIEND_CODE`) and the owner's token (`PARALLANG_TOKEN`) are set only in Render's
  environment (`sync: false`). The server compares a sent `X-ParaLLang-Token` against sha256 digests with
  `timingSafeEqual` (`server/src/app.js` `requireToken`). Searched: every tracked file, the whole git history of all
  branches (`git log --all -p -G 'PARALLANG_(FRIEND_CODE|TOKEN)\s*[=:]…'`), the docs, the Pages build inputs, the
  mobile config: only test values (`road-friends`, `ab$cd`, …) and empty placeholders. No `.env` was ever committed.
  The client stores the code the player typed in localStorage and sends it as a header; it is never built in.
  **Conclusion: the code is not readable from the repository, the built client or the network** (other than by the
  person who typed it, in their own browser). Nothing to fix in code.
- **Owner-only items to report, not do:** (a) making the repository private would take the Pages site down on a free
  GitHub plan (Pages from a private repository needs GitHub Pro); the repository holds no secrets, so it can stay
  public; (b) the code has been given to friends: rotate it in Render if it has spread further than intended;
  (c) the Render URL is public in the README and the build, as it must be.
- **Model routes** (`server/src/llm/friend-router.js`): the owner's turns run on `LLM_PROVIDER` (claude-cli on the
  owner's subscription); a friend's on Claude through `CLAUDE_API_KEY` (the owner's monthly API credit), Gemini
  (`GEMINI_API_KEY`) when a Claude call fails, or the friend's own Gemini key. Model calls are all in
  `LearningService.callProvider` (greeting, grading, narration, light turn, chat turn, atmosphere, prefetch). The
  hosted narrator voice (`/api/narrate`) is Gemini text-to-speech.
- **Road encounters:** `_startRoad` (`server/src/road/service.js`) → `openSession` (`learning-service.js`), which
  writes the greeting with the model; a resolving turn's `commitTurn` calls `finishRoad`, which records the score in
  the curriculum, steps the road, clears the site and may pull the land or start the descent. Every start (road,
  dungeon site, market, party member) goes through `openSession`.
- **Word Pop** (`client/src/wordPop.js`, `components/WordPop.jsx`): played while a reply is on its way, with the
  Spellbook's words (`{ id, target, meaning, meanings }`, at least three), ending at the next pop once the reply has
  come.

## Decisions

1. **Demo access.** A new server setting `PARALLANG_DEMO=on`. A request with no valid token but the header
   `X-ParaLLang-Demo: 1` is served with `access: 'demo'` in the request context; without the setting it is a 401 as
   now. Demo requests are refused at `/api/narrate` (answered `NARRATOR_UNAVAILABLE`, so the page reads with the
   device's voice; no Gemini text-to-speech is spent) and at the owner's `/api/stats`. A demo player's model calls go
   the friends' route (Claude on `CLAUDE_API_KEY`, then Gemini); the `FriendRouter` is built when either the friend
   code or the demo is on.
2. **The friend-code screen** (`client/src/components/AccessGate.jsx`): adds the line "Contact Marcello Barylli for
   the friend code." and a second button, **Play the Demo**, which stores `demo: true` in the page's settings and
   reloads. With `demo` set and no token, every request carries `X-ParaLLang-Demo: 1`. A friend code entered later
   (the gate again, or Settings) replaces the demo. A refused code shows the gate with both options again.
3. **The demo's budget, enforced on the server.** A demo *conversation with the model* is one session whose greeting
   the model wrote. Spent when the session opens; a restart of the same road conversation (same node and step) does
   not spend again. Limits, all settings with these defaults:
   - `DEMO_CONVERSATIONS=3` per game (learner id), kept both in the save (`envelope.demo.spent`, the keys) and in the
     server's ledger (decision 7); the larger count wins, so restoring an older copy of the save does not reset it;
   - the same 3 per hashed IP per UTC day (a second game started the same day goes straight to Word Pop);
   - `DEMO_DAILY_CAP=100` demo conversations a day across all visitors.
   Within a granted conversation a demo player has at most `DEMO_TURNS=12` model turns (a player failing forever
   cannot spend without end), and "Keep chatting" after the end is refused for demo players. A demo request that would
   call the model outside a granted conversation (a prefetch, the atmosphere line) is refused at `callProvider` as a
   second guard.
4. **Word Pop encounters (the no-model path).** `openSession` decides before writing the greeting:
   `pop = 'demo'` when the demo budget is spent, `pop = 'offline'` when the model route is latched down (decision 5).
   A pop session is `{ …, state: 'ongoing', pop: { reason, goal: 5, words }, transcript: [] }`, no model call.
   - **Words:** the encounter's own objectives' `target_vocabulary_ids` (the curriculum's entries for a road
     conversation, the market's for the others), then the other lessons of the same curriculum unit, then the
     player's Spellbook, until there are 8 (at least 3, or Word Pop cannot play); each `{ id, target, meaning,
     meanings }` as Word Pop takes them.
   - **Finish:** `POST /api/encounter/pop { encounterId, version, attemptId, popped }` with `popped >= goal` resolves
     the session: every objective counted as met with no hint and no correction (a full score, so a checkpoint or
     gate passes and the story moves on), the words discovered in the Spellbook (source `pop`), experience as for a
     conversation, the receipt kept under `attemptId` (a replay records nothing twice). The resolution part of
     `commitTurn` (party member's count, market completion, revelation, `finishRoad`, `clearSite`, strain, experience)
     is moved into one helper both call, so the road and the dungeons advance exactly as after a spoken
     conversation. The answer has the same shape as a resolving turn (`encounter`, `spellbook`, `xpGained`,
     `progression`, `roadResult`), so the client's `roadFinished` and the backup copy work unchanged.
   - Dialogue, help and chat on a pop session answer 409 `POP_ENCOUNTER`.
   - **Client:** `EncounterSheet` shows a pop session as a short note and Word Pop over the sheet with the session's
     words; `WordPop` gets a `goal` (it ends itself after that many pops) and its status line says "Pop 5 words to
     move on (2/5)". On its end the store posts the finish; the road's Continue, the descent and everything after
     are as after a spoken conversation. Notes: demo — "The demo's spoken conversations are used up. {name} plays
     Word Hockey with you instead: pop five words of this lesson to move on."; offline — "The characters have lost
     their voices for a while. Pop five words of this lesson with {name} to move on." Start over and Leave stay.
   - The header of a demo conversation shows how many spoken conversations are left (`encounter.demo: { left,
     limit }`).
5. **The fallback when the model is spent.** `callProvider` reads a failure as *spent* when it is a `ProviderError`
   of category `quota`, `authentication`, `model-setup`, `model-key-invalid` or `model-quota`, or a raw error with
   status 401 or 402, or status 400/403/429 whose message says credit, billing, balance, quota or
   `RESOURCE_EXHAUSTED`. A spent failure latches that route down for 10 minutes (`owner` route or the `guest` route
   of friends and demo, one latch shared by all languages' services) and answers 503 `LLM_UNAVAILABLE` with a gentle
   message. While a route is latched, `openSession` opens a pop session at once (`pop = 'offline'`); a greeting that
   fails as spent does the same. After 10 minutes the next start tries the model again. Mid-conversation, the client
   answers `LLM_UNAVAILABLE` by starting the same conversation over (`restart`), which comes back as Word Pop.
   Transient failures (overload, timeout, a bad reply) are unchanged: the player retries. A friend with their own
   Gemini key still gets the key steps for `MODEL_*` codes as now; a demo player never sees them.
6. **The road on rails needs nothing new:** after a pop finish `roadResult` is there and Continue walks to the rails'
   site, as after any conversation.
7. **Unique players.** A `PlayerLedger` (`server/src/players.js`) keyed by
   `HMAC-SHA256(PARALLANG_STATS_SALT, ip)` cut to 16 hex characters; without that setting the key is derived from
   `PARALLANG_TOKEN`, and without either it is random per process (counts then do not join across restarts). The IP is
   `CF-Connecting-IP` when the server runs on Render (`RENDER` is set) or `PARALLANG_TRUST_PROXY=cloudflare`, else the
   socket's address. **No raw IP is stored or logged.** Per hash: first and last day seen, the accesses used
   (owner, friend, demo), conversations finished (spoken, pop), the furthest road step. Recorded on game requests.
   `GET /api/stats` (owner's token only) answers the unique players in all, by access, by first day, by
   conversations finished (0, 1–2, 3–5, 6+), and today's demo spending. Kept in a JSON file next to the saves,
   written at most every 10 seconds and at shutdown, and, when the GitHub saves are configured
   (`PARALLANG_GITHUB_TOKEN`, `PARALLANG_GITHUB_REPO`), mirrored to `stats/players.json` on the saves branch and read
   back at start. The demo ledger of decision 3 is the same file. README: how to read it
   (`curl -H "X-ParaLLang-Token: …" …/api/stats`), and that without the GitHub saves the count restarts whenever Render
   spins the free server down.
8. **Not changed:** the owner's and friends' play, the mobile app, the grading, Word Pop's own physics.

## Owner items (reported, not done)

- Turn the demo on: `PARALLANG_DEMO=on` in Render, and set `PARALLANG_STATS_SALT` (any long random string).
- For a count that survives restarts: configure the GitHub saves with a **private** repository.
- Privacy: hashed IPs of EU visitors are still personal data under the GDPR; whether the website needs a line in a
  privacy notice is the owner's decision.
- Repository visibility and rotating the friend code (above). Deploying (merge to `main` → Render and Pages).

## Tests

- Server (`npm test -w server`, vitest): demo access with and without `PARALLANG_DEMO`; `/api/narrate` and
  `/api/stats` refused to demo; three demo conversations spoken, the fourth a pop session; a restart not spending;
  the per-IP and daily caps; a restored older save not resetting the count; the pop words from the unit; the pop
  finish advancing the road (step, cleared, progress, `roadResult`) as a resolving turn does, and its replay; dialogue
  on a pop session refused; a spent failure (Anthropic "credit balance is too low", a 402) latching the route and
  opening pop sessions, a transient failure not; the latch expiring; stats hashing (no raw IP in the file), counting
  and the owner-only route; demo turns cap and no chat.
- Client (vitest): the gate's line and Play the Demo; the demo header sent; the pop sheet playing to five and posting
  the finish; `LLM_UNAVAILABLE` restarting the conversation.
- Browser pane: the scripted server (`client/scripts/breath-play.mjs`) with the demo on and `DEMO_CONVERSATIONS=1`:
  the gate, Play the Demo, one spoken conversation, then a Word Pop encounter played to five pops, Continue to the
  next site.
