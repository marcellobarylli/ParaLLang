# ParaLLang

ParaLLang is a conversational language-learning game. It teaches Italian by default, and French and Spanish are also available. The prototype is The Crumbling Market: six places on a map, an encounter at each (Portia's tutorial at the entrance, Gerald, Mortimer, Flick, Marginalia, and Errata in the sealed Rift), tracked companion help, a Spellbook of canonical vocabulary with spaced-repetition reviews, a party of saved NPCs with their own conversations, and fragments of the in-world book *The Journey*. For running a session with testers, see [`docs/playtest/guide.md`](docs/playtest/guide.md).

## Design notes and project records

- `parallang.md` is the vision and lore; `prototype.md` is the technical blueprint.
- `parallang_obsidian/` holds the owner's Obsidian notes: design choices, lore, characters, locations, plot and quests, game mechanics and the development roadmap. Start at `Parallang.md` (the combined note) or `HUB.md` (links to the topic notes). The folder is a copy of the vault in `~/Documents/Parallang`, taken 2026-10-31 without the `.obsidian/` app settings. Edits made in Obsidian are not synced; copy the notes again to update them. To browse the notes with their `[[links]]`, open the folder as a vault in Obsidian.
- [`STATUS.md`](STATUS.md) has the current state, how the project is logged, and the round index. Design rounds live in `docs/rounds/NNN/`. From round 003 on they are recorded with the `round-log` and `codex-critique` Claude Code skills, and `python3 tools/round_log_check.py NNN` checks a round's records (tests: `python3 -m unittest discover -s tools`).

## Playtest ParaLLang through Codex and Claude Code subscriptions

ParaLLang can use either official CLI with its native subscription sign-in for both Gerald's narration and dialogue grading. CLI mode is local-only: the backend binds to `127.0.0.1`, starts a fresh isolated CLI process for each generation, disables coding and external tools, and never falls back to an API key, alternate provider, model, or billing path.

## Run locally

Node.js 20.11 or newer and npm are required (`import.meta.dirname` is used by the server). From the repository root:

```sh
npm ci
cp .env.example .env
npm run dev
```

For the iPhone app, see [Run the iPhone app](#run-the-iphone-app). The browser client runs at `http://localhost:5173` and proxies `/api` to the server on port 3001. The root `.env` is loaded consistently even when the server is started through its npm workspace.

### Target language

`TARGET_LANGUAGE` in the root `.env` selects the language the market's characters speak: `it` (Italian, the default), `fr` (French) or `es` (Spanish). Round 181: `TARGET_LANGUAGES` (a comma list, `it,fr,es`) makes one server play several languages at once, `TARGET_LANGUAGE` first as the default; the web client sends each game's language as `X-ParaLLang-Language`, and a new game's language is chosen on the title or in Save slots. The hosted server plays all three. Each value names a language pack under `content/languages/<code>/`, which holds its `language.yaml` (name and BCP 47 tag), vocabulary, encounters and lore fragments; the character and narration style in `content/characters/` and `content/narration/` are shared. An unknown value stops the server at startup and lists the available packs. To switch, change the value, restart the server, then reload the browser page. The server prints the active language at startup.

Choose one narration/grading provider in the root `.env`:

- `LLM_PROVIDER=codex-cli`: install the official Codex CLI, run `codex login`, and complete the ChatGPT browser sign-in. API-key login does not satisfy this mode.
- `LLM_PROVIDER=claude-cli`: install the official Claude Code CLI, run `claude auth login`, and use native `claude.ai` subscription authentication. API keys and third-party providers do not satisfy this mode. A subscription OAuth token in `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`) is also accepted and passed to the Claude CLI only; `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_BASE_URL` and the Bedrock/Vertex switches are refused either way.
- `LLM_PROVIDER=gemini` (round 170/171): set `GEMINI_API_KEY` (from https://aistudio.google.com/apikey); the default model is `gemini-3.8-flash` (`GEMINI_MODEL` or `LLM_MODEL` changes it), through Google's OpenAI-compatible endpoint.
- `LLM_PROVIDER=openai`: set `OPENAI_API_KEY`; the default model is `gpt-4o-mini`.
- `LLM_PROVIDER=ollama`: ensure the configured `OLLAMA_BASE_URL` is already reachable; the default model is `llama3.1`.
- `LLM_MODEL` optionally selects a model for any provider. When it is blank, `claude-cli` gets `sonnet` (round 126; `LLM_MODEL=default` gives the account's own default model, `haiku` is the fastest) and `codex-cli` uses its own default; ParaLLang never supplies the OpenAI API default to a CLI.

Optional CLI settings are `CODEX_CLI_PATH`, `CLAUDE_CLI_PATH`, and `LLM_CLI_TIMEOUT_MS`. Executable settings are paths, not shell commands. The timeout defaults to 120000 ms and accepts integers from 1000 through 300000. Existing `.env` values are preserved when the root file is loaded.

After selecting a provider, verify installation, isolation capabilities, and subscription authentication without making an inference request:

```sh
npm run check:provider
# Or inspect a provider without editing .env:
npm run check:provider -- --provider codex-cli
npm run check:provider -- --provider claude-cli
```

The check prints only the provider, CLI version, authentication category, requested model/default, and active isolation controls. Provider changes require a server restart. Then run `npm run dev` and open `http://localhost:5173`.

Both dialogue grading and Gerald's follow-up narration are separate structured calls. A grading/provider error is retryable and does not commit the turn.

The integration was developed against capability surfaces observed in Codex CLI 0.162.0 and Claude Code 2.1.287. These are tested versions, not unconditional minimums: `check:provider` rejects an installed version when the controls ParaLLang needs are absent. ParaLLang does not install or upgrade either CLI.

### CLI troubleshooting

- `CLI_MISSING`: install the official CLI or set its executable path, then restart the server.
- `CLI_AUTH_REQUIRED`: sign in through `codex login` or `claude auth login`; do not set an API key as a substitute.
- `CLI_UNSUPPORTED`: remove conflicting provider configuration or use an installed version whose help exposes the reported isolation controls.
- `CLI_MODEL_UNAVAILABLE`: select a model available to that subscription with `LLM_MODEL`; `LLM_MODEL=default` (claude-cli) or a blank `LLM_MODEL` (codex-cli) uses the account's own default.
- `CLI_QUOTA_EXHAUSTED`, `CLI_BUSY`, or `CLI_TIMEOUT`: keep the retained response in the browser and retry later. Increase `LLM_CLI_TIMEOUT_MS` only when a normal request genuinely needs longer.
- `CLI_INVALID_RESPONSE` or `CLI_PROCESS_FAILURE`: run `npm run check:provider`, restart the backend after configuration changes, and retry. Raw CLI stderr, prompts, account details, and credentials are intentionally omitted from browser errors and ordinary logs.

For an explicit bounded live evaluation (nine grading cases plus one complete encounter, at most 14 generation calls), run one provider at a time:

```sh
npm run verify:cli -- --provider codex-cli
npm run verify:cli -- --provider claude-cli
```

The cases and encounter answers follow `TARGET_LANGUAGE` (for example `TARGET_LANGUAGE=es npm run verify:cli -- --provider codex-cli`). The output's `passed` is true only when every grading case matches its expected verdict and the encounter ends `resolved`; otherwise the command exits with status 1.

Live verification uses a temporary learner save and removes it afterward. It is never run by installation, startup, health checks, `check:provider`, or deterministic tests.

## Run the iPhone app

Development is app-first from round 004: new features go to the Expo / React Native app in `mobile/`, tested in the iOS Simulator on a Mac. The browser client in `client/` was frozen until round 114; since round 115 it is the Ta Prohm dungeon crawl (see "The web client: the Ta Prohm dungeon" below).

One-time setup (needs the Mac App Store and `sudo`):

1. Install Xcode from the App Store and open it once.
2. `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`, then `sudo xcodebuild -runFirstLaunch`.
3. If no iOS Simulator runtime came with Xcode, run `xcodebuild -downloadPlatform iOS`.
4. Check that `xcrun simctl list devices available | grep iPhone` lists at least one iPhone.

`mobile/` is a standalone npm project, not a root workspace (Expo pins its own React and React Native versions), so it is installed separately. From the repository root:

```sh
npm ci
npm ci --prefix mobile
npm run dev:server     # in one terminal, with the provider chosen in .env as above
npm run dev:ios        # in another: boots the Simulator and opens the app in Expo Go
```

No Apple developer account, signing or native build is needed: Expo Go runs the app in the Simulator. The Simulator shares the Mac's network, so the app reaches the server at `http://127.0.0.1:3001` and CLI providers keep their local-only binding. To point the app at another address, set `EXPO_PUBLIC_API_URL` when starting Expo (for example `EXPO_PUBLIC_API_URL=http://127.0.0.1:3002 npm run dev:ios`); it is read at bundle time, so restart Expo after changing it.

If the server is not running, the app shows "Can't reach the ParaLLang server at http://127.0.0.1:3001. Start it with npm run dev:server." and keeps the text you sent. The target language comes from the server's `TARGET_LANGUAGE`; restart the server and reload the app (press `r` in the Expo terminal) to switch. Pronunciation uses the iOS voices installed in the Simulator: if the speaker button shows "Italian pronunciation unavailable", add an Italian voice in the Simulator's Settings → Accessibility → Spoken Content → Voices.

The app keeps its own learner ID (in the app's storage), so its Spellbook is separate from the browser's.

The app opens on the map of the Crumbling Market (round 005): six locations from `content/world/locations/`, joined by the paths in `content/world/connections.yaml`. Unvisited places beyond your neighbours stay hidden; tap a neighbouring place to walk there. Each place has its encounter ("Talk to Gerald" at The Coffee Cart); the Rift stays sealed until the other five are complete and asks for a short review drill first. Your position, the places you have visited and the encounters you have completed are saved with your Spellbook.

### Optional API token

Set `PARALLANG_TOKEN` in the root `.env` to require the header `X-ParaLLang-Token: <value>` on every `/api` route except `/api/health`. It is unset by default. The iPhone app sends it when Expo is started with the same value in `EXPO_PUBLIC_PARALLANG_TOKEN` (for example `EXPO_PUBLIC_PARALLANG_TOKEN=<value> npm run dev:ios`; restart Expo after changing it). Expo reads `.env` files from `mobile/` only, so the root `.env` does not reach the app: pass the variable on the command line as shown (run `expo start --clear` if an old value seems to stick). An `EXPO_PUBLIC_` value is bundled into the app, which is fine for a local Simulator session but is no secret in a shipped build. The server never logs the token. The web client's Vite dev proxy (`npm run dev:client`) adds it on the server side, reading `PARALLANG_TOKEN` from the environment or the root `.env`, so the token never reaches the browser; the proxy's target follows `PORT` (default 3001). `verify:cli` and the tests protect their temporary servers with a random token.

Two optional switches spend extra LLM calls and are off by default. Set them in the root `.env` and restart the server. `PARALLANG_ATMOSPHERE=on` adds a generated line of atmosphere under each place's description on the map (round 053). `PARALLANG_PREFETCH=on` writes an open encounter's greeting once the player has stayed 1.5 s at its place, so Talk answers sooner (round 076: 4.4 s against 12.1 s in a live run). It costs one call for each place where the player stays and never talks.

### Live Crumbling Market playthrough

`node server/scripts/play-market.js --provider codex-cli [--location <id>] [--out report.json]` plays the map and one encounter with scripted answers (Gerald at The Coffee Cart by default; any location id from `content/world/locations/`; `--tour` plays all six in order, `--party --member <home location>` a party conversation, `--lines 'a|b|c'` your own answers) in-process (no port) on a temporary save and prints a JSON report: each step, every raw LLM output, grading verdicts, timings and two rough estimates of the target-language share of each NPC line. It exits 1 unless the encounter resolves and the map marks it complete.

## The web client: the Ta Prohm dungeon

Since round 115 the web client (`client/`) is one screen, a dungeon crawl through the Ta Prohm level of
[`aesthetic/`](aesthetic/README.md). Since round 119 the dungeon is a map under a world map.

- **The world map** shows the places the fog allows: Ta Prohm, which is open, and its neighbours: The Kiln, which
  is open too (round 133), and Angkor Wat and Micromort Mountain, which are closed. The Bone Dome is hidden.
- **The Kiln** is Ta Prohm's plan burnt: the level `kiln` of `aesthetic/` (lava-rock floor, glowing ruins, charred
  bare trees) with the same seven sites and characters under its own site names
  (`content/world/dungeons/the_kiln.yaml`). Its run is kept apart from Ta Prohm's; experience, the Spellbook and
  the party are shared. The browser remembers the place last entered. `node client/scripts/kiln-shots.mjs` plays
  into it in headless Chromium (needs Playwright).
- **The temple map** is the top-down view of Ta Prohm. Seven sites hold the Crumbling Market's seven encounters:

  | Site | Character | Where |
  |---|---|---|
  | The Face Gate | Portia (the tutorial) | Outside the wall, the start |
  | The Buttress Tree | Mortimer | The outer court |
  | The Root Court | Gerald | The third enclosure's court |
  | The Sunlit Court | Flick | The third enclosure's court |
  | The Library | Marginalia | The third enclosure's court |
  | Before the Sanctuary | Bambieshart | The second enclosure's court |
  | The Sanctuary | Errata | The first enclosure, the goal |

  Eight paths join them. A site the player has not reached is under the fog until a path leads to it from a visited
  site.
- **Moving.** The player picks where to walk: on the temple map, on a site's card, or from the ways on after a
  conversation. A character lets the player pass once answered, and the way back to a visited site is always open.
  The Sanctuary is sealed until the six other sites are cleared. Clearing it completes the run. A complete run
  stays open ("Stay in the temple"), and "Play again" starts a new one from the world map.
- **The camera** moves through five states: a slow orbit of the whole level (the title and the world map), a
  bird's-eye view of the map with its numbered sites, an approach down to the site the player stands at, a walk at
  eye height along a path to a neighbouring site, and a pull back out to the orbit when the Sanctuary is cleared.
  Inside a conversation the camera follows the answers (round 116): each objective the player closes steps it in
  towards the site, and a verdict is a brief push or pull.
- **The party** (round 120, as the iPhone app has it). After a saveable character lets the player pass (Gerald,
  Mortimer, Flick, Marginalia), the player may save them: "Save Gerald" after the conversation, or "Invite Gerald to
  your party" on the cleared site's card. The Party panel in the top bar lists the members, and "Talk to Gerald"
  starts a conversation with him wherever the player is, outside a conversation. The camera stays where it is.
  After three finished conversations a member offers a deeper one. A party conversation left unfinished is kept
  until another conversation starts.
- **Levels** (round 121). The player earns experience: 10 XP for each objective a turn closes, 25 for a conversation
  that resolves (a site's or a party member's) and 5 for a correct review of a due Spellbook card. Level L starts at
  `10 × (L − 1) × (L + 4)` XP (0, 60, 140, 240, 360, 500, …). The top bar shows the level and the way to the next.
  A level opens sealed sites: The Library opens at level 3 and The Sanctuary at level 5, besides its six sites. The
  six sites give 300 XP (level 4), so the Sanctuary asks for one or two conversations more, or one and a few
  reviews. Each level above the first also adds 0.03 to the target-language ratio of a site's conversation, taken
  when the conversation starts. The market's conversations in the iPhone app and a party member's keep the
  content's ratio. A new run keeps the level.
- **The characters** (round 122). Each site shows its character as a figure built in code in the level's PS1 look,
  after the character's sheet: Portia a stone archway with eyes on her lintel and glowing threads, Gerald an imp on
  his coffee cart, Mortimer in a striped apron with a ham for a hat, Flick a gnome on the rim of a cracked basin
  with sparks, Marginalia a spectacled worm on a heap of books, Bambieshart a stooped wanderer in a banded coat,
  Errata a misaligned figure with a bright seam and drifting letters. A figure turns to the camera, hops when an
  objective is passed, and shrinks away when the camera walks through its place.
- The dialogue is a bottom sheet on a phone and a side panel from 1100 px. A reload resumes at the site the player
  stands at.

- **Content.** `content/world/dungeons/ta_prohm.yaml` holds the sites, the paths, the start, the goal and the seal in
  Ta Prohm world units. `content/world/atlas.yaml` holds the world map's places. The client bundles both at build
  time, so the title and the maps show before the server answers. The server keeps the run
  (`server/src/dungeon.js` holds the rules): `GET /api/dungeons/:id` returns the map with each site's fog state and
  whether it can be walked to now, `POST /api/dungeons/:id/move` walks to a neighbouring site,
  `POST /api/encounter/start` with `dungeonId` starts the encounter of the site the player stands at, and
  `POST /api/dungeons/:id/reset` starts a new run. The map and the dialogue and review replies carry
  `progression` (`{ xp, level, levelStartsAt, nextLevelAt }`); the save holds the XP and the level is derived
  (`server/src/language-engine.js`). The dungeon's routes ask for the client's contract (`client=121`); a page
  that names an older one, or none, is told to reload. The party is the server's of rounds 021 to 047 (`GET /api/party`,
  `POST /api/party/recruit`, a party conversation by `encounterId`); the map names which sites' characters can be
  saved (`saveable`).
- **Figures.** `aesthetic/src/scene/figures.js` builds them (at most 160 triangles each, one mesh in the `plain`
  material); a site names its figure in the dungeon file (`figure: imp`). `client/scripts/figure-shots.mjs` renders
  each one at its site with no server.
- **Code.** `client/src/scene/director.js` is the camera director (pure, no three.js). `client/src/scene/levelView.js`
  is the three.js host and loads as its own chunk. `client/src/stores/gameStore.js` holds the flow, and
  `client/src/components/DungeonScreen.jsx` the screen. Without WebGL a still backdrop stands in and the game stays
  playable.
- **Run it.** `npm run dev` starts the server and the client's dev server (http://localhost:5173). The dev server
  listens on a port: on a shared machine run it inside a job, never on a login node.
- **Check it.** `npm test` covers the director, the dungeon file against the level's plan, the store, the screen
  (jsdom), the wiring between the screen and the camera (`camera-wiring.test.jsx`, the three.js host mocked) and the
  client's store against the real server. The director's tests walk every path in both directions, from every way
  the camera can have come, and fail if the camera is ever inside a wall of the level's plan.
  `client/scripts/dungeon-shots.mjs` plays the built client through all seven sites in headless Chromium against an
  in-process server with a fixture provider and writes a screenshot of each camera state at a phone and a desktop
  size. It fails if the gameplay and the camera come apart (a dialogue open while the camera travels, no step in
  after a closed objective) or if the map's labels and fog are not what the run should show. It needs
  `puppeteer-core` and a Chrome (see the script's header); round 119's pictures are in
  [`docs/rounds/119/shots/`](docs/rounds/119/shots/).

## The Journey 2: Journathan Returns (again): an endless road and a curriculum

Since round 144 the world map has one more place, **The Journey 2: Journathan Returns (again)** (called The Long Way Home until round 152): an endless landscape with a curriculum
walked along it. It is in the web client only.

- **The landscape** is generated from a seed by fractal noise (`server/src/road/terrain.js`), and only the ground
  around the camera exists: 81 chunks of 48 m, built ahead and dropped behind (`aesthetic/src/scene/endless.js`).
  Each learner has their own seed, kept in the save.
- **The graph.** A site stands on the flattest dry ground of each 88 m cell, and sites are joined where the ground
  between them is easy, with a ford, a pass or a ferry where it must be so that no site is a dead end
  (`server/src/road/graph.js`). The map shows the landscape from above, where the player has been and each site
  ahead with what waits there.
- **The curriculum** is content: six stages from A1.1 to B1.2, six units each, three lessons a unit
  (`content/curriculum/` and each pack's `curriculum/`). What it teaches, in which order, how it is paced and on which
  sources that rests is in [`docs/curriculum.md`](docs/curriculum.md). `node server/scripts/check-curriculum.js`
  loads it and names the first content error.
- **A conversation** is a new lesson, a review of earlier ones, a lesson again, or a unit's gate. The pacing
  (`server/src/road/pacing.js`) recommends one; on the map the others wait at other sites.
- **The characters** are generated for each site from the unit's roles and described in words; in the level each is a
  plain cloaked figure (`server/src/road/characters.js`).
- **The way on** is always on rails (round 249): "Continue" walks to the pacing's own next site, and "Choose next destination from map" opens
  the map, where any site ahead can be picked and walked to.
- **Special characters** (rounds 249 and 253, `server/src/road/eggs.js`): authored characters met once per save
  slot, each a list of parts (`SPECIALS`; a new one is an entry there and its `road_only` encounters). The first part
  comes by a chance after each walk, or on the first site of mountain ground ahead; each later part a number of walks
  after the part before, or at once on the rails. Only such a `lead` part is ever the rails' site; the others are
  found on the map, each with its own sign. Micromort Mountain (a mountain): Eduardo on his ledge, then the camera
  walks up the trail to the wine festival for his toast. Bambieshart from Zanzibart (a wobbling candle-faced
  wanderer): the Brocade, then ten walks later, dying in The Kiln. Celery Man (a little dancing man in a silver suit):
  a demonstration, then ten walks later its end.
- **The curriculum panel** (the chip in the top bar) shows every stage, unit and lesson with its marks, the unit the
  player is in, the recent success rate and the journal.

- **Day, night and weather** (round 146). A day turns in 45 minutes of real time and it rains 30 % of the time, by a
  pure function of the clock and the road's seed (`server/src/road/weather.js`), so the server and the page agree
  without asking. The sky and the light are blended for every moment (`aesthetic/src/scene/atmosphere.js`); there
  is rain, snow above the snow line, stars and a moon, fireflies after dark, lightning and thunder in a storm (no
  flash with reduced motion), wind in the trees, and the sound of rain under the music. The hub's card shows the
  weather and the narrator is told it. To hold one still in the browser's console:
  `window.__parallangRoad.pinWeather({ phase: 0.78, rain: 0.9 })` (a storm at night), `pinWeather(null)` to let go.
- **Sunsets, clouds and the map** (round 147). The sky has its own palettes for sunset (orange, red, purple) and
  sunrise (gold, pink), blended by the sun's height in `aesthetic/src/scene/atmosphere.js`; a layer of clouds drifts
  over the level and is lit by the sky. The road's map is an isometric picture of the landscape drawn by
  `client/src/roadMap.js`. To look at a sunset: `window.__parallangRoad.pinWeather({ phase: 0.555 })`; a sunrise is
  `phase: 0.005`.

Pictures are in [`docs/rounds/146/shots/`](docs/rounds/146/shots/) (round 144's are in
[`docs/rounds/144/shots/`](docs/rounds/144/shots/)). To take them again, and to play the road from
the world map to a restored save in headless Chromium against a scripted server:

```bash
npm run build -w client
node client/scripts/road-shots.mjs
```

## Web client on GitHub Pages, server on Render

Round 114 publishes the web client (`client/`) to GitHub Pages and runs the server as a Docker image on Render, where
it calls Claude through the owner's subscription (the `claude-cli` adapter).

- **Pages.** `.github/workflows/deploy.yml` tests and builds the client on every push to `main` and deploys
  `client/dist`. The build uses a relative base (`base: './'`), so it works under `/ParaLLang/`. It writes
  `version.json` and has a web app manifest, so the site installs to the home screen. `.github/workflows/ci.yml` runs
  `npm test` and the client build on every push and pull request. The icons (the web app's and the iPhone app's: the road's map
  with the whole journey of a walk of 120 painted on it, from round 164) are generated by `node client/scripts/make-icons.mjs`.
- **How much of the language the characters speak** (round 148). Settings has a slider, 10 % to 100 %, at 100 %
  unless moved. The web client sends it as `immersion` (0.1 to 1) with each start and each answer, and it replaces
  the content's share for that conversation. From 95 % up the narrator gets `prompts/system/dialogue_full.txt`
  (every line in the language only) and the line's translation comes with it without a hint; below, the mixed rules
  of `dialogue_mixed.txt` at the share chosen. Without `immersion` (the iPhone app) nothing changes.
- **Settings.** The gear button in the web client opens a sheet with the server URL and the access token. Both stay in
  the browser's `localStorage`; the token is sent as `X-ParaLLang-Token`. The Pages build takes its default server URL
  from the repository variable `VITE_API_BASE`. The token is never built in. A blank URL means the page's own `/api`,
  which is what `npm run dev:client` proxies (the proxy still adds `PARALLANG_TOKEN` itself).
  The same sheet has a slider, "Text panel opacity", for how much of the 3D level shows through the text panels. It
  applies at once and is stored under its own key (`parallang.display`), so it does not reconnect (round 117).
  A checkbox, "Tilt to look", lets the phone's orientation turn the camera's look at a site by up to 12° sideways and
  8° up or down (round 125; tilting the phone's top towards the player looks up). It is off by default; ticking it is the tap from which iOS Safari is asked for access to
  motion.
  From round 199 the road has a free look (`createFreeLook` in `client/src/scene/tilt.js`): the direction out of the
  phone's back is the line of sight, 135 degrees to either side and up or down to the vertical, with no drift back.
  From round 200 the legacy dungeons have the same (both directors use tilt.js's `turnSight` and `FREE_LOOK`), and
  round 125's small tilt is gone. `node client/scripts/free-look-check.mjs <outDir> [road|dungeon]` checks it in
  headless Chromium with synthetic orientation events.
  "Character voices" (round 126, on by default) has each character read its new lines aloud with the browser's speech
  synthesis, in the voice its sheet names (`voice: { kind, pitch, rate }` in `content/characters/enemies/`, kinds
  `female`, `male`, `creature`, `funny`); a line's 🔊 repeats it. Where the browser has speech recognition, a 🎤 beside
  the reply box writes what the player says, in the target language, and the player sends it. Both run in the
  browser: no key, no cost and no extra call to the model. `node client/scripts/voice-check.mjs` checks the wiring in
  headless Chromium with recorders in place of the browser's speech.
  From round 196 each road character's voice is a point of its own in (`pick`, `pitch`, `rate`): `pick` (0 to 1)
  chooses among all the device's voices of the language in name order, pitch is drawn from 0.55 to 1.65 and rate
  from 0.82 to 1.22, each on its own (`VOICE_SPACE` in `server/src/road/characters.js`). "Narrator reads aloud"
  (round 196, on by default, with Character voices) has an English storyteller voice (`NARRATOR` in
  `client/src/speech.js`: a British voice such as Daniel where there is one, slower and lower) read the narration:
  the italic line before each reply, then the reply, and the travel passage on the way, which the next reply waits
  for. Its words in the language are said in the language's voice (`client/src/narratorVoice.js`).
  `node client/scripts/narrator-voice-check.mjs` checks it in headless Chromium with a fake speech engine.
  "Minimalist" and "Absurdist" (the owner, 2026-12-05; Settings, Conversations) are sent with every request as
  `X-ParaLLang-Style` (`server/src/style.js`). Minimalist, on by default, shows and reads no narration (the italic
  line, the travel passages, the road's arrival text) and does not enter the guidebook's "The road"; the model writes
  only a bare stage direction and the dialogue carries the scene; each character's line is read by the hosted voice
  that read the narration, with an actor's notes (`DIALOGUE_STYLE` in `server/src/narrator-voice.js`), the device's
  voice reading it where there is none. Absurdist, off by default, is the Pratchett manner as before; off, the prompt
  takes the style guide's `plain` opening, tone, rules and humour lines and drops the road characters' drawn quirks.
  A request without the header (the iPhone app) plays narrated and absurdist, as before.
  `node server/scripts/playtest.js start ... --style "minimalist plain" --step 12` plays a conversation so.
  "Ambient music" (round 127, on by default) plays quiet generated chords with the Web Audio API
  (`client/src/ambience.js`): no audio file, never the same twice, lowered while a line is read aloud and silent
  while the microphone listens. It starts at the first tap. `node client/scripts/music-check.mjs` checks it in
  headless Chromium and renders a sample to listen to.
  "Beginner mode" (round 129, on by default) sends `beginner: true` with each answer. The server then grades with
  `prompts/language/grading_beginner.txt`: the grader says which objectives the player tried and returns their
  answer in correct target language. A corrected answer costs one of three hearts a conversation and closes the
  objectives it tried; with no heart left it is corrected and must be said right. The player may say or type the
  correction again; the app checks that itself. `node client/scripts/beginner-check.mjs` plays it in headless Chromium.
  "How answers are checked" (round 153, Strict unless changed) has a second choice, Light, which sends `light: true`
  with each answer in place of `beginner`. The server then checks nothing: one call to the model
  (`prompts/encounter/light_turn.txt`, schema `lightTurnSchema`) returns what the player meant, the same in correct
  target language, which open objectives that meaning fulfils, and the character's reply. An objective closes on the
  model's word, in any order; there are no hearts, no grader and no evidence rules.
  From round 154 a light conversation is an exchange of three to five of the player's turns (`LIGHT_EXCHANGE`): it
  goes on to the third whatever has been said, and ends on the fifth whatever is open.
  From round 155 the narrator's prompt carries what the character knows of the world (`prompts/system/world.txt`):
  what everybody knows and each region's lore from `content/world/knowledge.yaml`, and one thing the character has
  noticed (`world.noticed` on an authored character's sheet; a draw from the region's pools for a character of the
  road, ordinary at the A levels and more knowing from B1 on).
  From round 168 what everybody knows includes the world's main religion and its teaching that the place under the
  ground is hell, and some of the road's noticed lines are a believer's or a doubter's (the lore book, "The religion
  of the place below").
  From round 156 the italic text is a narrator: `narrator` in `content/narration/style_guide.yaml` holds the rules of
  the `narrative` field (a storybook told to "you", in the present tense, that does not finish the thought) and what
  the narrator knows and never says, and `content/narration/passages.yaml` holds the narrator's written passages,
  told when the player sets out on the road, arrives at a site or stands at a site of a dungeon
  (`server/src/narration.js`; a save keeps what was told under `told`). `node client/scripts/narrator-check.mjs`
  plays them in headless Chromium. From round 166 the passage about the way taken stays in the travel caption until
  the character is ready to talk, with what the game is doing ("On the way to…", "… is getting ready to talk…") as
  its last sentence (`RoadCaption` in `Road.jsx`, the same in `DungeonScreen.jsx`);
  `node client/scripts/caption-check.mjs` plays it.
  From round 175 the page opens on a title screen that is the road's: the landscape of the player's road (or, for a
  new player, of a seed drawn in the browser and proposed to the server with `GET /api/road?seed=`) seen from above
  the clouds and turning slowly, with the weather of the moment, and one button, The Journey 2, which zooms the
  camera down into the site (`TitleScreen` in `DungeonScreen.jsx`, `title` and `descend` in `roadDirector.js`, the
  far land in `client/src/scene/farLand.js`, the clouds seen from above in aesthetic's `EFFECTS.high`). The road is
  read behind the title. The top bar is the same everywhere: the map and a menu (the map, the curriculum, the
  Spellbook, the party, the guidebook, Settings, leaving a conversation, the other places, back to the title); the
  road's map opens over a conversation, and walking off from it leaves the conversation unfinished. Ta Prohm and The
  Kiln are under the menu's "Other places". `node client/scripts/title-check.mjs [outDir] [phone|desktop]` plays it.
  From round 176 the camera goes from one site to another along the shortest walk over the ways (`graph.route`),
  on a line smoothed in plan and in height (`client/src/scene/roadPath.js`); `node client/scripts/travel-check.mjs`
  measures it in headless Chromium.
  From round 157 there is a guidebook: `content/narration/guidebook.yaml` holds its entries (a title, a text and
  the event that enters each), a save keeps the entries a learner has under `guidebook`, `GET /api/guidebook` lists
  them and `POST /api/guidebook/read` marks them read. A new entry is told on the card of the place where it was
  entered, and the top bar's "?" opens the guidebook (from round 175 its menu's Guidebook row does).
  `node client/scripts/guidebook-check.mjs` plays it.
  From round 158 deep truths about the world exist only in the language being learned:
  `content/languages/<code>/lore/truths.yaml` holds the pack's untranslatable texts (no field for a translation),
  a passage sets one with `{truth:<id>}`, and the server sends it as a segment of the kind `truth`, which the client
  shows in turmeric with nothing to tap. The guidebook explains the colour once ("Turmeric text") and keeps the
  passages found. What each text says is in `parallang_obsidian/Understood Later.md`, which the game does not read.
  `node client/scripts/turmeric-check.mjs` plays it.
  From round 159 an encounter may have a `revelation` (`{ text }`, in the form of a written passage): what its
  character utters once the encounter is completed. The narrator tells it in the finished conversation, before the
  last word, and the guidebook keeps it. Marginalia, Bambieshart and Errata have one each.
  `node client/scripts/revelation-check.mjs` plays Bambieshart's.
  From round 160 the endless landscape has biomes (`BIOMES` in `server/src/road/terrain.js`: jungle, woodland,
  steppe; the road always starts in the jungle), and what was called a point's biome (shore, meadow, forest, …) is
  its `cover`. A unit's gate stands in a legacy dungeon: the site of the road where the gate is offered is that
  dungeon's node (`legacyDungeonFor` in `server/src/road/encounters.js`: the units go round Ta Prohm, The Kiln and
  Micromort Mountain in order), the map and the way on read "Enter Ta Prohm", and the gate's conversation is played
  in the dungeon's own level. `node client/scripts/dungeon-node-check.mjs` plays the first unit's.
  From round 161 the whole journey is in the save: `road.walk`, the ids of every site walked to, in order (the last
  20 000), and `road.hops`. `GET /api/road/walk` serves it, and the map's "Show Journey so far" paints it over the
  landscape, from as far off as it takes to hold it. `node client/scripts/journey-check.mjs` plays it.
  From round 213 (issue #23) the land is pulled at each change of level (A1 to A2, A2 to B1): the conversation that
  crosses it adds to `road.pulled` (`{ step, depth, sites, from, to }`), and each of those sites sinks 26 m, two of
  the tallest trees, by a displacement field solved from the sites (`server/src/road/pulls.js`; the graph is still
  read from the unpulled land). From round 215 the sites are those whose conversation was finished, the sea keeps its
  level, and ground pulled under it is water. Round 215 also reads the frontier from the finished conversations
  (`road.cleared`), not from the trail: a site walked to and left opens no way on and stays ahead. The road's view carries the
  pull as `event` until the page has played it (the map on the whole screen: the web generated in grey, the journey
  in black, the land sinking; `client/src/pullEvent.js`) and reported it with `POST /api/road/event`; from then on
  the map and the level are the pulled land. Settings has "Developer": developer mode, and a jump to any unit or to a
  gate's last conversation (`POST /api/road/jump`), which is how the event is reached without playing a level.
  `node client/scripts/pull-check.mjs` plays it.
  From round 243 the pull comes at every change of stage (A1.1 to A1.2, A1.2 to A2.1, and so on: `stageAt`,
  `stageRose` in `server/src/road/pacing.js`) and the pulls add up without limit. Where they have drawn the land's
  surface 50 m under the sea's level there is the abyss (`ABYSS`, `seaAt`, `fogTopOf`, and the pulled terrain's
  `underAt`, `waterAt`, `abyssAt` and `abyss.fogTop` in `pulls.js`): the sea is gone and the ground lies dry (bare
  rock in the level), the sea's surface bends down to the ground at the pit's edge, and a translucent black fog lies
  in the lowest 5 m, a pull lower after every stitching (the `mist` material in the level). On the map whatever is under the sea's level is
  darkened by its depth, black at the abyss's (`depthShade`; depths under the sea are drawn at half, `drawnHeight`),
  and the pull's event drags the web and the journey down with the surface, fading by the same measure (`veil` in
  `client/src/pullEvent.js`), and traces in black only the walks since the stitching before. Once a pull is seen, a follower of the void waits where the learner stands: `road.current` is a conversation
  of kind `void`, a review's objectives asked for by an authored figure (`content/world/void.yaml`, one meeting a
  pull, each told what the earlier ones said; given to the model with `prompts/system/void.txt`). The page plays its
  coming before the conversation (`roadPhase: 'apparition'`): a black hole on the ground, watched for five seconds,
  and the follower rising out of it (`createFollower`, `createHole` in `aesthetic/src/scene/endless.js`; `appear` in
  `client/src/scene/roadView.js`); every character of the road now goes down through such a hole when it is left.
  `node client/scripts/abyss-check.mjs` plays the third pull, the follower and the abyss;
  `node server/scripts/void-talk.js --pull 1 "..."` plays a follower's conversation against the live model (the
  claude CLI).
  From round 247 the road's camera at a site is framed by what the view must hold (`ROAD_CAMERA.frame` in
  `client/src/scene/roadDirector.js`: the figure, its ground and the sky, in the free part of the screen), a walk
  keeps eye height over the ground (`ROAD_CAMERA.clearance`), and sunk country is not walked into (`frontierOf` and
  `sunkOn` in `server/src/road/service.js`; routes weigh sunk sites, `client/src/scene/roadPath.js`).
  `node client/scripts/view-check.mjs` reads the view at the hub and in a conversation.
  From round 246 the land has nine biomes (`BIOMES`, `BIOME.table` in `server/src/road/terrain.js`: two very low
  noises, how wet and how warm, choose among eight, and a third raises the High Peaks) and **villages and towns**
  (`server/src/road/towns.js`): a settlement is founded where the land's own heights are dry, low and flat enough,
  levels its plot (`settle`), and has its sites at the crossings of a square grid of streets (`graph.js`: a `street`
  between every two crossings side by side, and the graph's own rule at the settlement's edge). What stands in one
  is laid out as positions (`layoutOf`) and drawn by `aesthetic/src/scene/town.js` in the level and by
  `client/src/roadMap.js` on the map. `node client/scripts/level-shots.mjs` takes pictures of the level alone (each
  biome, a village, a town), `node client/scripts/map-shots.mjs` of the map's picture, and
  `node client/scripts/town-check.mjs` plays a walk to the village near the start (all need Playwright on
  `NODE_PATH` but the second).
  From round 250 the land also has **chasm plateaus** in any biome (`BIOME.plateau` in `terrain.js`: a fourth noise
  raises the land to one level in tiers, and canyons are cut where a sixth crosses its middle, `canyonAt` being the
  true distance to that line), and a tenth biome, the Red Rock Desert (`mesa`), the desert on a plateau. Steep walls
  are bare rock, laid in the level with the layered `strata` texture. `server/test/plateau.test.js` holds the rules.
  From round 162 the client ships one file of pulled 3D models, `client/public/models/nature.glb` (34 kB: palms,
  broad-leaved trees, pines, bushes and stones, CC0, by flo-bit); `client/public/models/ASSETS.md` records each
  asset's source and licence, and `client/scripts/make-models.mjs` makes the file from the sources. It is loaded
  when the road is open (always: round 195 removed the "Tree models" setting), and the five chunks of ground nearest the camera take
  their trees from it (`aesthetic/src/scene/models.js`). `node client/scripts/models-check.mjs` plays it.
  From round 163, when the journey shown is a hundred walks or more, the narrator remarks on it (the passage
  `journey_random_walk`, which also enters the guidebook's "The long way round") and the map shows a chart of the
  voyage of Odysseus beside the remark, drawn from `content/world/odyssey.yaml`
  (`client/src/components/OdysseyChart.jsx`). `node client/scripts/journey-check.mjs <outDir> 120` plays it.
  From round 165 the chart has a real map under it and is drawn as an old sea chart: the coast is Natural Earth's
  land at 1:10m (public domain), and the line between two stops is the shortest way by sea, both in
  `content/world/odyssey-map.json`, made by `client/scripts/make-odyssey-map.mjs` (source, licence and how to run
  it: `client/public/models/ASSETS.md`). `node client/scripts/odyssey-shot.mjs <outDir>` draws the chart alone.
  From round 130 the narration is English prose with a few target-language words dropped in (half the share of the
  character's line, at most 30%). The model lists them with meanings in `narrative_words`; the server keeps those
  that stand in the narration and are not an objective's answer, and the web client shows each as a word to tap for
  its meaning, free. `node client/scripts/narrative-check.mjs` checks the tapping in headless Chromium.
  From round 131 a turn asks for about a paragraph: the character's line (the CONVERSATION block of
  `prompts/system/base.txt`) asks in one go for everything still open and adds a question of its own, the
  conversation's view lists every open objective (`openObjectives`), and the reply box is a growing text area
  (Enter sends, Shift+Enter makes a new line).
  From round 132 the objective box stands in the conversation after the character's opening line; scrolled past, it
  folds into a one-line bar at the top of the text that a tap unfolds. The conversation panel has a grip: it drags
  up to the top bar and down to the grip alone. Settings scrolls inside the screen.
  `node client/scripts/layout-check.mjs` checks all three in headless Chromium with touch input.
- **Server image.** `Dockerfile` (Node 22, the server's production dependencies, `content/`, `prompts/` and Claude
  Code 2.1.325 at `CLAUDE_CLI_PATH=/usr/local/bin/claude`). `render.yaml` is the Render blueprint: one web service,
  health check `/api/health`. With `NODE_ENV=production` the server refuses to start unless `PARALLANG_TOKEN` is set
  (16 characters or more), and only then does a CLI provider listen beyond 127.0.0.1.
- **Free plan limits.** The Render service sleeps after about 15 idle minutes; the first request then waits about a
  minute. Saves are written to `/data/saves` inside the container and are lost on every redeploy. A paid plan with a
  disk mounted at `/data` keeps them (see the commented `disk` block in `render.yaml`).

Live since 2026-11-14: https://marcellobarylli.github.io/ParaLLang/ against https://parallang.onrender.com. The
deployment, its limits and a chain check (`tools/check_hosted.py`) are in [`docs/handoff.md`](docs/handoff.md).

Owner steps (done once; they cannot be done from the cluster):

1. Make the repository public. Settings → Pages → Source: "GitHub Actions".
2. Render: New → Blueprint, pick this repository. Set `CLAUDE_CODE_OAUTH_TOKEN` (run `claude setup-token` on your Mac)
   and `PARALLANG_TOKEN` (a long random string, for example `openssl rand -hex 24`).
3. GitHub: Settings → Secrets and variables → Actions → Variables → New variable `VITE_API_BASE` = the Render URL
   (for example `https://parallang.onrender.com`). Re-run the "Deploy to GitHub Pages" workflow.
4. Open the Pages site, tap the gear, and enter the `PARALLANG_TOKEN` value once.

Anyone with the Pages URL and the token spends your Claude subscription, so share the token only with people you
would lend it to, and change it in Render (and in each browser's settings) if it leaks.

### Friends play the hosted build on Gemini (round 171)

Friends open the same Pages link and always get the latest build. Their turns run on Google Gemini, not on your
subscription.

1. Make a key at https://aistudio.google.com/apikey (free).
2. Render → the service → Environment: add `GEMINI_API_KEY` (that key) and `PARALLANG_FRIEND_CODE` (a code you choose
   for friends; not your `PARALLANG_TOKEN`). Save; the service restarts.
3. Send friends the Pages link and the friend code.

A friend who opens the link is asked for the code once. When no model is available for them (no `GEMINI_API_KEY`,
the free allowance shared by all friends is spent for now, or a key Google refuses), the page shows three steps for a
free key of their own; it is kept in their browser and sent with their turns (`X-Gemini-Key`), never stored by the
server. You keep entering `PARALLANG_TOKEN`, and your turns stay on `LLM_PROVIDER`. On the free tier, Google may use
the prompts to improve its products. `server/src/llm/friend-router.js` routes the requests;
`client/src/components/AccessGate.jsx` is the page's side. `GEMINI_MODEL` changes the model (default
`gemini-3.8-flash`).

### The public demo, the Word Pop fallback and the player count (round 257)

Visitors without a friend code can play a demo. The friend-code screen says "Contact Marcello Barylli for the friend
code." and offers **Play the Demo**. A demo game has three conversations with the model; after that every encounter
on the road (and in the dungeons) is **Word Pop** with words of that encounter's curriculum unit: five pops, then the
road's Continue, as after any conversation. The whole story plays on with no more model calls. The same Word Pop
encounters are the fallback for every web player **whenever a model call fails**: a spent credit (Anthropic's
"credit balance is too low", a billing or quota error, a refused key), a model out of reach or overloaded, no answer
within 90 seconds, or a reply that does not fit. A conversation under way goes on as Word Pop where it stands. After a
spent credit the server does not ask that model for ten minutes; after a model out of reach, for two. The iPhone
app's market keeps its errors as before.

Settings on the server (Render → Environment):

| Setting | Value |
|---|---|
| `PARALLANG_DEMO` | `on` opens the demo (in `render.yaml`) |
| `PARALLANG_STATS_SALT` | Any long random string: the key of the hash players are counted by. Without it the server makes one per run, and counts do not join across restarts |
| `DEMO_CONVERSATIONS` | Conversations with the model per demo game, and per address a day (default 3) |
| `DEMO_DAILY_CAP` | Demo conversations a day for all visitors together (default 100) |
| `DEMO_TURNS` | Answers to the model in one demo conversation, before it goes on as Word Pop (default 12) |

Demo turns go the friends' route (Claude on `CLAUDE_API_KEY`; Gemini only when Claude fails for another reason than
a spent credit). The demo reads with the device's voice, never the hosted narrator, and has no "Keep chatting".

**Players.** The server counts the players it sees by `HMAC-SHA256(PARALLANG_STATS_SALT, address)`, 16 hex
characters; the address is never stored or logged (behind Cloudflare on Render the address is `CF-Connecting-IP`).
Read the counts with your own token:

```bash
curl -s -H "X-ParaLLang-Token: $PARALLANG_TOKEN" https://parallang.onrender.com/api/stats
```

It answers the unique players in all, by access (owner, friend, demo), by first day, by conversations finished, the
furthest step on the road, and today's demo spending. The counts and the demo's spending are kept in `players.json`
next to the saves, and with the GitHub saves (below) also on their branch (`stats/players.json`). **On Render's free
plan without the GitHub saves they start again whenever the server sleeps or is deployed**, and so does the demo's
per-address count. `server/src/players.js` keeps them; `LearningService.openSession` decides between a conversation
and Word Pop.

## Learning data and saves

The browser keeps a server-issued opaque learner ID in local storage, and the iPhone app keeps its own in the app's storage. The server writes that learner's Spellbook and durable attempt receipts as one atomic JSON document under `server/data/saves/` by default. Override the directory with `PARALLANG_SAVE_DIR`. Each language has its own Spellbook: Spanish saves stay directly in the save directory (where they were before language packs existed), and every other language saves to a subdirectory named after its code, such as `server/data/saves/it/`. The same learner ID starts with an empty Spellbook in a new language and finds its earlier cards again when that language is selected. The directory is resolved independently of the shell's working directory and is gitignored.

### Saves on GitHub (round 145)

The hosted server's disk is lost on every restart on Render's free plan. With two settings the server also writes
each learner's save to GitHub and reads it back when its disk does not know the learner, so a save outlives the server
and does not depend on any browser:

| Setting | Value |
|---|---|
| `PARALLANG_GITHUB_TOKEN` | A fine-grained personal access token (GitHub → Settings → Developer settings → Fine-grained tokens) for one repository, with **Contents: Read and write** |
| `PARALLANG_GITHUB_REPO` | That repository, as `owner/name` |
| `PARALLANG_GITHUB_BRANCH` | Optional; the branch the files go to. Default `saves`. Never `main` |
| `PARALLANG_GITHUB_DIR` | Optional; the folder on that branch. Default `saves` |

On Render: the service → Environment → "Add Environment Variable" for each, then "Save and deploy". The same steps
are in the app: Settings → "Guide: keep the saves on GitHub" (round 146), with a line that says where the server
keeps its saves now. `GET /api/health` then answers
`"saves": { "kind": "github", ... }` with whether the last write went through; without the settings it says
`"kind": "disk"`, with a `problem` when the settings are there but wrong (one without the other, a repository that
is not `owner/name`, the branch `main`): the server then runs on its disk alone.

- **What is written.** One file per learner and language, `saves/<language>/<hash>.json`, on a branch of its own
  that shares no history with the code (the server makes it if it is missing). The file begins with a `summary`: the
  level, the Spellbook's size and where the learner is in the curriculum (stage, unit, lessons done, every unit's
  state), then the whole save. The commit's message says the same in a line.
- **When.** About ten seconds after a save, one write for all the saves of that time, and at once when the server is
  stopped. A write that fails is logged and made again with the next save; it never fails a turn.
- **No id in the repository.** The file's name is a hash of the learner's id and the id is left out of the file, so
  the saves can be in a public repository without handing out what identifies a learner to the server. Progress is
  still readable by whoever can read the repository: use a private one to keep it to yourself.
- **No workflow, no deploy.** Every commit message carries `[skip ci]`, and the branch is not `main`.

Since round 144 the web client keeps a copy of the whole save in the browser (`parallang.save` in local storage),
taken from `GET /api/save` after every finished conversation, review and walk on the road. When the server has lost a
learner (the hosted server's free plan loses its files on every restart) the page puts the copy back with
`POST /api/save/restore` and says so. Settings has "Save to a file" and "Load from a file" for a copy outside the
browser. The copy holds no receipts of past answers, and the server refuses one for another language.

Definitions remain in each pack's `vocabulary/` folder; saves contain canonical IDs, content version, evidence, and review schedules. Encounter transcripts are intentionally in memory only, so a server restart starts a fresh conversation while preserving the Spellbook. Invalid, corrupt, or unsupported saves are reported and left untouched rather than reset.

## Focused verification

`npm test` runs every server, web-client and app test (`npm run test:server` for the server alone). Do not run a bare
`node --test` inside `server/`: it also picks up the fake CLIs in `server/test/fixtures/`, which wait on stdin forever.

Round 002 deliberately selects these checks rather than a broad repository suite; round 003 adds the language-pack test (both packs, the Italian encounter and per-language saves), and round 004 adds the iPhone app's tests, its Expo health check and an iOS bundle:

```sh
node --test server/test/language-packs.test.js
node --test server/test/llm-contracts.test.js server/test/learning-flow.test.js server/test/cli-runner.test.js server/test/cli-providers.test.js server/test/cli-learning-flow.test.js
node --test --test-name-pattern="same-learner mutations serialize|dialogue and review receipts replay after service restart|persisted full-flow simulation recovers the exact review schedule" server/test/learning-storage.test.js
npm exec --workspace client -- vitest run src/stores/__tests__/learning-state.test.js
npm exec --workspace client -- vitest run src/components/__tests__/learning-flow.test.jsx -t "actual learning UI|loading plus|CLI provider"
npm run build -w client
npm run test:mobile
(cd mobile && npx expo-doctor && npx expo export --platform ios --output-dir "$(mktemp -d)")
git diff --check
```

The automated CLI tests use deterministic fake executables and never discover real CLIs, read credentials, or consume subscription quota. They prove process, isolation, schema, rollback, and error integration—not live-model teaching quality. Browser speech remains independent of the provider; actual voice and speaker quality must still be checked on the target device.

## Licence

ParaLLang is © 2026 Marcello Barylli, **all rights reserved** (see [`LICENSE`](LICENSE)). You may play the hosted game
and share it, unaltered and with credit, for non-commercial purposes; nothing in this repository may be copied,
modified or used commercially without written permission. Third-party assets keep their own licences, named above.

## The portfolio trailer

`client/public/trailer/` holds the looping trailer (a 30 fps MP4, which the portfolio plays as a muted looping video; a GIF as its fallback; a poster) and `portfolio.json`, the entry the owner's
portfolio page (marcellobarylli.github.io) is built from; they are served at
`https://marcellobarylli.github.io/ParaLLang/trailer/`. The footage is filmed by `client/scripts/trailer/capture.mjs`
and `descent.mjs` (the installed Chrome, headless, on a stopped page clock) and cut by `assemble.sh`, with the title
card from `title.mjs`.
