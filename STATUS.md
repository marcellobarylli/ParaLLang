# ParaLLang status

The entry point for agents: the current state, how the project is logged, and the round index.

## Current state (2026-11-05)

- **Built.** The Phase 2 Language Engine loop at The Coffee Cart in The Crumbling Market: Gerald the Imp's
  encounter, companion help, the Spellbook and spaced review ([round 001](docs/rounds/001/architecture.md)). It is
  playable through a Codex or Claude Code subscription CLI ([round 002](docs/rounds/002/architecture.md)).
- **Design sources.** [`parallang.md`](parallang.md) (vision and lore), [`prototype.md`](prototype.md) (technical
  blueprint) and [`parallang_obsidian/`](parallang_obsidian/Parallang.md), the owner's Obsidian notes on design,
  lore, characters, locations and quests. The notes are a copy of the vault in `~/Documents/Parallang`, taken
  2026-10-31.
- **Language.** Italian is the default target language; French ([round 181](docs/rounds/181/architecture.md)),
  Spanish, Japanese and Chinese in rōmaji and pinyin ([round 223](docs/rounds/223/architecture.md)) and German ([round 240](docs/rounds/240/architecture.md)) are also available, and the hosted server plays all six, each game picking its own. `TARGET_LANGUAGE` (`it` or
  `es`) selects a pack under `content/languages/`, and each language has its own Spellbook
  ([round 003](docs/rounds/003/architecture.md)).
- **App first.** Development is iPhone-first: the Expo / React Native app in `mobile/` plays the same loop and is
  tested in the iOS Simulator against the local server (`npm run dev:server`, `npm run dev:ios`). The web client in
  `client/` is frozen: it is kept working, but new features go to the app ([round 004](docs/rounds/004/architecture.md)).
- **World.** The app opens on the Crumbling Market map (six locations, fog of war, saved position;
  [round 005](docs/rounds/005/architecture.md)). Five of the six locations have encounters: the Market Entrance tutorial with
  Portia the Archway and a companion briefing ([round 009](docs/rounds/009/architecture.md)), Gerald at The Coffee
  Cart, Mortimer the Charcutier at The Butcher's Stall ([round 010](docs/rounds/010/architecture.md)), Flick the
  Letharger at The Cracked Fountain ([round 011](docs/rounds/011/architecture.md)) and Marginalia the Bookworm, who
  reads from *The Journey*, at The Old Bookshop ([round 013](docs/rounds/013/architecture.md)). The Rift is sealed until those five are complete ([round 014](docs/rounds/014/architecture.md)) and holds the boss, Errata, an infohazard in glitched mixed language who reviews every earlier vocabulary file ([round 015](docs/rounds/015/architecture.md)). New encounters are content only ([round 006](docs/rounds/006/architecture.md)). Defeated saveable NPCs can be saved to the player's party ([round 021](docs/rounds/021/architecture.md)) and talked to again anywhere ([round 022](docs/rounds/022/architecture.md)). The autonomous run's backlog
  is in [`docs/autonomy/STATE.md`](docs/autonomy/STATE.md).
- **Tone.** The narration prompt carries the style guide (Pratchett's manner, no internet slang since [round 128](docs/rounds/128/architecture.md)) and neither NPCs nor the
  grader's feedback give the answer away ([round 007](docs/rounds/007/architecture.md),
  [round 008](docs/rounds/008/architecture.md)), nor offer the answers as a menu to pick from
  ([round 012](docs/rounds/012/architecture.md)). The Spellbook hides meanings during encounters and on due cards
  ([round 017](docs/rounds/017/architecture.md)).
- **Next.** The owner plays the app in the Simulator and reviews the Italian content
  ([round 004 open items](docs/rounds/004/findings.md#open-items),
  [round 003 open items](docs/rounds/003/findings.md#open-items)).

## Addendum 2026-12-18: the hosted server answers again after a sleep (the owner, no round)

The title said "The server did not answer at https://parallang.onrender.com" at once and on every reload, while Render
showed the service Live. Render's log showed the cause: on its free instance each language's curriculum took about 18 s
to load (six languages, about two minutes). The server opens its port first and reads the curricula in the same
start-up code, so for those two minutes a woken server took the request and could not answer it. Render's proxy then
answered with an error the page cannot read, which the page reports as "did not answer".

- **The start.** Most of a curriculum's load was checking every authored example against the vocabulary's patterns
  (`compileObjective` in `server/src/road/curriculum.js`). The production server skips that check (`checkExamples`,
  set false in `server/server.js` when `NODE_ENV` is production); the tests still run it for every language. Here the
  six curricula load in 0.43 s, where they took about 10 s, and a production start listens and answers health after
  about 1 s.
- **The retry.** The title's first call (`initialize` in `client/src/stores/gameStore.js`) tries again every 5 s for up
  to 2.5 minutes when the server gives no readable answer or a 502, 503 or 504 (`WAKE`, `wakingError`), the title
  saying "Waking the server…" all the while. Other errors show at once, as before.

Tests pass (client 623, server 786). Not seen on Render.

## Addendum 2026-12-12: the Monk's hearts fill together, and a shorter card (the owner, no round)

The owner: a new player does not know about hearts, and "your hearts and their hearts are filled in synchrony". The two
rows of the Monk's meeting now fill together, from one shared count (`harmonyShared`, `harmonyTo` in
`server/src/learning-service.js`):
- Each objective done, in the language or in English, fills one heart on both sides.
- A question in the language with a critical primed fills one more on both (`HARMONY_CRITICAL`). A question alone fills
  nothing.
- A perfect breath fills half a heart on both.
- The meeting is complete when the hearts are full. A meeting begun before this goes on from its fuller side.

The narrator's prompt says the hearts fill together (`prompts/encounter/duel_harmony.txt`). The Monk is no longer
nudged to ask a question ("To fill their hearts…").

The meeting's rules card has three lines (`rulesCard` in `client/src/intros.js`): "Fill your hearts by completing the
objective."; the critical line, with what a primed critical does; "A perfect breath while you wait fills half a heart."

Tests pass (client 621, server 786). Seen in the built client at phone size (`monk-check.mjs`): the card with its three
lines, and one answer that met all three objectives filled both rows to 3 and completed the meeting. The check's
`finish` step (a second answer) no longer applies. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-12: recorded sword clashes (the owner, no round)

The owner: "the ding sounds get a bit annoying". Blades meeting were a synthesized ring (sine partials); they are
recordings now. Six CC0 sword clashes from freesound.org (Bird_man, JohnBuhr, loudernoises, Christopherderp ×3), each
cut to its first blow, faded, matched in loudness and saved as mono MP3 (7 to 10 KB each), are in
`client/public/sfx/sword/` with their credits in its `CREDITS.md`. They were taken from copies in public GitHub
repositories, because freesound.org is not reachable from the cloud session. The ambience fetches them when it starts
(`AMBIENCE.clashes`, `loadClashes` in `client/src/ambience.js`). A parry plays one at random, never the same one twice in
a row, at 0.92 to 1.08 of its rate. The critical's ring and the fall's two clinks are recordings too. Before the
recordings are in, or where they cannot be fetched, the old clang stands in at 0.6 of its gain.

Quieter: measured in Chromium with a K-weighting filter over the first 300 ms, the old clang is about −16.5 dB and the
recordings at `gain` 0.55 are −20 to −25 dB (3.5 to 8.5 dB quieter).

Tests pass (client 621, with the recordings' loading, pick, rate and gain). Checked in the built client at phone size with
the music on (`client/scripts/sword-sound-check.mjs`): the six files are fetched (200) and decoded, a parried blow
starts one of them at rate 0.94 and no synthesized ring. Not heard: the cloud session has no speakers. **Merged to
`main` and deployed** on the owner's word.

## Addendum 2026-12-12: the reply box waits for the objective (the owner, no round)

Some players did not scroll down to the Objective box and did not know what to answer. The box the player writes in
keeps its room but stays hidden until the Objective box has come into view as far as its heading (`REACH_ROOM`, 32 px,
in `client/src/components/DialoguePanel.jsx`), or is above the view; then it fades in and stays for that conversation.
Reaching the bottom of the text is not needed. After 15 s without it (`OBJECTIVE_NUDGE_MS` in `DungeonScreen.jsx`,
counted once the rules card is closed), a gold arrow bobs in the bottom right corner, pointing down; a tap on it scrolls
to the Objective (`.objective-nudge` in `client/src/index.css`). A text with no layout to measure counts the box as
seen. The browser checks' `say` scrolls to the Objective first (`client/scripts/lib/play.mjs`).

Tests pass (client 618, with the box's reach). Seen in the built client at 390 × 560
(`client/scripts/objective-reach-check.mjs`): the reply box hidden with the Objective below the view, the arrow at
15 s, the box shown after a tap on the arrow and kept when scrolled back up. At 390 × 844 the Objective is in view at
once and nothing waits. Not seen on a phone. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-12: words in the breathing, runes on the sword (the owner, no round)

- **The breathing's words.** A Spellbook word pulses in the middle of the circle at each turn: the word in the
  language at the best moment of the breath in (pale blue), its meaning at the best moment of the breath out (gold).
  Each comes up in a quarter of a second, a little large, and fades before the next turn (`wordPulse`, `BREATH_WORD`
  in `client/src/components/BreathGame.jsx`). One word a breath, from Word Pop's stack (never seen first, then the one
  seen longest ago); a word counts as seen once its meaning has shown (`markPopped`). The words are those of the wait
  games (`loadWaitWords`), in the Monk's meeting, the "While you wait" breathing, the road's breathing and the
  Minigames' Breathing. A soft dark shade under each word keeps it legible over a bright sky.
- **The sword.** The blade is broader (84 mm, it was 52) with a wider fuller, and runes are inlaid in brass down the
  fuller on both faces: ᛈᚨᚱᛟᛚᚨ, "parola" (word) in the Elder Futhark, mirrored on the far face so that it reads
  rightly from either side (`RUNES`, `INSCRIPTION` in `aesthetic/src/scene/sword.js`). They are straight strokes in
  the sword's one mesh. The characters' swords carry them too.

Tests pass (client 616, aesthetic 156, with the words' pulse and the runes). Seen in the built client at phone size:
the runes read as runes on the held sword by day and at dusk; in the Minigames' Breathing "ciao" pulses at the breath
in, "hello" at the turn, "buongiorno" at the next breath in; `monk-check.mjs` passes with the words over the
conversation. Not seen on a phone. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-11: two levels, half or all of each line (the owner, no round)

The title asks the level with two choices (`LEVELS` in `client/src/display.js`): "I've never spoken it", half of each
line in the language (it was 30 %), and "I've spoken it before", every line (it was "I'm comfortable with basic
sentences"). "I can say a couple of things" (half) is gone; a slot that said it plays as one that has spoken it
(`levelOf`). Tests pass (client 613); seen on the built title, where "never spoken it" sets the slot's share to 50 %.
**Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-11: the three classes side by side (the owner, no round)

The class choice shows the Knight, the Ninja and the Monk in one row of three boxes of one size (`.class-options` in
`client/src/index.css`), on the title and in the menu's Class; the Monk no longer stands alone below. Tests pass
(client 612); seen on the built title at phone size. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-11: the classes in a few words (the owner, no round)

The class choice's lines are short: the Knight "Speed-based sword fighting.", the Ninja "Precision shuriken throwing."
(the owner gave the Knight's and asked for one as short for the Ninja), the Monk "Choose Peace." (`CLASSES` in
`client/src/display.js`). Tests pass (client 612); seen on the built title. **Merged to `main` and deployed** on the
owner's word.

## Addendum 2026-12-11: the class choice: the Monk in the middle, and a note that it can be changed (the owner, no round)

A class alone on the last row of the choice (the Monk) stands in the middle, as wide as the others (`.class-options` in
`client/src/index.css`), on the title and in the menu's Class. Under the title's choice: "You can change your class at
any time, in the menu under Class." (`note` of `ClassChoice`; the owner said "in the game settings", and the class is
changed in the menu). Tests pass (client 612); seen on the built title. **Merged to `main` and deployed** on the
owner's word.

## Addendum 2026-12-11: the redwood start undone (the owner, no round)

The owner: the redwood rule is too complicated. `server/src/road/terrain.js` and its tests are as they were before the
two addenda below on the redwoods: a road starts in its seed's biome (`startBiome`), in the home disc of 2026-12-05.
Tests pass (server 786, aesthetic 155, client 612); two new roads in the built client start in Blossom Groves.
**Merged to `main` and deployed** with the addendum above.

## Addendum 2026-12-11: the Monk's line on the class choice (the owner, no round)

The Monk's description on the title and in the menu's Class reads "Choose Peace." (`CLASSES` in `client/src/display.js`).
Tests pass (client 612). **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-11: the starting redwoods, smaller and with a forest's outline (the owner, no round)

The owner: the starting biome "looks like it just draws a big circle". The home region (`homeOf` in
`server/src/road/terrain.js`) is a core of `BIOME.home` 400 m (it was 620), and its edge is pushed further out, never
in, by a lobe noise (`BIOME.reach` 380 m at most, lobes `BIOME.lobe` 460 m across) over a margin of `BIOME.edge` 300 m
(it was 380). Seen from above for seeds 4242, 77 and 9, the redwoods are a lobed patch, smaller than the old disc.
Roads already under way change round their start again. Tests pass (server 786, aesthetic 155, client 612); two new
roads in the built client start in the Redwood Forest. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-11: a hint that the class can be changed (the owner, no round)

The hint about classes reads "You can change classes whenever you like, in the menu under Class." (`client/src/hints.js`).
It replaces "Your class sets your weapon and your mini game." The owner asked for "in the settings"; the class is changed
in the menu's Class, so the hint names that. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-11: a third class, the Monk, whose meetings are in harmony (the owner, no round)

- **The class.** The Monk is the third of `CLASSES` (`client/src/display.js`: weapon `none`, game `breath`,
  `harmony: true`), offered on a new game's title and in the menu's Class, with an ensō for its mark
  (`ClassSheet.jsx`). It draws no weapon: the 3D view shows no duel for it (`duelEncounter` in `DungeonScreen.jsx`),
  and its turns play no exchange of blows (`fightPendingOf`).
- **Hearts that fill.** Each answer asks for `harmony: true` with `duel: true`. Nobody loses a heart; the same exchange
  fills them (`harmonyOf`, `duelTurn` in `server/src/learning-service.js`): each of the first three objectives met, in
  the language or in English, fills one of the player's; a question fills one of the character's, two with a critical
  primed. A perfect breath in the wait game fills half a heart, once an answer, on the emptier side (the character's on
  a tie; `duelHit` with `harmony`). The meeting is complete when both sides are full. The hearts filled are kept apart
  from the sword duel's (`harmonyPlayer`, `harmonyFoe`), and nobody is beaten.
- **The look.** Both rows of hearts stand whole as at a duel's start, and a turmeric glow fills them over the top, in
  halves, glowing in when a turn has been shown (`HarmonyHearts` in `DialoguePanel.jsx`, `.harmony-glow`).
- **The game.** The Monk breathes while it waits (BreathGame, as it is). Its first breathing is told by a card as short
  as the other classes' (`monk_wait` in `client/src/intros.js`).
- **Told once.** The rules card's Monk version is "The meeting" (`rulesCard` with `monk`, event `harmony_rules`), shown
  as the first such conversation opens. The question nudge reads "To fill their hearts, you must ask them a question
  back!". The correction card says English fills a heart all the same. Two hints and the Minigames' Breathing name it.
- **Zen.** Where a duel's character says "a good hit", the Monk's says something of Zen: the narrator gets the meeting's
  template (`prompts/encounter/duel_harmony.txt`) and two notes drawn each turn from `ZEN` (`server/src/zen.js`: Yunmen's
  "every day is a good day", ichi-go ichi-e, wabi-sabi, Suzuki's beginner's mind, Nan-in's cup, Bashō's frog, Dōgen,
  Hakuin's one hand, Joshu's Mu, the kyōsaku and others).
- **Not done.** The demo's class rounds have no Monk version: a Monk in the demo plays Word Hockey there.

Tests pass (server 786, with `server/test/harmony.test.js`; aesthetic 155; client 612). `client/scripts/monk-check.mjs`
played three times (seeds 4242, 77, 9 to the end, 21): the rules card comes up with the conversation, the breathing's
card after the first answer, a release at the breath's turn fills half a heart, the meeting completes with both sides
full, and no stray popup shows. Not seen on a phone. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-11: the rules card up front again, the voice held for it, the critical aglow (the owner, no round)

- **Up front.** Waiting for the text to be read (the addendum below on the rules card) held the card back until after
  the first answer on the owner's phone. It is up again as the conversation opens. The character's line is not read
  aloud while it is up; it is read once Got it closes it (`rulesOpen` in `EncounterSheet`,
  `client/src/components/DungeonScreen.jsx`).
- **Shorter.** The block (or dodge) line ends at "Each thing not done costs you a heart."; "Once all of it is done,
  anything you say blocks." is gone (`rulesCard` in `client/src/intros.js`).
- **Aglow.** Every "critical" on the card glows yellow and pulses as the primed critical does in the game
  (`glowCritical`, the `duel-primed` style).

Tests pass (client 610, with a test that nothing is read while the card is up). `first-cards-check.mjs` passes for the
Knight and the Ninja. Not seen on a phone. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-11: the trailer says Journathan Returns (the owner, no round)

The owner asked for the trailer and its page on the portfolio to carry the game's name, Journathan Returns (the game
itself was renamed on 2026-12-06). The trailer's last card now reads **JOURNATHAN RETURNS** on two lines, JOURNATHAN over
RETURNS, in the same lettering and at the same size as INKSPORE had; the two white lines part further (162 px from the
middle at 1280 x 720, 92 for one line) to frame both (`title.mjs`). Its files are `client/public/trailer/journathan-returns-trailer.*`
(`portfolio.json` and `assemble.sh` follow). As with the Inkspore card, the trailer is the previous one up to its
keyframe at 36.8 s, joined without re-encoding to a newly filmed ending: the spores in the shaft, filmed with
`descent.mjs` at commit 1d0687c1 (the game has changed since and the script no longer reaches the shaft on `main`),
in headless Chrome on software WebGL in a Linux container, with the card laid over them. It is 43.9 s, 1316 frames, as
before. The poster (a frame at 3 s) is unchanged. The portfolio's trailer page moved to
`marcellobarylli.github.io/journathan-returns-trailer/`; `/inkspore-trailer/` and `/parallang-trailer/` forward there.

## Addendum 2026-12-11: every road starts in the redwood forest (the owner, no round)

The owner: "the redwood forest is by far the nicest". `startBiome` (`server/src/road/terrain.js`) returns the redwood
forest for every seed; it had picked one of the eight lowland biomes from the seed (2026-12-05). The seed still shapes
everything else. A road already under way also changes round its start, since the land there is a function of the
seed and the starting biome. The models test uses a jungle chunk away from the start (the redwoods have no model).

Tests pass (server 782, aesthetic 155, client 610). The start seen in the built client: "Redwood Forest". **Merged to
`main` and deployed** on the owner's word.

## Addendum 2026-12-11: the character's speech box; the games' cards say where the word is (the owner, no round)

- **Speech box.** A character's line and its translation stand in a box of their own: dark, a bevelled gold frame, the
  name on a gold tab over its top edge and the 🔊 on the frame at the right (`.npc-box` in
  `client/src/components/DialoguePanel.jsx` and `client/src/index.css`). The narrator's paragraph stays outside it.
- **Where the word is.** Word Slash's card: "Translate the word above your opponent by tapping the correct answer at the
  bottom. Be fast to strike. Too slow or wrong, and you get hit." (the owner's wording). Word Pop 3D's: "A word appears
  above your opponent. Flick the shuriken with its translation at them. Circle your thumb to curve it. Miss, and you
  get hit."

Tests pass (client 610); `first-cards-check.mjs` passes and takes a picture of the speech box (`02b-speech-box`). Not
seen on a phone. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-11: the class games' cards cut short (the owner, no round)

The owner found the Word Slash card too long. Both cards are now one or two lines (`slash_wait` and `throw_wait` in
`client/src/intros.js`). Word Slash: "Tap the right translation fast to strike. Too slow or wrong, and you get hit."
Word Pop 3D: "Flick the shuriken with the right translation at your opponent. Circle your thumb to curve it. Miss, and
you get hit." Tests pass (client 610); `first-cards-check.mjs` passes for both classes. **Merged to `main` and
deployed** on the owner's word.

## Addendum 2026-12-11: the rules card waits for the text to be read (the owner, no round)

The rules card came up as the conversation opened, while the character began to talk. It now waits until the player
has read the text to its bottom: a scroll that ends there, or a tap while there; a text that fits the panel counts as
read. It also waits for the character to finish: every word of the line has appeared and the voice has been quiet for
`RULES_QUIET_MS` (1.5 s) (`rulesAt` in `EncounterSheet`, `client/src/components/DungeonScreen.jsx`). Its Got it button
no longer takes the focus, so typing that has begun stays in the reply box.

Tests pass (client 610). `client/scripts/first-cards-check.mjs` passes for the Knight and the Ninja, and with `short`
(the panel dragged low, the text scrolled to its bottom). Not seen on a phone. **Merged to `main` and deployed** on the
owner's word.

## Addendum 2026-12-10: cards shown once, "Objective", hints while loading (the owner, no round)

- **The class games' cards.** The first Word Slash (the Knight) and the first Word Pop 3D (the Ninja) of a game are told
  first, by a card over the whole view with a Begin button (`slash_wait` and `throw_wait` in `client/src/intros.js`;
  `tellOr` in `client/src/components/DungeonScreen.jsx`). The demo's class rounds show the same card after their new
  words (`DemoRound.jsx`).
- **The rules card.** The grey lines under the objectives (answer in the language as far as you can; how a blow is
  blocked or dodged, primed and struck) are gone from the box. They are a card shown once: at the first conversation
  ("How to answer"), at the first duel ("How the duel works"), or both at once ("How a conversation works")
  (`rulesCard` in `intros.js`, `RulesCard` in `DungeonScreen.jsx`). The slot remembers both with the other cards.
- **"Objective".** The heading over several open objectives read "In your answer".
- **Hints.** A hint stands under the line while something loads: the travel captions (road and dungeon), "… is getting
  ready to talk…" on the road's card and a site's, and "Finding the road…" (`client/src/hints.js`,
  `LoadingHint.jsx`). The first hint of a page is the Game guide, the second the critical; after them one is drawn
  from the pool of 16, never the one just shown.

Tests pass (client 610). `client/scripts/first-cards-check.mjs` (built client, phone size, `knight` and `ninja`) sees
the hint, the rules card, the game's card and Begin starting the game; the other browser checks count the new cards as
read (`TOLD` in `client/scripts/lib/play.mjs`). Not seen on a phone. **Merged to `main` and deployed** on the owner's
word.

## Addendum 2026-12-07: a nudge to ask a question (the owner, no round)

After two duel turns in a row whose answers asked no question (the verdict's `duel.asked`), a popup reads "In order to
strike, you must ask them a question back!" with an OK button. It shows once the second turn's "Turn Results" and
exchange have played (`QuestionNudge` in `client/src/components/DungeonScreen.jsx`). A question resets the count, and
so does the popup (`noteTurnQuestion` and `QUESTION_NUDGE_TURNS` in `client/src/stores/gameStore.js`). The count lives
for the session and runs across conversations.

Tests pass (client 604, with a new one in `camera-wiring.test.jsx`). Not seen on a phone. **Merged to `main` and
deployed** on the owner's word.

## Addendum 2026-12-06: reviews while a gate waits, black into and out of the legacy dungeons, a clear view after the leap back (the owner, no round)

- **Somebody at every review.** While a streamlined gate waits (Ta Prohm's, Angkor Wat's), the other sites offer a review.
  `streamline` (`server/src/road/service.js`) dropped the conversation on arrival, and the site said "Nobody is waiting
  here any more". A review now stands. A lesson or a unit left waiting when a gate comes due becomes a review.
- **Through black.** A walk into a legacy dungeon, or out of one, fades to black, changes the place behind it and fades in
  once the new view has drawn (`roadVeil` and `VEIL` in `client/src/stores/roadSlice.js`, `.place-veil`). Further in, from
  one part of a gate to the next, the camera walks as before.
- **Down from the sky.** Out of a dungeon the camera starts 46 m over the next site and flies down (`roadArrival: 'arrive'`).
  After a pull that ends a gate it comes down at the gate's site, and the follower rises once it is there.
- **The clear view.** While the Ninja is leapt back, nothing of the world between the eye and the character is drawn but
  the ground (`client/src/scene/clearSight.js`, `setClearView` in `aesthetic/src/ps1/material.js`, `cleared` in the
  shader). It holds on the road and in every legacy dungeon. What is fought with is kept (`keptInView`).
- **The slump.** A beaten character keeps its slump while it sinks. The first fix (ef6ff52a) did not work: the sinking
  figure is no longer among the view's `figures`.
- **The answer panel and Word Pop.** The "Assessment" summary is shown only when no correction and no objective line says
  it. Two words that share a meaning (ciao, salve) are never dealt in one turn.

Checks: `client/scripts/place-veil-check.mjs` (the built client) and `client/scripts/clear-sight-check.mjs` (every site of
every dungeon and 24 of the road, pictures with the clear view off and on), in Chrome; **not on a phone**.

**The Top of the Bakan.** At Angkor Wat's last site the keeper stood on the steep stairs under the camera and was not seen
(the place was chosen when a keeper was a beam of light). The keeper now stands in the Bakan's west door, and the camera
in the porch behind it looks out past them over the site. The Bakan's four porches were solid and are now passages
(`buildTemple` in `aesthetic/src/scene/temple.js`).

## Addendum 2026-12-06: a follower of the void is a duel nobody is hurt in, lore only, one answer long (the owner, no round)

- **The class's game.** A follower of the void is fought as any duel: the Knight plays Word Slash and the Ninja the 3D
  Word Pop while the reply is awaited, and the exchange (the block or the dodge, the strike) is played after it. Word
  Hockey is gone from these meetings (`startBreath` in `client/src/components/DungeonScreen.jsx`).
- **A black cloud for a sword.** The follower holds a churning black cloud where a sword would be (`createVoidCloud`
  and `VOID_CLOUD` in `client/src/scene/duel.js`). A blade that meets it booms low (`AMBIENCE.sword.voidClash` in
  `client/src/ambience.js`: a thud from 95 to 30 Hz, a ring at 82 Hz and a low rush of air) in place of the clang.
- **No harm.** The follower's hearts are black and always whole (`.duel-side.foe.void`), and so are the player's. The
  server gives a follower's encounter a duel that never changes (`voidDuelOf`), the client sends neither the wait
  game's hit nor its wound, and the server refuses both ("takes no harm"). A strike is played; the follower never falls.
- **Lore only, one answer.** A follower asks nothing of the curriculum: no objectives are picked (`followerAfter` and
  the descent's and the finale's second conversations in `server/src/road/service.js`), the definition has none
  (`buildRoadDefinition`), and nothing is recorded when it ends. The player's one answer ends the meeting
  (`lightTurn` with `voidFoe` in `server/src/learning-service.js`). The narrator is told this is the last reply and
  that the duel is fought against a cloud (`prompts/encounter/duel_void.txt`; `prompts/system/void.txt` no longer
  speaks of an exercise). 2026-12-06 (the owner, later): the follower asks the player nothing at all (no name, no question; `prompts/system/void.txt`), and the panel says only "Ask Hub what is happening." (no advice line, no rules line).
- **Above ground and in the Hollow.** The descent's follower is met twice, on the road and below, and both meetings are
  fought so. The Hollow's scene hands its follower to the view (`figure` in `aesthetic/src/scene/hollow.js`), and the
  duel and the 3D Word Pop move into the Hollow's scene while the conversation there is on (`duelBelow` in
  `client/src/scene/roadView.js`, `setScene` in `duel.js` and `wordThrow.js`). The finale's road below has no duel
  view: there the wait game falls back to Word Pop.

Tests pass (server 780, client 598, aesthetic 155, mobile 320). A new check, `client/scripts/void-duel-check.mjs`, meets the descent's follower with the
Knight on the road and in the Hollow: Word Slash at the follower and its cloud, the strike played, the meeting over
after one answer, both sides' hearts at 3 of 3, no hit or wound sent. It reports no problems, as do `duel-check` and `word-throw-check`. Not seen on a phone, and
the bass clash not heard. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-06: the duel's last blow, the legacy dungeons' old figures, Micromort's walk and finding (the owner, no round)

- **The last blow is played.** A duel won by the wait game's last hit (`duelHit`) carried `won` without `struck`, so
  its exchange had a block's length (1.05 s) and no strike: the character fell at once. A won exchange is now always a
  strike (`exchangeOf` and the duel view in `client/src/components/DungeonScreen.jsx`): the strike plays, the fall
  starts at 1.55 s, the death stance holds, and the figure sinks when the player walks on, as before.
- **No old figures in the legacy dungeons.** A legacy dungeon entered from the road no longer builds the level's own
  figures at any site but the home one (`legacy` in `DungeonScreen.jsx`). A site the keeper leaves stays empty: neither
  the old figure nor the beacon comes back (`setKeeper` and `emptied` in `client/src/scene/levelView.js`).
- **Clash pitches an octave up.** The ten pitches of the clash run from 1.6 to 2.4 (`AMBIENCE.clangPitches`).
- **No "Read the reply" button** in Word Slash or the 3D Word Pop: each ends on its own.
- **Micromort Mountain.** The walk up the trail from Eduardo's ledge to the festival goes three times as fast (the
  level's `pace` in `levelView.js`, used by the director's `walk`). The mountain is found only once the player has
  finished a conversation with Bambieshart (`find.after` in `server/src/road/eggs.js`); then it takes a site of
  mountain ground as before.

Tests pass (server 780, client 596, aesthetic 155, mobile 320). `legacy-keeper-check` (now winning the gate as a duel, and checking that no other site holds a
figure and that the gate's site is empty once the keeper has left) and `word-slash-check` report no problems. A
scratch run of the Ninja winning by the 3D Word Pop's last hit shows the strike, then the fall. Not seen on a phone.
**Merged to `main` and deployed** on the owner's word.
## Addendum 2026-12-06: "Turn Results" is the heading alone (the owner, no round)

The flash after the wait game shows "Turn Results" and nothing under it: the lines on the blow, the strike and the
hearts lost are gone (`TurnResults` in `client/src/components/DungeonScreen.jsx`). The pinned hearts still blink what
the turn cost.

Tests pass (client 596). `ninja-check.mjs` reports no problems. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-06: the duel's block is the three objectives, then any statement (the owner, no round)

Strict checking on the road cost hearts for requirements the player could not see: each point of the character's line
left unanswered (`line_points`) cost a heart. That rule is gone. The duel's turn (`duelTurn` in
`server/src/learning-service.js`) now judges only the conversation's first three objectives, the ones shown at the
start (`DUEL_OBJECTIVES`):

- **While any of the three is open.** The answer blocks when all three are met, in Italian or in English. Each one
  still not met costs a heart, every turn, so an answer that meets none of three costs all three hearts. One met in
  Italian primes a critical. Met in English (the judge's `attempted`, now "done in any language"), an objective closes
  as corrected: half in the score, no words for the Spellbook.
- **Once all three are met.** Any statement of the player's own blocks, and none costs a heart (`stated` in the
  judge's reply). One in Italian (`stated_in_language`) primes a critical.
- **The attack is as before.** A question strikes for a heart. A question in Italian with a critical primed strikes
  twice. A blow that gets through spends the prime.

The judge's prompt (`prompts/language/grading_duel.txt`) and schema (`duelGradingResponseSchema`) lose `line_points`,
`answered_line` and `answered_in_language` and gain `stated` and `stated_in_language`. The narrator is told which
objectives are still not done and leads the player towards them without giving the answer. The rules line under the
objectives says the same (`DuelHearts` in `client/src/components/DialoguePanel.jsx`). Light checking is unchanged.

Tests pass (server 779, client 596 with the scroll fix merged, aesthetic 155, mobile 320). `duel-check`, `duel-gate-check`, `word-throw-check`,
`word-slash-check` and `ninja-check` report no problems. `duel-gate-check` had looked for a banner removed earlier
the same day; it now reads the keeper's hearts. `gate-check`, `gate-strict-check`, `wait-game-check`,
`exchange-check` and `beginner-check` stop on a timeout, the same before this change. Not seen on a phone. **Merged to
`main` and deployed** on the owner's word.

## Addendum 2026-12-06: the conversation scrolls under the finger again (the owner, no round)

The owner: "sometimes when I'm trying to scroll it jitters and doesn't scroll." The conversation's scroll pin
(`EncounterSheet` in `client/src/components/DungeonScreen.jsx`, `pinResting`) counted a scroll as the player's only
within a timer after a touch, and wrote the text back otherwise. On an iPhone the page hears of a flick's momentum late
when it is busy (the 3D view, a render; the road's weather renders the screen every 4 s), so the pin fought the finger.

- **A scroll the browser reports is kept**, however late it arrives. A bounce past an end is kept as the end.
- **The text is put back** only at rest (no finger on it, nothing scrolled for 0.7 s, `PIN_QUIET`) when its size changed
  or a box took focus. "Follow the reply" waits for rest too.

Tests pass (client 596, with a new test in `camera-wiring.test.jsx` that fails on the old pin). **Not seen on a phone.**
**Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-06: the Ninja's hit as seen, criticals in one motion, the demo's class games, a gate won at 0 hearts (the owner, no round)

- **No flash before Turn Results.** The conversation panel stays hidden from the game's end until Turn Results
  (`fighting` in `DungeonScreen.jsx` no longer waits for the reply to settle). `word-slash-check.mjs` watches every
  frame: 0 of 570 with the panel shown. With the old line put back it counted 7 of 352, so the watch catches the fault.
- **The shuriken's hit is what is seen.** In the default look a throw hits when more than half of the shuriken, as
  drawn, lies on the character's figure (`seenOn` in `client/src/scene/wordThrow.js`). A 14 × 14 grid of points on the
  shuriken's square is tested against the figure's triangles, put on the screen once. The aim is at the chest
  (`WORD_THROW.screen.at` 0.72). Three playtest agents threw about 1,900 shurikens:
  - The test agreed with the exact geometry in 1175 of 1199 landings and with the drawn pixels in 200 of 203, and in
    72 of 73 after the changes below. Every disagreement was within 0.06 of the half. The PS1 look's low resolution
    moves what is seen by up to 0.24 on an edge, which no test of the geometry can follow.
  - Throws at the dirt beside the feet counted as hits, through the ring of ground under the figure. The ring is now
    its own mesh (`figure-ground`, aesthetic `wardrobe.js` and `endless.js`), which neither counts nor sways in a duel.
  - A throw that passed beside the character flew on behind it, and its seal (drawn over everything) drifted onto the
    body. It now fades out in 0.06 s once it is past (`WORD_THROW.behind`) and comes back whole.
  - About 1 throw in 250 went through the character with no landing: the character's plane turned between frames.
    The crossing is now measured against the side the shuriken was on the frame before.
  - The test on the landing frame took a median 21 ms at a quarter of the CPU's speed. It now takes 7 ms (1.7 ms at
    full speed).
- **Voice at 70.** The voice volume's default is 0.7 (`VOLUME_DEFAULTS` in `client/src/display.js`). A save that held
  the old default of 1 is moved to 0.7 once (`voiceAt70`).
- **Criticals in one motion.** The Knight's sword sweeps across the character and back, a blow each way, 0.42 s apart.
  The Ninja throws two shurikens 0.25 s apart (`DUEL_CRITICAL_GAP` in `client/src/scene/duel.js`).
- **The held weapon over the weather.** The sword and the shurikens in hand are drawn in the transparent pass, after
  water and rain, so a tree or a pond no longer covers them. A probe of the draw order finds the sword last of 109.
- **Ten clangs.** Blades meeting in the middle clang at one of ten pitches, 0.8 to 1.2 times the old one, picked at
  random (`AMBIENCE.clangPitches` in `client/src/ambience.js`).
- **The demo plays the class's game.** Once the demo's spoken conversations are used up, an encounter is Word Slash
  for the Knight and the 3D Word Pop for the Ninja, played at the character until five right answers
  (`client/src/components/DemoRound.jsx`). A screen of the lesson's new words comes first, from the curriculum's own
  entries: part of speech, meanings, an example and a note (`popWords` in `server/src/learning-service.js`; no model
  is asked). The encounter's words go into the Spellbook when it is finished, so the pool grows as the road goes on.
  The class is chosen on the title, as in the full game. Word Hockey stays where the 3D game cannot be played, and
  for the model's own fallback. `demo-check.mjs` plays both classes through.
- **A gate won at 0 hearts.** In a gate (the legacy dungeons' tests) the duel ends when the character has no hearts
  left, whatever objectives are still open (`duelTurn` and `duelHit` in `server/src/learning-service.js`). The open
  objectives count as missed in the gate's score, so a gate passes only at its usual 0.8.

Tests pass (server 780, client 595, aesthetic 155, mobile 320). `word-throw-check`, `ninja-check`,
`word-slash-check`, `duel-check`, `minigames-check` and the new `demo-check` report no problems. Checks can run on
another build with `PARALLANG_DIST`. Not seen on a phone. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-06: the title reads "The Journey 2" (the owner, no round)

The title screen's heading reads "The Journey 2", and its play button "Journathan Returns (again)"
(`client/src/components/DungeonScreen.jsx`, `TITLE_NAME` and `TITLE_PLAY`). The browser tab reads "The Journey 2"
(`client/index.html`). The road keeps the name Journathan Returns everywhere else: the top bar, the world map and the
road's card (`ROAD_NAME`).

Tests pass (server 779, client 583, aesthetic 155, mobile 320). `welcome-check.mjs` and `title-reload-check.mjs` report
no problems. `title-check.mjs` stops at the play button, before and after this change, because it does not pick a level
for a new game. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-06: the minigames' new look: shields, the word in a grey box over the head (the owner, no round)

The owner: the Knight's answers drawn as shields, the word in a grey box over the character for both classes, and the
character itself as the shuriken's target. The old look stays as a developer switch; the new one is the default.

- **The word over the head.** The word hangs in a grey screen over the character's head, in both Word Slash and the 3D
  Word Pop: dark grey glass, a light rim with corner ticks and the word in Courier New, as the text panel draws its
  screen (`aesthetic/src/scene/sign.js`, the look `screen`, `createScreen`; `client/src/scene/wordThrow.js`
  `hangScreenOn`, `WORD_THROW.screen`). The box is 0.62 wide and rides 0.1 over the head, turned to the camera.
- **The Knight's shields.** Word Slash's three answers are shields: a shield's outline with a light rim, a grey face
  and the word in Courier New, green or red as before (`.word-slash.shields` in `client/src/index.css`).
- **The character is the target.** The Ninja's shuriken hits when it reaches the character's figure: within 0.2 of
  its middle across (scaled with the character) and from 6% up its height to the top of its head. The old target was
  the wider placard on the chest. The shuriken is unchanged.
- **The old look.** Settings, Developer: "Old minigame look" brings back the placard on the chest, the plain answer
  buttons and the placard as the target (`display.classicGames`, `setClassicGames`). It is offered in developer mode
  only.

Tests pass (server 779, client 583, aesthetic 155, mobile 320). `word-slash-check.mjs`, `word-throw-check.mjs`,
`ninja-check.mjs` and `minigames-check.mjs` report no problems. **Not seen on a phone.** **Merged to `main` and
deployed** on the owner's word.

## Addendum 2026-12-06: hearts in halves; the critical's two blows; the Ninja struck for a miss (the owner, no round)

The owner changed the cap of the addendum below the same day. Its "one heart a side a turn" is replaced by these rules
(`server/src/learning-service.js`, the comment at `DUEL_CRITICAL`):

- **Hearts in halves.** The wait game costs each side half a heart at most a turn (`DUEL_GAME_HEART`): Word Slash's
  wound and hit, the 3D Word Pop's miss and hit, each once an answer. The answer's own costs are not capped: a critical
  is two hearts again (`DUEL_CRITICAL`), so a turn deals 2.5 hearts at most.
- **A heart per point left unanswered.** The answer costs the player a heart for each point of the character's line
  it left unanswered (the judge's `line_points`), or one when it did not answer the line at all and no points were
  listed (`heartsLost` on the verdict and its correction). Two points missed and the game's wound cost 2.5 hearts;
  three points missed kill at once, and the conversation is started again (`BeatenNote`, `DUEL_LOST`).
- **The critical's two blows.** A critical is played as two exchanges: the first blow, then at 1.75 s
  (`DUEL_CRITICAL_AGAIN`) a second strike with no lunge before it (`from: DUEL_SLASH_FROM`), and the fall after it
  (`client/src/scene/duel.js` `play`; `duelLength` counts the second). The Knight strikes twice; the Ninja throws two
  shurikens. Turn Results says "Critical strike! Two blows" and what the turn cost each side ("You −1½ ♥"), from the
  hearts when the answer was sent (`sentHeartsRef`).
- **The Ninja struck for a miss.** In Word Pop 3D a wrong word, a short throw or a wide one lets the character's blow
  through: it lunges, the player is hit and the screen flashes red (`wordThrow.js` `miss`, `game.wounds`). The page
  sends one wound an answer (half a heart), as Word Slash does. The labels say "Wrong word! Marco strikes you: −½ ♥".
- **Half hearts drawn.** The pinned bar draws a half heart as its left half filled (`.heart.half`); its labels read
  "You: 2.5 of 3 hearts". A heart losing half its fill blinks as it was. The rules under the objectives say all this.

Tests pass (server 779, client 580, aesthetic 155, mobile 320). `duel-check.mjs` now beats the player with two answers
that answer nothing, starts again, and sees the critical's second blow and two hearts. `word-throw-check.mjs` sees the
character strike back after the wrong word with a red flash, and both sides at 2.5 hearts after the game (a hit, and
the misses' one wound). `ninja-check.mjs` sees a heart and a half of the character's blink (the question's strike and
the thrown word's half). `word-slash-check.mjs` sees both sides at 2.5. **Not seen on a phone.** **Merged to `main`
and deployed** on the owner's word.

## Addendum 2026-12-06: Turn Results and the exchange after the game; one heart a side a turn; beaten, start again (the owner, no round)

The owner: the animations back for the turn's results, a turn that costs each side one heart at most, the deflect
within 2 s, and a conversation started again when the player's hearts run out.

- **Turn Results, then the exchange.** Once the reply is in, the wait game is over and its wound and hit are with the
  server, "Turn Results" flashes over the view for 1.2 s (`TURN_RESULTS_MS`, `TurnResults` in `DungeonScreen.jsx`)
  with what the answer did: blocked or dodged, or the blow got through; the strike, the shuriken or the critical; the
  character beaten. Then the answer's exchange is played in the 3D view with the panel away (`.sheet.fighting`, for
  `duelLength`'s seconds): the Knight's block or the Ninja's dodge, the blow that gets through (with the red flash),
  the strike or the thrown shuriken, the critical, the fall. Then the panel is back and the hearts the turn cost
  blink (`PinnedHearts` holds while the fight is pending). The store's `fightBeat`, `foughtBeat`, `startFight` and
  `endFight` and `fightPendingOf` are back. The view keeps the camera stepped in from the game's end to the exchange
  (`setDuel`'s `pending`). No banner is shown in the text.
- **One heart a side a turn** (replaced the same day by the addendum above). A turn (the answer and the wait game played while its reply was awaited) costs each
  side one heart at most (`server/src/learning-service.js`). An answer that lets the blow through spends the turn's
  wound (`duelWoundTurn`); a question that strikes spends its hit (`duelHitTurn`), so Word Slash's wound or hit, or the
  3D Word Pop's hit, counts only on a side the answer did not already cost. A critical costs one heart as any strike
  (`DUEL_CRITICAL` is 1); it is still seen and named as a critical. The rules under the objectives say so.
- **The deflect within 2 s.** Word Slash's blow lands at 2 s (`SLASH_WINDOWS.hit`, was 2.5 s); a strike is still
  within 1 s. The border's step up is at half way (`index.css`).
- **Beaten, start again.** A player with no hearts left is beaten: the reply box gives way to a note and "Start the
  conversation again" (`BeatenNote`), which calls the same restart as Start over. The server refuses a duel's answer
  and a hit from a player with no hearts (`DUEL_LOST`).

Tests pass (server 778, client 580, aesthetic 155, mobile 320). `duel-check.mjs` is rewritten for it: each turn flashes
Turn Results with the panel away, plays the exchange (the blow through with the red flash, the block and strike, the
critical) and then blinks the turn's hearts; the critical takes one heart; two answers that answer nothing take the
last hearts, the note offers the restart, and the conversation starts again with three each. `word-slash-check.mjs`
sees Turn Results, the block, and the game's wound and hit blink 1 and 1, with the blow at 2 s. `ninja-check.mjs`
sees the dodge and the thrown shuriken after the game, and one heart of the character's blink (the thrown word's hit
capped). `word-throw-check.mjs` and `minigames-check.mjs` pass. **Not seen on a phone.** **Merged to `main` and
deployed** on the owner's word.

## Addendum 2026-12-06: the game is called Journathan Returns (the owner, no round)

The owner asked for every occurrence of the title to be set to Journathan Returns. The road's rename (from The Journey
2: Journathan Returns (again), commit 3e5d1d4 on `claude/sharp-wright-2k3cnk`) had not reached `main`; it is merged
here. Its change to `content/narration/guidebook.yaml` is dropped, because `main` removed the guidebook. The owner
then saw the title still read INKSPORE, so the game's name is Journathan Returns too: the title screen's heading
(two lines on a phone), the top bar, the page's and the home screen's names (`index.html`, `manifest.webmanifest`),
the welcome gate, the save file's error, the mobile app's header and name, its server messages, the server's CLI
messages, the game guide's prompt and the LICENSE. On the road the top bar no longer repeats the place's name under
the game's; in a dungeon it still shows the dungeon's. The world map's road label is one line now (no colon to break
at). Not changed: the trailer (`client/scripts/trailer/`, `client/public/trailer/`), whose last card and files still
say Inkspore until it is made again, and the history in the round records.

Tests pass: client 579, server 777 (a scene line's test still asked for "(again)"), aesthetic 155. The mobile
tests were not run (no mobile dependencies in this container). `minigames-check.mjs` passes. `title-check.mjs` sees the
new heading and button and then stops where it stopped before: it does not answer the learner's level question, so the
button stays disabled. **Not seen on a phone.** **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-06: the Ninja leaps back for its game (the owner, no round)

The owner: the zoom fix was right, but the 3D Word Pop (the Ninja's game) was a better challenge from the old
distance. So while it is played the camera does not step in (`ROAD_CAMERA.duel`, `FIGHT_STAND`). It leaps back
to 9 m from the figure, in an arc 0.9 m high over 0.6 s, and leaps forward the same way when the game is over
(`client/src/scene/leap.js` `NINJA_LEAP`). Both directors take `fight(on, { back })` and report `back`
(`roadDirector.js`, `director.js`); the views pass `back: wordThrow.playing`, also in the menu's Minigames. An
exchange asked for while the camera is back or in the air waits until it has landed (`heldPlay` in `roadView.js`
and `levelView.js`), so a dodge comes after the landing. No exchange is played after the reply at present, so this
is a safeguard. The placard grows with the eye's distance past 3.4 m (`WORD_THROW.placard.near`), so it keeps its
size on the screen: 1.08 m at 9 m, its width before the step in. A board that passes the placard's plane beside it
and lands is now "Wide!", not "Short!" (`board.crossed`): at 9 m a wild flick lands on the ground past the character.

Tests pass (client 579: a leap test in each director's tests). `ninja-check.mjs` now sees the arc (0.84 m over the
straight line at its top), the stand at 9 m with the placard grown 2.6×, and the leap forward after the game.
`word-throw-check.mjs` and `minigames-check.mjs` pass. Seen in Ta Prohm once by hand (Portia's gate, placard 2.9×, no
wall in the way). **Not seen on a phone.** **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-06: the menu's Minigames (the owner, no round)

The owner: every mini game in a Minigames tab of the menu, to play endlessly; a 3D game uses the current encounter
character, and where there is none, a character is made where the player is. The menu's Minigames row
(`DungeonScreen.jsx` `GameMenu`) opens a list (`client/src/components/Minigames.jsx`): Word Slash, Word Pop 3D, Word
Hockey, Invaders and Breathing. The game chosen is played with `ready` never set, so it does not end by itself, and
with nothing sent to the server: no hearts are won or lost. Stop ends it. A 2D game fills the screen under a bar with
Stop. A 3D game is played in the view with the panels hidden (`.app-shell.practising`). The views have
`setPractice({ on, weapon })` and `canPractise` (`roadView.js`, `levelView.js`). The opponent is the character at the
player's site if one is shown there. Otherwise it is a mannequin dressed at random (`sparring`), made at the site the
camera holds and dropped at Stop. Word Slash is played with the sword and Word Pop 3D with the shuriken, whatever the
class; the class's weapon is back after Stop. The 3D games are offered only where the camera stands at a site (not
over the title, in a cutscene or in a dungeon's overview). A lost Invaders starts again after 1.6 s
(`PRACTICE_AGAIN_S`, `WaitGame.jsx` `practice`). WordPop, WordThrow and WaitGame take `practice` for their status
line.

Tests pass (client 581: `minigames.test.jsx` is new; the menu's rows in `road-screen.test.jsx` include Minigames). The
new `client/scripts/minigames-check.mjs` passes. It covers a figure made at a site whose character is veiled, a dozen
Word Slash taps with the game still on, Word Pop 3D with the shuriken at the site's character, the three 2D games,
and Word Slash in a conversation with wrong taps that cost no heart and send no hit or wound. **Not seen on a phone.**
**Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-06: the hearts pinned to the top; no fight after the reply (the owner, no round)

The owner: the damage arriving after the wait game made it look as if the game had cost it. So the answer's exchange
is no longer played after the reply (the lunge, the parry or the blow, the strike, the fall, the red flash), and the
banner of the exchange is gone (`DuelLine`, `fightPendingOf`, `.sheet.fighting` and the store's `fightBeat` and
`foughtBeat` are removed; `duelView` in `DungeonScreen.jsx` keeps only the drawn swords and a primed critical). The
wait games (Word Slash, the 3D Word Pop) play as before. The Ninja's dodge and thrown shuriken (the classes' addendum,
below, merged the same day) were the answer's exchange too, so they are not played either; its shuriken stays in hand,
and its game is Word Pop 3D as before. The rules under the objectives keep the Ninja's words (dodge, throw).

- **Pinned hearts.** Both sides' hearts are in a bar at the top of the conversation's panel, under its header and
  outside the scrolling text (`PinnedHearts`, `DialoguePanel.jsx`; `.duel-bar`). The rules stay under the objectives.
- **What a turn cost blinks.** The hearts are counted once all of the turn is known: the reply is in, the wait game is
  over and its wound and hit are with the server (`settling` in `EncounterSheet`). The hearts lost on each side,
  summed from every source (the answer's block or blow, the question's strike or critical, the game's wound and hit),
  blink three times (1.35 s, `HEART_BLINK_MS`) and then show as lost. A new conversation shows its hearts at once.

Tests pass (client 566: the fight's two tests replaced by the hearts' test). `duel-check.mjs` is rewritten for it: each
turn blinks the right hearts (1 of yours for no answer; 1 of theirs for an English question; 1 of yours for a point
left out; 2 of theirs for the critical), with no exchange, flash or banner. `word-slash-check.mjs` sees the game's
wound and hit blink together (1 and 1) and now passes in full (its old step on the fight is gone).
`word-throw-check.mjs` passes. `ninja-check.mjs` now checks that no dodge or throw follows the reply, and that the
question's strike and the thrown word's hit blink together (2 hearts). After the merge with the classes: client 576,
aesthetic 155. **Not seen on a phone.** **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-06: classes, the Knight and the Ninja (the owner, no round)

A new game's title asks the class after the language and the level, with the Knight picked. The menu has its own row,
Class, which opens a sheet where the class can be changed at any time (`ClassSheet.jsx`). The class is each game's own
(`parallang.class`, a slotted key) and goes with a device link (`server/src/link-codes.js`). A game begun before
classes is a Knight's. The classes are `CLASSES` in `client/src/display.js`.

- **The mini games are the class's.** Settings' "While you wait" is gone. In a duel the Knight plays Word Slash and
  the Ninja plays Word Pop 3D; where there is no duel, Word Pop is played, its first game told by the Word Hockey card.
  The meditation and Space Invaders are no longer offered, and no walk is breathed. Choosing a class switches the
  games back on for a display that kept "Nothing".
- **The Knight** is the game as it was: the sword, the parry and the strike.
- **The Ninja** holds a shuriken in first person (`aesthetic/src/scene/shuriken.js`). It dodges the character's
  lunge: the eye steps 0.55 m right and ducks as the blade comes down, with a whoosh and no clang, and the character's
  cut follows through into the air. A question throws the shuriken: it spins to the character's chest, sticks there
  until the exchange ends, and a fresh one comes up into the hand (`client/src/scene/ninja.js`, `duel.setWeapon`). The
  conversation's lines say "dodge" and "throw a shuriken" for the Ninja.
- **Word Pop 3D's answers are shurikens** for the Ninja: a steel star with the word on a round paper seal, in Courier
  New as every sign (`createSign` kind `'star'`).

Tests pass (client 577, server 784, aesthetic 155, merged with the game guide), with `ninja.test.js`, `hero-class.test.jsx` and
`shuriken.test.js`. `client/scripts/ninja-check.mjs` (new) passes: the shuriken in hand, the shuriken answers, the
dodge, the shuriken stuck in the character, the menu's Class, and no mini game in Settings. `word-throw-check.mjs` now
plays as a Ninja and passes; `duel-check.mjs` passes. `word-slash-check.mjs` fails only its timing check, as before.
`word-pop-check.mjs` is superseded: its runs played Word Pop in duels, which no longer happens. **Not seen on a phone.**
**Merged to `main` and deployed** on the owner's word.


## Addendum 2026-12-06: Word Slash's strike within 1 s (the owner, no round)

The owner found Word Slash a bit too easy. A right tap now strikes within 1 s (it was 1.5 s); from 1 s to 2.5 s the
blades clash, and at 2.5 s the character's blow lands, as before (`SLASH_WINDOWS` in `client/src/scene/wordSlash.js`).
The border's step up is at two fifths of its swell (`word-slash-edge` and `word-slash-throb` in `index.css`), and the
wind's step at 1 s by default (`ambience.windup`). Client tests pass (567). `word-slash-check.mjs`, set to the new
window, passes but for "the text comes back once the exchange has been played" (755 ms), the headless timing step that
fails on this machine before and after. **Not seen on a phone.** **Merged to `main` and deployed** on the owner's word.
## Addendum 2026-12-06: the guidebook removed (the owner, no round)

The owner: with the game guide in, the old guidebook goes, with all its code. Gone: the menu's "Guidebook" row and
its panel (`Guidebook.jsx`), the "Entered in your guidebook" notes on cards and the menu badge's count of new entries,
`content/narration/guidebook.yaml`, the routes `GET /api/guidebook`, `POST /api/guidebook/read` and
`POST /api/guidebook/enter`, the service's entering and reading of entries, every view's `guidebook` field, the
store's `guideNote`, `guidebook`, `openGuidebook` and `enterGuide`, `isMinimalist`, and `guidebook-check.mjs`. A save
that still records entries loads without them (`learning-storage.js`). Passages and revelations are still saved as
told (`told`).

- **Kept, by the owner's choice.** The two cards that explain a waiting game the first time, "A breath while you
  wait" and "Word Hockey", keep their text in `client/src/intros.js`. Each is shown once per save slot, remembered in
  the browser (`parallang.introsTold`, a slotted key) instead of the save. A player who saw them before sees each once
  more.

Tests pass (server 777, client 573 with `intros.test.js`, aesthetic). The browser checks that read the guidebook lost
those steps. `word-pop-check.mjs` stops before its "Word Hockey" card: the Knight now plays Word Slash in that duel
(the classes, this morning), so Word Pop does not start there. **Not seen on a phone.**

## Addendum 2026-12-06: the game guide, a chat that reads the game's code (the owner, no round)

The menu has a "Game guide" row. It opens a chat where a player asks about the game ("is there a setting for…", "can
I…") and Claude answers from the game's code as deployed. It runs on `CLAUDE_API_KEY`, the key friends' encounters use
(round 183), on Claude Opus 5.5 (`GUIDE_CLAUDE_MODEL` changes it), with the API's refusal fallback on.

- **Read only.** Its four tools list, find, search and read files (`server/src/guide/source.js`); none writes, runs or
  fetches. They reach a fixed list of the repository's parts: the client's and the 3D scenes' source, the server,
  content, prompts, the docs' Markdown, the design notes and STATUS.md. Dotfiles, tests, binaries and files over 400 kB
  are left out. The Docker image now carries these files (`Dockerfile`, `.dockerignore`), so each deploy of `main`
  gives the guide that commit's code; `/api/health` says the guide's model and commit (`RENDER_GIT_COMMIT`).
- **The loop.** `server/src/guide/agent.js`: up to 10 rounds of tool calls, then one answer without tools. The page
  sends the conversation (`POST /api/guide`); the server keeps none of it.
- **Who.** The owner and friends. The public demo is refused (403), and without `CLAUDE_API_KEY` the route says so
  (503). At most 3 questions run at once (429 past that).

Tests pass (server 784 with `guide.test.js`, client 568 with `game-guide.test.jsx`). `client/scripts/game-guide-check.mjs`
(new) opened the panel at phone size with a faked answer: 0 problems. A real image build was checked for its files
(the client's source in, tests and `.env` out). **Tested with a fake Claude only; the first real call is the owner's
first question. Not seen on a phone.**

## Addendum 2026-12-06: moving the text changes nothing in the view (the owner, no round)

The owner's phone (the build deployed with the fixed zoom) still moved the view up as the conversation panel was pulled
up: the camera framed the strip the panel left free, and the player's sword stood at that strip's foot. The owner: no
camera difference when the text is moved; the panel-down view is right. A conversation panel the player drags is now
framed as if dragged down, whatever its height: `useInsets` in `client/src/components/DungeonScreen.jsx` gives
`dockInsets` (`client/src/scene/insets.js`) its `rest`, the bottom inset with the panel down (what is under the dock's
foot and the panel's strip, `sheetLimits(handle).min`), and that is the bottom inset. A side panel on a wide screen,
the title, the captions and the cards are framed as before.

Client tests pass (561). `client/scripts/panel-zoom-check.mjs` moved the panel's top from 60 to 240 to 814 px and read
the same framed part of the screen each time (its middle and height within 2 px) and the same 6.5 m; the shots show
the character and the sword in the same place. **Not seen on a phone.** **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-06: Word Slash is a race, seen and heard coming (the owner, no round)

Both sides swing as the words are dealt. A right tap within 1.5 s strikes first (the player's strike, as before). A
right tap from 1.5 s to 2.5 s meets the character's blade half way: the blades clash, nobody is hurt, and the word
counts as known. At 2.5 s the character's blow lands by itself ("Too slow", a wound, as a wrong tap's). The windows
are the owner's, the same for every level (`SLASH_WINDOWS`, `client/src/scene/wordSlash.js`). Only the first wound and
the first hit of a game change the hearts, as before.

- **Seen coming.** The character winds up its sword while the player reads (`duel.setWindup`, `DUEL_WIND`), and its
  swing goes on from there. The screen's border swells: soft gold through the strike's window, a step up at 1.5 s, then
  amber to red with a quickening throb to the blow (`.word-slash-edge`, `index.css`). It follows the game's own clock
  (a paused animation set each frame), so a slow frame cannot put it out of step. There is no clock or bar.
- **Heard coming.** A wind rises with it: a band of noise swept up and swelling, with a step at 1.5 s
  (`ambience.windup`, `AMBIENCE.wind`), on the Effects volume. A tap stops it at once.

- **The words cycle** whatever happens: a strike, a clash, a wrong tap or a late blow sends the word to the bottom of
  the stack (`toBottom`, `wordThrow.js`), so every other word comes before it again (before, a missed word stayed on
  top and came back two words later).
- **Courier New on every sign**: the 3D Word Pop's boards too (`SIGN.font`, `aesthetic/src/scene/sign.js`). The
  placard at half the size came from another session the same day (its addendum: no text over Word Slash, a
  half-size placard in Courier New); the two were merged with the placard halved once (0.41 m).

Tests pass (client 567, with `wordSlashRace.test.js`, the cycle's test and the wind's test; aesthetic 152). `word-slash-check.mjs` checks the late
blow, the clash, the border's swell (soft at 1.40 s, full at 2.52 s) and no clock; it still fails at "the text comes
back once the exchange has been played" (about 600 ms), as before this change. Its taps now wait for fresh words, as
a headless screenshot takes longer than the race. **Not seen or heard on a phone.** **Merged
to `main` and deployed.**
## Addendum 2026-12-06: no text over Word Slash, a half-size placard in Courier New; the turns not kept (the owner, no round)

The owner asked to drop the line of instructions over Word Slash and the label of the translation after a tap, for a
placard half the size now that the camera stands at 3.4 m, and for Courier New on it and on the answers.

- **No text.** `WordSlash.jsx` shows no instructions and no label after a tap ("Hit! … = …", "Clash!", "Too slow:",
  "Wrong:"). The buttons' colours say what was right: the right answer green (also when the blow landed for want of a
  tap), a wrong tap red. "Read the reply" still comes once the reply is in.
- **The placard.** 0.41 m wide (`WORD_THROW.placard`, for Word Slash and Word Pop 3D alike). Its word is in Courier New
  and goes onto two lines past 7 letters (`SIGN.looks.target`: `font`, `per`; `signLines(text, per)` in
  `aesthetic/src/scene/sign.js`). Word Slash's answers are in Courier New too. Headless Chromium here has no Courier New
  and drew a fallback monospace.
- **Turns, not kept.** This session also made Word Slash turn based (an untimed strike, then a deflect against a
  sword held raised, with a red guard and a 4.5 s bar). Another session meanwhile made it a race (the addendum above),
  and the owner chose the race. The turns are in this branch's history (commit 82d26c4) and were not merged.

Tests pass (client 566, aesthetic 152). `word-slash-check.mjs` passes (0 problems): it now checks that a tap shows no
text and the right answer goes green, and its wait for the next round also stops when the reply lands between two
rounds (the race then ends with no last tap). `word-throw-check.mjs` and `panel-zoom-check.mjs` pass. **Not seen on a
phone.** **Merged to `main` and deployed** on the owner's word.


## Addendum 2026-12-06: the zoom does not follow the panel; the camera steps in for a fight (the owner, no round)

The owner's phone zoomed out whenever the conversation panel was pulled up, and the view was right with the panel
dragged down. In Word Slash and the 3D Word Pop the camera stood too far from the character and from the player's
own sword.

- **The zoom.** The road's hold stood back so that 5.1 m round the figure fitted the screen's share that no panel
  covers (round 247): 6.5 m with the panel down, up to 14 m with it up. The distance is now the whole screen's, 6.5 m,
  whatever the panel (`framing` in `client/src/scene/roadDirector.js`). The panel still moves the view's middle into
  the strip it leaves. The player's sword is sized to at least 60% of the screen's height (`DUEL_LOOK.least`,
  `duel.js`), so a panel pulled up no longer shrinks it to a sliver.
- **The fight.** While Word Slash or the 3D Word Pop is played, or an exchange of the duel is played, the camera steps
  in: on the road to 3.4 m, looking at 1.25 m over the feet (`ROAD_CAMERA.duel`, `director.fight`); in a dungeon to
  3.2 m from the site (`FIGHT_STAND` in `director.js`). It steps in over 0.5 s (0.8 s in a dungeon) and back over
  0.9 s (1.1 s). The player's sword is held nearer the eye (`DUEL_LOOK.near`: three quarters of the frame high, its
  grip further into the lower right corner; `duel.setNear`).
- **The 3D Word Pop.** The placard is 0.82 m wide in place of 1.08 m (`WORD_THROW.placard`): at 3.4 m it reads larger
  than 1.08 m did at 6.5 m, and 1.08 m hid the character. A throw's speed, gravity, curve and wide margin scale by
  the eye's distance to the placard over 6.26 m (`WORD_THROW.depth`, `board.k`), so a flick does on the screen what it
  did before. `word-throw-check.mjs` now picks Word Pop 3D by `waitPick: 'throw'` (the experimental switch is gone).

Client tests pass (559). `client/scripts/panel-zoom-check.mjs` (new) read 6.50 m with the panel up, half way and down,
and saw the camera stepped in during Word Slash. `word-throw-check.mjs` and `duel-check.mjs` pass.
`word-slash-check.mjs` fails one timing check ("the text comes back once the exchange has been played", 787 ms); it
failed the same way before this change (799 ms), because it measures after a slow headless screenshot. **Not seen on a
phone.** **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: every point answered, or a heart; the player's scroll wins (the owner, no round)

- **Every point answered.** The duel's judge lists the points the character's line raised (`line_points`: each
  question, and each thing said that calls for a response, marked `addressed` by meaning, slips allowed;
  `grading_duel.txt`, `schemas.js`). An answer that leaves one out lets the thrust through and costs a heart, and drops
  a primed critical (`duelTurn`, `learning-service.js`). The narrator is told which points were missed and names them
  in character, without the answer (`duelExchange`). An assessment without the list is judged as before. Light
  checking is unchanged. **The real grader was not called:** how well it lists points is untested.
- **The player's scroll wins.** A reply arriving under a finger, or within 1.8 s of one, moved the text to the reply
  and reset the scroll's pin, so the player's scroll was snapped back (`EncounterSheet`, `DungeonScreen.jsx`). The
  follow now waits while the player scrolls, a scroll that goes on keeps the window open (momentum), and `touchcancel`
  and `pointercancel` end like a lift. `client/scripts/sheet-scroll-check.mjs` reproduced the jump (389 to 405 px in
  one step) before the fix and passes after it, in every wait mode.

Tests pass (server 775, client 556, aesthetic 152). `duel-check.mjs` (with a new step: a missed point costs a heart),
`sheet-scroll-check.mjs` and `title-reload-check.mjs` pass. `word-slash-check.mjs` fails at "the text comes back once
the exchange has been played" (about 700 ms), and `follow-check.mjs` times out; both fail the same way without these
changes. Done by two subagents, reviewed and merged here. **Not seen on a phone.** **Merged to `main` and deployed** on
the owner's word.

## Addendum 2026-12-05: the title stays above the clouds (the owner, no round)

The owner's phone often opened the title (on a load, or a new save slot) on the landscape seen from 30 m up, looking
down at the grass. The title's view is made before the road is read, at 1x; the road read behind it (at 2.5x, or on
another seed) makes the view again. On iOS Safari the cached scene module resolves before React draws the 'loading'
state, so `status` in `RoadView.jsx` stayed 'ready' and no effect ran for the new view: `setTitle` was never called and
the camera kept the director's default pose. A view made again in play could miss its camera move the same way. Each
view made now counts in `made`, and every effect that sets the view up runs again with it.
`client/scripts/title-reload-check.mjs` slows React's scheduler as Safari's ordering has it: before the fix every reload
left the camera 30 m up (mode idle); after it, 2141 m up (mode title), 3 of 3. Client tests pass (556). **Not seen on a
phone.** **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: the Hollow's spread 2.5x for every browser (the owner, no round)

The owner's phone showed "Spread of the Hollow" at 1x and the road's sites at 1x (88 m), though 2.5x is the default.
The browser kept a spread of 1 under `parallang.hollowSpread`, picked in Developer before 2.5 became the default, and
"Trees under the sites" moves the road to the kept spread on entering it (`spacingFor`, `roadSlice.js`). The spread is
now kept under `parallang.hollowSpreadPick` (`devSettings.js`, `roadView.js`); the old key is no longer read, so every
browser is at 2.5x and the road is moved over to 2.5x the next time it is entered. A pick from now on is kept. Tests
pass. **Not seen on a phone.** **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: the fight is seen and heard; Word Slash the default (the owner, no round)

The owner asked to see the duel: once the reply has come, the text should wait until the exchange has been played
(they attack, you block, you strike back), with sounds. Word Slash, with its animations and sounds, is the default.

- **The fight before the text.** A verdict of a duel is fought before it is shown (`fightPendingOf` and `fighting` in
  `EncounterSheet`, `client/src/components/DungeonScreen.jsx`). Once the reply is in and the wait game is over (or at
  once, with "Nothing"), the panel goes away (`.sheet.fighting`) and the view plays the answer's exchange: the
  character's lunge, the parry or the blow that gets through, the strike back after a question, the fall on the last
  heart. The panel comes back after `duelLength` (`client/src/scene/duel.js`): 1.05 s for a block, 1.9 s with a strike,
  2.4 s with the fall. The exchange is held back until then (`duelView` in `DungeonScreen`), so a reply that comes under
  Word Slash is no longer played under it, and the swords stay drawn through the winning exchange (before, the
  character sank at once). The store keeps `fightBeat` and `foughtBeat`.
- **Sounds.** `createDuel` takes `onSound(kind, delay)` and calls it at each event of an exchange (`DUEL_SOUNDS`): a
  whoosh as the character's blade comes down, a clang on the block, a body blow when its blow gets through, a whoosh
  and a hit for the player's strike (a heavier one with a chime for a critical), a thud and a sword's clatter for the
  fall; a thrown word's hit too. `ambience.clash(kind, delay)` makes them on the spot with Web Audio (`AMBIENCE.sword`:
  struck-blade partials, falling sines, swept noise) on the Effects volume. Word Slash's strikes and wounds are the
  duel's, so they are heard too.
- **Word Slash the default.** It is first in `WAIT_MODES`. The choice is stored as `waitPick`; a stored `wait` of
  'pop' was every display's default and now reads as Word Slash ('meditation' and 'invaders' are kept). Without a
  duel, Word Pop is played as before. The 3D Word Pop, switched on, is still played over the default.
- **Fixed.** The design-variants move earlier today cut the opening of a JSX comment in `SettingsSheet.jsx`, so its
  text showed in "Display and controls". It is restored, and a test checks the sheet shows no `*/`.

Tests pass (server 774, client 556, aesthetic 148, mobile 320). `client/scripts/word-slash-check.mjs`, run with no wait
mode set, played Word Slash, then saw the panel away while the exchange played and back after it (15 checks, 0
problems); `word-throw-check.mjs` passes. `word-pop-check.mjs` fails at "the reply has come and the game goes on" (a
second Word Pop group, the offline encounter's, is on the page); it fails the same way on the build deployed before
this change. **Not seen or heard on a phone.** **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: a start in any biome; Ta Prohm and Angkor Wat in the biome's look (the owner, no round)

Every save slot had started in the jungle. The owner asked for starts anywhere, and for Ta Prohm and Angkor Wat to
take the look of the country they stand in.

- **The start.** `startBiome(seed)` in `server/src/road/terrain.js` picks one of the eight biomes of `BIOME.table`
  (`START_BIOMES`: redwood, jungle, emberwood, woodland, blossom, steppe, savanna, desert) from the road's seed. Round
  the origin (`BIOME.home`) the two biome noises are pushed into that biome's cell of the table; the jungle's push is
  the one it always had. The high peaks and the red rock desert are never a start. Over 400 seeds each biome starts
  between 42 and 59 roads. **Games under way get the new land**: heights, the graph and the towns do not depend on the
  start, so their sites stay valid; their trees, ground colours and biome names change.
- **The skins.** `aesthetic/src/scene/skins.js`: `levelSkin(key, BIOMES[key], { cover })` makes a skin from the
  road's biome (none for the jungle; one snow skin wherever the site's cover is snow). Under a skin Ta Prohm
  (`taprohm.js`) and Angkor Wat (`world.js`, `vegetation.js`, `terrain.js`) keep their plan, walls, heights and routes.
  The jungle trees' places get the road's trees of that biome (`createTrees`, drawn by endless.js's `drawTrees`), the
  ground is the biome's (sand in the desert, snow on snow, else the level's own tinted by the biome), the leaves and
  tufts are tinted, and in an arid biome (`wet` 0.66 or more) or snow the giants stand bare and the stone is dusty.
  Angkor Wat keeps its palms where the biome grows palms; under snow its moat is ice. The Kiln and Micromort Mountain
  are unchanged.
- **The client.** `DungeonScreen.jsx` passes the biome of the site the dungeon is entered from (`road.here.biome`, or
  `snow`) to `DungeonView` and `createLevelView` (`skinOf` in `levelView.js`). The world map's places keep the jungle.
- **The demo.** `aesthetic/demo` takes `?biome=desert` (or any key, or `snow`).

Tests pass (server 774, client 550, aesthetic 152, mobile 320). Three tests that read seed 4242's land as jungle now
read seed 3's, which starts in the jungle. `client/scripts/skin-check.mjs` played seed 4242 in headless Chromium at
phone size: the road starts in the desert, and Ta Prohm is built on sand with the desert's trees
([check](docs/playtests/2026-12-05-biome-skins/README.md)). `dungeon-node-check.mjs` (round 160) expects seed 4242 to
start in the jungle, and its title-screen buttons were already out of date; it was not run. **Not seen on a phone.** **Merged to `main` and deployed** on the
owner's word.

## Addendum 2026-12-05: design variants moved to Developer (the owner, no round)

The owner asked to unclutter Settings by moving the switches that choose between the default design and a kept
alternative into the "Developer" group (`client/src/components/SettingsSheet.jsx`). Defaults are unchanged:

| Switch | Default | Was in |
| --- | --- | --- |
| Minimalist | on | Conversations (the group is gone) |
| Absurdist | off | Conversations |
| Streamlined | on | Language and learning |
| Glitch | off | Display and controls |
| Cloaked characters | off | Display and controls |
| Experimental: 3D Word Pop | off | Display and controls |

They show in Developer whether or not developer mode is on, below its tools; developer mode still opens the group.
The player's preferences stay where they were: the Audio switches (Ambient music on, Character voices on, Narrator
reads aloud on), Follow my level (on), Strict checking, Beginner mode (on), Follow the reply (on), Words one at a time
(on), Tilt to look (off) and While you wait (Word Pop). Tests pass (server 774, client 551, aesthetic 148, mobile 320).
**Not seen on a phone.** **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: legible signs, and Word Slash (the owner, no round)

The owner could not read the 3D Word Pop's signs, the placard on the character's chest least of all, and asked for
legibility over the style. The owner also asked for a second game, Word Slash.

- **The signs.** The world is drawn at 240 lines and scaled up (`ps1/pipeline.js`), so a painted word was a few
  pixels. A sign's face is now on its own layer (`SIGN.layer`), painted in a bold sans-serif on a 512-texel canvas with
  smooth filtering, unlit, and `renderSignFaces` in `aesthetic/src/scene/sign.js` draws that layer over the finished
  frame at the screen's resolution (`roadView.js`, `levelView.js`). It shows over what stands in front of it, the
  character's sword included. The placard is 1.08 m wide in place of 0.74 m (`WORD_THROW.placard`).
- **Word Slash** (Settings, "While you wait": Word Slash). In a duel, while the reply is awaited, the word hangs on the
  placard, in English or in the language at random, and three answers are buttons at the bottom in large plain type
  (`client/src/components/WordSlash.jsx`, `client/src/scene/wordSlash.js`). A right tap plays the duel's strike,
  started after the character's lunge (`play({ from })` in `duel.js`). A wrong tap plays the character's blow getting
  through, and the right answer is shown. New words follow each tap; once the reply is in, the next tap is the last.
  The first right tap of an answer costs the character a heart (`POST /api/encounter/duel-hit`, as the 3D Word Pop's
  hit). The first wrong tap costs the player a heart and a primed critical (`POST /api/encounter/duel-wound`,
  `duelWound` in `learning-service.js`). The wound is sent first, so a hit on the last heart still wins. Without a duel,
  Word Pop is played.

Tests pass (server 774, client 550, aesthetic 148). `client/scripts/word-slash-check.mjs` played Word Slash in headless
Chromium at phone size: a wrong tap let the blow through, a right tap struck, the last tap after the reply ended it,
and both sides went from 3 to 2 hearts ([check](docs/playtests/2026-12-05-word-slash/README.md)). `word-throw-check.mjs`
passes with the new signs. **Not seen on a phone.** **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: the duel's second rules, the practice check, and a 3D Word Pop (the owner, no round)

The owner changed the duel's rules, the check on a correction's practice line, and asked for Word Pop played in the
world. This replaces the rules and the judge's last sentence in the addendum below.

- **The rules.** No answer: the character's blow gets through (a heart lost). An answer in English blocks it. An answer
  in the language blocks it and primes a critical (the player's sword glows gold). A question in English strikes once
  (one heart). A question in the language lands the primed critical (two hearts, `DUEL_CRITICAL`); unprimed it strikes
  once. An answer and a question in the language in one message is a critical at once. A prime stays until a question
  in the language spends it, and is lost when a blow gets through. The judge reports `answered_in_language` and
  `question_in_language` (`duelGradingResponseSchema`, `prompts/language/grading_duel.txt`). Light keeps one heart per
  question and has no criticals, because it narrates and judges in one call. `DuelHearts` shows "✦ Critical primed";
  `DuelLine` says blocked, primed or critical. Strict is the default (`checking: 'strict'`, unchanged since the
  addendum below).
- **The practice check.** The correction card no longer says "you probably got it right". `practiceVerdict` in
  `client/src/practice.js` aligns the practised words with the correction's: a slip within a word's tolerance (one
  letter from 3 letters, two from 6) is forgiven, and one wrong, missing or extra word per five is allowed. It says
  "✓ That's it.", "✓ Right, with small slips: …" or "Not yet. Look again at …".
- **The 3D Word Pop** (experimental, off by default: Settings, "Experimental: 3D Word Pop", `throw3d` in
  `parallang.display`). In a duel, while the reply is awaited, the word to translate hangs on a placard on the
  character's chest and three answers rest as boards at the bottom of the screen. The player flicks a board: the
  direction aims, the speed sets the reach (a weak flick falls short), and a thumb circled before the flick spins the
  board like a shuriken and curves it. There are no bank shots. A miss (wrong word knocked off, short, wide) comes back
  to the hand; a hit makes the character flinch and deals new words. Once the reply is in, the next throw is the last.
  The first hit costs the character one more heart (`POST /api/encounter/duel-hit`, `duelHit` in
  `learning-service.js`: once per answer, after the answer). The words are fetched while the line is shown, so the game
  opens with Send. It replaces the chosen "While you wait" game (unless that is Nothing) where there is a duel, and
  falls back to the 2D Word Pop otherwise. Code: `client/src/scene/wordThrow.js`, `client/src/components/WordThrow.jsx`.
- **The sign.** `createSign` in `aesthetic/src/scene/sign.js`: planks, battens and a painted face on a 160-texel canvas
  with nearest filtering. The placard is dark with gold letters on a cord; a thrown board is cream with dark letters.

Tests pass on the tree merged with main (server 773, client 542, aesthetic 147). `client/scripts/word-throw-check.mjs` played the 3D Word Pop in
headless Chromium at phone size with the reply held back 26 s: the game opened 0.8 s after Send; a wrong word bounced
off and came back; a slow push was no throw; a weak flick fell short; a wild one went wide; the right word hit, the
character flinched and new words came; a flick aimed 90 px left of the placard and spun clockwise curved onto it; the
last throw after the reply ended the game; the hit was sent once, and the character went from 3 to 2 hearts.
`duel-check.mjs` and `duel-gate-check.mjs` were updated to the new rules and pass. `duel-grading.js` sent 15 answers to
the judge through the claude CLI (Sonnet): all 15 were judged by the new rules, among them "I'm good thanks" (blocked,
not primed), "where are you from" (a plain strike) and "bene grazie. how about you" (primed, a plain strike).
**Not seen on a phone.** **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: the encounter as a sword duel; strict by default (the owner, no round)

The owner rebuilt the web client's encounters as sword duels. Topics, encounter content and curriculum units are
unchanged; the rules of an exchange changed.

- **The sword.** `createSword` in `aesthetic/src/scene/sword.js`: a 1.1 m arming sword of about 300 triangles (blade
  with a fuller, brass crossguard and pommel, leather grip), exported from `aesthetic`.
- **The animation.** `client/src/scene/duel.js` holds the player's sword in first person, at the lower right of the
  free part of the screen, and puts the same sword in the hand of the character being talked to (road figures and the
  dungeons' keepers, through a rig inserted under the figure's own group). Each answer plays one exchange: the
  character winds up and lunges; the player's sword rises to parry (a clang where the blades meet) or drops, and the
  blow gets through (a camera shake and a red flash at the edges of the screen); if the player asked a question, the
  player's sword cuts across with a trail and strikes the character (sparks, the character recoils). On its last heart
  the character kneels and drops its sword. `roadView.js` and `levelView.js` take `setDuel`.
- **The rules.** Both sides have 3 hearts. The character's line is its attack: an answer in the language that meets an
  open objective, or answers the line, parries it; an answer that does neither costs the player a heart. A question
  the player asks costs the character a heart, one per answer at most. Not asking costs nothing. The duel is won when
  the character has no hearts left; a gate also needs every objective met, and keeps round 242's heart bonus. The
  round 174 limit of three replies does not apply. A player with no hearts left fights on (round 242: nothing resets).
- **The judge.** `prompts/language/grading_duel.txt` (`duelGradingResponseSchema`). It is tolerant: an objective is met
  when its meaning got across in the language, with slips, wrong endings or a few English words; it is not met only
  when the answer is in English, means something else, or does not try. An objective met with slips closes as
  corrected and costs nothing; the correction card says so. The judge decides whether the player asked a question by
  the words and their order, never by punctuation, because dictation drops question marks. The narrator gets a duel
  note (`prompts/encounter/duel.txt`) so the line shows the parry, the lunge or the wince.
- **Strict is the default** again (`checking: 'strict'` in `parallang.display`; the older `strict` key is not read).
  Strict and Light both duel: in Light nothing is marked, every answer parries, and the one narration call reports
  whether a question was asked (`lightDuelTurnSchema`). The Beginner mode option is no longer shown. The duel is asked
  for per answer (`duel: true`), so the iPhone app and requests without it play as before.
- **The screen.** `DuelHearts` in `DialoguePanel.jsx` shows both sides' hearts and the rule line; the assessment banner
  says what the exchange did (`DuelLine` in `DungeonScreen.jsx`).

Tests pass (server 767, client 528, aesthetic 141), with new tests in `server/test/duel.test.js`,
`client/src/scene/__tests__/duel.test.js`, `aesthetic/test/sword.test.js` and a road duel in `road-flow.test.js`.
`client/scripts/duel-check.mjs` played a road duel in headless Chromium at phone size (parry, wound, strikes, the
character beaten, the road going on), and `client/scripts/duel-gate-check.mjs` won Ta Prohm's gate as a duel.
`server/scripts/duel-grading.js` sent 12 answers to the judge through the claude CLI (Sonnet): all 12 were judged by
the prompt's rules. Dictated questions without a question mark struck ("sono di londra e tu dove abiti", "di dove sei
tu"); slips parried ("sto bene grazzie", "come si chiama tu"); English answers and "banana" did not parry. A question
asked in English does not strike, as the prompt says. **Not seen on a phone.** **Merged to `main` and
deployed** on the owner's word.

## Addendum 2026-12-05: a prop at each site, and the conversation stays beside it (the owner, no round)

The owner saw road characters describe tables, candles, rooms and bridges that the site does not show. 100 Sonnet
subagents played the opening conversations of the first six A1 units ("minimalist plain", Italian); 67 had a handheld
list, form, ledger or pencil, 20 a shop or door, 17 an inn or café building. The plain roles named buildings, and 46 of
108 objective cues hand the character a thing to show. Now:

- **Ten props** in `aesthetic/src/scene/props.js` (bench, table, stall, cart, signpost, lantern, fire, well, crates,
  fence), each one mesh of 63 to about 360 triangles. The web client stands the site's prop on the character's left
  (`client/src/scene/roadView.js`), away from the duel's sword hand; the duel's rig leaves it standing
  (`client/src/scene/duel.js`). `client/scripts/props-check.mjs` took a shot of each.
- **A prop per site** (`server/src/road/props.js`): the plain role's own (`"… | stall"` in `content/curriculum/`), else
  one for the unit (a café unit gets the table), else one drawn for the site. The offer carries `prop`.
- **The prompt** says the conversation is out of doors, the prop is the only made thing there, and the character's hands
  are empty, so a set-up is said aloud. Absurdist descriptions name the same prop.

A re-audit of 50 conversations on the same plans, with scripted replies: list or form 2%, shop or door 2%, inn or café
6% (three "I run a café in the next village" at a table), and all 50 name their own prop
([playtest](docs/playtests/2026-12-05-scene-props/README.md)). Tests pass (server 770, client 529, aesthetic 144). The
props were seen in headless Chromium, not on a phone. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: the hub card in minimalist and plain mode (the owner, no round)

The owner's phone, Absurdist off, showed the road's first card with "Greeter, Third Class" and a paragraph ("A broad
figure built like a cupboard… licensed by a guild to say hello professionally"). Plain mode had dropped only the drawn
quirks; the unit's roles and the drawn build, garb and prop were the Pratchett manner's in both modes. Now:

- **Minimalist** (on by default): the hub card and the map's choice name who waits and their role, without the
  paragraph about them; the narrator's remark on the journey is not shown either (`client/src/components/Road.jsx`).
- **Absurdist off**: each of the 36 units has `plain_roles` in `content/curriculum/` (three ordinary people with an
  ordinary reason to talk: a neighbour, a shopkeeper, a newcomer for hello and goodbye), with plain roles for a review
  and a gate and plain farewells (`server/src/road/characters.js`). The description is the role alone ("Matteo, a
  neighbour, lives on this street and says hello to everyone who passes."). No role says "he" or "she", because a
  character's sex comes from its name. `describeActivity` reads the request's style; a request without the header plays
  as before.

Two live greetings (Sonnet, "minimalist plain", hello and goodbye): "I moved here last week, and my list of neighbours'
names is still short", and "Buonasera. I say it to everyone on this street". Tests pass (server 762, client 522). The
roles are Claude's. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: 2.5x and the trees under the sites by default (the owner, no round)

The owner made the 2.5x graph and "Trees under the sites" the default. A new road is laid out at 2.5x, 220 m
(`GRAPH.defaultSpacing` in `server/src/road/graph.js`, used by `freshRoad`). A save that keeps no `spacing` is a road
from before and stays 1x on the server; the web client moves it over to the Hollow's spread once, on entering the road
(`spacingFor` in `client/src/stores/roadSlice.js`, through round 255's `POST /api/road/spacing`). A conversation under
way on the road is dropped by that move, as with the setting. "Trees under the sites" is on unless switched off, which
is kept as `parallang.hollowUnder` = '0'. Off, a road is left at its spacing. The Hollow is built at 1x only on a graph
wider than 1x. Three server tests written for the 1x land now make their road at 1x (`roadRuntime(t, { spacing: 1 })`).
Tests pass (server 761, client 522); a new road in headless Chromium has 220 m cells, and the mannequin check passes on
it. Not seen on a phone. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: the dressed mannequins in the legacy dungeons (the owner, no round)

The road's dressed mannequins had not reached the legacy dungeons: on the road, a gate's keeper in Ta Prohm, The Kiln,
Micromort Mountain or Angkor Wat stood as a gold beacon, a character without a model. The keeper now stands at the gate's site as on the
road, a mannequin dressed by its name (`wardrobeSeed`), or the cloaked stand-in with "Cloaked characters" on, switched
at once. It stays after the conversation until the player walks on. `setKeeper` in `client/src/scene/levelView.js`
puts it in place of the site's figure or beacon; `DungeonScreen.jsx` passes the current road character. Special
characters (Eduardo, Bambieshart) keep their own figures, and so does the legacy cast (Portia, Gerald, Mortimer, Flick,
Marginalia, Errata) in the dungeons themselves. `client/scripts/legacy-keeper-check.mjs` walked a learner into Ta Prohm
in headless Chromium at phone size: Davide di Salve stood at the Face Gate as a mannequin of 864 triangles, turned into
the stand-in and back, and stayed after the gate was passed. **Over the triangle budget:** the scene then holds 64,482
triangles, against the style's 64,000 (`maxTrianglesPerScene`), and up to about 64,630 with the heaviest clothes. Tests
pass (client 521). **Not seen on a phone.** **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: a character's voice is of the character's sex (the owner, no round)

In minimalist mode a character's lines are read in a hosted Gemini voice; it was the narrator's, whoever spoke. The
voice is now a woman's for a woman and a man's for a man. Each pack's `names.yaml` lists its first names as `female`
and `male` (Italian, French, Spanish and German 50 and 50; Japanese and Chinese 48 and 52), so a road character's sex
is its first name's, and its voice sheet carries `gender`. Marginalia is `female` and Gerald `male` in their YAML; the
followers of the void, Errata and Flick are neither. `/api/narrate` with `style: 'dialogue'` takes `gender` and
`character`, and `dialogueVoiceFor` in `server/src/narrator-voice.js` picks from six women's voices (Kore, Aoede, Leda,
Gacrux, Sulafat, Vindemiatrix) or four men's (Charon, Puck, Fenrir, Algenib) by a hash of the name, so a character keeps
one voice. Without a known sex it picks from all ten. The device's own voices (the fallback) already followed the
sheet's `kind`. The sexes are those of Google's Gemini-TTS voice list
(https://cloud.google.com/text-to-speech/docs/gemini-tts); Settings called Gacrux male, which it is not, and now says
"mature, female". Tests pass (server 760, client 521, aesthetic 138); **no clip was heard**, because this session has
no Gemini key. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: the road's characters named for what they talk about (the owner, no round)

A player found the road characters' names (Barnaby Puddingstone, Ottoline Cobbett) jarring. A character is now named
by a first name drawn from 100 common first names of the language and, for the second name, what its conversation is
about: one per unit, in the language ("Giacomo di Salve" for hello and goodbye, "Aurora del Caffè" for ordering,
"Bruno di Dove" for where you are from). Each pack has `content/languages/<code>/names.yaml` (`first`, and `of` with
one entry for each of the 36 units; the loader refuses a pack that misses a unit); `nameFor` in
`server/src/road/characters.js` draws it, the same in the Absurdist and the plain manner. Japanese and Chinese take the
topic word as the second name (Haruto Konnichiwa, Wěi Nǐhǎo). The authored characters (the followers, Celery Man,
Bambieshart, the legacy dungeons' cast) keep their names. A conversation under way when this is deployed may
show its character under the new name after a reload. The names are Claude's, **not read by native speakers**. Seen in three live
greetings (Sonnet, Italian); tests pass. **Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-05: Minimalist and Absurdist (the owner, no round)

Two switches in Settings, Conversations, sent with every request as `X-ParaLLang-Style` (`server/src/style.js`):
- **Minimalist, on by default.** No narration: the italic line around a conversation, the travel passages and the
  road's and the dungeon sites' arrival text are neither shown nor read. The model writes only a bare stage direction
  and is told that the dialogue carries the scene. Each character's line is read by the hosted Gemini voice that read
  the narration (the Voice picked under Audio), with an actor's notes (`DIALOGUE_STYLE` in
  `server/src/narrator-voice.js`); with no hosted voice (the demo, no key) the character's device voice reads it. The
  guidebook's "The road" entry is not entered (`narration: true` in `content/narration/guidebook.yaml`). The finale's
  passage is still shown and read.
- **Absurdist, off by default.** On is the Pratchett manner, as before. Off, the prompt takes the style guide's `plain`
  opening, tone, rules and humour lines (`content/narration/style_guide.yaml`): every line makes literal sense, the
  characters' work, place, day and neighbours show, set-ups happen as in real life, and a world secret is told
  plainly. A road character's two drawn quirks are dropped and its role's premise kept. The world block and the
  keep-chatting secrets are unchanged.
A request without the header (the iPhone app, an old page) plays narrated and absurdist; its prompts are byte for byte
as before (the golden prompts pass). The curriculum's cue for "which of two things you prefer" now says the character
"cannot choose between them" (it said the two things look exactly the same).
Played against Sonnet through the claude CLI, eleven conversations
([playtest](docs/playtests/2026-12-05-minimalist-plain/README.md)); the hosted voice reading dialogue was tested with
a fake Gemini only, **not heard**; not seen on a phone. Tests after merging main: server 754, client 519, aesthetic 138 passed. No round
record: the `round-log` skill is not installed in this cloud session. **Merged to `main` and deployed** on the owner's
word.
## Addendum 2026-12-05: the road's characters as dressed mannequins (the owner, no round)

The owner liked the cloaked stand-ins and wanted variety. By default a character of the road is now the follower of
the void's mannequin, dressed from a wardrobe of handmade pieces (`aesthetic/src/scene/wardrobe.js`): one of 5 pastel
skin tones, 10 upper garments, 10 lower garments and 20 hats, 10,000 combinations. Each piece has its own shape and
colours, from a muted palette; only the choice among them is drawn, from the character's name (`wardrobeSeed`), so a
character looks the same ahead on the map and at its site. The hats: bowler, top hat, beret, bobble beanie, flat cap,
boater, sun hat, fez, wizard hat, fedora, pith helmet, conical straw hat, bucket hat, turban, chef's toque, tricorn,
paper crown, nightcap, propeller beanie and baseball cap (the mushroom cap stays the void's). The upper garments: a
sage jumper, a blue short-sleeved shirt, a waistcoat over a cream shirt, an ochre cardigan, Breton stripes, a plum
poncho, a rose blouse with puffed sleeves, a teal jacket with lapels, an olive hoodie, an oatmeal jumper with a brick
scarf. The lower: charcoal trousers, olive shorts with long socks, a navy skirt to the knee, a long rose skirt, jeans
with rolled cuffs, a moss kilt, ochre culottes with sandals, slate dungarees (with a bib over the chest), plum trousers
with riding boots, sage balloon trousers. The follower's body is now `mannequinBody` in `endless.js`, shared by the
followers and the mannequins; the followers are unchanged. Settings has **Cloaked characters**, off by default: on, the
road shows round 144's stand-ins again, at once (`display.cloaks`; `roadView.setCloaks`). Special characters (the
followers, Celery Man, Bambieshart) keep their own figures. A figure is 510 to 1,010 triangles, against the stand-in's
34. Tested (client 515, aesthetic 138 with a new `wardrobe.test.js` that builds all 2,000 garment and hat combinations);
`client/scripts/mannequin-check.mjs` played the built client to the first site in headless Chromium at phone size:
a mannequin, then the stand-in once ticked, then the same mannequin again. **Not seen on a phone.** **Merged to `main`**
on the owner's word (the push to `main` deploys).

## Addendum 2026-12-05: trees under the sites (the owner, no round)

The owner liked the Hollow at a spread of 2.5 and wanted that spacing on the graph itself, with each tree exactly
below its site. Settings, Developer, has a new checkbox, **Trees under the sites** (off by default). On, it moves the
road to the graph spacing that equals the Hollow's spread (2.5 by default: 220 m), through round 255's
`POST /api/road/spacing`, so each wider cell's site is chosen again by the graph's usual score. The Hollow is then
built at a spread of 1, so every trunk stands at its site's position. Changing the spread while it is on moves the
graph with it; off, the road goes back to 1× (88 m). The save moves over each time. The flag is this browser's
(`parallang.hollowUnder`, read by `roadView.js`; `client/src/devSettings.js`). Tested (client 515 passed; a test
checks every tree of a 2.5× graph's Hollow sits at its node). Not seen in a descent.

## Addendum 2026-12-02: the game is called Inkspore (the owner, no round)

"ParaLLang" is taken by another company, so the game is now **Inkspore**: a mushroom of ink, whose spores make whoever
breathes them dream a new language. The owner first chose Inkcap, then dropped it because inkcap.io (a developer tool)
already uses it. Inkspore had no trademark in the US register or in WIPO's database, nothing on the web, and its .com
and .game domains were free (checked 2026-12-02; not a legal clearance, and the owner chose not to file a trademark).
Only what players see was renamed:
- The title screen and the top bar show the name in capitals, **INKSPORE** (CSS `text-transform`; screen readers read
  "Inkspore"; `DungeonScreen.jsx`, `index.css`).
- The page title, the web app manifest, the welcome dialog, a save-file error and two provider-error messages.
- The iPhone app's display name and header.
- `LICENSE` ("Inkspore (formerly ParaLLang)").
Internal names keep "parallang": package names, the Expo slug, the `X-ParaLLang-*` headers, the localStorage keys, the
`/ParaLLang/` Pages path, the prompts and the docs.

**The trailer's last card says INKSPORE** (`title.mjs`), and its files are `client/public/trailer/inkspore-trailer.*`
(`portfolio.json` and `assemble.sh` follow). The trailer was filmed again, but the old shots came from several runs and
their worlds could not be reproduced, so the new trailer is the old one up to its keyframe at 36.8 s (the cut into the
shaft), joined without re-encoding to the new ending: the spores in the dark and the INKSPORE card. It is 43.9 s. The
homepage's Art section (`marcellobarylli.github.io/index.html`) points at the new files and says Inkspore.

Tested: client 513 passed; server 734 of 739 passed (the five failures also fail on the unchanged code: two `runner`
tests, `anthropic.test.js`, `friend-access.test.js` and one friends' route test); the mobile suite does not run on this
Mac (`expo-audio` is not installed). The title screen was seen in the browser pane, **not on a phone**.

## Addendum 2026-12-02: a run on a second device by a link code (the owner, no round)

A friend can play the same run on a laptop and a phone. In Settings, Your save, **Link another device** shows a code
of six letters and digits (no 0, O, 1, I or L), good once and for ten minutes; on the other device, Menu, Save slots,
**Join a game from another device** takes it (any case, with or without the dash) and the page reloads into that run.
It goes into the slot in use when that slot's game has not set out, else into the first empty slot (with all three
full the code is not spent and the player is told to delete one); a run the browser already holds is switched to.
The slot's level, share of the language and place, and a fresh copy of the save, come along; the unused new game the
title had made is removed from the server. Both devices then play one learner on the server: play on one at a time.
The server keeps the codes in memory (`server/src/link-codes.js`, routes `POST /api/link` and `/api/link/redeem`
outside the language routes, behind the friend code); a new code for a run replaces the old one, and ten wrong codes
from one address (hashed) in ten minutes are refused for a while. A restart loses the codes: make another. Tested
(server 746, client 511), and joined between two origins in the browser pane against the scripted server; **not on a
phone**. **Merged to `main`** on the owner's word.

## Addendum 2026-12-02: round 259, the road's looks, the gate from the map, Ta Prohm in the land

On arriving at a site the tracks to all its neighbours are laid at once (a new game has a road from its first site),
in ten looks by neighbourhood of about 50 sites, changing half way along a way. Celery Man can come only from the 20th
conversation; finished sites leave no cairn. On a desktop a mouse drag over the world looks round, with an eye pointer, on the road and in the legacy dungeons (not on the title screen).
Bambieshart has his figure on the road and dies slumped against the barrels at Micromort's wine festival. Inside a
legacy dungeon on the road, Map is the place's own map: walk the camera to any of its sites (a conversation waits). The
travelling camera keeps to the ways, rounding only the corners at the sites. A unit's gate stands at one site of the
map (not in a settlement, not walked, not on a mountain) and is entered from the map only. Once Ta Prohm's gate is
passed, Ta Prohm (in small, with its own giants and trees) stands in the land near the gate's site, between the ways,
a tree's width off every one, on ground flattened for it; **turned off for now** on the owner's word (`RUINS_SHOWN` in `client/src/scene/ruinSite.js`), the server still keeping which gates were passed. Checked in the browser pane on three seeds; **not on a
phone**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/259/architecture.md), [findings](docs/rounds/259/findings.md).

## Addendum 2026-12-01: translation after every objective is met; fewer words on the map (the owner, no round)

**Translate after "keep talking".** With every objective met and the conversation still going (the objective bar's
"keep talking", round 154), the newest line stayed protected while its hint limit was 0 (no current objective), so
Translate sentence and the word buttons were disabled and the server refused them (`HINTS_EXHAUSTED`). Those lines are
now translated freely: `hints_available` is true, `hints.free` is set, the reveals are kept under `_free`
(`FREE_REVEALS`), apart from every objective's, so no score counts them, and the reveal is not charged. While an objective is open its hint limit is unchanged.
**The map's site card and legend, shorter.** The legend ends at the gate ("the gate of the last three units", or "the
unit's gate"); the next dungeon, the bird, the ringed sign, the tiles and the heights are no longer told. The chosen
site's card shows its title and description only: the character's name and role, the unit's title again and the grey
line of place, way and why are gone (`client/src/components/Road.jsx`). Tests pass; not seen on a phone.
**No grey lines in the objective box.** The box (and the unfolded bar) shows the objectives and, in beginner mode, the
hearts only: the advice ("Answer in a few sentences…"), the target and hints line, the light-mode note, the count of
replies and the gate's rules are gone, and so is the "hint allowance" note under the character's line
(`DialoguePanel.jsx`, `BilingualText.jsx`). The iPhone app keeps them. In their place one small line, while the
conversation goes on: "Try to answer as much as possible in <language>. You can say the rest in English."
**The place alone under a road conversation's title.** The header of a conversation on the road shows the title and,
under it, the place only; the character's name and role are gone (`DungeonScreen.jsx`). On the arrival's card the unit's title
follows the exercise's only where the exercise's title does not already hold it ("Please, thank you, sorry · Please,
thank you, sorry" is gone; a lesson still shows its unit).
**Merged to `main` and deployed** on the owner's word.

## Addendum 2026-12-01: the two languages in parallel (the owner, no round)

A character's colour-matched line and its translation now start at the same edge (the translation's grey left rule and
indent are gone) and two white parallel lines stand between them (`client/src/index.css`, `.bilingual-text`); the
word-by-word reveal of both together is unchanged. The portfolio trailer shows it: Hub's line is filmed at full
immersion so its translation comes with it and both are written together (`capture.mjs`), and the last card is
animated (`title.mjs`): two alike white lines are drawn, part, and "ParaLLang" appears between them. The trailer's
words are unchanged. Seen in the trailer's frames (headless Chrome), not on a phone.

## Addendum 2026-12-01: round 258, the run's first line said plainly

The greeting of a run's first conversation on the road (the road's `step` 0) has its own turn prompt,
`prompts/encounter/first_greeting.txt`: for that one line the wit, the absurdity and the character's quirks are set
aside, in the dialogue and the narration, and the character simply says hello, its name and the exercise. From the
first reply on it is in character again; every other prompt is unchanged. Five live first greetings against Sonnet
through the claude CLI were all plain, and all five replies had the quirk back; **not on a phone**. **Merged to `main`
and deployed** on the owner's word.
[Architecture](docs/rounds/258/architecture.md), [findings](docs/rounds/258/findings.md).

## Addendum 2026-12-01: round 257, the public demo; Word Pop when the credit is spent; players counted

Visitors without the friend code can play: the code screen says "Contact Marcello Barylli for the friend code." and
offers **Play the Demo** (`PARALLANG_DEMO=on`). A demo game has three conversations with the model (also three per
address a day, 100 a day in all, 12 answers each); every later encounter on the road and in the dungeons is **Word
Pop** with words of that encounter's curriculum unit, five pops, then Continue, the story going on as after a
conversation. The same Word Pop encounters carry every web player whenever a model call fails (a spent credit, a model out
of reach or overloaded, no answer within 90 s, a broken reply; a turn under way turns into Word Pop; amended on the
owner's question); the iPhone app keeps its errors. The friend code was audited: never
in the repository, its history or the build (the repository is public). Players are counted by a keyed hash of their
address (`PARALLANG_STATS_SALT`), never the address; the owner reads `GET /api/stats`. Run unattended on a scheduled
start; one Codex critique, **dispositions made in the owner's absence and waiting for their review**. Tests pass (but
for the CLI-runner timing tests that fail on this Mac); played in the browser pane against the scripted server, not on a
phone. **Merged to `main` and deployed on the owner's word**; `PARALLANG_STATS_SALT` is the owner's to set in Render. [Architecture](docs/rounds/257/architecture.md),
[findings](docs/rounds/257/findings.md).

## Addendum 2026-12-01: round 256, the finale after the B2 test; the void spreads

**The game has an ending.** The B2 test (the curriculum's last gate) is the last stitching (B1.2 to B2), and after it a
sixth follower, **Return**, comes up as the others do, tells a little more (the dark has spread past the walk), says
"Follow me" and rises in a T-pose; the camera joins it 50 m over the ground there, turns round to the way they
came ("Time to go back to the beginning", as a caption in the language and English), and flies beside it back over the
whole journey on a smooth curve through the walk's aggregate centroids (`client/src/scene/finalePath.js`), 50 m over
the land as it was, never doubling back where the walk went back and forth; over the
journey's first site, "This is where your journey began"; a minute down together (into the pit, then black, the
follower only its white spores); the narrator: "In the darkness, you find the road, or what is left of it. Tangled and
broken root fragments are floating in the space around you."; a broken stretch of the first way walked comes up out of
the dark (`aesthetic/src/scene/voidRoad.js`), the follower lands on it, and the **final conversation** (the old
book's Way, which is also its word for road; returning; not forcing) ends on "Rest now. The road does nothing, and yet
nothing is left undone." A fade, an end card ("Returning is how the Way moves"), and the road goes on as review. A
reload during the final conversation opens on the road. **The void spreads**: each pull also lowers the sites round
the stitched ones, by hops (0.25 of a pull one way out, less further) and by the depth of their deepest neighbour (the
chain reaction), so after six pulls the rings round the first walk lie about 85, 63, 43, 24 m down; a site stitched
after it had sunk goes a pull lower, never back up. Codex's critique of the built code (13 findings) was taken on the
owner's word as recommended: seven fixes, two rejected, one deferred, two of the owner's calls kept (the end card; the
flight's cap raised to 240 s). Return's text and
six packs' lines are Claude's, **not read by native speakers**. Tests pass (but for the `runner` timing tests that fail
on this Mac on `main` too); played end to end in the browser pane with a scripted grader, frames stepped by hand,
**not on a phone, not with a live model**. **Merged to `main` and deployed** on the owner's word, with round 255 (the
descent into the Hollow) under it. [Architecture](docs/rounds/256/architecture.md), [findings](docs/rounds/256/findings.md).

## Addendum 2026-12-01: words one at a time, in both languages; the portfolio trailer

**A character's new line now appears one word at a time, in both languages together** (the owner: "that is the
spirit of ParaLLang"): the colour-matched line and its translation are revealed sentence pair by sentence pair, each
pair spread over the same steps on both sides (`client/src/wordReveal.js`, `BilingualText.jsx`); a line read before
its translation keeps its words, uncoloured, and takes its colours as the translation arrives. On by default; Settings,
Display and controls, "Words one at a time, in both languages". Web client only, **not on a phone**. The owner's
portfolio trailer (a looping GIF and an MP4) is served from `client/public/trailer/` and made by
`client/scripts/trailer/`; `LICENSE` is all rights reserved (the owner's choice), and the repository goes private once
the owner's GitHub Pro is active (about 2026-12-04). The hunters of round 248 are red tetrahedra now, a point forward, the same size (the owner,
`aesthetic/src/scene/boids.js`, HUNTER).

## Addendum 2026-12-01: round 254, the narration halved

The narrator's text around a conversation is half as long: the scene set at the start, the narration between lines
and at the goodbye are one or two short sentences (about 20 words; 41 before), the footnote under 15 words, and the
written arrival passages 31 words to 17 on average. Over four live playtests (40 replies) the narrative averaged 20.8
words, none over 25; **the dialogue is unchanged**. The goodbye's narration now sees the player off, and the narrator
is shown its earlier narratives (`earlier_narration`), so a word or phrase no longer comes back in every line; an image
still recurs now and then. Played by subagents against Sonnet through the claude CLI, **not on a phone**. **Merged to
`main` and deployed** on the owner's word, with rounds 252 and 253.
[Architecture](docs/rounds/254/architecture.md), [findings](docs/rounds/254/findings.md).

## Addendum 2026-12-01: round 253, special characters; Celery Man; the Micromort wine festival

Round 249's easter eggs are a framework (`SPECIALS` in `server/src/road/eggs.js`): a special character is a list of
parts, the first by a chance after each walk (or the first mountain site ahead), each later one some walks after the
part before, or at once on the rails. **Celery Man** (a man in a silver suit with dark brown hair, a demonstration
loaded up by the road; a small dancing man on the map) comes with a chance in five, and ten walks later surely, for
the demonstration's end. **Micromort Mountain** goes on: after Eduardo, Continue walks the camera up the trail to the
**wine festival** on the summit (a new site of the level), where his toast is made (wine, the toast, "it is good").
Encounters may now be `road_only` (no place on the market's map); The Last Wall is one, and its market location of
round 249 is gone. Five packs written by a subagent, **not read by native speakers**. Tests pass; played in the browser
pane with a scripted grader, **not on a phone**; **merged into `main` locally, the push left to round 254's session**.
[Architecture](docs/rounds/253/architecture.md), [findings](docs/rounds/253/findings.md).

## Addendum 2026-12-01: round 252, "Choose next destination from map"

The road is always on rails (round 249 removed the switch). After each conversation Continue takes the pacing's site,
and the second button, now worded as the owner asked, **"Choose next destination from map"**, opens the map to pick any
site ahead. The last comments that spoke of switching the rails off are gone. Seen in the browser pane at phone size,
not on a phone. **Merged to `main`, not pushed**: the narration session (round 254) deploys.
[Architecture](docs/rounds/252/architecture.md), [findings](docs/rounds/252/findings.md).

## Addendum 2026-12-01: round 251, Angkor Wat's gate: five conversations up the temple

The gate that ends a level (A1 to A2, A2 to B1) is now the level's own: five conversations over all its units (A1's
twelve in runs of 2, 3, 2, 3, 2), three objectives each, played at five sites of Angkor Wat on a route that starts
outside the moat and climbs the temple: The Lion Terrace (the moat and the whole west front), The Reflecting Pool (the
towers in the water), The Terrace of Honour, The Foot of the Bakan (its corner tower overhead) and The Top of the Bakan
(its west door, the highest point, turned round to the whole site). The galleries' pavilions are open passages, the
stairs are walked at a walking pace, and a site can name where the camera stands (`stand`, `look_up`). Before, the
level gate was three conversations over units 10 to 12 at ground level, and the developer's jump "its last
conversation" showed one; Settings now also jumps to a level gate's first conversation. Seen in the desktop app's
browser pane at phone size with a scripted server, the walks stepped from the console; **not on a phone**. **Merged to `main` and deployed**
on the owner's word.
[Architecture](docs/rounds/251/architecture.md), [findings](docs/rounds/251/findings.md).

## Addendum 2026-12-01: round 250, chasm plateaus

The endless land has **chasm plateaus** in any biome but the High Peaks (about a fifth of the land beyond 1.5 km of
the origin): the land raised (or cut down) to one level in flat tiers, standing over the country round it in a cliff,
and cut by long, meandering canyons about 470 m apart, down to a river, in two steps, with walls of layered rock.
A plateau follows the land's rules: most are wooded, some bare highland over 36 m, a few under snow over 58 m. A desert
on a plateau is the tenth biome, the **Red Rock Desert** (`mesa`): rust earth, red layered rock, cacti and scrub, no
dunes, and never higher than 50 m, so never snow. A site on a plateau reads "Chasm Plateau · Woodland"; no settlement
stands in a canyon. Tests pass; seen as pictures of the level and the map, **not played in the game, not on a phone**.
**Merged to `main` and deployed** on the owner's word. [Architecture](docs/rounds/250/architecture.md),
[findings](docs/rounds/250/findings.md).
## Addendum 2026-12-01: round 249, two easter eggs on the road; always on rails

Two easter eggs, once per save slot, kept on the save (`envelope.eggs`, `server/src/road/eggs.js`). The first site of
mountain ground (the map's grey highland, or snow) among the sites ahead becomes **Micromort Mountain** (a mountain
on the map): walking there enters the legacy dungeon, where Eduardo sits with his ankle. **Bambieshart from
Zanzibart** (a wobbling candle-faced wanderer on the map) appears at a site ahead with a chance in five after each walk,
plays the High Gate's conversation (the Brocade, the mountain) and vanishes; from ten walks later he is back, surely,
collapsed against a wall in The Kiln, dying, in a new encounter in six languages (**The Last Wall**: water, friend,
goodbye; five packs written by a subagent, **not read by native speakers**). The rails never lead to an egg; they
are found on the map. They count on the road and mark nothing in the curriculum. On the owner's amendment the **On
rails switch is gone**: under a finished conversation Continue comes first and See map second. Tests pass; the map
seen in the browser pane, **not on a phone**. **Merged to `main` and deployed** on the owner's word, with rounds 243 to 251. [Architecture](docs/rounds/249/architecture.md),
[findings](docs/rounds/249/findings.md).

## Addendum 2026-12-01: round 248, smoother flocks and hunters

The boids steer round trees and mushrooms smoothly, 5 m clear (the 99th percentile of jerk among trees 9 m/s³, from
193): every push grows from nothing and the steering is eased in. Two hunters, single boids three times the size and
1.3 times as fast, rest and then chase the nearest flock; the boids flee them, so a flock scatters round a hunter and
closes again behind it. Nothing is caught. Tests pass; seen in headless Chromium, **not on a phone**. **Merged to
`main` and deployed** on the owner's word. [Architecture](docs/rounds/248/architecture.md),
[findings](docs/rounds/248/findings.md).

## Addendum 2026-12-01: round 247, the default view at a site; no walk into sunk country

With "Tilt to look" off, the road's camera at a site now stands back by what the view must hold: the whole figure,
the ground it stands on (the hole it goes down through) and sky over it, in the part of the screen no panel covers
(6.5 m back on a phone, to 14 m where a panel leaves little), with a very gentle sway of the look. It had stepped in to
3.4 m by the end of a conversation. **A walk keeps eye height over the ground**: its camera had flown 14 to 25 m over
ordinary valleys and up to 92 m over land the pulls had sunk. **Sunk country is not walked into**: a site whose
ground is under the sea or in the abyss is no longer ahead (the frontier reaches through to dry sites beyond), and a
walk is routed round such sites; the learner still walks out of sunk country they stand in. Tests pass; seen in
headless Chromium at phone size, **not on a phone**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/247/architecture.md), [findings](docs/rounds/247/findings.md).

## Addendum 2026-11-30: round 246, six more biomes, and villages and towns

The road's land has nine biomes where it had three: Redwood Forest, Emberwood, Blossom Groves, Savanna, Desert (sand
and dunes) and the High Peaks (ground to about 310 m, far from the start) beside the Jungle, the Woodland and the
Steppe. **Villages and towns** are part of the landscape: founded only where its own ground is dry, low and flat
enough, they level their plot, and their sites are the crossings of a square grid of streets, joined by streets
inside and to the country by the graph's own rule. A village is thatched cottages, earth lanes, fields and a shrine;
a town is stone and timber houses under tiles on cobbles, a market and a temple with the lotus-bud towers of the
Angkor level; both holy places are the one faith's and carry a gilded disc (this round's invention). Most roads
(89 % of 200 seeds) have a village two or three sites from the start. The map shows all of it; a crossing is named
by its corner ("Pudding Lane at Tallow Row, Nether Wattle") and its characters are told where they are. **Games under
way get the new land** (site ids stay valid). Tests pass; seen in headless Chromium at phone size, a village walked
to in the game and a town in the level alone, **not on a phone**; no model was called. **Merged to `main` and deployed** on
the owner's word, with rounds 244 and 245 under it. Amended 2026-12-01, on the owner's word: **a village a pull has
drowned stays standing**, in the water and on the abyss's bed (the first build left its houses out and its lanes at
the sea's level), on the map too for as much of a house as is over the water; and the follower of the boids is told
a crossing's setting, as a visitor. **Deployed** (`5f00c47`).
[Architecture](docs/rounds/246/architecture.md), [findings](docs/rounds/246/findings.md).
## Addendum 2026-11-30: round 245, the follower of the boids

A joke on round 243's followers: Cuthbert Plover, a follower of the boids, a birdwatcher of round 244's flocks. At each
hop, by a chance of 0.1, he takes an ordinary site of the map (never the pacing's choice nor a gate), and his sign
shows a bird. He wears the follower's mannequin with a pith helmet, binoculars and a safari's khaki. His conversation
(a review's objectives) is about boidwatching; exactly 10 hops after it, every way on leads to him again, sad: the
boids have been flying into a hole with no bottom, and he ends wondering whether he should follow them into the void.
Then never again. Round 244 is amended so the flocks stay in view. Tests pass; seen in headless Chromium at phone
size, **not on a phone**, not played against a live model. **Merged to `main`** on the owner's word; the deploy is left to the final agent.
[Architecture](docs/rounds/245/architecture.md), [findings](docs/rounds/245/findings.md).

## Addendum 2026-11-30: round 244, boid flocks

Three flocks of boids fly round the camera on the road: slow (about 3 m/s), together (separation, alignment,
cohesion), 10 to 28 m up, swooping to a few metres over open ground every half a minute or so, and keeping off the
ground, the water, the trees and the great mushrooms. A flock's size is drawn from N(20, 10) (at least 1); each flock
is one pastel colour and one of 13 solids (cubes, rhombohedra, bipyramids, prisms, the Platonic solids); a flock the
walk leaves behind is replaced by a new one in the fog. Tests pass; seen in headless Chromium, **not on a phone**.
**Merged to `main`** on the owner's word, with round 245 (amended there: the flocks kept in view); the deploy is left to the final agent.
[Architecture](docs/rounds/244/architecture.md), [findings](docs/rounds/244/findings.md).

## Addendum 2026-11-30: round 243, a pull at every stage, the abyss, the followers of the void

The pull now comes at every change of stage (A1.1 to A1.2 and so on: five where there were two), and the pulls add up
without limit: a site of the first stitching has sunk N times after N of them. Where they have drawn the land 50 m
under the sea there is the abyss: the sea is gone and the ground lies dry, the sea bends down to the pit's edge, and a
little translucent black fog lies at the very bottom, a pull lower after every stitching (the owner's amendment of
the same day; the first build had it black from 25 m). On the map it is a dark that deepens to black (the owner's second
and third amendments): the sea is dragged down with the land in one curve, the web of the pull's event is dragged
down with it and fades into the dark, and a later stitching traces in black only the walk since the one before. A character who is left goes down through a black hole that
opens under it. After every pull, always, the screen shows the level alone: a hole opens where the player stands, is
watched for 5 seconds, and a follower of the void rises out of it (a black mannequin with the mushroom's cap and a few
white points) and holds an ordinary conversation about the lore, one authored meeting a pull
(`content/world/void.yaml`), each revealing a bit more than the one before; the first names the mushrooms and keeps
the rest back. Tests pass; seen in headless Chromium at phone size, **not on a phone**; four followers played against
the live model (Italian, Sonnet). **Merged to `main`** on the owner's word (the push to `main`
deploys). [Architecture](docs/rounds/243/architecture.md), [findings](docs/rounds/243/findings.md).

## Addendum 2026-11-30: round 242, the gates always strict, with hearts

The gates in the legacy dungeons (streamlined mode's gate, the full pacing's checkpoint) are now always checked
strictly, whatever "How answers are checked" says. A gate has 3 hearts: a real mistake (the wrong word, person or
tense, English, the opposite meaning) costs one, and the objective stays open until the player says it right (the
correct form is shown); missed accents, typos, capitals and punctuation cost none. There is no limit of replies: a
gate is passed only with every objective met. With no hearts left it goes on (nothing resets); the hearts kept when
it is passed earn a bonus (10 XP each, 50 for all three). Against the live model (78 answers, `server/scripts/gate-grading.js`), no small slip cost a heart and 24 of 25
real mistakes did. Tests pass; played in headless Chromium at phone size with a scripted grader, **not on a phone**.
**Merged to `main` and deployed** on the owner's word. [Architecture](docs/rounds/242/architecture.md),
[findings](docs/rounds/242/findings.md), [playtest](docs/playtests/2026-11-30-gate-tolerance/README.md).

## Addendum 2026-11-29: round 241, the narration heard twice; Word Hockey's card says when it is played

The narrator was sometimes heard reading a passage twice. The page asks for each passage once; the narrator's voice
model (`gemini-3.8-flash-tts`) is reported on Google's forum to re-read its text. The server now caps a clip's length
by its text, asks once more for a clip longer than that, and leaves a second such clip to the device's voice; **not
confirmed as the cause**, since the hosted voice could not be called from the session. Word Hockey's card opens with
"Play this while the reply is loading." and ends "Once the reply is ready, the next pop shows it." Tests pass; the
card seen in headless Chromium at phone size, **not on a phone**. **Merged to `main` and deployed** on the owner's
word. [Architecture](docs/rounds/241/architecture.md), [findings](docs/rounds/241/findings.md).

## Addendum 2026-11-29: round 240, German

German (`de`) is a playable language, the sixth: a pack mirroring the Italian (16 encounters, the curriculum's 36
units), adapted rather than translated (du and Sie, Kaffee schwarz, Wurst by the Pfund, halb and Viertel, Niemand as
the Cyclops' Nobody; the Perfekt, Konjunktiv II and the passive in the curriculum), written by subagents and **not
read by a native speaker**; no conversation was played with a model. ß folds to ss in matching, as œ to oe; the road
acts as Bavaria. The hosted server plays `it,fr,es,ja,zh,de`. Tests pass; a German game seen in headless Chromium,
**not on a phone**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/240/architecture.md), [findings](docs/rounds/240/findings.md).

## Addendum 2026-11-29: round 239, the fairy rings

After each pull a ring of great mushrooms comes up (the lore book's "What grows in the void"): in the world event,
once the land has sunk (the owner's order, amended the same day), they push out of the ground one after another on the first sites out from the pulled land
whose ground did not move. Each is five times the tallest tree (65 m; 10 pixels on the map, where a tree is 2), built
in code as the road's trees are, and stands a little off its site. Every pull adds its ring; all stay on the road's
map and in the 3D level for good. Tests pass; seen in headless Chromium at phone size, **not on a phone**.
**Merged to `main` and deployed** on the owner's word. [Architecture](docs/rounds/239/architecture.md),
[findings](docs/rounds/239/findings.md).

## Addendum 2026-11-29: round 238, Word Hockey's card and guidebook entry

The first Word Pop of a game opens on a card, as the meditation's first breath does: **Word Hockey**, "Shoot the word
using its matching translation. Hold to pick up, release to throw. Try bank shots and adding spin for extra points."
(the owner's words); Begin starts the game, and the entry is kept in the guidebook, read. Settings still calls the
game Word Pop. Tests pass; seen in headless Chromium at phone size, **not on a phone**. **Merged to `main` and
deployed** on the owner's word. [Architecture](docs/rounds/238/architecture.md), [findings](docs/rounds/238/findings.md).

## Addendum 2026-11-29: round 237, Word Pop's curveballs, a block in the middle, combinations

In Word Pop a box circled quickly while held leaves spinning, in proportion to how quick the circles are, and its
path curves the way it spun; a pop on a curved path is a CURVEBALL. A block drifts slowly from side to side across
the middle and the boxes rebound off it (as off a wall, for banks). Boxes are at most 42 % of the field's width and
the block leaves room beside it for the widest, so nothing can be jammed. Long translations wrap onto up to three
lines. Two rebounds are a DOUBLE BANK, rewarded too; three or more are not. Shots combine (BANK CURVEBALL!, DOUBLE
BANK CURVEBALL!) and the score counts stars. Tests pass; seen in headless Chromium at phone size with scripted
touches, **not on a phone**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/237/architecture.md), [findings](docs/rounds/237/findings.md).
## Addendum 2026-11-29: round 236, conversations that make sense

On the owner's report of nonsensical questions ("Che numero è?" after "too expensive"), five subagents played 30 road
conversations against the live model: an objective taken out of its lesson (a gate, a checkpoint, a review) had lost
its scene, so the character asked for the exercise, made up a pretext or never raised it. The asks now stand alone,
a new `setup` per objective says what the character puts on the table first (a price, a remedy, lost property), the
conversation rules forbid a question about nothing and a greeting that only greets, a light reply raises an open
objective when the answers left run short, the translation adds nothing, and a road conversation keeps the time of
day and weather of its start (it turned from night to dawn partway). Verified in 22 more conversations: no question
about nothing, every objective of the gates met. Tests pass; Italian, Sonnet, light mode; **not on a phone**.
**Merged to `main` and deployed** on the owner's word. [Architecture](docs/rounds/236/architecture.md),
[findings](docs/rounds/236/findings.md).

## Addendum 2026-11-29: round 235, a reply is read once the text is scrolled to its bottom

After an answer (and after Word Pop) the panel brings the correction box to the top, and the character's reply is no
longer read aloud at the same moment: it is read once the player has scrolled the text to its bottom. An opening line,
or a reply with nothing below the view, is read at once as before. Coordinated with the Word Pop (234) and encounter
questions (236) sessions. Tests pass; checked in headless Chromium at phone size with a speech recorder, **not on a
phone**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/235/architecture.md), [findings](docs/rounds/235/findings.md).

## Addendum 2026-11-29: round 234, Word Pop draws from the whole Spellbook; the walk is told again

Word Pop dealt only "hello", "good morning" and "salve": the server left out every due card, a new card is due until
it is reviewed, and with none left the route filled the game from the curriculum's first three words. The Spellbook
is now only a pool (the owner): every card with its meanings, nothing held back (due cards, the answers of the line
under way, the cap), ordered by round 232's stack; a Spellbook under three is still topped up. The walk between
conversations, bare since round 231 under Word Pop, shows round 166's travel caption again (the narrator's passage,
then "On the way to …") when nothing is played over it; under the meditation or Space Invaders it stays bare. Seen in
headless Chromium at phone size, **not on a phone**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/234/architecture.md), [findings](docs/rounds/234/findings.md).

## Addendum 2026-11-29: round 233, the hub's start-ahead after a reopen

The road's hub now starts its conversation ahead also when it came up while something held it back (on a reopened
game the title has the road, and it is read again), with one try per site, and a start ahead dropped elsewhere no
longer leaves the hub stuck. A reload from the title starts the conversation before Talk in headless Chromium; round
229's code passes that check too, so the owner's screenshot was not reproduced. Word Pop's stack stays in the
browser (the owner). **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/233/architecture.md), [findings](docs/rounds/233/findings.md).

## Addendum 2026-11-29: round 232, Word Pop works through the Spellbook

Word Pop now treats the Spellbook as a stack: the word asked is the one never popped (newest first) or popped longest
ago, and a word popped goes to the bottom, so the game works through the whole Spellbook, game after game (kept per
save slot in this browser). The route gives the whole Spellbook (to 500 words). Round 231's deploy had failed on a
flaky road-screen test (it read the hub before the pacing mode applied); the test now waits, and round 231 goes out
with this round. Tests pass; seen in headless Chromium at phone size, **not on a phone**. **Merged to `main` and
deployed** on the owner's word. [Architecture](docs/rounds/232/architecture.md), [findings](docs/rounds/232/findings.md).

## Addendum 2026-11-29: round 231, Word Pop settled; the walk is left alone

Round 230's tuning window is removed; its slower throw (half the thumb's speed, at most 1400 px/s) is kept, the owner
liked it. Only a single rebound off a wall is a bank shot; two or more pop as a direct hit does. The meditation (or
Space Invaders) is played over the walk between conversations only when it is the "While you wait" setting: with Word
Pop, the default, nothing is. Tests pass; seen in headless Chromium at phone size, **not on a phone**. **Merged to
`main`**; its deploy failed on a flaky test and it went out with round 232. [Architecture](docs/rounds/231/architecture.md),
[findings](docs/rounds/231/findings.md).

## Addendum 2026-11-29: round 230, Word Pop tuning (developer)

Word Pop's throw is halved (the box leaves at half the thumb's speed, at most 1400 px/s). With developer mode on,
Settings, Developer has **Word Pop tuning**: a practice Word Pop under seven sliders (throw ×, throw cap, friction,
bounce, the word's speed, its increase per pop, its fastest), applied at once, kept in this browser, and shown as one
line to report back (Copy). Seen in headless Chromium at phone size, **not on a phone**. **Merged to `main` and
deployed.** Taken back in round 231 but for the slower throw. [Architecture](docs/rounds/230/architecture.md),
[findings](docs/rounds/230/findings.md).

## Addendum 2026-11-29: round 229, the hub's conversation is written while it is read

On the road, the conversation of the site the hub shows starts being written as soon as the hub is on the screen,
not when "Talk to" is pressed: on a new game the greeting is ready, or nearly, by the time the player has read down
to the button, and Talk opens it at once. The hub reads as before until then; the map stays free. Tests pass; checked
in headless Chromium at phone size, **not on a phone**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/229/architecture.md), [findings](docs/rounds/229/findings.md).

## Addendum 2026-11-29: round 228, Word Pop, the default wait

"While you wait" has a new game, **Word Pop**, and it is the default: a word of the Spellbook (in the language or in
English) drifts along the top like pong's ball; three translations rest at the bottom; the player drags one in the
lower half and lets it go with a flick, air-hockey style, and it slides and rebounds off the walls. The right one pops
the word (the pair is shown), a wrong one passes through; a pop after a rebound off a wall is a bank shot, with a
grander burst. When the reply is ready the game ends at the next pop, not before. The walk between conversations keeps
the meditation. The words come from a new route, `GET /api/spellbook/pairs`, which leaves out the answers of the line
under way. On the owner's follow-up: the wrong answers are other Spellbook cards (the curriculum only fills a
Spellbook under three), the newest cards are drawn most, the panel keeps its own see-through, and the words are
fetched as each line arrives. Tests pass; played in headless Chromium at phone size with scripted touches, **not on a
phone**. **Merged to `main` and deployed** on the owner's word. [Architecture](docs/rounds/228/architecture.md), [findings](docs/rounds/228/findings.md).

## Addendum 2026-11-28: round 227, "While you wait": Meditation or Space Invaders

Settings, "Display and controls", has a "While you wait" dropdown in place of the breathing's checkbox: Meditation (the
default), Space Invaders (round 203's game, back) or Nothing. The game is now harder: one life and no hearts (the first
invader past the figure loses the game and the player waits for the reply), and the invaders 10 % faster, in speed and
in how often they set out. Tests pass; seen in headless Chromium at phone size, **not on a phone**. The road's walk
with Space Invaders was not played. [Architecture](docs/rounds/227/architecture.md),
[findings](docs/rounds/227/findings.md).

## Addendum 2026-11-28: round 226, the breath in is pale blue

In the breathing, "in" and "out" are larger (22 px), the breath in is pale blue (its stretch, its word, its ripple and
the middle light while breathing in), the breath out stays gold, and a turn at its best moment leaves a navy circle
(was turmeric). Seen in headless Chromium at phone size, **not on a phone**. **Merged to `main` and deployed** on the
owner's word. [Architecture](docs/rounds/226/architecture.md), [findings](docs/rounds/226/findings.md).

## Addendum 2026-11-28: round 225, objectives as the bare task

On the road, each objective in the box reads as the task alone ("Greet Cuthbert.", "Tell Cuthbert your name."): the
narrative cue and ", using <language>" are gone (the box's target line names the language). Tests pass; **not seen in
a browser or on a phone**. **Merged to `main` and deployed.**
[Architecture](docs/rounds/225/architecture.md), [findings](docs/rounds/225/findings.md).

## Addendum 2026-11-28: round 224, a shorter welcome that says how to answer

The welcome message ("In the beginning was the Word") is condensed to the vision in one sentence and the teaser in
another, with a line on how a conversation goes: answer in as much of the game's language as you can, use English
where a word escapes you, and your answer is shown in the language. Seen in headless Chromium at phone size, **not on
a phone**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/224/architecture.md), [findings](docs/rounds/224/findings.md).

## Addendum 2026-11-28: round 223, Japanese and Chinese, in rōmaji and pinyin

Japanese (`ja`) and Chinese (`zh`, Mandarin) are playable languages, written in Latin letters only (the owner: no
symbols for now): Hepburn rōmaji with macrons and Hanyu Pinyin with tone marks; answers typed without them match. A
pack's new `writing` field puts a WRITING rule in the narration and grading prompts; the microphone listens in English
only for these two. The packs mirror the Italian (16 encounters, the curriculum's 36 units), written by subagents and
**not read by a native speaker**; no conversation was played with a model. The hosted server plays
`it,fr,es,ja,zh`. Tests pass; the title seen in headless Chromium, **not on a phone**. **Merged to `main` and
deployed** on the owner's word. [Architecture](docs/rounds/223/architecture.md), [findings](docs/rounds/223/findings.md).

## Addendum 2026-11-28: round 222, no fast talking

No character speaks faster than normal: the road's voices are drawn at rate 0.8 to 1 (was up to 1.22), and every
character's rate is capped at 1 in the client (saved road characters, Gerald and Errata included). Unit tests pass;
**not heard**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/222/architecture.md), [findings](docs/rounds/222/findings.md).

## Addendum 2026-11-28: round 221, narration only at a conversation's start and end; the follow lands on the correction

A character's line carries the narrator's paragraph (shown and read) only when it opens the conversation or ends it;
the lines between are the character's words alone. When the reply arrives (after the breathing), the correction box
is brought to the top of the text, under the objective's bar, with the reply below it. Played in headless Chromium at
phone size, **not on a phone**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/221/architecture.md), [findings](docs/rounds/221/findings.md).

## Addendum 2026-11-28: round 220, a longer lead-in to the breath

The breathing's dial now starts 70 degrees before the breath in (about 1.94 s to prepare), not 45 (1.25 s). Client
tests pass; **not seen in a browser or on a phone**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/220/architecture.md), [findings](docs/rounds/220/findings.md).

## Addendum 2026-11-28: round 219, a softer road; longer sunrises and sunsets

The road (Journathan Returns) is graded soft in the PS1 post pass: greens drawn toward sage, a little less saturation and
contrast, and a warmth that follows the daylight. Its day sky keeps its blue, paler, over a warm cream haze. The sun
lingers near the horizon (its height is its sine to the power 1.7), so a sunrise or a sunset lasts about 6 minutes of
the 45-minute day instead of about 3. The dungeons and the app are unchanged. Seen in headless Chromium at phone size,
**not on a phone**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/219/architecture.md), [findings](docs/rounds/219/findings.md).

## Addendum 2026-11-28: round 218, the gate that ends a level is in Angkor Wat; a silent world event

The gate that takes the learner from A1 to A2 (and A2 to B1) now stands in **Angkor Wat** (the `angkor` level, with
four sites on the causeway, by the pool, on the terrace of honour and at the library; no place of the world map opens
it). The owner's blank gate was the level failing to start (the green backdrop): its code is now fetched early and
retried, and a page left open over a deploy says so and offers Reload. The narrator and the microphone are stopped
when the world event opens, and nothing from before is read after it. The title's level radios are small squares in
the game's style. A review of rounds 214 to 217 fixed five faults: the slider's share is the save slot's own and kept
over a reload, a new game is asked its level after a reload too, the language choice keeps the level, and switching
the breathing off ends it at once. Played in headless Chromium at phone size, **not on a phone**. **Merged to `main`
and deployed** on the owner's word. [Architecture](docs/rounds/218/architecture.md), [findings](docs/rounds/218/findings.md).

## Addendum 2026-11-28: round 217, the walk carries no text and is breathed through

Between two conversations the camera's walk now has no caption and no narrator's passage; the breathing of round 214
is played over the walk from the moment it starts (Continue, or a site picked), with the same rules: at least three
breaths, more while the next conversation is still loading, always ending on a breath out. The conversation opens when
the breathing ends. **Not seen in a browser or on a phone.**
[Architecture](docs/rounds/217/architecture.md), [findings](docs/rounds/217/findings.md).
## Addendum 2026-11-28: round 216, a new game asks the learner's level

A new game's title now asks "How much Italian do you speak?" with three tiers after the CEFR's beginner bands: never
spoken it (30 % of each line in the language, low but not zero), a couple of things (50 %) and comfortable with basic
sentences (100 %, with the coloured translation under each line as before). The journey button waits for the answer;
the answer is the existing share setting (round 148), so Settings can still move it. Client tests pass; **not seen in
a browser or on a phone**. [Architecture](docs/rounds/216/architecture.md), [findings](docs/rounds/216/findings.md).

## Addendum 2026-11-28: round 215, only a finished conversation opens the way on; pulled land floods

On the road, the ways on are now the sites next to those whose conversation the player **finished**. A site walked to
and left is as it was: still ahead, opening nothing, and not pulled. At the start nothing is ahead until the first
conversation is finished. A pull takes the finished sites only, and the ground it lowers under the sea's level is
water from then on (the water stays level; round 213 had it sink with the ground), so a journey that began by the
coast becomes a channel, on the event's map as it happens and in the level afterwards. **For other sessions:** the
check library (`client/scripts/lib/play.mjs`) now switches round 214's breathing off unless a check asks for it; with
it on, its first card covers the conversation in every scripted check. Seen in headless Chromium at phone size, not on
a phone. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/215/architecture.md), [findings](docs/rounds/215/findings.md).

## Addendum 2026-11-28: round 214, a breath while a reply is awaited

The shooting game of round 203 is gone. Sending an answer now starts a slow breath over the conversation panel, which
thins so the place shows through and loses its text: four seconds in, six out (six breaths a minute). The player
holds the panel for the breath in, lets go where the ring glows and presses again where it glows next; a turn in time
leaves a soft ring, and nothing is counted. There are at least three breaths, the reply waits under them, and it
always ends on a breath out. On by default (Settings: "Breathe while you wait"); the first time, the guidebook's new
entry "A breath while you wait" is told first. Played in the desktop app's browser pane with scripted holds, **not on
a phone**. **Merged to `main` and deployed** on the owner's word.
The entry's wording was then replaced with the owner's (an amendment in the architecture), and deployed.
[Architecture](docs/rounds/214/architecture.md), [findings](docs/rounds/214/findings.md).

## Addendum 2026-11-28: round 213, the pulls (issue #23), and a developer's jump

The conversation that takes the learner from A1 to A2 (and A2 to B1) now pulls the land: its Continue opens the map
on the whole screen with nothing else on it, the whole graph grows outward in faint grey as it is generated, the
journey is drawn in black a walk at a time, and the land sinks 26 m (two of the tallest trees) at every site of the
journey, the web and the journey with it. The map and the 3D level are the pulled land from then on. Settings has
"Developer": developer mode, and a jump to any unit or to a gate's last conversation. Seen in headless Chromium at
phone and desktop size, not on a phone; no model was run. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/213/architecture.md), [findings](docs/rounds/213/findings.md).

## Addendum 2026-11-28: round 212, Reduce motion ignored

The game no longer follows the system's "Reduce motion": the camera walks, the characters bob, hop and sink, the
lightning and the clouds move whatever it says. A standing rule in `CLAUDE.md` keeps it so, except for what could
truly harm. (The dungeons' still leaves are round 205's "Glitch" switch, not this.) Seen in Chromium with the setting
on. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/212/architecture.md), [findings](docs/rounds/212/findings.md).

## Addendum 2026-11-28: round 211, a completed character sinks into the ground

On the road, a character whose conversation is complete now stays standing (it was swapped for a cairn at once), and
when the player walks on it sinks slowly through the ground, the camera on it, before the walk sets off. Seen in
Chromium, not on a phone. **Merged to `main` and deployed.**
[Architecture](docs/rounds/211/architecture.md), [findings](docs/rounds/211/findings.md).

## Addendum 2026-11-28: round 210, the narrator tells a fantasy story, straight

The hosted narrator is no longer asked to be silly: every voice is a storyteller narrating a fantasy tale, warm and
measured, the humour left to the text. Tested with Google faked; **not heard**. **Merged to `main` and deployed.**
[Architecture](docs/rounds/210/architecture.md), [findings](docs/rounds/210/findings.md).

## Addendum 2026-11-28: round 209, Algenib by default, and three female narrators

The narrator reads in Algenib unless another is picked, and Settings' "Narrator's voice" adds Sulafat, Vindemiatrix
and Aoede, for whom the storyteller is a grandmother. Tested with Google faked; **not heard**. **Merged to `main` and
deployed** on the owner's word. [Architecture](docs/rounds/209/architecture.md), [findings](docs/rounds/209/findings.md).

## Addendum 2026-11-27: round 208, the narrator's voice chosen in Settings

Round 207's unrestrained narrator was worse, so round 206's charming, slightly silly storyteller is back, and
Settings (Audio) has "Narrator's voice": Charon (default), Gacrux ("mature") or Algenib ("gravelly"). Tested with
Google faked; **not heard**. **Merged to `main` and deployed.**
[Architecture](docs/rounds/208/architecture.md), [findings](docs/rounds/208/findings.md).

## Addendum 2026-11-27: round 207, the narrator with no restraint

The owner asked for the narrator as silly as possible. The notes now ask for a giddy, wildly theatrical old buffoon
(giggles, gasps, squeaks and booms, overblown drama, absurd pauses), and the voice is Puck ("upbeat") in place of
Charon. Tested with Google faked; **not heard**. **Merged to `main` and deployed.**
[Architecture](docs/rounds/207/architecture.md), [findings](docs/rounds/207/findings.md).

## Addendum 2026-11-27: round 206, the narrator stops reading his notes, and turns silly

The hosted narrator read his direction aloud ("Read this aloud as a warm ... storyteller") because round 202 ran it
into the text as one sentence. The direction is now headed notes above a marked transcript, ending "speak only the
transcript", and the character is an old, slightly silly, whimsical, goofy but charming storyteller. Tested with
Google faked; **not heard**. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/206/architecture.md), [findings](docs/rounds/206/findings.md).

## Addendum 2026-11-27: round 205, the trees' glitch behind a switch

Round 204 had a fault: in the legacy dungeons the wind tore the trees' leaves into shards (the road's sway does not
fit their canopy). The leaves now hold still, and **"Glitch"** in Settings (Display and controls, off by default)
lets it happen again, capped at the strength of the owner's recording. Seen in Chromium, not on a phone. **Merged to
`main` and deployed** on the owner's word.
[Architecture](docs/rounds/205/architecture.md), [findings](docs/rounds/205/findings.md).

## Addendum 2026-11-27: round 204, the legacy dungeons under the road's sky

Ta Prohm, The Kiln and Micromort Mountain now have the road's time of day and weather: the same clock and seed, the
same light and sky, rain (snow on the mountain), stars, clouds and lightning, and the rain and thunder are heard
there too. Each keeps its own glow and its fog's reach. Seen in Chromium, not on a phone. **Merged to `main` and
deployed** on the owner's word, with round 202.
[Architecture](docs/rounds/204/architecture.md), [findings](docs/rounds/204/findings.md).

## Addendum 2026-11-27: round 203, a game while a reply is awaited (experimental, off by default)

Settings, "Display and controls", has "A game while you wait (experimental)". With it on, sending an answer covers the
conversation panel with a small game: drag left and right to move a figure that fires without pause at invaders coming
down in a stream. One that gets past costs one of three lives. When the reply is ready no more set out; when the last
are dealt with the panel returns at its own opacity and the reply is read. With no lives left, the player waits for the
reply. Tested, and played in Chromium with synthetic touches; not tried on a phone. **Merged to `main` and deployed**
on the owner's word. [Architecture](docs/rounds/203/architecture.md), [findings](docs/rounds/203/findings.md).

## Addendum 2026-11-27: round 202, a hosted voice for the narrator

An iPhone gives a web page only Apple's basic voices, so the narrator now reads in a hosted one: the server asks
Gemini's text-to-speech (`gemini-3.8-flash-tts`, voice Charon, on `GEMINI_API_KEY`) and the page plays the clip, the
whole narration in one voice; the characters keep the phone's voices. With no clip (no key, the allowance spent, 12
seconds without an answer) the phone's voice reads as before. `GET /api/health` shows under `narrator` how the last
call went. **Tested with fakes only: no call to Google was made and nothing was heard.** **Merged to `main` and deployed** with round 204,
on the owner's word. [Architecture](docs/rounds/202/architecture.md), [findings](docs/rounds/202/findings.md).

## Addendum 2026-11-27: round 201, the practice box never says no

Under a correction, a try that matches the sentence still gets "✓ That's it."; any other try now gets "✓ Yeah, pretty
good. You probably said it right.", in the same green ("Not quite. Look again at: …" is gone). The microphone
mishears, and the try is the point. Tested; not seen in a browser. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/201/architecture.md), [findings](docs/rounds/201/findings.md).

## Addendum 2026-11-27: round 200, the same free look in the legacy dungeons

"Tilt to look" in the legacy dungeons is now the road's (round 199): 135 degrees to either side and straight up or
down, at a site the camera holds at. Both levels share one look in `tilt.js`; round 125's small tilt is removed.
Tested in Node and in Chromium with synthetic orientation events; not tried on a phone. **Merged to `main` and
deployed** on the owner's word, with round 199 (round 198's tests, which had held both back, were fixed by its session).
[Architecture](docs/rounds/200/architecture.md), [findings](docs/rounds/200/findings.md).

## Addendum 2026-11-27: round 199, look round on the road: 270 degrees, and up and down to the vertical

"Tilt to look" on the road is now a window on the world: the way the back of the phone points is the way the view
looks, 135 degrees to either side (270 in all) and straight up or down, with no drift back while held, at any site
the camera stops at. The dungeons keep their gentle tilt. Tested in Node and in Chromium with synthetic orientation
events; not tried on a phone. **Merged to `main` and deployed** on the owner's word, with round 200 (round 198's
failing tests held it back until its session fixed them).
[Architecture](docs/rounds/199/architecture.md), [findings](docs/rounds/199/findings.md).

## Addendum 2026-11-27: round 198, light checking by default; the reply last, above the box

Light checking (nothing marked; the character works out what was meant) is now the default, also for games already
played; Strict is still in Settings. In a turn, what was understood and its correction stand directly under the
player's answer, and the character's reply is the last thing above the reply box. Tested, and one turn seen in
Chromium; not on a phone. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/198/architecture.md), [findings](docs/rounds/198/findings.md).

## Addendum 2026-11-27: round 197, replies that follow up; the world behind "keep chatting"

A conversation now has an order. The greeting is the exercise: it asks for everything the objectives need in one
invitation. Each reply after it reacts to one thing the player said and ends on a follow-up question about that
thing (from Copenhagen: "how do you like it there?"), never a general one ("How is your Italian tonight?"); an open
objective comes only by a bridge from the player's answer. The last reply brings back something the player said and
says goodbye. The world no longer shows in the conversation (round 189's second line): it is the postscript, a
secret told in the keep-chatting replies, led into from what the player said; the button reads "Keep chatting with
… and you might learn a secret". The rules follow lookups on what makes conversation engaging (follow-up questions).
Four conversations played against the live model; not played by the owner. **Merged to `main` and deployed** with
round 198. [Architecture](docs/rounds/197/architecture.md), [findings](docs/rounds/197/findings.md),
[playtest](docs/playtests/2026-11-27-follow-ups/README.md).

## Addendum 2026-11-27: round 196, the narrator reads aloud; every road character its own voice

A storyteller reads the narration aloud: the browser's own speech (free, on the device), in an English voice
(British first, such as Daniel; slower and lower), with the narration's words in the language said in the
language's voice. It reads the italic line before each reply, then the reply, and the travel passage on the way,
which the next reply waits for. "Narrator reads aloud" in Settings, on by default. Each road character's voice is
now a point in (which device voice, pitch 0.55 to 1.65, rate 0.82 to 1.22). Tested in Chromium with a fake speech
engine; not heard on a phone. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/196/architecture.md), [findings](docs/rounds/196/findings.md).

## Addendum 2026-11-27: round 195, the tree models always; no setting

The road always uses the tree models: the "Tree models" switch in Settings and its stored preference are gone, and
the road's view loads the model file when it is made. The simple trees stay as the trees beyond the nearest five
chunks and until the file has loaded (owner's choice: models everywhere would be 6.5 times the triangle budget).
Same scene as before at a pinned seed. `models-check.mjs` runs again (stale since round 175) and shows the first site
of seed 4242 over the 64 000 budget, before this change as after. Not seen on a phone. **Merged to `main` and
deployed** on the owner's word.
[Architecture](docs/rounds/195/architecture.md), [findings](docs/rounds/195/findings.md).

## Addendum 2026-11-27: round 194, tilt to look on the road

"Tilt to look" now works in conversations on the road, as it does in the dungeons: tilting the phone turns the view
a little while a character is talked to. Tested in Node and in Chromium with a fake tilt; not tried on a phone.
**Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/194/architecture.md), [findings](docs/rounds/194/findings.md).

## Addendum 2026-11-27: round 193, no warp under the player

The ground just under the camera no longer smears and swims as it moves: textures are mapped perspective-correctly
within 5 m of the camera, turning to the PS1's affine mapping by 16 m. Seen in Chromium frames of a glide before and
after; not seen on a phone. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/193/architecture.md), [findings](docs/rounds/193/findings.md).

## Addendum 2026-11-27: round 192, the road kept clear; ferns, flowers and bushes

No tree or plant now grows within 1.6 m of a way's centreline (the 1.6 m track and half its width again on each
side). The ground near the camera has ferns, little bushes and clumps of flowers in seven colours, by cover and biome.
Tested, and seen in a screenshot in Chromium; not seen on a phone. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/192/architecture.md), [findings](docs/rounds/192/findings.md).

## Addendum 2026-11-27: round 191, legacy dungeons on rails again; the road's glide keeps low

On the road a legacy dungeon is entered on foot from outside its gate, and its gate encounters are walked to from one
another along its paths at eye height, through the gate passages, as the dungeon mode did (no drop from the sky). The
road's glide no longer rises over the country: it keeps eye height over the ground along the same path, with a low,
long swell (0.14 m every 22 m). Tested in Node; not seen in a browser. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/191/architecture.md), [findings](docs/rounds/191/findings.md).

## Addendum 2026-11-27: round 190, the practice box shows five lines, and a reply can be followed

The practice box under a correction now grows to five lines in view (a layout rule had kept it at one line), then
scrolls. Settings has "When a character replies": "Follow the reply" (the default), which brings the character's new
line to the top of the panel as it appears, or "Stay where I am" (as before). Tested with fakes and the box measured in Chromium;
not played on a phone. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/190/architecture.md), [findings](docs/rounds/190/findings.md).

## Addendum 2026-11-27: round 189, the world in the second line

A conversation's greeting is now its exercise alone. The reply to the player's first answer, and only that one, lets
the world show once: one thing the character has seen of it in what the conversation practises, so the remark is
made of the exercise and does not repeat the same few noticed lines. Replaces round 155's "about one reply in three".
Tested with the scripted provider; not read from a live model. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/189/architecture.md), [findings](docs/rounds/189/findings.md).

## Addendum 2026-11-27: round 188, the microphone stays on

The microphone is now a toggle: it no longer switches itself off after a silence, but listens until it is tapped
off (or the answer is sent), and the language button switches between the target language and English while it
listens. Tested with fakes; not tried on a phone. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/188/architecture.md), [findings](docs/rounds/188/findings.md).

## Addendum 2026-11-26: round 187, the title music waits for the road

The title music no longer fades when the Journey button is pressed: it plays on while the road is being found (the
hosted server waking up) and fades once the road is here. **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/187/architecture.md), [findings](docs/rounds/187/findings.md).

## Addendum 2026-11-25: round 186, the conversation panel opens full

The conversation panel now opens covering the screen under the top bar (the height of a drag to the top), instead of
62 % of it; a dragged height still wins. **Merged to `main` and deployed with rounds 184 and 185** on the owner's word.
[Architecture](docs/rounds/186/architecture.md), [findings](docs/rounds/186/findings.md).

## Addendum 2026-11-25: round 185, the gates back in streamlined mode

After every three units, streamlined mode now has their gate in a legacy dungeon (Ta Prohm first, then The Kiln and
Micromort Mountain): three encounters, one for each unit, at three of the dungeon's sites, each asking an objective of
each of its unit's lessons without saying the words first. Each counts whatever the score; the next unit opens after
the third. Tested with the scripted provider; not played in a browser. **Merged to `main` and deployed** (round 186).
[Architecture](docs/rounds/185/architecture.md), [findings](docs/rounds/185/findings.md).

## Addendum 2026-11-25: round 184, music on a silent iPhone, spoken narration words

The ambient music waited for the microphone because iOS mutes Web Audio with the silent switch, and recording
switches the page to a session the switch leaves alone. The page now asks for a `'playback'` audio session (Safari
16.4 and later), and every tap wakes a suspended context. A tap on a yellow word of the narration also says it, in the
browser's voice (no model call). Tested with fakes; not heard on an iPhone. **Merged to `main` and deployed** (round 186).
[Architecture](docs/rounds/184/architecture.md), [findings](docs/rounds/184/findings.md).

## Addendum 2026-11-25: round 183, friends on Claude Sonnet

With `CLAUDE_API_KEY` set (a Claude API key paid from the owner's monthly Max API credit), friends' turns run on
Claude Sonnet 5.5 (`FRIENDS_CLAUDE_MODEL`), with Gemini tried when a Claude call fails; a friend's own Gemini key
still wins, and the owner's turns stay on claude-cli. Tested with fakes only; the first real call is a friend's turn.
**Merged to `main` and deployed.** [Architecture](docs/rounds/183/architecture.md),
[findings](docs/rounds/183/findings.md).

## Addendum 2026-11-25: round 182, a character's convenient excuse

A friend's turns reach Gemini on the owner's key (tested from the session); they failed because Google's
`gemini-3.8-flash` was overloaded (503 "high demand"), slower than 60 seconds, or its free allowance spent for the
minute. A failed turn now says so, after a joke: "<name> isn't feeling it right now. His convenient excuse: Gemini
answered 503 UNAVAILABLE: \"This model is currently experiencing high demand…\" (tried 3 times: …)". Google's words
are kept (its error list is unwrapped). A passing failure is tried again within 150 s, then on `gemini-3.5-flash`
(`GEMINI_FALLBACK_MODEL`). **Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/182/architecture.md), [findings](docs/rounds/182/findings.md).

## Addendum 2026-11-25: round 181, French

French is the third language: a whole pack (`content/languages/fr/`: the market's encounters and vocabulary, the
curriculum A1 to B1, lore and truths), written by subagents from the Italian and not yet read by a native speaker.
One server now plays several languages (`TARGET_LANGUAGES=it,fr,es`, Italian the default); each game sends its
language (`X-ParaLLang-Language`) and keeps its own saves. A new game's language is chosen on the title or in Save
slots; today's games stay Italian. œ and æ fold to oe and ae, and « » are punctuation, wherever answers are matched.
**Merged to `main` and deployed** on the owner's word.
[Architecture](docs/rounds/181/architecture.md), [findings](docs/rounds/181/findings.md).

## Addendum 2026-11-25: round 180, an opening message

Once the camera has zoomed down at the start of the journey, a short pop-up comes first, with the landscape and the
first character behind it: the belief (a language is learned best by living in it), the game (learn the world and its
language by talking to its people) and a teaser about the seams of the world. **Set out** closes it and the arrival's
card follows; it is shown once per save slot. **Merged to `main` and deployed.**
[Architecture](docs/rounds/180/architecture.md), [findings](docs/rounds/180/findings.md).

## Addendum 2026-11-24: round 179, deleting a save and starting over

In Save slots, **Delete** removes a game not in use, on the server too, and **Start over** deletes the game being
played and reloads into a new one in the same slot; each asks for a second press. **Merged to `main` and deployed.**
[Architecture](docs/rounds/179/architecture.md), [findings](docs/rounds/179/findings.md).

## Addendum 2026-11-24: round 178, three save slots

Menu, **Save slots**: up to three games in one browser, each its own learner and save; Play or New game reloads the
page into a slot, and a slot not in use can be emptied. Today's save is slot 1, untouched. Client only; the server is
unchanged. **Merged to `main` and deployed** with round 177.
[Architecture](docs/rounds/178/architecture.md), [findings](docs/rounds/178/findings.md).

## Addendum 2026-11-24: round 177, conversations by level, after a playtest

Subagents played 32 road conversations against the live model and scored 218 character lines: "what do you think of
my work" ended about three lines in four, nearly every line stacked two or more questions, A1 drifted off level and
goodbyes were refused. The cause was the system prompt's conversation rules, the same at every level. The rules are now
by the stage's CEFR (`prompts/system/conversation_*.txt`): one question a line, about the player, never the
character's own work; A1 short and kept to the conversation's words; A2 and B1 react to the player and ask about them.
On the final version: none of the work questions, no stacked questions, goodbyes answered, still funny.
Then, on the owner's decisions: a character says an objective's words first only when the learner has never met them;
a grading whose evidence cannot be verified no longer fails the turn; an accent-only correction costs no heart; the
share of the language **follows the learner's level** by default (Settings: Follow my level); repeating quirks
reworded. `server/scripts/playtest.js` plays any unit against the live model. **Merged to `main` and deployed** on
the owner's word.
[Architecture](docs/rounds/177/architecture.md), [findings](docs/rounds/177/findings.md),
[playtest](docs/playtests/2026-11-24-conversations/README.md).

## Addendum 2026-11-23: round 176, the camera follows the shortest walk, smoothed

Between two sites the camera now follows the shortest walk along the graph's ways (`graph.route`), on a line smoothed
so that it curves near the ways without hard edges, and with its height smoothed along the ground
(`client/src/scene/roadPath.js`, `roadDirector.js`). Before, it flew straight over the country when the two sites
were not joined. Rounds 173 and 174 were made on `main` by another session at the same time; this session's title
round is 175 and `main` is merged in. **Deployed** on the owner's word ("deploy everything"), with round 175.
[Architecture](docs/rounds/176/architecture.md), [findings](docs/rounds/176/findings.md).

## Addendum 2026-11-23: round 175, a title over the clouds, and one menu

The page opens on the road's landscape seen from above the clouds, turning slowly, with the weather of the moment and
one button, **Journathan Returns**, which zooms the camera down into the first site. A sky shows
at once; the road is read and the ground built behind the title (a new player's road is made on the seed the title
already shows: `GET /api/road?seed=`). The top bar is the same everywhere: **Map** and **Menu** (map, curriculum,
Spellbook, party, guidebook, Settings, leave the conversation, other places, back to the title). The road's map opens
over a conversation, and walking off from it leaves the conversation unfinished. Ta Prohm and The Kiln are under
"Other places"; a reload opens on the title. Seen in headless Chromium at phone and desktop size; not on a real phone.
**Deployed** with round 176. [Architecture](docs/rounds/175/architecture.md), [findings](docs/rounds/175/findings.md).
## Addendum 2026-11-23: round 174, three replies and the conversation is complete

Every conversation, strict or light, on the road or in a dungeon, is **complete on the player's third reply**
(strict: sooner when every objective is met); a counter says "Reply 1 of 3". After that **"Keep chatting"** goes on
with the character and counts nothing; "Done chatting" brings the way on back. Played in headless Chromium with a
scripted provider. [Architecture](docs/rounds/174/architecture.md), [findings](docs/rounds/174/findings.md).

**Deployed** with round 173 on the owner's word ("push and deploy"): `main` is at `bc4ef51`. CI run 45278675005
succeeded; the Pages run 45278675009 failed on its first attempt (GitHub found no uploaded artifact) and succeeded on
the second. Render's deployment was not looked at; the live page and server are outside the session's network.

## Addendum 2026-11-23: round 173, streamlined mode

**Streamlined**, in Settings under Language and learning, on by default: on the road each unit (Hello and goodbye,
Where you are from, ...) is one conversation of the first objective of each of its lessons; finishing it completes
the unit whatever the score, and every site ahead offers the next unit. No reviews, repairs or gates until the
curriculum is finished. Switching it on completes a unit already begun. Off, the full pacing of round 144 is back.
Kept on the road (`POST /api/road/mode`). Not played in a browser.
[Architecture](docs/rounds/173/architecture.md), [findings](docs/rounds/173/findings.md).

## Addendum 2026-11-23: round 172, quieter rain and an Audio category

Rain is about six times quieter and falls 15 % of the time (was 30 %). Settings is in categories; Audio holds Master,
Music, Effects (rain, thunder and the place's other sounds) and Voice volumes, stored in `display.volume`.
[Architecture](docs/rounds/172/architecture.md), [findings](docs/rounds/172/findings.md).

## Addendum 2026-11-23: round 171, friends play the hosted link on Gemini

Round 170 (a local setup for friends) was withdrawn by the owner and reverted (`456a521`). Reconceived: friends open
the same hosted link, so they always play the latest build. **`PARALLANG_FRIEND_CODE`** is a second access code; a
friend's turns run on **Gemini** (`server/src/llm/friend-router.js`): on the server's `GEMINI_API_KEY`, or, when there
is none, it is refused or its free allowance is spent, on a key the friend pastes into the page after three steps
(`client/src/components/AccessGate.jsx`), kept in their browser and never stored by the server. The owner's turns
stay on `LLM_PROVIDER`. Played in headless Chromium against a production-mode server up to the steps and a refused
key; no Gemini turn has been played (no real key here). **On `main`**, page and server. The owner's step:
`GEMINI_API_KEY` and `PARALLANG_FRIEND_CODE` in Render's Environment.
[Architecture](docs/rounds/171/architecture.md), [findings](docs/rounds/171/findings.md).

## Addendum 2026-11-23: round 169, whether the followers of the void are right

The owner set the moral centre of the story. It is **not clear whether the followers of the void are good or
bad**: they believe the void is the birthplace of everything, so that a collapse creates new worlds and new life;
nobody knows whether that is true, though there may be signs of a world being born in the abyss; and the player
chooses to foster it or prevent it. The telling is ordered as Dark Souls orders its own: **the early encounters lead
the player to believe the collapse must be prevented, and only later do its proponents speak.**
[`docs/lore-book.md`](docs/lore-book.md) has it as "Whether the followers are right". A join of round 167 that had
called the followers a sect is made two-sided, and the book's own part VI is named as one of the early voices. The owner
added **the creation cycle**: every time a world collapses a new world is born, a story within a story (part XI),
after Dark Souls' painted world; whether that is the world's truth or the followers' doctrine is put to the owner. The owner's questions on
what the cycle makes of this world (was it born of an earlier collision; why two worlds now) are in the book with a
proposal that the owner has not taken. No
code is changed and none of it is built: in the game today neither case is put.
[Architecture](docs/rounds/169/architecture.md), [findings](docs/rounds/169/findings.md).

## Addendum 2026-11-23: round 168, the religion of the place below

The owner added a main religion: it sort of knows of the gap between the worlds, perhaps its higher-ups know the
world's nature, and its canon is that the place below is hell or Hades, which keeps the general population afraid,
away and in the dark. [`docs/lore-book.md`](docs/lore-book.md) has it as "The religion of the place below". **In the
game:** every character is now told the teaching as something everybody knows
([`content/world/knowledge.yaml`](content/world/knowledge.yaml): most people keep the one faith, more or less; the
place under the ground is hell; nobody should go down looking for it), and six of the road's "noticed" lines are a
believer's, a doubter's or one who goes along. It shows as other details of the world do: now and then, in passing.
No character is told what is truly below. No live model was called, so how a character speaks of it has not been
heard. [Architecture](docs/rounds/168/architecture.md), [findings](docs/rounds/168/findings.md).

**Deployed** on the owner's word ("then deploy"): `main` is at `bb61bb1`, page and server. CI run 45162719786 and
the Pages run 45162719934 succeeded, and Render's deployment "main - parallang" reports success (read from GitHub's
API; the live page and server are outside the session's network and were not looked at).

## Addendum 2026-11-23: round 167, the lore of what is under the world, and the followers of the void

The owner refined the lore of round 164. [`docs/lore-book.md`](docs/lore-book.md), "What the book does not say",
gains **"Where the pulls are going"** (the valleys become abyssal chasms) and **"Under the world"**: the roads are
only the surface of the true graph; under the ground is one huge cave, its ceiling the underside of this world and
its floor where it touches the other; a world tree stands at every node from ceiling to floor and the trees hold
the gap between the worlds; nothing stands along an edge, and the edges run along the ceiling and the floor as
roots. The model is named: Dark Souls' Ash Lake and archtrees, and its Abyss. That the archtrees carry Lordran is
written as a reading of that game, which is what the lookups found it to be. The owner's final clarification is in
too: a stitch **pulls on the tree and shrinks it** (the valley), and past a certain force the tree **collapses**, both
worlds are destroyed there and space expands into a massive dark void (the chasm), which is not a gate. **Issue #25** asks for a view of it
that looks and feels like Dark Souls, and a way for the player to reach it. The book also gains **the followers of
the void**: a faction within the world that seeks to accelerate the collapse, with roots in Taoism (four passages of
the *Tao Te Ching*, looked up), written as a sect that has left its own teaching. On the owner's correction the book no longer says that no character
knows the world is a web: most do not, and a few, the followers among them, know more. Three questions are **left
open on purpose** (born here or came through; an end or a beginning; the player their enemy or their instrument),
and a player can oppose the followers or join them. Last, **everything under the world is written**: the trees, the
roots and all of it are covered in countless words, which the player sees on entering, and which is how the web and
the written world of part I are one thing. No code is changed and nothing is built.
[Architecture](docs/rounds/167/architecture.md), [findings](docs/rounds/167/findings.md).

## Addendum 2026-11-23: round 166, the narrator's passage stays while the conversation loads

The owner, from the phone: the narrator's passage on the walk to the next site is good, and the bare line that
replaced it when the camera arrived ("Erasmus is getting ready to talk…") is dull. The passage now **stays in the
travel caption until the character is ready to talk**, and what the game is doing is its last sentence: "On the way
to The Lesser Hollow…" while the camera walks, "Henrietta is getting ready to talk…" once it is there. The dungeons'
caption does the same. A site of which nothing is told still shows the plain line. Web client only; the server is
unchanged. `node client/scripts/caption-check.mjs` plays it; pictures:
[the owner's](docs/rounds/166/shots/00-the-owners-picture.jpg),
[getting ready](docs/rounds/166/shots/02-getting-ready.jpg). The owner's picture is the first sight of the deployed
game on a real phone in these rounds; this change has not been seen on one.
[Architecture](docs/rounds/166/architecture.md), [findings](docs/rounds/166/findings.md).

**Deployed** on the owner's word ("and deploy"): `main` is at `b2ba4bc`, pushed with `[skip render]`, so the page
alone was deployed. CI run 45151015231 and the Pages run 45151015525 succeeded (read from GitHub's API; the live page
is outside the session's network and was not looked at).

## Addendum 2026-11-23: round 165, a real map under the chart of the Odyssey

The owner asked that the chart of the Odyssey (round 163) have a real world map under it, accurate, and looking
like a world map from a myth. It has: the coast is **Natural Earth's land at 1:10m (public domain)**, cut and
thinned by `client/scripts/make-odyssey-map.mjs` into `content/world/odyssey-map.json`, and
`client/src/components/OdysseyChart.jsx` draws it as an old sea chart (shore lines, a compass rose and its winds,
names, a title plate, stained paper, a border of whole degrees). The line between two stops now goes **by sea**,
found by the same script; it is not the poem's, and the caption says so. Checking the stops against the coast found
two of round 163's coordinates wrong (Scylla and Charybdis inland, the Underworld on Corsica); both are corrected
and tests keep every stop, leg and name where the coast says it belongs. Source, licence and checksum:
[`client/public/models/ASSETS.md`](client/public/models/ASSETS.md). Pictures:
[the map](docs/rounds/165/shots/chart-large.jpg),
[in the game](docs/rounds/165/shots/03-the-narrator-and-the-odyssey.jpg). Not seen on a real phone. Where each stop
stands is tradition's, and rests on a search's summary of one Wikipedia page. Issue #13 stays open.
[Architecture](docs/rounds/165/architecture.md), [findings](docs/rounds/165/findings.md).

**Deployed** on the owner's word ("Then deploy"): `main` is at `0f97296`, pushed with `[skip render]`, so the page
alone was deployed and the server was left as it was. CI run 45139105526 and the Pages run 45139105518 succeeded
(read from GitHub's API; the live page is outside the session's network and was not looked at).

## Addendum 2026-11-23: round 164, the journey as the icon; the stitch in the lore book

On waking the owner said the eleven rounds were fine and asked for final touches, then the merge. **The icon** of
the web app and of the iPhone app is now the picture the owner picked: the whole journey of 120 walks painted on
the map (`client/scripts/make-icons.mjs`). **The lore book** has the owner's new lore in "What the book does not
say": a stitch is two passes; every character the player meets has come through from the other world and is an
impostor here; finishing an encounter sends them back through the ground and completes the stitch; a rift is a
stitch seen from the side; and the player's walk is a seam. It also has **the first pull**, a world event at the
step from A2 to B1: the map draws back, the whole graph grows out like a wave, and the land is pulled down at
every site of the walk, for good. The event is not built;
[`docs/proposals/2026-11-23-the-first-pull.md`](docs/proposals/2026-11-23-the-first-pull.md) says how it could be
([findings](docs/rounds/164/findings.md), picture: [`01-icon-512.png`](docs/rounds/164/shots/01-icon-512.png)).

**The deploy of rounds 153 to 164 (2026-11-23, 07:39 to 07:42 UTC).** The owner said "merge and deploy". The twelve
rounds were merged to `main` as `5ae0627`, without `[skip render]`. CI run 45132679028 and Pages run 45132679072
succeeded for it, and Render's deployment "main - parallang" for the same commit reports success (read from GitHub's
API; the cloud session cannot reach the hosted server or the live page itself, so neither was looked at). Issues #1
to #9 are closed. #11 (trees only) and #13 (a chart drawn here, no public-domain map) are left open for the owner's
word. The server restarted, so saves on its disk were lost unless the GitHub save is on; a browser's copy puts its
save back. **No model had been run against the new prompts before this**: the first live conversations are the
first test of light mode, the narrator's voice and the characters' hints.

**Amendment (2026-11-23): the pull comes at every larger step.** After the deploy the owner moved the world event
from the one step A2 to B1 to "all the medium to major transitions", not every unit: A1 to A2, and so on. The lore
book's part is now "The pulls" and the proposal is amended. Asked which steps, the owner settled it: only the changes
of level (A1 to A2, A2 to B1). Not built: it is **issue #23**. The owner also did not intend round 162's cutting down
of the tree models; **issue #24** is to use them at their original poly counts.

**Amendment (2026-11-23): the icon from further off.** The owner picked the maskable icon's view ("a bit more
zoomed out") for the app icon: every icon is now the journey small in the middle of its country
([`01-icon-512.png`](docs/rounds/164/shots/01-icon-512.png)). #11 and #13 stay open on the owner's word. It went to `main` as
`973068f` with `[skip render]`: CI run 45134979154 and Pages run 45134979253 succeeded (08:00 to 08:01 UTC), and no
server deployment was made for it (read from GitHub's API; the live page was not looked at).

## Addendum 2026-11-23: rounds 153 to 163, the eleven open issues, on one branch awaiting the owner's word

The owner asked for every open issue, one after the other, and went to sleep. All eleven are built, one round each,
in the issues' own build order, on the branch `claude/modest-einstein-obt6yy`. When this was written none was on
`main`; **they were merged and deployed with round 164** (the addendum above). Each round's addendum is below; this
is the list.

| Round | Issue | What |
|---|---|---|
| 153 | #1 | Light mode beside strict mode |
| 154 | #2 | A light conversation of three to five turns |
| 155 | #3 | The characters belong to the world |
| 156 | #6 | The italic text is a narrator |
| 157 | #5 | The guidebook |
| 158 | #4 | Untranslatable (turmeric) text, and the vault's "Understood Later" |
| 159 | #7 | Three characters utter a deeper truth |
| 160 | #8 | Biomes, and the legacy dungeons as nodes of the road |
| 161 | #9 | The whole journey, saved and painted on the map |
| 162 | #11 | Pulled tree models |
| 163 | 11-23 | The narrator on a long journey, and a chart of the Odyssey (issue #13): a remark from a hundred walks when the journey is shown, a guidebook entry, and a chart drawn here in place of a public-domain map that could not be fetched | [163](docs/rounds/163/architecture.md) | [findings](docs/rounds/163/findings.md) | on `main` with `5ae0627` (the deploy of rounds 153 to 164) |
| 164 | 11-23 | The journey as the icon; the stitch and the first pull in the lore book (the owner's lore of 2026-11-23); a proposal for building the first pull | [164](docs/rounds/164/architecture.md) | [findings](docs/rounds/164/findings.md) | on `main` with `5ae0627` (the deploy of rounds 153 to 164) |
| 165 | 11-23 | A real map under the chart of the Odyssey: Natural Earth's coast (public domain), the line between stops by sea, drawn as an old sea chart; two stops' coordinates corrected against the coast | [165](docs/rounds/165/architecture.md) | [findings](docs/rounds/165/findings.md) | on `main` with `0f97296` (the page only) |
| 166 | 11-23 | The narrator's passage stays in the travel caption until the character is ready to talk, with "… is getting ready to talk…" as its last sentence (the owner, from the phone) | [166](docs/rounds/166/architecture.md) | [findings](docs/rounds/166/findings.md) | on `main` with `b2ba4bc` (the page only) |
| 167 | 11-23 | The lore of what is under the world: the valleys become chasms; a cave, a world tree at every node, the ways as roots (Dark Souls' Ash Lake named as the model); issue #25 opened for a view of it; the followers of the void, with roots in Taoism | [167](docs/rounds/167/architecture.md) | [findings](docs/rounds/167/findings.md) | on `main` (docs only; nothing deployed) |
| 168 | 11-23 | The religion of the place below: its canon (the place under the ground is hell) in the lore book and in what every character knows; believers, doubters and people who go along among the road's characters | [168](docs/rounds/168/architecture.md) | [findings](docs/rounds/168/findings.md) | on `main` with `bb61bb1` (page and server) |
| 169 | 11-23 | Whether the followers of the void are right: they believe the void is a birthplace; nobody knows; the player chooses; the early encounters say the collapse must be prevented and its proponents speak only later (after Dark Souls) | [169](docs/rounds/169/architecture.md) | [findings](docs/rounds/169/findings.md) | on `main` (docs only; nothing deployed) |
| 170 | 11-23 | A local setup for friends (`PLAY.md`, `npm run setup`, a Gemini provider): withdrawn by the owner and reverted (`456a521`); its records are in the history of `d9165cd` | none | none | reverted on `main` |
| 171 | 11-23 | Friends play the hosted link on Gemini: a friend code, their turns on the server's `GEMINI_API_KEY` or their own pasted key, three clear steps when no model is available | [171](docs/rounds/171/architecture.md) | [findings](docs/rounds/171/findings.md) | on `main` (page and server) |
| 172 | 11-23 | Rain far quieter (on its own effects bus) and 15 % of the time; Settings in categories, with Audio's Master, Music, Effects and Voice volumes | [172](docs/rounds/172/architecture.md) | [findings](docs/rounds/172/findings.md) | on `main` (page and server) |
| 173 | 11-23 | Streamlined mode, on by default: one conversation a unit, finishing it completes the unit, every site offers the next unit | [173](docs/rounds/173/architecture.md) | [findings](docs/rounds/173/findings.md) | on `main` with `bc4ef51` (page and server) |
| 174 | 11-23 | Every conversation complete on the third reply, with a counter; Keep chatting after, which counts nothing | [174](docs/rounds/174/architecture.md) | [findings](docs/rounds/174/findings.md) | on `main` with `bc4ef51` (page and server) |
| 175 | 11-23 | The title screen over the clouds (the road's landscape turning, the weather, one button, the zoom down; the world loaded behind it); one top bar of Map and Menu; the map over a conversation, which can be left unfinished | [175](docs/rounds/175/architecture.md) | [findings](docs/rounds/175/findings.md) | on `main` with round 176 |
| 176 | 11-23 | The camera between sites follows the shortest walk along the ways, smoothed in plan and in height | [176](docs/rounds/176/architecture.md) | [findings](docs/rounds/176/findings.md) | on `main` (page and server) |
| 163 | #13 | The narrator on a long journey, and a chart of the Odyssey |

**What holds for all of them.** No model was called: the cloud session's `claude` CLI is not signed in, so every
prompt was tested for what it says and not for what a model then writes. Nothing was seen on a phone; the screens
were played in headless Chromium at a phone's size. Every text in Italian and Spanish is Claude's and unread by a
speaker. The iPhone app is unchanged. Tests at the end: server 567, web client 281, the aesthetic package 95 (505,
258 and 87 before).

**What is not as the issues asked.** #3's "Deployed" waits for the merge. #11 pulled trees only: dungeon pieces and
characters need a network that reaches the usual CC0 libraries. #13 shows a chart drawn here, not a public-domain
map: Wikimedia Commons could not be reached to find one and read its licence.

## Addendum 2026-11-23: round 163, the narrator on a long journey, and a chart of the Odyssey (on the session branch, not deployed)

Issue #13, the last of the eleven. When the journey shown on the map is a hundred walks or more, the narrator
remarks on it ("It does not look like a journey. It looks like what a fly does in a quiet room …") and the guidebook
gains "The long way round". Beside the remark the map shows a **chart of the voyage of Odysseus**: the poem's stops
in order, each where tradition most often puts it, joined by the same gold line. **It is a sketch drawn in this
repository, not a public-domain map**: Wikimedia Commons and every page tried were outside the session's network,
so no map's licence could be read and none was taken; `client/public/models/ASSETS.md` says how to put a real one
in. Played in headless Chromium with 60 and 120 walks, not on a phone
([findings](docs/rounds/163/findings.md), picture:
[`03-the-narrator-and-the-odyssey.jpg`](docs/rounds/163/shots/03-the-narrator-and-the-odyssey.jpg)).

## Addendum 2026-11-23: round 162, pulled tree models for the road (on the session branch, not deployed)

Issue #11, the tenth of the eleven. The web client now ships one file of pulled 3D models,
[`client/public/models/nature.glb`](client/public/models/ASSETS.md): fifteen models (palms, broad-leaved trees,
pines, bushes, stones) from flo-bit's "low poly nature pack", **CC0**, cut from 17 617 triangles to 1 672 and from
1.77 MB to **34 kB** by `client/scripts/make-models.mjs`. `ASSETS.md` beside it records the source, the licence in
the source's own words and each file's checksum. On the road the five chunks of ground nearest the camera take
their trees from it; the file is asked for only there, and "Tree models" in Settings switches it off. The level
stays inside its 64 000 triangles (57 709 at the start). **The cut-down trees are ragged**, and whether they beat
the simple ones is the owner's call; dungeon pieces and characters were not pulled, because the usual CC0 libraries
are outside this session's network. Seen in headless Chromium, not on a phone
([findings](docs/rounds/162/findings.md), pictures:
[with](docs/rounds/162/shots/02-jungle-with-models.jpg) and
[without](docs/rounds/162/shots/03-jungle-without-models.jpg)).

## Addendum 2026-11-23: round 161, the whole journey, saved and painted on the map (on the session branch, not deployed)

Issue #9, the ninth of the eleven. The save now holds the whole walk of the road: the id of every site walked to,
in order (`road.walk`, the last 20 000) and the count of walks. Ids are enough, because the graph is the same graph
whenever it is read. The road's map has a switch, **"Show Journey so far"**: it reads the walk
(`GET /api/road/walk`) and paints it as one gold line over the landscape, from as far off as it takes to hold all of
it, with a mark where it began. Played in headless Chromium with a walk of sixty, not on a phone
([findings](docs/rounds/161/findings.md), picture: [`02-journey.jpg`](docs/rounds/161/shots/02-journey.jpg)).

## Addendum 2026-11-23: round 160, biomes, and the legacy dungeons as nodes of the road (on the session branch, not deployed)

Issue #8, the eighth of the eleven. **Biomes.** The endless landscape has kinds of country (`BIOMES` in
`server/src/road/terrain.js`): jungle, woodland and steppe, each with its own trees, density and colours. Every road
starts in the jungle (palms and broad-leaved trees) and a very low noise chooses further out. What the code called
a point's biome (shore, meadow, forest, …) is now its *cover*. **Dungeons.** A unit's gate stands in a legacy
dungeon: the site where the gate is offered is that dungeon's node, a stepped gate on the map and a ruined gate
seen from the road; the way on reads "Enter Ta Prohm", and the gate's conversation is played in the dungeon's own
level, which is built only then. The units go round Ta Prohm, The Kiln and Micromort Mountain in order, and a
place's card counts down ("Jungle · Ta Prohm in 3 conversations or more"). The issue's two questions are answered in
the findings: the terrain and the graph are seeded throughout, with no `Math.random`, and nothing is generated or
loaded ahead. Played in headless Chromium, not on a phone
([findings](docs/rounds/160/findings.md), pictures: [`01b-jungle-level.jpg`](docs/rounds/160/shots/01b-jungle-level.jpg),
[`02-map-with-ta-prohm.jpg`](docs/rounds/160/shots/02-map-with-ta-prohm.jpg)).

## Addendum 2026-11-22: round 159, three characters utter a deeper truth (on the session branch, not deployed)

Issue #7, the seventh of the eleven, and the last of the narration's. An encounter may now have a `revelation`:
what its character utters once the encounter is completed. The narrator tells it in the finished conversation ("…
and he utters the following:"), in turmeric, before the conversation's last word, and the guidebook keeps it.
Marginalia, Bambieshart and Errata have one each, in both packs, from parts IV, VI and X of the lore book and in
harder language (B1 and B2) than the road's signs; what they say is in the vault note. Played with Bambieshart in
headless Chromium; **the texts are Claude's and unread by a speaker**, and it was not seen on a phone
([findings](docs/rounds/159/findings.md), picture:
[`01-bambieshart-utters.jpg`](docs/rounds/159/shots/01-bambieshart-utters.jpg)).

## Addendum 2026-11-22: round 158, untranslatable text in the narration (on the session branch, not deployed)

Issue #4, the sixth of the eleven. Deep truths about the world now exist only in the language being learned: ten
short texts in each pack (`content/languages/<code>/lore/truths.yaml`), the first of them the owner's *Torna
indietro! Oltre giace la scia di un punto.*, harder in language as the truth gets deeper (A1 to B1). Eleven of the
narrator's written passages lead up to one each, as a message cut in a tree or scratched on a stone in a ford, and
show it in **turmeric**. Nothing translates them: the pack's file has no field for a translation, the server sends
the text alone, and the screen has nothing to tap. The guidebook explains the colour once ("Turmeric text") and
keeps the texts found for a later reading. What each one says is in
[`parallang_obsidian/Understood Later.md`](parallang_obsidian/Understood%20Later.md), which the game does not read.
A place's card, which had outgrown a phone's screen, now scrolls. **The Italian and Spanish are Claude's and unread
by a speaker.** Seen in headless Chromium, not on a phone ([findings](docs/rounds/158/findings.md), picture:
[`01-turmeric-on-the-road.jpg`](docs/rounds/158/shots/01-turmeric-on-the-road.jpg)).

## Addendum 2026-11-22: round 157, the guidebook (on the session branch, not deployed)

Issue #5, the fifth of the eleven. The web client has a **guidebook**, the "?" in the top bar, open at any time. Its
entries are content ([`content/narration/guidebook.yaml`](content/narration/guidebook.yaml)): a title, a text in the
narrator's voice and the event that enters it. An entry is entered the first time its event happens, is kept in the
save, is told once on the card of the place ("Entered in your guidebook"), and is read when the guidebook is opened.
There are four: The road, Being let past, Old words and Gates; issue #4 adds "Turmeric text". Seen in headless
Chromium at a phone's size, not on a phone ([findings](docs/rounds/157/findings.md), picture:
[`02-guidebook.jpg`](docs/rounds/157/shots/02-guidebook.jpg)).

## Addendum 2026-11-22: round 156, the italic text is a narrator (on the session branch, not deployed)

Issue #6, the fourth of the eleven. The narration a model writes for each line is now asked for as a storybook told
to "you" in the present tense, which describes a thing as an old inventory does, leaves the thought unfinished and
never explains the world; the model is given the truth of the lore book's last part and told never to state it, with
at most one hint a conversation (a word for sewing where a word for a road is expected). The narrator also has 26
**written passages** ([`content/narration/passages.yaml`](content/narration/passages.yaml)), told on the first step
of the road, on each arrival (by the way taken and the country) and at a dungeon's sites; a conversation's last line
is set as narration too. A passage is sent as segments, where issue #4's untranslatable spans will go, and the save
keeps what was told, which issue #5's guidebook will hang on. Gerald's pinned prompts were regenerated. **No model
was called**; seen in headless Chromium, not on a phone ([findings](docs/rounds/156/findings.md), picture:
[`03-on-the-way.jpg`](docs/rounds/156/shots/03-on-the-way.jpg)).

## Addendum 2026-11-22: round 155, the characters belong to the world (on the session branch, not deployed)

Issue #3, the third of the eleven. The narrator's prompt now carries what a character knows of the world it was born
in, in three short layers: what everybody knows, what the character's region knows, and one thing the character has
noticed ([`content/world/knowledge.yaml`](content/world/knowledge.yaml), `prompts/system/world.txt`). The model is
asked to let one small detail show in about one reply in three, and to answer "what do you mean?" in character with
something concrete and partial. On the road, characters of the A levels have noticed ordinary things and those from
B1 on more knowing ones, and the region acts as Tuscany without a word about Tuscany being written. No character
knows what the lore book's last part says, and a test holds that. **No model was called**, so what the characters
then say is not seen, and the issue's "Deployed" waits for the owner: it is on the session branch
([findings](docs/rounds/155/findings.md)).

## Addendum 2026-11-22: round 154, a light conversation is an exchange of three to five turns (on the session branch, not deployed)

Issue #2, the second of the eleven. In light mode a conversation now runs **three to five of the player's turns**:
it goes on to the third even when everything asked for has been said, ends from the third once no objective is open,
and ends on the fifth whatever is open. The model is told where each turn stands, is asked to follow up on what the
player said and to answer and invite questions, and the objective card says "Turn 2 of 3 to 5. You can ask Portia
questions back." On the road an objective never met counts nothing in the score. Strict mode is unchanged. Played in
headless Chromium with a scripted model; **no live model**, not on a phone
([findings](docs/rounds/154/findings.md), picture: [`03-understood.jpg`](docs/rounds/154/shots/03-understood.jpg)).

## Addendum 2026-11-22: round 153, light mode beside strict mode (on the session branch, not deployed)

The owner asked for every open issue, one after the other, and went to sleep; this is the first, #1 (step 3 of the
build order). Settings in the web client has "How answers are checked": **Strict** (as before, the default) or
**Light**. In light mode nothing is marked: one call to the model returns what the player meant, the same in the
target language, which open objectives it covers, and the character's reply, so a turn is one call instead of two.
An objective closes on the model's word, in any order; there are no hearts. The Spellbook still records the target
words the player wrote, and the road's score still tells a clean answer from a mended one. Strict mode's prompts and
tests are unchanged. **No model was called** (the tests script it), and it is on the branch
`claude/modest-einstein-obt6yy`, not on `main` ([findings](docs/rounds/153/findings.md)).

## Addendum 2026-11-22: round 152, the road is Journathan Returns (deployed)

The owner asked for the next GitHub issue: #10, step 2 of the build order. The endless road is called **Journathan Returns** on the world map, its button, the top bar, in what the
narrator is told of the scene, and in the README, `CLAUDE.md`, `docs/curriculum.md` and `docs/handoff.md`. The
place's id (`the_long_way`) and the saves are unchanged; the earlier rounds' records keep the old name. The world
map's label is set as two lines, since one ran off the map on a phone. Checked by tests and in headless Chromium at a
phone and a desktop size; not on a phone, and no model was told the new name. Asked
whether the merge should also restart the server, the owner answered "Yes to both": it is merged to `main` without
`[skip render]`, so the page and the server are both deployed, and issue #10 is closed. The server's restart loses
the saves on its disk unless the GitHub save is on; a browser's copy puts its save back
([findings](docs/rounds/152/findings.md), picture:
[`01-world-map-phone.jpg`](docs/rounds/152/shots/01-world-map-phone.jpg)).

**The deploy (2026-11-22, 21:58 to 22:01 UTC).** Round 152 was merged to `main` as `ffd4b51`. CI run 45075078399
and Pages run 45075078391 succeeded for it, and Render's deployment "main - parallang" for the same commit reports
success (read from GitHub's API; the cloud session cannot reach the hosted server or the live page itself).

## Addendum 2026-11-22: round 151, the lore book says what the roads are (on `main`)

The owner asked for the next GitHub issue that needs nothing first: #12, step 1 of the issues' build order. The
world's graph is a web, its roads are threads, the web is stitched to other worlds, and no character knows it.
[`docs/lore-book.md`](docs/lore-book.md) now has this in two places: part VIII, "The roads", in the compiler's voice
(the belief that the roads were built long ago, and what anyone can see of them), and "What the book does not say",
outside that voice (the fact, how the game holds it, and what is not settled). The old parts VIII to X are IX to XI.
A text only: no code, prompt or content changed, and the owner has not read it. The
owner said "Go!": it is merged to `main` with `[skip ci] [skip render]` (nothing is built or restarted) and issue
#12 is closed ([findings](docs/rounds/151/findings.md)).

## Addendum 2026-11-22: round 150, the icons are the road's map with a walk on it (deployed)

The owner asked for the top GitHub issue, #22: the app's and the web's icon as a snapshot of the isometric map with
the graph walk on it. `client/scripts/make-icons.mjs` now draws the icons from the game's own landscape, graph and
map (seed 3, the owner's pick of the tries; a walk of nine ways) and writes the web app's five and the iPhone app's `mobile/assets/icon.png`. The
gold archway and the SVG favicon are gone. Seen in headless Chromium, not on a phone. The owner said "Go": it is merged to
`main` with `[skip render]` (the page alone; the server is not restarted) ([findings](docs/rounds/150/findings.md),
picture: [`01-icon-sizes.png`](docs/rounds/150/shots/01-icon-sizes.png)).

## Addendum 2026-11-22: round 149, the translation directly under the line (deployed)

From the live game on a phone the owner asked for nothing between the Italian line and its English: the word
buttons stood between the two. The translation is now directly under the line and the word buttons come after it
([findings](docs/rounds/149/findings.md)). The web client only.

Asked whether to deploy, the owner chose "Deploy, and keep deploying": this round is merged to `main` with
`[skip render]` (the page alone; the server is not restarted), and later changes asked for in the same chat are
deployed once tested, without a question first.

## Addendum 2026-11-22: round 148, a slider for how much of the language the characters speak, at 100 % by default (deployed)

The owner asked for "full italian for the npcs" as a slider that goes up to 100 % and starts there, with the
coloured translation carrying the learning and the voices kept.

- **Settings has "How much Italian the characters speak"**, 10 % to 100 %, 100 % unless moved. The web client sends
  it with every start and every answer; it replaces the content's share (a character's own, its rise by the turn, the
  stage's on the road). The server's default is unchanged, so the iPhone app plays as before.
- **At 100 % the narrator is told to write every line in the language only**
  (`prompts/system/dialogue_full.txt`), simply, with a translation that follows it sentence for sentence. The
  narration around the line stays English with a few words of the language.
- **At 100 % the line's translation shows with it, free.** As a hint it would be spent on every line and refused at
  a gate.

**No model was called**: the tests check what the narrator is told, not what a model then writes
([findings](docs/rounds/148/findings.md)).

**The deploy of rounds 147 and 148 (2026-11-22, 19:05 to 19:14 UTC).** The owner chose "Deploy both now" when
asked. Both rounds were merged to `main` as `f6acc02`. CI run 45058747456 succeeded and Render's deployment "main -
parallang" for the commit reports success. The Pages run for the push (45058747466) built and uploaded the page but
failed at its last step twice: first GitHub's API did not yet list the artifact just uploaded, and the re-run of
the job then found two artifacts of the same name in the one run. A fresh run started by hand on `main`
(45059330498, no change to the code) succeeded. The cloud session cannot reach the hosted server or the live page
itself; this is read from GitHub's API. The server restarted, so saves on its disk were lost unless the GitHub save
is on; a browser's copy puts its save back.

## Addendum 2026-11-22: round 147, sunsets and sunrises, clouds, and the road's map as an isometric picture (deployed)

The owner asked for "nice sunsets with beautiful orange, purple, red and beautiful sunrises", clouds, and the world
map "not top down but isometric zoomed out", to show off the fractal landscape.

- **The sky** of Journathan Returns passes through a row of palettes as the sun goes down: the day, a golden hour, a
  sunset (an orange horizon under red and purple), an afterglow, the night; the morning has its own (violet before
  dawn, a pink and gold sunrise, a pale gold morning). The sun's disc goes down to the horizon and grows as it does.
  Scattered cloud no longer greys the sky.
- **Clouds**: a layer of up to 80 low-poly clouds that drifts with the wind, thickens with the weather and takes its
  colours from the sky, so a low sun lights it from below.
- **The road's map** is an isometric picture of at least a kilometre of the landscape (`client/src/roadMap.js`):
  relief drawn three times taller than true, lit from the left, with height lines, trees and water, and the sites as
  signs standing on it.

Checked by tests and in headless Chromium at a phone and a desktop size, at one site; not on a phone
([findings](docs/rounds/147/findings.md), pictures in [`docs/rounds/147/shots/`](docs/rounds/147/shots/)). It was
deployed with round 148 (see that addendum).

## Addendum 2026-11-22: round 146, a guide to the GitHub save in Settings; day, night and weather on the road (deployed)

The owner asked for the steps of the GitHub save in the app ("I might lose this chat"), a day and night of 45
minutes, rain 30 % of the time and "other cool stuff", and a re-deploy.

- **The guide** is in Settings under "Your save": a line that says where the server keeps its saves now (read from
  its health check: its disk only, or GitHub) and "Guide: keep the saves on GitHub", which opens the four steps in
  place (a token, two variables on Render, the check, the first commit).
- **The weather** of Journathan Returns is a pure function of the clock and the road's seed
  (`server/src/road/weather.js`): a day of 45 minutes with about 25 of daylight, rain 30 % of the time in spells of
  three minutes, clouds before and after, storms. The level blends its sky and light for every moment and has rain,
  snow on high ground, stars and a moon, fireflies, lightning with thunder (none with reduced motion), wind in the
  trees and the sound of rain under the music. The hub's card shows the weather and the narrator is told it. The
  other places keep their light.

Checked by tests and in headless Chromium at a phone and a desktop size with the weather held still; not on a phone,
the sound not heard, no live model told the weather ([findings](docs/rounds/146/findings.md), pictures in
[`docs/rounds/146/shots/`](docs/rounds/146/shots/)).

**The deploy (2026-11-22).** Round 146 was merged to `main` as `3cb31fe`. The CI run and the Pages run for that
commit succeeded, and Render's deployment "main - parallang" for it reports success (read through GitHub's public
API from the cloud session, which cannot reach the hosted server or the live page itself).

## Addendum 2026-11-22: round 145, saves written to GitHub; rounds 144 and 145 deployed

The owner asked for a save safer than the browser's copy, as JSON written to GitHub that says where the learner is in
the curriculum, and said to deploy. The server can now write every save to a `saves` branch of a repository as one
JSON file per learner (a summary of the level and of the place in the curriculum, then the whole save) and read it
back when its disk has lost it (`server/src/github-saves.js`). The file's name is a hash and the learner's id is not
in it, because the repository is public. **It is off until the owner enters `PARALLANG_GITHUB_TOKEN` and
`PARALLANG_GITHUB_REPO` in Render** (the README says how); `GET /api/health` says which store is in use. Tested
against a GitHub written in the tests, not against GitHub. Rounds 144 and 145 were merged to `main` as `4772475`,
which deploys the client and the server ([findings](docs/rounds/145/findings.md)).

**The deploy (2026-11-22, 16:51 to 16:54 UTC).** CI run 45046139766 and Pages run 45046139840 succeeded for
`4772475`, and Render's deployment "main - parallang" for the same commit reports success. The cloud session could
reach neither the live page nor the hosted server (its network does not allow those hosts), so neither was looked
at: the health check's `saves` field has not been read.

## Addendum 2026-11-22: round 144, Journathan Returns: an endless road, a curriculum, and a save that survives the server (deployed with round 145)

The owner asked for a backbone: an endless fractal landscape of which only the part around the player exists, a
graph of points computed from it as the world map, a researched curriculum walked along it with random characters
described in words, pacing by what is known about learning, travel on rails or by the map, and the whole game state
saved with the place in the curriculum on show. It is built, in the web client, as a new place on the world map:
**Journathan Returns**.

- **The landscape and the graph** are pure functions of a seed (`server/src/road/terrain.js`, `graph.js`): fractal
  noise for the ground, a site on the flattest dry ground of each 88 m cell, ways where the ground between two sites
  is easy, and a ford, a pass or a ferry where one is needed so that no site is a dead end. The client builds only
  the 81 chunks around the camera (`aesthetic/src/scene/endless.js`), with very simple trees.
- **The curriculum** is content: six stages from A1.1 to B1.2, 36 units, 108 lessons, 324 objectives, in Italian and
  Spanish, with its own vocabulary of about 490 entries a language. Its order, the pacing's rules and their sources
  are in [`docs/curriculum.md`](docs/curriculum.md). A conversation is a new lesson, a review, a lesson again or a
  unit's gate; the pacing recommends one and the map offers the others at other sites.
- **The characters** are generated per site from the unit's roles and shown as descriptions beside a plain cloaked
  figure.
- **The save.** The server saved after every answer already. Now the browser keeps a copy of the whole save and puts
  it back when the server has lost it, and Settings writes it to a file and loads one.

Played from the world map through every lesson and gate with a scripted grader and narrator, and in headless Chromium
at a phone and a desktop size. **Not checked:** the Italian and Spanish (written by Claude and a subagent, read by no
speaker), a live model, a phone. The research was read as search extracts; no page could be opened. The work is on
`claude/admiring-mendel-zuqioq`; a merge to `main` deploys it, which is the owner's call
([architecture](docs/rounds/144/architecture.md), [findings](docs/rounds/144/findings.md), pictures in
[`docs/rounds/144/shots/`](docs/rounds/144/shots/)).

## Addendum 2026-11-20: round 143, every site out of the fog is reachable from anywhere

The owner clarified round 135's travel: any place that can be reached, unexplored ones too, is directly reachable from
any point; only sites still hidden in the fog need a neighbour visited first. The server's move rule now says so and
the "a character lets you pass" gate is gone ([findings](docs/rounds/143/findings.md)). Seals still hold. Tested, not
watched; the owner should confirm the skipped gate is meant.

## Addendum 2026-11-20: round 142, matching sentences share a colour

A character's line and its translation (also the correction card) are matched sentence by sentence, and each pair is
coloured alike from a colourblind-safe palette (Okabe-Ito, seven colours, cycling). A line whose two sides differ in
sentence count stays plain. Client only; tested in jsdom, not seen on a phone ([findings](docs/rounds/142/findings.md)).

## Addendum 2026-11-20: round 141, the answer boxes grow with their text

The practice box of the correction card showed two lines of a longer text. Both it and the reply box now show all their
text (the border was missing from the height), up to twelve lines, then scroll inside
([findings](docs/rounds/141/findings.md)). Client only; merged with `[skip render]`.

## Addendum 2026-11-20: round 140, the text's position is pinned to the player's scrolling

The owner still saw the text jump down when a reply arrived. The sheet now remembers the position while the player
scrolls and puts it back after any other scroll or render ([findings](docs/rounds/140/findings.md)). The jump was not
reproduced here; reload the page from Settings to be sure the build is the new one. Client only; merged with
`[skip render]`.

## Addendum 2026-11-19: round 139, the walk at its original speed

The owner asked for the camera's walk back at its original speed (2.8 m/s): the conversation already starts while the
camera walks, so round 135's doubling was not needed ([findings](docs/rounds/139/findings.md)). Travel between visited
sites stays. Client only; merged with `[skip render]`.

## Addendum 2026-11-19: round 138, the text stays where the player scrolled it

The owner asked that the conversation text never move by itself when an answer, a verdict or a reply comes in. Round
136's scroll to the reply is removed; only opening a conversation sets the scroll
([findings](docs/rounds/138/findings.md)). Client only; merged with `[skip render]`.

## Addendum 2026-11-19: round 137, the correction card's practice box grows

The owner's screenshot showed the correction card's practice box as one line with the verdict cut off below it. The box
now wraps and grows, Check and the microphone sit below it, and the verdict is scrolled into view
([findings](docs/rounds/137/findings.md)). Client only; merged with `[skip render]`.

## Addendum 2026-11-19: round 136, Courier New and the text at the reply

The owner asked for every font to be Courier New and for the conversation text to stand at the character's reply
when it arrives, not scrolled to the end below it. Both are in the web client ([findings](docs/rounds/136/findings.md)).
Client only; merged with `[skip render]`.

## Addendum 2026-11-19: round 135, a faster walk and travel between discovered places

The owner asked for the camera's walk to be twice as fast and for a move between any two discovered places, not
only neighbours. The walk is 5.6 m/s. A move to any visited site is allowed (the server's pass rule), and the camera
walks the paths between ([findings](docs/rounds/135/findings.md)). Deployed with rounds 133, 134 and 135 by a merge to
`main`; the Render deploy wipes the saves on the free plan.

## Addendum 2026-11-19: round 134, a minimal Micromort Mountain

The owner asked for a minimal Micromort Mountain: one encounter with Eduardo, a hiker who sprained his ankle, the
level starting halfway up the mountain and a snowy summit with a wine festival. The world map now opens the
mountain beside Ta Prohm. Its level is a ridge trail up to a snowfield; Eduardo sits on a ledge halfway up, and
the festival (bonfire, marquees, tables, bunting, a crowd) stands on the summit as scenery. Eduardo's encounter has
three objectives (help, the top, a festival) in Italian and Spanish; resolving him completes the run. His location,
The Micromort Trail, joins the market's world beside The High Gate. Checked with scripted replies and in headless
Chromium, not against the live model and not on a phone; the Italian and Spanish text awaits the owner's review
([findings](docs/rounds/134/findings.md), pictures in [`docs/rounds/134/shots/`](docs/rounds/134/shots/)).

## Addendum 2026-11-19: round 133, The Kiln, a burnt Ta Prohm on the world map (deployed)

The owner asked for a new zone on the world map that reuses Ta Prohm's assets and textures: lava-rock floor, glowing
and smouldering ruins, charred trees without foliage, red glow everywhere. It is The Kiln (the name is Claude's): a
third level in `aesthetic/`, built by Ta Prohm's builder under an ember theme with no new texture or model, and a
second open place on the web client's world map. It is playable with Ta Prohm's seven sites and characters under
its own site names, and keeps a run of its own; the browser remembers the place last entered. Judged from
screenshots by Claude, not by the owner and not on a phone. The owner said to deploy: the merge to `main` carries
no `[skip render]`, so Pages builds the client and Render the server, whose restart wipes the saves on the free plan
once more. Another session's round took the number 132 meanwhile, so this one is 133
([findings](docs/rounds/133/findings.md), pictures: [`03-ash-gate-desktop.jpg`](docs/rounds/133/shots/03-ash-gate-desktop.jpg),
[`kiln-face-gopura.png`](aesthetic/docs/shots/kiln-face-gopura.png)).

## Addendum 2026-11-19: round 132, the conversation panel's layout

The owner reported from the iPhone that Settings did not scroll and that the pinned objective box (a list since
round 131) left a thin wedge of text. Settings now scrolls inside the screen. The objective box stands in the
conversation after the character's opening line; once scrolled past, it folds into a one-line bar that a tap
unfolds. The panel has a grip and drags up to the top bar and down to the grip alone. Checked in a headless browser
at the iPhone's size with touch, not on the iPhone ([findings](docs/rounds/132/findings.md), pictures in
[`docs/rounds/132/shots/`](docs/rounds/132/shots/)).

## Addendum 2026-11-19: round 131's server half is deployed

The owner said to deploy the server. The push that carries this note has no `[skip render]`, so Render builds the
server with the conversational prompts, the graders' paragraph line and the list of open objectives. The free plan's
saves are wiped by it once more; the web client now recovers from that by itself.

## Addendum 2026-11-19: round 131, a turn asks for a paragraph (the server half not deployed yet)

The owner finds each turn slow and asked that each ask for more: an answer of about a paragraph, with conversational
characters from the first line. The character's line is now asked to be two to four sentences that request
everything still open at once and add a question of its own; the objective card lists every open objective; the
reply box takes several lines. No content was added, so a conversation can finish in one or two answers. **The
client is deployed. The server half (the prompts and the list of open objectives) is on `main` and not deployed**: a
server deploy wipes the owner's run on the free plan, so it waits for the owner's word; the next push to `main`
without `[skip render]` deploys it ([findings](docs/rounds/131/findings.md)).

## Addendum 2026-11-19: a server that forgot the learner no longer strands the player

The owner's first answer at Mortimer's site came back "Unknown learner ID. Create a learner identity first.", with
the conversation left dead on the screen. Cause: the hosted server had restarted for a deploy, and on the free Render
plan a restart wipes the saves; the page still held the old learner's id. Five server deploys went out on this day (rounds 125 and 126 together, 128, 129, its Amendment, 130).
The web client now recognises that answer on any request, says "The server was restarted and lost your run with it.
A new run has started.", drops the dead conversation and starts a new run at the temple map. The run itself is still
lost: keeping saves across restarts needs the paid plan's disk (`render.yaml`) or fewer server deploys. Client only,
no round (`client/src/stores/gameStore.js`, a test in `camera-wiring.test.jsx`).

## Addendum 2026-11-19: round 130, Italian words in the narration, tapped for their meaning

The owner liked the narration and asked whether it follows the share of Italian words. It did not; the prompt kept
it English. It is now asked to be English prose with a few target-language words dropped in, at half the share of
the character's line. The model lists the words with meanings; the server keeps those that are in the text and are
not an answer; in the web dungeon each is a word to tap, which shows its meaning for free. Proven with scripted
replies; the model has not been run with the new prompt ([findings](docs/rounds/130/findings.md), picture:
[`02-tapped.jpg`](docs/rounds/130/shots/02-tapped.jpg)).

## Addendum 2026-11-19: beginner mode takes English too

The owner played round 129's build: Italian with mistakes is corrected as designed, but English was not accepted.
His decision: English and Italian may be used alone or mixed, and English is corrected like a mistake. The beginner
grader now counts an English answer that says what is asked as an attempt and gives it in Italian in the correction,
for a heart; the character is told not to remark on the language. The browser listens in one language at a time, so
the microphone got a switch between Italian and English ([round 129's Amendment](docs/rounds/129/architecture.md)).

## Addendum 2026-11-19: round 129, beginner mode

The owner answered Portia with "Bungiorno! Me chiamo Luigione. Come te chiame?" and got three refusals and no
correction: "very harsh for someone who has never spoken Italian". The web dungeon now has a beginner mode, on by
default. The grader works out what the player tried to say and returns it in correct Italian. A mistake costs one
heart for the whole answer, the correction is shown, and the conversation moves on. There are three hearts a
conversation; with none left a mistake is still corrected but must be said right. Under the correction the player
may say or type it again, which the app checks itself and which costs nothing. Proven with a scripted grader; the
new grading prompt has not been run against the model ([findings](docs/rounds/129/findings.md), pictures in
[`docs/rounds/129/shots/`](docs/rounds/129/shots/)).

## Addendum 2026-11-19: round 128, no internet slang; the humour in Pratchett's manner

The owner asked to get rid of the gen-Z speak ("mid" and the like) and to make the humour Pratchett style. This
reverses the meme half of round 007's "Pratchett × meme culture". The style guide now asks for Pratchett's manner
and bans internet slang, meme formats and present-day references; Gerald, Mortimer, Flick and Marginalia each lost a
slang quirk and gained one in kind (Gerald now delivers verdicts like a wine taster addressing a court). Footnotes
and the meme lore stay. A test scans the style guide, the character sheets and the encounters' English. Deployed
with the server; no line from the live model has been seen. A second flaky prefetch test, which failed CI on the
round 127 merge, is fixed ([findings](docs/rounds/128/findings.md)).

## Addendum 2026-11-19: round 127, ambient music

The owner asked for non-intrusive ambient music, in the manner of a slow ambient track he named. The web dungeon now
plays quiet generated chords from the first tap, made in the browser with no audio file: eight voicings of our own, a
new one every 14 s, never the same order twice. The music drops while a character speaks and stops while the
microphone listens; Settings has an "Ambient music" switch. Measured, not heard: a rendered sample is in the round's
folder for the owner to listen to ([findings](docs/rounds/127/findings.md),
[sample](docs/rounds/127/ambience-sample.m4a)).

## Addendum 2026-11-19: the lore as one book

The owner asked for the whole lore and story of the notes and the world as a linear book, kept outside the vault,
with "some say…" wherever the notes hold more than one version. It is [`docs/lore-book.md`](docs/lore-book.md),
"Some Say": ten parts from the Telling to the story so far, from a reading of every note in the vault. Its last section lists the note behind each part, the
forks that "some say" marks, and the few joins the compiler added that are not in the notes. It is a draft for the
owner to edit; nothing in the game reads it.

## Addendum 2026-11-19: the vertical tilt turned round

The owner tried "Tilt to look" on the iPhone and found the vertical direction inverted. Tilting the phone's top
towards the player now looks up (`TILT.pitchSign` in `client/src/scene/tilt.js`); sideways is unchanged. Deployed
to the client alone ([round 125's Amendment](docs/rounds/125/architecture.md)).

## Addendum 2026-11-19: rounds 125 and 126 are deployed; a creation myth in the owner's notes

The owner said to deploy. `main` holds both rounds as `63a3436`. The first Pages deploy failed on a race in an old
server test (`greeting-prefetch.test.js`: on a busy runner the entrance's 25 ms dwell ended before the test's move);
the test is fixed, and CI run 44559507379 and Pages run 44559506971 succeeded for `d3913c7`. Render deploys the
server from `63a3436` on its own; the cloud session could reach neither the live page nor the server, so neither was
looked at. The owner also asked for a creation myth for "language is the fabric of reality", in Pratchett's manner,
with stories within stories: it is [`parallang_obsidian/Creation Myth.md`](parallang_obsidian/Creation%20Myth.md),
linked from the lore notes. It is a draft in the repository's copy of the vault, not in the owner's own vault, and
nothing of it is in the game yet.

## Addendum 2026-11-19: round 126, the characters speak and the player may (on a branch, not deployed)

The owner asked for voiced characters by type, the player's voice recognised as text, the cheapest and easiest way,
and Sonnet as the default model. In the web dungeon each character now reads its lines aloud with the browser's own
speech, in the voice its sheet names (female, male, creature or funny, with a pitch and a rate), and a 🎤 beside the
reply box writes what the player says; the player sends it. Both cost nothing and add no call to the model. The
Claude CLI provider asks for Sonnet unless `LLM_MODEL` is set; before, it used the account's default. It was checked
by tests and in a headless browser with recorders, not heard and not on a phone. Reports say the iPhone does not
listen in a page opened from the home screen; the owner has to try. The findings also list what a turn spends its
time on: two model calls in a row ([findings](docs/rounds/126/findings.md), pictures in
[`docs/rounds/126/shots/`](docs/rounds/126/shots/)).

## Addendum 2026-11-19: round 125, tilt to look (on a branch, not deployed)

The owner asked for a gyro feature: the encounter camera should respond to the phone's orientation. Settings in the
web dungeon now has a "Tilt to look" checkbox, off by default. With it on, tilting the phone at a site turns the
camera's look by up to 12° sideways and 8° up or down; the camera stays where it stands. Ticking the box is the tap
from which iOS is asked for access to motion. It was checked by tests and in a headless browser with synthetic
orientation events, not on a phone. The work is on the branch `claude/inspiring-hypatia-xoybb3`; merging it to
`main` deploys it, which is the owner's call ([findings](docs/rounds/125/findings.md), pictures in
[`docs/rounds/125/shots/`](docs/rounds/125/shots/)).

## Addendum 2026-11-16: round 124, a legend for the map's dark patches, and the patches less dark

The owner asked what the black shadows on the temple map are. They are the fog over the sites not yet found. The
map's card now says so in one line while a site is hidden, and the patches are lighter (each of a patch's three
discs at 0.3, 0.42 before). Live as build `0.1.0+mwj51535`; checked in a headless browser, not on a phone
([findings](docs/rounds/124/findings.md), picture: [`03-map-start-phone.jpg`](docs/rounds/124/shots/03-map-start-phone.jpg)).

## Addendum 2026-11-15: round 123 is opened and only logged, New Game Plus on reused assets

The owner locked the next round's subject and asked for it to be logged only. The game should work with limited
resources as PS1 games did: reuse the assets it has and avoid building new places. So New Game Plus becomes a
feature. The player goes through the world map's places more than once, meets target-language content above their
level on each pass, and comes back to it when they understand more. Nothing is designed or built. The owner's words
and the open questions are in [`docs/rounds/123/trail/interview.md`](docs/rounds/123/trail/interview.md); the round
has no `architecture.md` yet.

## Addendum 2026-11-15: round 122, the characters stand at the sites

The owner asked for real characters in place of the placeholder beacons. Each of the seven sites now shows its
character as a 3D figure in the level's PS1 look, built in code after the character's sheet: Portia an archway with
eyes, Gerald an imp on his coffee cart, Mortimer in a striped apron with a ham for a hat, Flick a gnome on a
cracked basin, Marginalia a spectacled worm on a heap of books, Bambieshart a stooped wanderer, Errata a misaligned
figure with a bright seam. A figure turns to the player and hops when an objective is passed. They are simple
(about 140 triangles each) and were judged from screenshots by Claude, not by the owner and not on a phone. The
round also found and fixed the server test that failed now and then on GitHub
([findings](docs/rounds/122/findings.md), pictures in [`docs/rounds/122/shots/`](docs/rounds/122/shots/)).

## Addendum 2026-11-15: round 121, levels in the dungeon

The third of the owner's three integration rounds. The player earns experience in the dungeon: 10 XP for each
objective, 25 for a finished conversation, 5 for a correct review of a due card. The top bar shows the level. The
Library opens at level 3 and The Sanctuary at level 5 besides its six sites, which asks for one or two
conversations more than the six. At each level the dungeon's characters speak a little more of the target language
(3 points per level). The numbers are a first choice. It was played in a headless browser with scripted replies,
not against the live model and not on a phone, so what the model writes at the higher ratio is not yet seen. The
iPhone app's play is unchanged. A page older than this round is told to reload
([findings](docs/rounds/121/findings.md), pictures in [`docs/rounds/121/shots/`](docs/rounds/121/shots/)).

## Addendum 2026-11-15: round 120, the party in the dungeon

The second of the owner's three integration rounds. In the dungeon a character who can be saved (Gerald, Mortimer,
Flick, Marginalia) may be saved to the party once they have let the player pass, and talked to again from a Party
panel wherever the player is, as in the iPhone app. After three finished conversations a member offers a deeper
one. It was played in a headless browser with scripted replies, not against the live model and not on a phone. The
owner was away, so Claude decided the open points and reports them. Levels are round 121
([findings](docs/rounds/120/findings.md), pictures in [`docs/rounds/120/shots/`](docs/rounds/120/shots/)).

## Addendum 2026-11-15: round 119, the dungeon is a map under a world map

The owner asked to bring the earlier gameplay (the world map, the party, leveling) into the dungeon, one round each.
This is the first. Ta Prohm now holds all seven market encounters as sites joined by paths. The player picks where
to walk on a top-down map with fog of war: a character lets them pass once answered, the way back is always open,
and The Sanctuary (Errata) is sealed until the other six are cleared. A world map above it shows Ta Prohm open and
Angkor Wat and Micromort Mountain closed. It was played through all seven sites in a headless browser with scripted
replies, not against the live model and not on a phone. The owner was away and said to run on the most reasonable
assumption, so Claude decided the design's open points and reports them. The party is round 120 and levels are
round 121 ([findings](docs/rounds/119/findings.md), pictures in [`docs/rounds/119/shots/`](docs/rounds/119/shots/)).

## Addendum 2026-11-15: round 118, round 117's fix for the bottom strip was wrong; a reload from Settings

Round 117's fix cut the bottom of the screen on the owner's iPhone, including the reply box, for 23 minutes on the
live site. The layout now keeps all content inside the area the phone is known to show, so nothing can be cut;
whether the empty strip is gone is still for the owner to see. Settings shows the running build and has a "Reload
the page" button ([findings](docs/rounds/118/findings.md)).

## Addendum 2026-11-15: round 117, the owner's first phone run: the bottom strip, an opacity slider, a PS1 menu look

The owner played the dungeon on an iPhone against the live server and asked for three changes, all deployed. The
screen now reaches the bottom edge when the page is opened from the home screen. Settings has a slider that sets how
much of the 3D level shows through the text panels. The panels are grey with hard corners, in the style of a PS1
menu. None of this has been checked on an iPhone from the cluster; the owner looks next
([findings](docs/rounds/117/findings.md)).

## Addendum 2026-11-14: round 116, the camera follows the conversation; the dungeon is live

The dungeon is deployed at https://marcellobarylli.github.io/ParaLLang/. Inside a conversation the camera now reacts
to the player: it moves closer each time an objective is met, and when a character lets the player pass it turns to
the gate ahead before the walk. The deployed page was opened in a headless browser and shows the temple and the
route; a conversation against the live model has not been played yet, which needs the access token
([findings](docs/rounds/116/findings.md)).

## Addendum 2026-11-14: round 115, the Ta Prohm dungeon in the web client (on a branch, not deployed)

The web client is now a dungeon crawl through the 3D Ta Prohm level: a title over a slow orbit of the temple, the
route from above with three numbered sites, then Portia's tutorial, Gerald's coffee order and Bambieshart in order,
with the camera walking between them at eye height, and a victory screen. The conversation is a bottom sheet on a
phone and a side panel on a desktop. It was played from start to finish in a headless browser with scripted replies,
not yet against the live model or on a real phone. The work is on the branch `round-115-dungeon`; merging it to
`main` deploys it, which is the owner's call ([findings](docs/rounds/115/findings.md), pictures in
[`docs/rounds/115/shots/`](docs/rounds/115/shots/)).

## Addendum 2026-11-14: the web client is live

The owner did round 114's setup steps. The web client is at https://marcellobarylli.github.io/ParaLLang/ and its
server at https://parallang.onrender.com, which calls Claude through the owner's subscription. One encounter turn was
played through the hosted server (`tools/check_hosted.py`). The live setup, its limits and the brief for round 115
(the Ta Prohm dungeon) are in [`docs/handoff.md`](docs/handoff.md). Every push to `main` now deploys both.

## Addendum 2026-11-14: round 114, the web client on GitHub Pages and a hosted server

The web client can now be served from GitHub Pages (workflows in `.github/workflows/`) and talks to a server URL set
at build time or in its settings sheet, sending the access token from there. A Dockerfile and `render.yaml` run the
server on Render with the owner's Claude subscription; in production it refuses to start without `PARALLANG_TOKEN`.
Nothing is deployed yet: the owner steps are in the README and the [findings](docs/rounds/114/findings.md). The Ta
Prohm dungeon is designed in round 114's architecture and partly built (server side); the 3D view is the next round.

## Addendum 2026-11-14: round 113, Bambieshart and the High Gate

A new optional location, The High Gate, holds Bambieshart from Zanzibart, a wanderer from a screenshot the owner
shared, with an encounter in both packs (thank him, ask about the mountain). A signpost beside the gate points to
Micromort Mountain, one chance in a million of death per step, which is the owner's idea of a place to visit. The
mountain itself is not on the map yet ([findings](docs/rounds/113/findings.md)).

## Addendum 2026-11-06: round 111, a redacted infohazard (autonomous)

The Fountain's containment file now has an annex the companion has blacked out: the jingle's second verse. The
player may read it anyway from the Spellbook, after a warning. The verse then shows in the target language with its
translation, and the file logs the reader as a new host. The price follows the owner's lore ("translating them gives
juicy lore, but at a cost"): the companion needs to recover, so the next conversation the player finishes has one
hint fewer per objective ([findings](docs/rounds/111/findings.md)).

## Addendum 2026-11-06: round 110, the spores (autonomous)

The owner's mushrooms-and-spores lore is in the game as a page of The Journey, "Spores", found at Mortimer's stall
after the first order there: mushrooms on the Dead Branch's roots, whose spores make Journathan dream a new tongue and
wake in a world that speaks it ("some say this book was born the same way"). A new test keeps the English shown with
every fragment from naming an answer ([findings](docs/rounds/110/findings.md)).

## Addendum 2026-11-06: round 109, two new pages of The Journey (autonomous)

A check of the owner's notes against the game found that two parts of Journathan's story were missing: the
Odyssey-style opening ("the man of countless tongues"; nobody remembers whether the hero or the book came first) and
Journathan today, an ageing hero still technically on his way home and tired of his own motto. They are now two
fragments, found after Portia's tutorial and after Gerald's coffee order. The Wizard of Just in Case and the
Trepanners are not in the game yet: they need a place and live runs ([findings](docs/rounds/109/findings.md)).

## Addendum 2026-11-06: round 108, a second review of rounds 105–107 (autonomous)

A second, independent review of the last three rounds found no bug a player meets. The web client's preview mode
(`vite preview`) had picked up the access-token pass-through meant only for its development server; it no longer
does. The web client now declares a library its config uses, and every server response that carries the Spellbook is
tested for hiding word meanings during a conversation ([findings](docs/rounds/108/findings.md)).

## Addendum 2026-11-06: round 107, playthrough reports tie each line to the right call (autonomous)

The tool that plays the market through the live LLM reports, for every line a character said, how long it took and
whether it was written twice. When an answer failed after the LLM had replied and the next reply happened to be word
for word the same, the report could credit the failed call's time to the next line. Each line now comes from the
calls of the step that produced it, and a line with no call is listed instead of silently dropped. No game behaviour
changes ([findings](docs/rounds/107/findings.md)).

## Addendum 2026-11-06: round 106, the server no longer sends hidden word meanings (autonomous)

The app and the web client hide a word's meaning during a conversation and while the word is due for review, but
the server still sent the meanings, where a curious player could read them from the network. The server now leaves
them out in the same cases. Nothing on screen changes. After a server restart mid-conversation the server no longer
knows about it and sends them again; the app still hides them ([findings](docs/rounds/106/findings.md)).

## Addendum 2026-11-06: round 105, the web client reaches a protected server (autonomous)

When the server is started with an access token, the browser version of the game could not talk to it. Its
development server now adds the token on the way through, so the token never reaches the browser. The iPhone app
already sent it ([findings](docs/rounds/105/findings.md)).

## Addendum 2026-11-06: round 104, fixes from a review of rounds 100–103 (autonomous)

A review of the last four rounds found no bug a player meets. It found five ways the tool that checks playthroughs
for answers given away could miscount future reports, for example by treating Gerald's "espresso" as English even
when it is the answer. These are fixed. None of the published numbers change. The web Spellbook now also hides a word
that falls due while it is open ([findings](docs/rounds/104/findings.md)).

## Addendum 2026-11-06: round 103, the frozen web client still plays against today's server (autonomous)

A new test runs the web client's own code against the real server: it still plays Gerald's encounter, the
Spellbook and reviews. Its Spellbook showed word meanings during an encounter, which could give answers away; they
are now hidden, as in the app. The web client sends no access token, so it cannot reach a protected server; that is
left for the owner ([findings](docs/rounds/103/findings.md)).

## Addendum 2026-11-06: round 102, a replayed answer after a server restart goes to the map (autonomous)

If the server restarted while an answer's reply was lost, sending the answer again showed its verdict in a
conversation the server had forgotten, until the next answer failed. The app now checks right away: if the server
holds no conversation, it returns to the map; if it holds another one, it shows that one
([findings](docs/rounds/102/findings.md)).

## Addendum 2026-11-06: round 101, most "leaks" in NPC lines were optional words (autonomous)

The leak check counted about 130 NPC lines that held an answer. Half were Gerald's English "espresso shots" or
Errata's word for "name", which the answer does not need; they are now counted apart. Since round 051, six real ones
remain, all Italian: Flick using *ora* to mean "hour" (it is also the answer "now"), and two words in Errata's own
lines ([findings](docs/rounds/101/findings.md)).

## Addendum 2026-11-06: round 100, narratives and grader feedback do not give answers away (autonomous)

The tool that checks live playthroughs for answers given away now also reads the narrator's English text and the
grader's feedback. Over all 149 committed playthrough reports, no narrative and no feedback since round 008 names
an answer the player still has to find; the only cases are the eight no-milk hints round 008 fixed
([findings](docs/rounds/100/findings.md)).

## Addendum 2026-11-06: round 099, fixes from a second review of rounds 093–098 (autonomous)

A second review found one bug a player can hit: asking for help after an answer whose reply was lost reloaded the
conversation, and sending the answer again graded it twice. The app now keeps the conversation and asks for a
resend, which shows the verdict the server already gave. Smaller fixes: a lost save is announced even after a failed
load, a recruit no longer drops the map's refresh after a win, a review reply after leaving the screen lands
quietly, the review screen always has a way on, and a CLI failure after its exit keeps its real cause
([findings](docs/rounds/099/findings.md)).

## Addendum 2026-11-06: round 098, stale CLI temp dirs are swept (autonomous)

A server, script or test killed mid-run left its CLI temp dir (a copy of the prompt) behind. The first CLI run of a
process now removes such dirs once they are an hour old, and nothing else ([findings](docs/rounds/098/findings.md)).

## Addendum 2026-11-06: round 097, the live-run tools report what happened (autonomous)

A review of the scripts that produce the live data found that a line the server writes again (when it has no
target language) would have shown up twice in a playthrough report, shifting every later turn and making the leak
scan skip the report. No committed report has such a line yet. Reports now show the line the player saw, with the
retry beside it. The leak scan now treats objectives that may be met in any order as the server does, and
`verify-cli` no longer depends on the order the grader lists its verdicts in ([findings](docs/rounds/097/findings.md)).

## Addendum 2026-11-06: round 096, fixes from a review of the app's state (autonomous)

A review of the app's store as a whole found three bugs a player can hit. A review answered on a bad connection
could never be finished, because the resend was refused; it now replays the verdict. A slow conversation start
pulled the player out of the Spellbook; it now stays put, with a way back to the conversation. And a recruit could
be undone on screen by an older read. Help on a conversation the server had moved on now reloads it, and a save the
server lost is announced. All checked in jest; the Simulator checks are listed for the owner
([findings](docs/rounds/096/findings.md)).

## Addendum 2026-11-06: round 095, fixes from a review of the LLM layer (autonomous)

A review of the code that runs the Codex and Claude CLIs found that round 089's fix, where the player's turn takes
the CLI from a cosmetic atmosphere line, had never run in the real server: the server's provider wrapper did not say
it was a one-at-a-time CLI. It does now. Codex timeouts and aborts are reported as such again, instead of
"invalid response". A CLI process that exits while a helper keeps its output open can no longer hold the CLI slot,
or block the server's shutdown, past a short grace. The live checks wait for Codex ([findings](docs/rounds/095/findings.md)).

## Addendum 2026-11-06: round 094, the save is bounded (autonomous)

Each word card also kept a record of every time it was graded or reviewed, forever, though nothing reads it. A card
now keeps its 20 latest records; with round 093 the save no longer grows with play (138 KB after 1000 scripted turns,
flat from turn 250) ([findings](docs/rounds/094/findings.md)).

## Addendum 2026-11-06: round 093, the save stops growing with every turn (autonomous)

Each answer and review kept a full copy of its reply in the learner's save, forever: in a scripted play the save
reached 2.5 MB after 240 turns, and every turn read and rewrote all of it. A save now keeps the replies of its 20
latest attempts, without a copy of the Spellbook (158 KB after the same play). A resent answer whose reply is gone is
still refused, never counted twice ([findings](docs/rounds/093/findings.md)).

## Addendum 2026-11-06: round 092, the server token can no longer be skipped (autonomous)

A review of the core server code found that the optional `PARALLANG_TOKEN` check could be skipped by writing a route
in capitals (`/API/world`), since Express matches routes case-insensitively; every request but the health check now
needs the token. A grader's evidence must also stand in the answer as whole words ("pane" quoted from "panettone" no
longer counts), and help taken in an ordered encounter caps every objective the turn closes. The evidence rule awaits
a live check once Codex is available ([findings](docs/rounds/092/findings.md)).

## Addendum 2026-11-06: round 091, a conversation under way is not replaced (autonomous)

A review of the code of rounds 017–028 found no answer leak, and one way to lose progress: the map's "Talk to …"
silently replaced a conversation under way elsewhere (a party conversation half done). The server now refuses that
and the map card offers "Return to …" or "Leave … and talk to …" instead; a restart of the conversation works away
from its place ([findings](docs/rounds/091/findings.md)).

## Addendum 2026-11-06: round 090, fixes from a review of rounds 029–039 (autonomous)

A review of the code of rounds 029–039 found two bugs a player can hit. After a relaunch the app forgot a
conversation the server still held, which could leave the player stuck at the Rift's drill; startup now asks the
server. And a readable Spellbook card gave away a due one through its example or a phrase's meaning (*cento*'s
example "A hundred grams of ham" while *prosciutto* is due); that English now waits for the review. A save the server
cannot read no longer locks the player out of the others, and removing it keeps its file aside
([findings](docs/rounds/090/findings.md)).

## Addendum 2026-11-06: round 089, fixes from a review of rounds 040–053 (autonomous)

A review of the code of rounds 040–053 found that the location atmosphere line (off by default) let through pack
words treated as English that are real answers (*basta* at the open Fountain, es *once*); that filter now has no
exemptions, which no live line had needed. On the CLI providers an atmosphere call no longer makes the player's
conversation wait: a player's call aborts it, and the greeting prefetch waits for it instead. Two smaller fixes: a
story unlocked in a deeper party conversation would be announced, and a failed speech call restores the ambience
([findings](docs/rounds/089/findings.md)).

## Addendum 2026-11-06: round 088, a kept line no longer gives away a due card (autonomous)

A review of rounds 054–064 found one answer leak: a kept line's translation was withheld only while one of its chip
words was due, so a line from Gerald's coffee break that says *caffè* showed its translation while the *caffe* card
(from another encounter) was due. A line now waits while any of the player's cards stands in it, alone or inflected,
from any encounter; an English homograph of a due card may make it wait too ([findings](docs/rounds/088/findings.md)).

## Addendum 2026-11-06: round 087, fixes from a review of rounds 076–080 (autonomous)

A second review pass, over the greeting prefetch and the no-target-language retry, found no bug a player hits in
normal play and four gaps, now closed. A prefetched greeting the player no longer needs (they walked on, started
another conversation, removed the save) is aborted instead of holding the one CLI slot; a start waiting on a
prefetch that times out fails once instead of waiting a second timeout; the CLI runner no longer signals a process
that already exited; the OpenAI and Ollama adapters honour aborts ([findings](docs/rounds/087/findings.md)).

## Addendum 2026-11-06: round 086, three fixes from a review of rounds 081–085 (autonomous)

An independent review of the code built while Codex was limited found no bugs a player hits in normal play and three
gaps, now closed. A move no longer brings a Spellbook with meanings into an encounter the server forgot (after a
restart). A narrator footnote is also dropped when it holds an unlisted inflection of an open answer (it *buoni*, es
*quieres*): a rule measured over 47k English tokens of live narration, which caught every synthetic inflection. The
Spellbook refresh after the background also works when the app passes through `inactive`
([findings](docs/rounds/086/findings.md)).

## Addendum 2026-11-06: round 085, the Saves screen's due count refreshed (autonomous)

The Saves screen's "N due for review" now refreshes when the screen opens, after a save is removed, and after a new
save or a switch fails, all of which leave the player on that screen. Before, only the map's own refresh fed it, and
each Saves action dropped a refresh in flight ([findings](docs/rounds/085/findings.md)).

## Addendum 2026-11-06: round 084, the Spellbook refreshed (autonomous)

The app fetched the Spellbook only at startup and on a save switch, so cards falling due by the clock (SM-2 days)
never showed until an action returned one. It is now fetched again behind the screen when the Spellbook or the map
opens and when the app returns from the background. A late reply never overwrites a newer Spellbook, and none
showing meanings is applied while the player is in a conversation the server forgot ([findings](docs/rounds/084/findings.md)).

## Addendum 2026-11-06: round 083, fragments under the answer check (autonomous)

The fragments of *The Journey* now pass round 082's answer check too. Six small target-language rewrites removed
words of real answers: it *senza* and *giorno*; es *sin*, *día*, *solo*, *vez* and *más*. The English is unchanged.
Articles and one stem false positive are allowed by name ([findings](docs/rounds/083/findings.md)).

## Addendum 2026-11-06: round 082, inscriptions (autonomous)

Each location now carries a short authored inscription in the target language (it, es), "lore hidden in plain
sight". It is found by visiting the place, shown on the map card behind "Look closer" and kept in the Spellbook,
with its translation and glossary behind a toggle (withheld during encounters). A harder answer check, over every
objective target's words and stems, caught twelve problems in the drafts. A move now returns the Spellbook, which
also fixes the Rift's drill note being stale after a move. Offline: no LLM sees the inscriptions
([findings](docs/rounds/082/findings.md)).

## Addendum 2026-11-06: round 081, narrator footnotes (autonomous)

An NPC reply may carry a `footnote` (the owner's "the footnotes can turn into meme formats"): kept by the server when
short, free of pack vocabulary and not right after another, shown under the narration in the app with "*". Live
(codex-cli, 21 lines, it and es) the model wrote none, so the criterion failed and the feature is inert; no
regression where the runs reached. Codex then hit a usage limit until 2026-11-09 17:32 UTC, past the autonomous run:
no more live data in this run ([findings](docs/rounds/081/findings.md)).

## Addendum 2026-11-06: round 080, a live Italian regression tour after round 078 (autonomous)

A full Italian tour (codex-cli) resolved all six encounters with the same verdicts as round 072. The target-language
share was 0.43 against 0.44 requested, and the 8 leak lines were of known kinds. The new guard checked 35 lines and
flagged none, so it made no extra call ([findings](docs/rounds/080/findings.md)).

## Addendum 2026-11-06: round 079, `verify:cli` in Spanish (autonomous)

The scripted grading check ran in Spanish for the first time (codex-cli). All nine cases gave their expected verdicts,
including the quoted, metalinguistic, negated and third-person answers, and the encounter resolved. No feedback gave a
Spanish answer away ([findings](docs/rounds/079/findings.md)).

## Addendum 2026-11-06: round 078, a line with no target language is written again (autonomous)

If an NPC line has no target language at all (4 or more words, all in its translation, none of the encounter's
vocabulary), the server asks once more. The model sees the rejected line and a correction. If the retry fails, is
still English or takes over 20 s, the first line is kept, and a late retry is cancelled. The rule flags 2 of 1,218
recorded live lines, both real (round 048). Two live runs flagged 0 of 14 lines, so they made no extra call
([findings](docs/rounds/078/findings.md)).

## Addendum 2026-11-06: round 077, the greeting prefetch over HTTP (autonomous)

Through `server.js` and the app's routes, with `PARALLANG_PREFETCH=on`, Talk after a 10 s stay took 4.06 s and 0.03 s,
against 16.7 s after a 0.3 s stay ([findings](docs/rounds/077/findings.md)).

## Addendum 2026-11-06: round 076, the greeting written while the player reads (autonomous)

With `PARALLANG_PREFETCH=on` (off by default), the server writes an open encounter's greeting once the player has
stayed 1.5 s at its place, and Talk takes it. In a live Italian run with a 10 s stay, Talk took 4.4 s on average,
against 12.1 s without the prefetch. Every prefetched greeting was used. One start without prefetch failed on a
provider error ([findings](docs/rounds/076/findings.md)).

## Addendum 2026-11-06: round 075, three minor notes from the review (autonomous)

After a provisional verdict, the counted one now ends with "Counted." and is announced to VoiceOver once. A replay
reconciled to a newer turn no longer shows the older verdict, and the progress route compares attempt ids as strings.
Checked by tests only ([findings](docs/rounds/075/findings.md)).

## Addendum 2026-11-06: round 074, a live regression tour in Spanish (autonomous)

A full Spanish tour (codex-cli) after rounds 069–073 resolved all six encounters. The verdicts matched round 067's
in every encounter, the target-language share was 0.41 against 0.44 requested, and the 6 leak lines were the known
kinds: no regression ([findings](docs/rounds/074/findings.md)).

## Addendum 2026-11-06: round 073, a waiting line while an encounter starts (autonomous)

The NPC's greeting takes about 9 s to write. While it does, the pressed Talk button on the map or the Party screen
now shows "{name} is getting ready to talk…" instead of nothing. Checked by tests only
([findings](docs/rounds/073/findings.md)).

## Addendum 2026-11-06: round 072, a live regression tour (autonomous)

A full Italian tour (codex-cli) after rounds 069–071 resolved all six encounters. The verdicts matched round 067's
in every encounter, the target-language share was 0.45 against 0.44 requested, and the leaks were the known kinds:
no regression ([findings](docs/rounds/072/findings.md)).

## Addendum 2026-11-06: round 071, a resent answer replays (autonomous)

If an answer's response is lost after the server saved the turn, sending the same answer again now replays that
turn instead of failing with "changed in another tab". A conversation that moved on is reloaded, and the answer
stays in the box, unsent. A conversation that has closed returns the player to the map. Checked by tests only
([findings](docs/rounds/071/findings.md)).

## Addendum 2026-11-06: round 070, the verdict before the reply (autonomous)

The app no longer waits for both LLM calls before showing anything. While the NPC's reply is being written, the
grader's verdict appears in the Assessment box, marked "Not counted until {name} replies.", and the final response
then replaces it. In a live HTTP run (it, codex-cli), the verdict was readable 5.3–6.8 s into each turn, against
11.8–16.1 s for the full response. All six early verdicts were identical to the final ones. Saves, receipts and
replays are unchanged ([findings](docs/rounds/070/findings.md)).

## Addendum 2026-11-06: round 069, kept lines live (autonomous)

Round 060's kept lines work with real provider text. In both packs (codex-cli), paid sentence reveals at Gerald's and
Mortimer's encounters reached the save and the Spellbook exactly as the provider wrote them. They were hidden during
the next encounter and while a card in the line was due, opened after review, and survived a restart. Every check
passed (it 30/30, es 28/28). One difference from the fixture tests: a line with no due card opens as soon as its
encounter ends ([findings](docs/rounds/069/findings.md)).

## Addendum 2026-11-06: round 068, atmosphere variety (autonomous)

The optional atmosphere line no longer tells the same office joke everywhere. Its prompt asks for the joke to come
from the place itself, and each place and state gets one fixed kind of detail. The bureaucratic motif fell from 20
of 24 lines (round 053) to 1 of 48 live lines, with all 48 kept and every one still a joke about its own place. The
line stays off by default ([findings](docs/rounds/068/findings.md)).

## Addendum 2026-11-06: round 067, a live regression tour (autonomous)

Both live tours (codex-cli, it and es) resolved all six encounters in 64 calls each, with no regression since rounds
050–051. The verdicts are unchanged, except that an early "Adesso!" at the Fountain now fails, as round 051
intended. The target-language share was it 0.53 and es 0.52 against 0.44 requested; the Rift still runs at
0.83–0.88 against 0.50 ([findings](docs/rounds/067/findings.md)).

## Addendum 2026-11-06: round 053, location atmosphere live (autonomous)

The optional atmosphere line (`PARALLANG_ATMOSPHERE=on`) passed its live check. All 24 lines were kept, each in
English, 19–33 words, and fitting its place. But 23 of the 24 tell the same bureaucratic joke, so varying it is
follow-up A10b. The line stays off by default ([findings](docs/rounds/053/findings.md)).

## Addendum 2026-11-06: round 052, numbers in Flick's slow walk (autonomous)

All four live runs (codex-cli, it and es) resolved with the scripted verdicts. Answers with no number of minutes
failed ("Sei stanco.", "Tres horas."), and a number passed, including Mortimer's *tre*. Flick never said a number or
*andiamo* / *vamos* before the player did, and the slow walk had no leaks. H2 is done
([findings](docs/rounds/052/findings.md)).

## Addendum 2026-11-06: round 066, a playtest kit (autonomous)

[`docs/playtest/guide.md`](docs/playtest/guide.md) is a kit for prototype.md Phase 4's last task, 3–5 external
testers. Every tester plays at the owner's Mac. It covers setup, a checklist for each tester, a 45-minute session by
encounter, a table for counting by hand, questions to ask, and how to tune from the results. The README now
describes the whole market, not just Gerald. No tester has used the kit yet
([open items](docs/rounds/066/findings.md#open-items)).

## Addendum 2026-11-06: round 065, a loading line between reviews (autonomous)

"Continue reviews" now shows "Finding the next review…" instead of a brief "No due review is available.". A failed
load says "The next review could not load." and offers Try again. A reply that arrives after the player left the
screen no longer pulls them back. Checked by tests only ([open items](docs/rounds/065/findings.md#open-items)).

## Addendum 2026-11-06: round 064, speech and the background (autonomous)

When the app goes to the background, the speech voice now stops and the ambience comes back up. A peek at Control
Centre does not cut a word. On return, the ambience is undocked if nothing is speaking, so an interruption cannot leave
it lowered. Checked by tests only ([open items](docs/rounds/064/findings.md#open-items)).

## Addendum 2026-11-06: round 063, no voice outlives its screen (autonomous)

The Spellbook and the Review screen now stop the speech voice when they go, as the encounter and the map do. Before,
a fragment could go on reading over the map with the ambience lowered. The critique also found a race in `speak`: a
stop that arrived while `speak` waited for the previous utterance was ignored. `speak` now gives way to it. Checked by
tests only ([open items](docs/rounds/063/findings.md#open-items)).

## Addendum 2026-11-06: round 062, the narrator on the map and the companion card (autonomous)

The map card now has "Hear the place". It reads the place's name, description and atmosphere line in the narrator's
English voice. The companion card has "Hear the briefing". Moving to another place or leaving the map stops the voice.
Capitals and target-language words in descriptions, such as MERCATO, are read by the English voice. Checked by tests
only ([open items](docs/rounds/062/findings.md#open-items)).

## Addendum 2026-11-06: round 061, hear the narrator (autonomous)

Each NPC message's narration now has a 🔊, "Hear the narrator". It reads the English text with the device's British
voice, or any English voice, and never a novelty voice. This follows the owner's note that everything should be
spoken by a narrator. It plays on demand only; reading each narration automatically is an owner question. A word chip
cuts the narration. Checked by tests only ([open items](docs/rounds/061/findings.md#open-items)).

## Addendum 2026-11-06: one command for every test (autonomous, maintenance)

`npm test` at the root runs the server, web-client and app tests (about 20 s). `npm run test:server` runs the server
alone. A bare `node --test` inside `server/` hangs, because it also runs the fake CLIs in `server/test/fixtures/` as
tests and they wait on stdin. The README says so. Backlog F4; no round.

## Addendum 2026-11-06: round 060, lines you translated (autonomous)

When the player pays to translate an NPC line, the line is now kept in the save, up to the 50 newest. The Spellbook
lists these lines under "Lines you translated", each with a 🔊 and its translation behind a toggle. This follows the
owner's note that translated sentences should be kept for retrieval. The translation is withheld during encounters
and while any card in the line is due, since the line would give that card's answer. Stored receipts no longer copy
the lines. Checked by tests only ([open items](docs/rounds/060/findings.md#open-items)).

## Addendum 2026-11-06: round 059, word class on Spellbook cards and in reviews (autonomous)

The word class now looks the same on Spellbook cards and on the review prompt as on the encounter chips. On a card,
the class word is in its chip colour (nouns blue, verbs red, adjectives green); other classes stay in muted text, and
card frames stay neutral. The review prompt shows the class under the word. The app takes it from the Spellbook card,
so the server is unchanged. Meanings stay hidden wherever round 017 hides them. Showing the class on a recall prompt is
an owner question. Checked by tests only ([open items](docs/rounds/059/findings.md#open-items)).

## Addendum 2026-11-05: round 058, every vocabulary form matches its own entry (autonomous)

The matcher used to sort entries by their longest variant. An entry with one long variant could then take another
entry's phrase with a short variant: a synthetic `buono` took `buon giorno`. Today's packs passed only because of
the lengths their entries happen to have. The matcher now tries every (entry, variant) pair longest first, and a
pack-wide test requires every form of both packs to match its own entry. The matcher's output on 1,021 saved live
NPC lines is unchanged.

## Addendum 2026-11-05: round 057, chip words marked in the line (autonomous)

The words that have chips under an NPC line are now marked inside the line too, at the spans the server matched.
The server sends `spans` on narration words, so a word inside a longer match is never marked. Nouns are blue,
adjectives green, verbs red with a dashed underline, and other classes get an ink underline. Lines saved before
this round stay unmarked. A contract test runs the server's matcher through the app's `segmentLine`. Checked by
tests only ([open items](docs/rounds/057/findings.md#open-items)).

## Addendum 2026-11-05: round 056, word chips by class (autonomous)

The word chips under NPC lines now show their class, as the owner's note asks ("R/G/B for noun/verb/adjective").
Nouns get a blue border and "noun", verbs a red dashed border and "verb", adjectives a green border and "adj.".
The label and the dash mean colour is never the only cue, and VoiceOver hears the class in the chip's name. Other
classes keep today's look. Revealed chips are no longer dimmed. The class shows on the active line too; that is an
owner question, as is the palette. Checked by jest only ([open items](docs/rounds/056/findings.md#open-items)).

## Addendum 2026-11-05: round 055, hear the words of an encounter line (autonomous)

Each word chip under an NPC line now has a 🔊 that speaks the chip's word in the pack's voice, as Spellbook cards
and reviews already did. It is free: it costs no hint and reveals no meaning, and it stays enabled when the chip is
not. When no voice is installed, the chip rows have no speaker. Voices are looked up once per language, a late
callback no longer raises the ambience under the next word, and leaving the encounter stops the voice. Checked by
jest only; the sound, layout and VoiceOver need the Simulator
([open items](docs/rounds/055/findings.md#open-items)).

## Addendum 2026-11-05: round 054, typographic apostrophes (autonomous)

An iPhone types ’ with Smart Punctuation, and the server compared apostrophes exactly. A correct "È l’una" could
therefore fail as `INVALID_GRADING` on every retry whenever the grader quoted it with '. `ancora un po’` also
matched only `ancora`. Every apostrophe look-alike now folds to ' in four places: the vocabulary matcher, answer
normalisation (reviews), the grader-evidence check (which also folds NFC and whitespace) and the atmosphere filter.
Content and prompts are unchanged. There were no live runs (Codex at its limit). The owner should check the case
in the Simulator ([open items](docs/rounds/054/findings.md#open-items)).

## Addendum 2026-11-05: round 051, an early pass is not a success (autonomous)

In an encounter with ordered objectives, an answer that meets a later objective while an earlier one is still open
used to be graded as passed and shown with ✓. The narrator praised it too. Yet the objective stayed open, and the
player had to say it again. The grading prompt now says that objectives count only in order. Live, the grader then
failed the early "now" at the Fountain and said to say it again after the time. Flick did not celebrate, and an
answer holding both still closed both. A pass that does not close is now marked `held` and shown as "…" in the app.
This is a backstop that was tested offline only. verify:cli and the Spanish tour pass. Critiqued by Codex (9
findings: 7 accepted, 2 in part). Server 198/198, mobile 126/126
([open items](docs/rounds/051/findings.md#open-items)).

## Addendum 2026-11-05: round 050, telling the time at the Fountain (autonomous)

Flick now has a fourth objective between the direction and "now": the fountain's clock stopped, Flick says it is
always too early, and the player tells it the time (it *sono le …*, *è l'una*, *mezzogiorno*, *mezzanotte*; es *son
las …*, *es la una*, *mediodía*, *medianoche*). No number lesson was added, but Mortimer already teaches *tre* /
*tres*. Live, three runs per language passed 48 of 48 verdicts as planned. The grader rejected "now" without a time,
a question with a time in it and an action scheduled for midday. Flick asked the time but never said one. The
Italian tour still resolves (64 calls). Critiqued by Codex (13 findings: 8 accepted, 5 in part). Server 192/192,
mobile 124/124 ([open items](docs/rounds/050/findings.md#open-items)).

## Addendum 2026-11-05: round 049, other conversations' words in NPC lines (autonomous)

The leak scan now also reports *other-target exposure*: NPC lines holding a word that a different party
conversation teaches. These are counted apart from leaks. In round 048's runs it is common (half the Italian and a
third of the Spanish party lines), but the words are everyday ones (*grazie*, *ancora*, *vamos*, Mortimer's *amico
mio*). Hearing them first is input, not the answer, so no content rule was added. One authored case was found:
Marginalia's first passage says "una lingua sola" ("only"), and *sola* is now her deeper tier's target. No live calls.
Critiqued by Codex (9 findings: 7 accepted, 2 in part). Server 188/188
([open items](docs/rounds/049/findings.md#open-items)).

## Addendum 2026-11-05: round 048, deeper conversations for Mortimer, Flick and Marginalia (autonomous)

After three conversations, every saveable member now offers a deeper conversation, as Gerald has since round 047.
Mortimer's oath: calm him (*tranquillo* / *tranquilo*), then promise (*prometto* / *prometo*). Flick's lotus: wake
it (*svegliati* / *despierta*), then give it courage (*coraggio* / *ánimo*). Marginalia's folded page: answer "here I
am" (*eccomi* / *aquí estoy*), then tell her she is not alone (*non sei sola* / *no estás sola*). All three are
content only. Live in both languages, all three resolved with every verdict as scripted, including a wrong line that
holds the target word but not the meaning. Amendment 1: Marginalia's second line had become all English, and it now
mixes languages again. Other members' targets turn up in NPC lines (Flick says *eccomi*), recorded as an open item.
Critiqued by Codex (6 findings: 5 accepted, 1 in part). Server 184/184, mobile 124/124
([open items](docs/rounds/048/findings.md#open-items)).

## Addendum 2026-11-05: round 047, a deeper conversation after three coffee breaks (autonomous)

Party conversations can now have tiers. A conversation with `after_conversations: N` is offered once the member has
finished N conversations, and the deepest unlocked tier is what Talk starts. Gerald's confidence is the first: after
three coffee breaks, the player tells him he is a friend and makes the toast (it *amico*, *cin cin*; es *amigo*,
*salud*). The Party card says that a deeper conversation is waiting. Live, both languages resolved as scripted.
Amendment 1 moved the Dead Branch opening into the greeting: before it, Gerald greeted the player as a stranger.
Critiqued by Codex (8 findings: 6 accepted, 1 in part, 1 rejected). Server 181/181, mobile 124/124
([open items](docs/rounds/047/findings.md#open-items)).

## Addendum 2026-11-05: round 046, a share estimate for glitched lines (autonomous)

`languageShare` (play-market) now also reports `folded`, which folds glitch letters on both sides before comparing.
It abstains (`translationShort`) when the translation is under 60% of the line. Against the hand counts, its mean
error on the same lines is 0.003, against the old estimate's 0.175, and 0.021 against 0.350 on a held-out set. All
the gain is in Errata's lines. It abstains only on the two known glosses. The old estimate is unchanged. Critiqued by
Codex (9 findings: 5 accepted, 4 in part) ([open items](docs/rounds/046/findings.md#open-items)).

## Addendum 2026-11-05: round 045, objectives in any order (autonomous)

An encounter may now set `objectives_unordered: true`: every objective that passes closes, in any order. Mortimer's
tasting is the first to use it (like it / ask for more), and every other encounter is unchanged. Live in both
languages, asking for more first closed that objective, and the verdict then resolved the tasting (14 calls each).
Critiqued by Codex (9 findings: 5 accepted, 2 in part, 2 rejected). Server 176/176
([open items](docs/rounds/045/findings.md#open-items)).

## Addendum 2026-11-05: round 026 closed, the language-mix rule kept (autonomous)

The shared prompt's language-mix rule ("in a 20-word line, about K words", without "greetings" after Amendment 2)
stays. After-build tours against the baseline: the mean line gap fell from 0.12 to 0.07 (it) and from 0.15 to 0.14
(es). By hand, every greeting is within 0.07 of its target, and Portia, short since round 009, now reaches hers. Both
tours passed (6/6, gate held and opened, 60 calls each). Reading them found no new kind of open-answer line. Backlog
E1 is closed ([open items](docs/rounds/026/findings.md#open-items)).

## Addendum 2026-11-05: round 044, a leak scan over every live report (autonomous)

`server/scripts/leak-scan.js` flags NPC lines that give away an open objective's answer, including words inside
multi-word answers. It marks echoes of the player and passages quoted from an intent. Over all 611 lines in 84
earlier reports there are 6 near-leaks, all topic words ("Vuoi latte?", "¿Quieres más?"), and no prompt change was
made for them. Whole-form leaks fell after rounds 007 and 012; since round 020, only greetings and Errata's frame
words remain. Critiqued by a Claude subagent (14 findings: 12 accepted, 2 in part). Server 172/172
([open items](docs/rounds/044/findings.md#open-items)).

## Addendum 2026-11-05: round 043, the Party screen's story hint (autonomous)

Each party member's card now counts down to the member's next *Journey* fragment ("2 more finished conversations
until Gerald tells you a story."), without naming it. Once the story is found, the card points to the Spellbook. The
server derives the count with the same rule that files the fragment. Opening the Party screen refreshes the party.
Critiqued by a Claude subagent (8 findings: 7 accepted, 1 in part). Server 165/165, mobile 120/120
([open items](docs/rounds/043/findings.md#open-items)).

## Addendum 2026-11-05: round 042, a display font for titles (autonomous)

Screen and section titles now use Literata Bold (SIL Open Font License 1.1, from `@expo-google-fonts/literata`; one
256 KB face). It loads at runtime with `expo-font`, and the app never waits for it. Titles keep the system font until
it loads, or if it fails; all other text stays on the system font. The licence notice is in
`mobile/THIRD_PARTY_NOTICES.md`. Critiqued by a Claude subagent (9 findings: 8 accepted, 1 in part). Mobile 110/110
([open items](docs/rounds/042/findings.md#open-items)).

## Addendum 2026-11-05: round 041, ambient audio per location (autonomous)

Each of the six locations now has a quiet 6-second loop, synthesized by `mobile/scripts/gen-ambient.js` (no
third-party assets). The loop for the player's current location plays on every screen but the first-launch
statement. The Sounds switch turns it off along with the cues, and it ducks while the pronunciation voice speaks.
Critiqued by a Claude subagent (10 findings: 9 accepted, 1 in part; its Error was bass a phone speaker cannot play).
Mobile 105/105. Nobody has heard the loops yet ([open items](docs/rounds/041/findings.md#open-items)).

## Addendum 2026-11-05: round 040, the app and the server token (autonomous)

The app can now play against a server started with `PARALLANG_TOKEN`. Start Expo with the same value in
`EXPO_PUBLIC_PARALLANG_TOKEN` (see the README). A missing, wrong or malformed token each gets its own message, and
none shows the value. Critiqued by a Claude subagent (6 findings, all accepted). Mobile 95/95
([open items](docs/rounds/040/findings.md#open-items)).

## Addendum 2026-11-05: round 039, deleting a removed save on the server (autonomous)

Removing a save on the Saves screen now deletes it on the server first, through `DELETE /api/learner`. The delete
also takes any temporary copy a failed write left behind, and it waits for a request in flight. If the server cannot
delete it, the save stays on the device. The alert says it cannot be undone. Critiqued by a Claude subagent
(6 findings: 4 accepted, 2 in part). Server 162/162, mobile 91/91
([open items](docs/rounds/039/findings.md#open-items)).

## Addendum 2026-11-05: round 038, removing a save (autonomous)

A save other than the current one can now be removed from the device: "Remove" on the Saves screen, then the system
alert's destructive button. The removal locks the store, so a save cannot come back by a race, a stale key or a
reused "Save N" label. The server keeps the file, and the alert says only what the device does. Renaming is not
built. Critiqued by a Claude subagent (7 findings, all accepted). Mobile 90/90
([open items](docs/rounds/038/findings.md#open-items)).

## Addendum 2026-11-05: round 037, UI sounds (autonomous)

The app plays two short cues, synthesized by a committed script (no third-party assets): one when the current
objective is met or a review is correct, one when an encounter is won. A miss plays nothing. A "Sounds" switch on the
Saves screen turns them off, and the silent switch mutes them. New dependencies: `expo-audio` and its peer
`expo-asset`. Critiqued by a Claude subagent (9 findings, all accepted). Mobile 86/86, expo-doctor 20/20. Not heard
on a device ([open items](docs/rounds/037/findings.md#open-items)).

## Addendum 2026-11-05: round 036, where each fragment came from (autonomous)

Each of the Spellbook's seven Journey fragments now says "Told by Marginalia" or "Found at The Old Bookshop", on screen
and in its accessible label. The server adds the teller's name (`toldBy`) to conversation fragments. Critiqued by a
Claude subagent (3 findings accepted, 4 checks). Server 157/157, mobile 79/79. Not seen in the Simulator
([open items](docs/rounds/036/findings.md#open-items)).

## Addendum 2026-11-05: round 035, transitions (autonomous)

New dialogue lines, a new assessment, the victory banner and a new screen fade in over 200 ms. Under Reduce Motion
nothing moves, and nothing moves until the setting is known. Lines already on screen when an encounter appears
(opening, resume, restart) do not fade, and the list's auto-scroll follows the setting. Line heights are now tokens.
Critiqued by a Claude subagent (8 findings: 6 accepted, 2 in part), which found three ways the first plan would have
flashed or missed fades. Mobile 78/78. Not seen in the Simulator ([open items](docs/rounds/035/findings.md#open-items)).

## Addendum 2026-11-05: round 034, type scale and palette (autonomous)

The app has one type scale (ten sizes named after Apple's text styles, in `mobile/src/components/ui.js`) and one
palette. A test keeps literal sizes and colours out of every other file, and checks that each text colour meets
WCAG's 4.5:1 on the backgrounds it is used on. Text that was at 14 points (set by hand or left at React Native's
default) is now 15. Map nodes you cannot walk to are no longer faded to 45%, which made "you are here" hard to read;
their labels are muted instead. Critiqued by a Claude subagent (8 findings: 6 accepted, 2 in part). Mobile 74/74.
Not seen in the Simulator ([open items](docs/rounds/034/findings.md#open-items)).

## Addendum 2026-11-05: round 033, unlocks for Mortimer, Flick and Marginalia (autonomous)

Each of the other three party members now recites a fragment of *The Journey* after three resolved conversations:
Mortimer the Sun's forbidden herd, Flick the lotus ("five minutes", then five more), Marginalia the old dog who alone
knows Journathan. Content and tests only. The leak check now stems every word of every party conversation's answers
and runs over every fragment; it caught one word in round 030's Spanish text, now reworded. Critiqued by a Claude
subagent (7 findings, all accepted). Server 157/157, mobile 69/69. Not seen in the Simulator; the texts await a
native speaker ([open items](docs/rounds/033/findings.md#open-items)).

## Addendum 2026-11-05: round 032, Gerald remembers the Dead Branch (autonomous)

The first relationship unlock (prototype.md §4.2). After his third resolved coffee break, Gerald recites "The word
for it", a fragment of *The Journey* in which Journathan drinks something dark and bitter in the Dead Branch. The
word for that drink died with the branch. The fragment joins round 030's fragments in the Spellbook, and the
resolved screen notes it on that third break only. A test checks that its text holds no vocabulary form of the pack
and no stem of the coffee break's answers. The plan was critiqued by a Claude subagent (7 findings: 6 accepted,
1 in part). Server 156/156, mobile 68/68. Not seen in the Simulator; the texts await a native speaker
([open items](docs/rounds/032/findings.md#open-items)).

## Addendum 2026-11-05: round 031, save slots (autonomous)

The app keeps up to three saves on one device (backlog A11, prototype.md "save slots"). Each save is a learner on
the server, so the server did not change. A "Saves" button on the map's header opens a screen that continues another
save or starts a new one. An older install's learner becomes "Save 1". A switch reloads the save from the server,
including the encounter the server holds for it, and resets every per-save field. Every store action now drops a
reply that lands after a switch. The plan was critiqued by a Claude subagent (10 findings: 9 accepted, 1 in part).
Mobile 67/67. Deleting or renaming saves is not built. Not seen in the Simulator
([open items](docs/rounds/031/findings.md#open-items)).

## Addendum 2026-11-05: round 030, fragments of The Journey (autonomous)

The market now hides optional passages of *The Journey* in the target language (backlog A9; CHARACTERS.md: "Optional
to translate, but they give juicy lore"). There are three per pack: the first stitch after Marginalia, the Sirens
after Flick, and the shroud after Errata. Each is filed in the Spellbook when its encounter is completed. The
glossary of advanced words and the English translation sit behind a Show translation toggle. During an encounter
the server withholds both. The resolved encounter screen says which fragment from there is in the Spellbook. A test
checks that no text contains any vocabulary form of its pack, so no fragment answers an NPC. The plan was critiqued
by a Claude subagent (10 findings: 9 accepted, 1 in part), since Codex was at its usage limit. Server 154/154,
mobile 56/56. The texts await a native speaker, and nothing has been seen in the Simulator
([open items](docs/rounds/030/findings.md#open-items)).

## Addendum 2026-11-05: round 029, forced repetition before the Rift (autonomous)

Before the first fight with Errata, the Rift now runs a Spellbook drill (backlog C1, prototype.md Phase 4). Each of
the boss's six answer slots whose cards are all due needs one review, so the drill is at most six cards. Starting
the fight earlier is refused with 409 `DRILL_REQUIRED`. The map shows the count with a review button, or names the
conversation that must be finished first. `play-market.js --tour` clears the drill before the Rift and reports
`drillCards`. Server 148/148, mobile 51/51. Not yet run live or seen in the Simulator
([open items](docs/rounds/029/findings.md#open-items)).

## Addendum 2026-11-05: round 028, containment files in the Spellbook (autonomous)

The Spellbook now keeps a deadpan SCP-style containment file for each infohazard the player has dealt with
(backlog B4, LORE.md): CM-001 for Flick's jingle at the Cracked Fountain and CM-002 for Errata at the Rift. Each file
has a class, virulence, harm, incubation, vector, containment and notes. A file is added when its encounter is
completed, not on a visit, so it never explains a hazard before the player has met it. A test checks that no file
contains an answer. The build also fixed a resolving turn that returned stale progress. Server 142/142, mobile 47/47.
Not yet seen in the Simulator ([open items](docs/rounds/028/findings.md#open-items)).

## Addendum 2026-11-05: round 027, the philosophy statement on first launch (autonomous)

The app now greets a first-time player with the game's philosophy statement before the map (backlog C2). The
statement is the owner's text from `parallang.md`, word for word, followed by two authored notes: one on the
Spellbook's structured repetition, and one handing over to the archway. The text is content
(`content/narration/onboarding.yaml`) and the server serves it at `GET /api/onboarding`. The screen shows once per
device. It never blocks startup: if the fetch fails, the screen is skipped. Server 138/138, mobile 45/45. The plan
was critiqued by a Claude subagent because Codex was at its usage limit. Not yet seen in the Simulator
([open items](docs/rounds/027/findings.md#open-items)).

## Addendum 2026-11-05: round 025, the Fountain's infohazard (autonomous)

Flick's jingle at the Cracked Fountain is now a named brainrot infohazard: *Dopo, dopo, domani!* / *¡Después,
después, mañana!* ("later, later, tomorrow"). The companion gives a containment notice when the encounter starts,
and a plaque on the fountain reads PLEASE DO NOT HUM. Humming the jingle back fails the "insist on now" objective.
"Stop!" is no longer rejected as English-only, because it is also Italian and Spanish (Codex critique 1: 7
findings, 5 accepted, 2 in part, decided autonomously). Tests: server 133/133, mobile 37/37, web client 12/12 and
build. Live codex-cli: 3 of 3 runs resolved with every verdict as scripted. The refrain ended all 21 of Flick's
lines, and no line gave an answer away. The refrain takes up part of the target-language share (0.39 without it,
against 0.53 before), which is evidence for backlog E1. Backlog B3 is done. Not checked in the iOS Simulator. See
[findings](docs/rounds/025/findings.md).

## Addendum 2026-11-05: round 024, server tests clean up their temp dirs (autonomous)

The server tests no longer leave save directories in `/tmp` (34 per run before, which filled the 64 MB tmpfs over
many runs). `makeTempDir` in `server/test/helpers.js` removes them when each test process exits (Codex critique 1:
6 findings, 3 accepted, 2 in part, 1 rejected, decided autonomously). Tests: server 131/131, mobile 37/37, web
client 12/12 and build. Test code only; no gameplay change. See [findings](docs/rounds/024/findings.md).

## Addendum 2026-11-05: round 023, every party member can talk (autonomous)

Mortimer (a tasting: say you like it, ask for more), Flick (a slow walk: let's go, together) and Marginalia (a
fragment of *The Journey*: praise the story, ask her to read it again) have party conversations in Italian and
Spanish, so every saveable character has one. Spanish asks for *un poco más* and *juntos*, because bare *más* and
*juntas* match English words (Codex critique 1: 11 findings, 7 accepted, 3 in part, 1 rejected, decided autonomously).
A new test checks party vocabulary against an English blocklist and every other form in the pack. Tests: server
130/130, mobile 37/37, web client 12/12 and build. Live codex-cli: 6 of 6 runs resolved with every verdict as scripted,
and no authored answer given away; Flick's lines are under the requested share (0.24–0.28 against 0.38). Not checked
in the iOS Simulator; the content needs a native speaker's review. See [findings](docs/rounds/023/findings.md).

## Addendum 2026-11-05: round 022, talking to party members (autonomous)

A party member can be talked to again from the Party screen, wherever the player is: a party conversation is an
encounter file with `party_of` (no map location), graded like any other, set at the player's location, outside the
map, the Rift gate and the Rift's review; each resolution adds one to the member's conversation count, and a resolved
conversation can be played again. The first is Gerald's coffee break (praise his coffee with the right agreement,
thank him), in Italian and Spanish; Spanish uses *bueno* / *delicioso* because *rico* matches "Puerto Rico". Codex
critique 1 (10 findings: 5 accepted, 5 in part) decided autonomously. Tests: server 127/127, mobile 37/37, web client
12/12 and build. Live codex-cli: 5 of 5 runs with the planned script resolved with every verdict as scripted
("Il caffè è buona." refused for agreement), no answer given away, share 0.37 against 0.32 requested. Not checked in
the iOS Simulator. See [findings](docs/rounds/022/findings.md).

## Addendum 2026-11-05: round 021, the party (autonomous)

A defeated NPC who is `saveable` (Gerald, Mortimer, Flick, Marginalia) can be saved to the player's party: the app
offers **Save** or **Leave** under the resolved encounter, Leave is not final (the map's location card keeps the
invitation), and the Party screen lists the members. The party is in the learner save (schema 3; v1 and v2 saves
migrate) and served by `GET /api/party` and `POST /api/party/recruit`. Also fixed: the HTTP start route dropped
`encounterId`, so the app started Gerald at every location (since round 009 this hid every other encounter in the
app; in-process runs never used the route). Codex critique 1 (8 findings: 5 accepted, 3 in part) decided
autonomously. Tests: server 122/122, mobile 33/33, web client 12/12 and build; live codex-cli: Gerald resolved and
recruited, and over real HTTP Portia starts at the entrance. Revisit conversations with party members are backlog
A8b. Not checked in the iOS Simulator. See [findings](docs/rounds/021/findings.md).

## Addendum 2026-11-05: round 020, a quirk for Portia's share, reverted (autonomous)

A character-sheet quirk putting Portia's formalities in the target language did not raise her share (Italian lines
0.17 against 0.16, greeting 0.13 against 0.12; 5 live runs, all resolved and graded as scripted, no leaks), so it was
reverted as decided before the run; content and code are as before the round. Re-reading round 019's runs shows its
real gain: Portia stopped modelling open answers ("Buongiorno!", "Come ti chiami?") in 5 of 12 lines → 0. Codex
critique 1 (9 findings: 4 accepted, 5 in part) decided autonomously. Backlog E1 is now a template question. See
[findings](docs/rounds/020/findings.md).

## Addendum 2026-11-05: round 019, Portia's own words (autonomous)

Encounters may list `ambient_vocabulary_ids`, authored words the NPC may use in any line that answer no objective;
the narration prompt lists them (with usage notes) only for such encounters, so Gerald's pinned prompts are
unchanged. Portia's tutorial has *benvenuto, piacere, mercato* / *bienvenido, mucho gusto, mercado*, the words she
was already using unauthored, and her sign quirk no longer names the Italian *MERCATO*. Codex critique 1 (12 findings:
7 accepted, 3 in part, 2 rejected) decided autonomously. Tests: server 114/114, mobile 25/25, web client 12/12 and
build. Live codex-cli, 9 runs: all resolved and graded as scripted; the words are chipped in every Italian line
(backlog E2 done), but her share of target language did not rise (lines 0.17 → 0.16), so backlog E1 stays open with
a content hypothesis. Not checked in the iOS Simulator. See [findings](docs/rounds/019/findings.md).

## Addendum 2026-11-05: round 018, claude-cli on a subscription OAuth token (autonomous)

Following the supervisor note, the claude-cli provider also accepts a Claude subscription OAuth token from
`CLAUDE_CODE_OAUTH_TOKEN`: the token goes to Claude CLI children only, the preflight accepts a logged-out or OAuth
status when the token is present, and API keys, auth tokens, base URLs and Bedrock/Vertex switches are refused on
every route. Codex critique 1 (7 findings, all accepted) decided autonomously. Tests: server 108/108, mobile 25/25,
web client 12/12 and build. Not live: this iteration's shell has no token, so the live preflight still refuses.
See [findings](docs/rounds/018/findings.md).

## Addendum 2026-11-05: round 017, the Spellbook stops giving answers away (autonomous)

The app's Spellbook no longer shows the answers the game is asking for (round 001's audit): while an encounter is
under way no card shows a meaning, note or example translation and reviews are refused (409 `IN_ENCOUNTER`, also for
a challenge issued earlier); between encounters a due card hides its meaning until reviewed, and the other cards
show their authored notes (round 003's deferred item). Codex critique 1 (6 findings: 4 accepted, 2 in part) widened
the plan from the current line's words to the whole Spellbook, decided autonomously. Tests: server 103/103, mobile
25/25, web client 12/12 and build, iOS export ok; no live runs (no prompt or content change). The frozen web client
still shows meanings. Not checked in the iOS Simulator. See [findings](docs/rounds/017/findings.md).

## Addendum 2026-11-05: round 015, the Rift boss (autonomous)

The Rift has its boss: Errata, a Rift-born infohazard made of mistranslations (LORE.md), speaks glitched English and
clean Italian or Spanish at a fixed 0.50 ratio and reviews all five earlier vocabulary files in three objectives (a
coffee and a meat, stop now, "my name is Nobody"); her encounter refuses to start while the Rift is sealed. Codex
critique 1 (7 findings: 5 accepted, 2 rejected) decided autonomously. Tests: server 101/101, mobile 22/22, web client
12/12 and build. Live codex-cli, across two iterations because of Codex's usage limit: every run that reached the
provider resolved with every scripted line graded as intended (Italian 3 runs, Spanish 1), 0 feedback leaks; the
Italian tour played all six encounters in one save (27/27 lines, 60 calls). The share measure counts glitched
English as target language (0.73–0.86 against 0.07–0.17 canonical). Not checked in the iOS Simulator. See
[findings](docs/rounds/015/findings.md).

## Addendum 2026-11-05: round 016, Expo dependency update (autonomous)

`npx expo-doctor` passes 20/20 again: `npx expo install --fix` moved `expo` to ~58.0.23, `jest-expo` to ~58.0.14 and
`react-native-safe-area-context` to ~5.11.1 (upstream releases; no source change). No critique (version bumps only;
Codex at its usage limit), decided autonomously. Tests: mobile 22/22, iOS export ok, server 101/101, web client 12/12
and build. Not checked in the iOS Simulator. Round 015 (the Rift boss) was still open, waiting for its live runs; it closed
after. See [findings](docs/rounds/016/findings.md).

## Addendum 2026-11-05: round 014, the Rift gate (autonomous)

The Rift is sealed until the other five encounters are complete: a location may list `requires_completed`
encounter ids, the map snapshot carries `gate: { sealed, required, completed }`, a move in is refused with 409
`SEALED`, and the app shows a disabled sealed node ("Sealed 4/5"). `play-market.js --tour` plays the whole market in
one save. Codex critique 1 (5 findings: 4 accepted, 1 rejected) decided autonomously. Tests: server 96/96, mobile
22/22, web client 12/12 and build. Live codex-cli Italian tour: 5/5 encounters resolved, 20/20 verdicts as intended,
Rift refused at 4 of 5 and open after, 45 calls in 6 min 50 s; Portia's tutorial carries about a third of its
requested target language, the other encounters meet theirs. The Rift boss (A7b) is next. Not checked in the iOS
Simulator. See [findings](docs/rounds/014/findings.md).

## Addendum 2026-11-05: round 013, The Old Bookshop and The Journey (autonomous)

The Old Bookshop has its encounter: Marginalia the Bookworm reads two passages of *The Journey*, the legend of
Journathan from the owner's notes, and asks where he is going and what name he gave the Cyclops (Nessuno / Nadie,
the first translation trick). The passages are authored in the objectives (content only), with a reading-context
exception so reported speech passes. Codex critique 1 (5 findings: 4 accepted, 1 rejected) decided autonomously.
Tests: server 90/90, mobile 20/20, web client 12/12 and build. Live codex-cli: her greeting did not read the first
passage (3/3), fixed by an Amendment (3/3 after); 6/6 runs resolved, 30/30 verdicts as intended, 0 feedback leaks.
Not checked in the iOS Simulator. See [findings](docs/rounds/013/findings.md).

## Addendum 2026-11-05: round 012, no menus of the answers (autonomous)

A narration style rule now forbids NPCs offering an open objective's target words as options ("Vuoi salame,
salsiccia o pollo?"), which turned recall into recognition. Gerald's pinned prompts were regenerated on purpose
(`gerald-prompts-r012.json`). Codex critique 1 (one Cut, rejected) decided autonomously. Tests: server 88/88, mobile
20/20, web client 12/12 and build. Live codex-cli: 6/6 runs resolved with unchanged verdicts; menus 0/4 runs after
against 4/4 before; no dictation. Portia may still model "Come ti chiami?" (pending owner review). The freeze commit
alone fails the golden test (a staged fixture removal; fixed in the next commit). See
[findings](docs/rounds/012/findings.md).

## Addendum 2026-11-05: round 011, The Cracked Fountain (autonomous)

The Cracked Fountain has its encounter: Flick the Letharger, a corner-of-the-eye creature from the owner's notes who
farms brainrot and wants everything done later. The player tells it to stop, tells it which way to go and insists on
now, in Italian or Spanish (content only). `play-market.js` now walks the shortest route and takes `--lines`. Codex
critique 1 (4 findings: Spanish `detente` and `recto` dropped as English words; two Cuts rejected) was decided
autonomously. Tests: server 88/88, mobile 20/20, web client 12/12 and build. Live codex-cli: 4/4 runs resolved, 24/24
scripted verdicts as intended (a surface variant included), 0/60 feedback leaks; Flick listed both directions once
(1/4), as Mortimer lists meats (backlog E3). Not checked in the iOS Simulator. See
[findings](docs/rounds/011/findings.md).

## Addendum 2026-11-05: round 010, The Butcher's Stall (autonomous)

Mortimer the Charcutier calls every cut ham; the player names a real meat (asking for ham fails) and says how much,
with a unit (a bare unit fails); Italian and Spanish, content only. The first live Italian runs found an old grading
bug: the rubric never showed authored surface forms, so plurals such as "etti" passed without evidence and the server
rejected the verdict. The rubric now lists them (Amendment). Codex critique 1: 7 findings, accepted in full or in
part, autonomously. Tests: server 85/85, mobile 20/20, web client 12/12 and build. Live codex-cli after the fix:
butcher 3/3 resolved with every scripted line graded as intended, Gerald's `verify:cli` 9/9. Mortimer offers the
passing meats as a menu after a wrong request (3/3). See [findings](docs/rounds/010/findings.md).

## Addendum 2026-11-05: round 009, the Market Entrance tutorial (autonomous)

Where every player starts, Portia the Archway now asks for a greeting, the player's name and her own name back
(greetings, pronouns; Italian and Spanish), and a static "Your companion" card explains word and sentence help, the
hint allowance and the Spellbook. Narration word chips are now matched against the played encounter's vocabulary
only. Codex critique 1: 9 findings, all accepted in full or in part, autonomously. Tests: server 82/82, mobile 20/20,
web client 12/12 and build. Live codex-cli: tutorial 4/4 resolved (3 Italian, 1 Spanish), every objective passed
first time, Gerald unchanged, no answers given away; Portia's lines carry less target language than requested. Not
checked in the iOS Simulator. See [findings](docs/rounds/009/findings.md).

## Addendum 2026-11-05: round 008, grader feedback (autonomous)

One rule in the grading prompt: feedback is shown to the learner, so it must never contain the target-language
answer to an objective not yet passed. Codex critique 1: 7 of 9 findings accepted autonomously. Live codex-cli in
Italian: `verify:cli` 9/9, three playthroughs with unchanged verdicts, and 0 of 29 feedback strings leaked an answer
(3/7 and 3/6 before). See [findings](docs/rounds/008/findings.md).

## Addendum 2026-11-05: round 007, tone layer and no dictated answers (autonomous)

The style guide now reaches the narration prompt, updated to the owner's Pratchett × meme-culture notes (English
only; target-language dialogue stays beginner-level), with a rule against telling the player what to say. Codex
critique 1: 9 of 10 findings accepted autonomously. Live codex-cli in Italian, 3 runs before and after: Gerald
dictated the answer in 3/3 → 0/3 runs, and the player's "Senza latte" went from quality 2 to 5. The grader's
feedback still gives the answer away (2/3): next round. See [findings](docs/rounds/007/findings.md).

## Addendum 2026-11-05: round 006, the multi-encounter engine (autonomous)

Encounters are now content: every encounter and vocabulary file in a language pack loads, each encounter sits at
one map location, and the app starts the encounter of the place you stand in (the server checks, 409 `NOT_HERE`).
Names, the location and the victory message come from content; requests without an encounter id (the frozen web
client) get the pack's `default_encounter`. Codex critique 1 (10 findings) accepted autonomously. Tests: server
77/77, mobile 19/19, web client 12/12 and build. Live codex-cli: Gerald resolved as before, prompts byte-identical.
Gerald dictated the answer again. See [findings](docs/rounds/006/findings.md).

## Addendum 2026-11-05: round 005, the Crumbling Market map (autonomous)

First round of the 72-hour autonomous run (branch `autonomous`, no owner present; backlog and decisions in
[`docs/autonomy/`](docs/autonomy/STATE.md)). The app now opens on a map of the six Crumbling Market locations, with
fog of war; position, visited places and completed encounters are saved (save schema 2, version 1 saves migrate),
and Gerald is entered from The Coffee Cart. Optional `PARALLANG_TOKEN` guards the API. Codex critique 2 (9
findings; critique 1 could not run in the container) was decided autonomously, pending owner review. Tests: server
73/73, mobile 18/18, web client 12/12 and build. Live codex-cli in Italian: map playthrough resolved, `verify:cli`
9/9. Not checked in the iOS Simulator. Found: Gerald dictates the answer, which the grader scores quality 2. See
[findings](docs/rounds/005/findings.md).

## Addendum 2026-10-31: round 004, iPhone app first

Round 004 moved development to an Expo / React Native iPhone app in `mobile/`, built alongside round 003 in a
separate worktree and rebased onto it. Codex critique 1 (10 findings) was accepted in full. Mobile tests pass
(15/15), as does `expo-doctor` (20/20); the frozen web client still passes 12/12 and builds. Every live step ran in
an iPhone 17 Simulator with the Codex CLI provider: a word and a sentence revealed, a due review answered, the order
resolved, the server-down message shown with the reply kept. Pronunciation was confirmed only as far as iOS speech
synthesis starting. The live run found two problems, both fixed: Expo now serves on localhost, and
`server/nodemon.json` stops learner saves from restarting `npm run dev:server` (an owner-approved Amendment). See
[findings](docs/rounds/004/findings.md).

## Addendum 2026-10-31: lore notes, Journathan and infohazards

Owner-requested additions to the design notes, made in `parallang_obsidian/` and synced into the vault at
`~/Documents/Parallang`. New character Journathan, a hero of old modelled on Odysseus, whose legend is *The Journey*
(`CHARACTERS.md`). The Pratchett style section now adds a contemporary meme-culture layer (`GAME MECHANICS.md`). A new
Infohazards lore subsection draws on Lovecraft and Pratchett (classic) and SCP (modern): dangerous memes native to the
foreign realm that breach through the strings (`LORE.md`). The notes are cross-linked with Obsidian wikilinks. The
game's tone files (`content/narration/style_guide.yaml`, `content/characters/enemies/imp_coffee.yaml`) still describe
the Pratchett-only tone.

## Addendum 2026-10-31: round 003, Italian by default

Round 003 was the first round recorded with the round log. It made the target language configurable, with Italian
as the default and Spanish kept. Codex critique 1 (14 findings) was accepted in full. Tests pass: server 65/65 and
client 12/12. A live Codex run in Italian passed 9/9 cases and resolved the encounter. Open items: the owner's review
of the Italian content, and a manual browser pass. See [findings](docs/rounds/003/findings.md).

## How the project is logged

| Record | Where | Form | Rule |
|---|---|---|---|
| **Status** | This file | Current state, dated addenda (newest first) and the round index | One addendum per piece of work |
| **Design decisions** | `docs/rounds/NNN/architecture.md` | Goal, owner decisions, Second opinion, design, tests (pre-run); dated Amendments, Status and Outcome | Rounds 001–002 ran through the round pipeline (`packet.md`, `implement.md`, `audit-1`, `fix-1`, `verify-1`, `round.json`). From round 003, conversational rounds are recorded with the `round-log` skill |
| **Findings** | From round 003: `docs/rounds/NNN/findings.md` | Question, Finding, Method, Results, Decision, Evidence, Claim boundary, Open items | One per round |
| **Round trail** (from round 003) | `docs/rounds/NNN/trail/`: `journal.md`, `interview.md`, `plan-vK.md`, `critique-K.md`, `review-K.md` | Append-only journal (one row per event, occurred and recorded times); exact drafts as sent; raw critiques verbatim | Written by the `round-log` skill as each event happens. Not read for implementing; each item is summarised and linked from `architecture.md` or `findings.md`. Checked with `python3 tools/round_log_check.py NNN` |
| **Proposals** (work without a round) | `docs/proposals/<YYYY-MM-DD>-<topic>.md`, trail in `<proposal>-trail/` next to it | Goal, problem, change, Second opinion table | Written before the work |
| **Implementation** | The code, tests and README | A `built` journal row names the commit subject; its Record is the main paths changed | Verification commands go in the round's Tests section and the README |

The project has no environment registry or paper ledgers; the round-log steps for those do not apply.

## Round index

Newest first.

| Round | Date | Topic | Design record | Findings | Commits |
|---|---|---|---|---|---|
| 259 | 12-02 | The road's looks and the gate from the map: tracks to the neighbours at once, ten road surfaces by neighbourhood; Celery Man from the 20th conversation; no cairns; drag to look; Bambieshart's figure and his death at Micromort; the place's map in a legacy dungeon on the road; the camera keeps to the ways; one gate site, entered from the map; Ta Prohm in the land once its gate is passed (`road.ruins`, `ruinSite.js`) | [259](docs/rounds/259/architecture.md) | [findings](docs/rounds/259/findings.md) | round 259 build, merged to `main` |
| 258 | 12-01 | The run's first line said plainly: the road's first greeting (step 0) without the wit or the character's quirks (`encounter/first_greeting.txt`); the character is itself again from its first reply | [258](docs/rounds/258/architecture.md) | [findings](docs/rounds/258/findings.md) | round 258 build, merged to `main` |
| 257 | 12-01 | The public demo: Play the Demo beside the friend code (and the owner's contact line); three conversations with the model a game, then Word Pop encounters from the unit's words (five pops, the story going on); the same Word Pop for everyone on the web while the model's credit is spent; the friend code audited; players counted by a keyed hash of their address (`/api/stats`) | [257](docs/rounds/257/architecture.md) | [findings](docs/rounds/257/findings.md) | round 257 build, merged to `main` |
| 256 | 12-01 | The finale after the B2 test: the last stitching (B1.2 to B2), Return, the rise and the flight back over the journey through its centroids, a minute down through the dark, the broken road and the final, Taoist conversation, the end card; the void spreads from each stitching by hops and by its deepest neighbour; deployed with round 255 | [256](docs/rounds/256/architecture.md) | [findings](docs/rounds/256/findings.md) | round 256 build, merged to `main` |
| 255 | 12-01 | The descent into the Hollow (pre-run record): a follower after every stitching with certainty; after A2 to B1 the follower leads the player down its hole into a cracked world tree, a second conversation continuing the first, the rise back; the Hollow built from the graph in the crack's view on the road's renderer, loaded and built only during the descent; developer settings for the graph's spacing and the Hollow's spread | [255](docs/rounds/255/architecture.md) | to come | pre-run record |
| 254 | 12-01 | The narration halved: one or two short sentences (20.8 words a reply over 40 live replies, from 41.3), footnotes under 15 words, the written passages 31 to 17 words; the goodbye sees the player off; earlier narratives shown to the narrator against repetition; dialogue unchanged | [254](docs/rounds/254/architecture.md) | [findings](docs/rounds/254/findings.md) | round 254 build, merged to `main` |
| 253 | 12-01 | Special characters as a framework (parts by chance, ground, walks after or at once on the rails); Celery Man, twice; the Micromort wine festival after Eduardo, the camera walking up; road-only encounters (The Last Wall off the market's map) | [253](docs/rounds/253/architecture.md) | [findings](docs/rounds/253/findings.md) | round 253 build, merged into `main` locally |
| 252 | 12-01 | "Choose next destination from map": the second button after a conversation, worded as the owner asked (round 249 had removed the rails switch); stale off-rails comments and a vacuous test assertion removed | [252](docs/rounds/252/architecture.md) | [findings](docs/rounds/252/findings.md) | round 252 build, merged to `main` (not pushed) |
| 251 | 12-01 | Angkor Wat's gate, the gate that ends a level: five conversations over the level's units, on a route from outside the moat to the top of the Bakan (open gallery passages, stairs climbed, a site's camera stand); a jump to a level gate's first conversation | [243](docs/rounds/251/architecture.md) | [findings](docs/rounds/251/findings.md) | round 251 build, merged to `main` |
| 250 | 12-01 | Chasm plateaus in any biome: land raised to one level in tiers, a cliff at its edge, long canyons cut to a river with layered rock walls; the Red Rock Desert (`mesa`), a desert plateau brown and red, never snow | [250](docs/rounds/250/architecture.md) | [findings](docs/rounds/250/findings.md) | round 250 build, merged to `main` |
| 249 | 12-01 | Two easter eggs on the road, once per save slot: Micromort Mountain on the first mountain site ahead (Eduardo), Bambieshart at a chance in five a walk and again, dying in The Kiln, ten walks after (The Last Wall, six packs); found on the map only; the On rails switch removed (Continue, See map) | [249](docs/rounds/249/architecture.md) | [findings](docs/rounds/249/findings.md) | round 249 build, merged to `main` |
| 248 | 12-01 | Smoother flocks: continuous avoidance 5 m clear of trees and mushrooms, eased steering (jerk among trees 193 to 9 m/s³); two hunters 3× the size and 1.3× as fast chase the flocks, which flee and scatter round them; not merged | [248](docs/rounds/248/architecture.md) | [findings](docs/rounds/248/findings.md) | round 248 build, merged to `main` |
| 247 | 12-01 | The road's default view at a site framed by what it must hold (the figure, its ground, the sky), a gentle sway; a walk's camera at eye height over the ground (it flew up to 92 m over sunk land); no walk into sunk country (the frontier reaches through sunk sites, routes go round them) | [247](docs/rounds/247/architecture.md) | [findings](docs/rounds/247/findings.md) | round 247 build, merged to `main` |
| 246 | 11-30 | Six more biomes (redwoods, emberwood, blossom, savanna, desert, the high peaks) chosen by two noises; villages and towns founded on flat enough ground, levelling their plot, their street grid hooked into the graph (sites at crossings, `street` ways); thatch and a shrine, stone, tiles and a temple of Angkor's towers; on the map; characters told where they are; deployed | [246](docs/rounds/246/architecture.md) | [findings](docs/rounds/246/findings.md) | round 246 build, merged to `main` |
| 245 | 11-30 | The follower of the boids (Cuthbert Plover): the follower's figure in a safari's khaki and pith helmet, by chance 0.1 a hop on an ordinary site with a bird for a sign, boidwatching talk, again exactly 10 hops later, sad, wondering whether to follow the boids into the void; round 244's flocks kept in view; merged to `main` | [245](docs/rounds/245/architecture.md) | [findings](docs/rounds/245/findings.md) | round 245 build, merged to `main` |
| 244 | 11-30 | Boid flocks over the road: 3 flocks, sizes from N(20, 10), one pastel colour and one solid per flock, slow, swooping low, round the trees and mushrooms; merged to `main` | [244](docs/rounds/244/architecture.md) | [findings](docs/rounds/244/findings.md) | round 244 build, merged to `main` |
| 243 | 11-30 | A pull at every change of stage, adding up without limit; the abyss (from 50 m under the sea the sea is gone and the ground dry, the sea bending down to the pit's edge, translucent black fog at the very bottom, lower with every pull) on the map and in the level; a black hole under a character who goes down; after every pull a follower of the void rises out of a hole and talks about the lore, each revealing a bit more (five authored meetings; a black mannequin with the mushroom's cap); the map a dark that deepens to black, the web dragged down into it; merged | [243](docs/rounds/243/architecture.md) | [findings](docs/rounds/243/findings.md) | round 243 build, merged to `main` |
| 242 | 11-30 | The gates always strict: 3 hearts, a mistake costs one and is said again, small slips (accents, typos) cost none, passed only with every objective met, going on with no hearts, a bonus for hearts kept; live grading check of 78 answers; deployed | [242](docs/rounds/242/architecture.md) | [findings](docs/rounds/242/findings.md) | round 242 build, merged to `main` |
| 241 | 11-29 | The narration heard twice: a clip's length bounded by its text (output cap, one retake, a second long clip left to the device's voice); Word Hockey's card says it is played while the reply loads; deployed | [241](docs/rounds/241/architecture.md) | [findings](docs/rounds/241/findings.md) | round 241 build, merged to `main` |
| 240 | 11-29 | German, the sixth language: a pack mirroring the Italian, adapted; ß folds to ss; the road acts as Bavaria; the hosted server plays six languages; deployed | [240](docs/rounds/240/architecture.md) | [findings](docs/rounds/240/findings.md) | round 240 build, merged to `main` |
| 239 | 11-29 | The fairy rings: after each pull great mushrooms (5× the tallest tree) rise out of the ground on the first unmoved sites once the land has sunk; they stay on the map and in the level; deployed | [239](docs/rounds/239/architecture.md) | [findings](docs/rounds/239/findings.md) | round 239 build, merged to `main` |
| 238 | 11-29 | Word Pop's first game opens on a card, "Word Hockey", in the owner's words, entered in the guidebook (`pop_wait`); deployed | [238](docs/rounds/238/architecture.md) | [findings](docs/rounds/238/findings.md) | round 238 build, merged to `main` |
| 237 | 11-29 | Word Pop: curveballs from circling a held box, a drifting block in the middle, greatest widths so nothing is jammed, wrapped text, the double bank rewarded, combinations (DOUBLE BANK CURVEBALL!); deployed | [237](docs/rounds/237/architecture.md) | [findings](docs/rounds/237/findings.md) | round 237 build, merged to `main` |
| 236 | 11-29 | Conversations that make sense: asks that stand alone out of their lesson, a `setup` the character puts on the table first, no question about nothing, a light reply raises an open objective in time, the weather of the start kept; playtested by subagents (52 conversations); deployed | [236](docs/rounds/236/architecture.md) | [findings](docs/rounds/236/findings.md) | round 236 build, merged to `main` |
| 235 | 11-29 | A reply is read aloud only once the text is scrolled to its bottom (the correction box at the top stays quiet); an opening line at once; deployed | [235](docs/rounds/235/architecture.md) | [findings](docs/rounds/235/findings.md) | round 235 build, merged to `main` |
| 234 | 11-29 | Word Pop draws from the whole Spellbook, no card held back, ordered by round 232's stack; the walk's travel caption is back when nothing is played over it; deployed | [234](docs/rounds/234/architecture.md) | [findings](docs/rounds/234/findings.md) | round 234 build, merged to `main` |
| 233 | 11-29 | The hub's start-ahead tried again once a load that held it back has passed (a reopened game), one try per site; not reproduced; deployed | [233](docs/rounds/233/architecture.md) | [findings](docs/rounds/233/findings.md) | round 233 build, merged to `main` |
| 232 | 11-29 | Word Pop's words as a stack: popped to the bottom, the least recent next, kept per save slot; the whole Spellbook; the flaky hub test fixed (round 231 deployed with it) | [232](docs/rounds/232/architecture.md) | [findings](docs/rounds/232/findings.md) | round 232 build, merged to `main` |
| 231 | 11-29 | Round 230's tuning window removed, its throw kept; only a single rebound is a bank shot; nothing over the walk unless Meditation or Space Invaders is chosen; deployed | [231](docs/rounds/231/architecture.md) | [findings](docs/rounds/231/findings.md) | round 231 build, merged to `main` |
| 230 | 11-29 | Word Pop's throw halved; developer mode's Word Pop tuning window (seven sliders, a practice game, a line to report); deployed | [230](docs/rounds/230/architecture.md) | [findings](docs/rounds/230/findings.md) | round 230 build, merged to `main` |
| 229 | 11-29 | The road's hub starts its conversation as soon as it is up; Talk opens it at once; deployed | [229](docs/rounds/229/architecture.md) | [findings](docs/rounds/229/findings.md) | round 229 build, merged to `main` |
| 228 | 11-29 | Word Pop, the default "While you wait": a Spellbook word drifting as in pong, translations flicked at it air-hockey style, a bank shot off a wall; ends at a pop; the walk keeps the meditation; `GET /api/spellbook/pairs`, newest first; the panel's own see-through; deployed | [228](docs/rounds/228/architecture.md) | [findings](docs/rounds/228/findings.md) | round 228 build and amendment, merged to `main` |
| 222 | 11-28 | No character speaks faster than normal (the road's voices 0.8 to 1; a cap of 1 in the client); deployed | [222](docs/rounds/222/architecture.md) | [findings](docs/rounds/222/findings.md) | round 222 build, merged to `main` |
| 221 | 11-28 | Narration only on a conversation's first and last lines; the follow brings the correction box to the top; deployed | [221](docs/rounds/221/architecture.md) | [findings](docs/rounds/221/findings.md) | round 221 build, merged to `main` |
| 220 | 11-28 | The breathing's dial starts 70 degrees before the breath in (was 45); deployed | [220](docs/rounds/220/architecture.md) | [findings](docs/rounds/220/findings.md) | round 220 build, merged to `main` |
| 219 | 11-28 | A softer road (a soft grade in the post pass, a warm day palette, sage greens); the sun lingers at the horizon, so sunrises and sunsets last twice as long; deployed | [219](docs/rounds/219/architecture.md) | [findings](docs/rounds/219/findings.md) | round 219 build, merged to `main` |
| 215 | 11-28 | The road's frontier is read from the finished conversations, not from the walk; a pull takes those sites only; pulled ground under the sea's level floods (the sea stays level); the check library switches round 214's breathing off; deployed | [215](docs/rounds/215/architecture.md) | [findings](docs/rounds/215/findings.md) | round 215 build, merged to `main` |
| 217 | 11-28 | The walk between conversations carries no text, and the breathing is played over it; deployed | [217](docs/rounds/217/architecture.md) | [findings](docs/rounds/217/findings.md) | round 217 build, merged to `main` |
| 213 | 11-28 | The pulls (issue #23): at a change of level the land sinks 26 m at the sites of the walk, by a displacement field solved from them; the world event on the map (the web generated in grey, the journey in black, the land sinking); the map and the level on the pulled land; a developer's jump to any unit in Settings; deployed | [213](docs/rounds/213/architecture.md) | [findings](docs/rounds/213/findings.md) | round 213 build, merged to `main` |
| 020 | 11-05 | Portia's formalities in the target language: a character-sheet quirk (backlog E1, second try) (autonomous) | [020](docs/rounds/020/architecture.md) | [findings](docs/rounds/020/findings.md) | `4492e02` (pre-run record) to round 020 close (quirk reverted) |
| 021 | 11-05 | Party recruitment: SAVE / LEAVE after a saveable NPC, party in the save, Party screen (backlog A8a); start route keeps `encounterId` (autonomous) | [021](docs/rounds/021/architecture.md) | [findings](docs/rounds/021/findings.md) | `9e51acd` (pre-run record) to round 021 close |
| 022 | 11-05 | Conversations with party members: Gerald's coffee break, anywhere once he has joined (backlog A8b) (autonomous) | [022](docs/rounds/022/architecture.md) | [findings](docs/rounds/022/findings.md) | `53b5cca` (pre-run record) to round 022 close |
| 023 | 11-05 | Party conversations for Mortimer, Flick and Marginalia (backlog A8c) (autonomous) | [023](docs/rounds/023/architecture.md) | [findings](docs/rounds/023/findings.md) | `677b75a` (pre-run record) to round 023 close |
| 024 | 11-05 | Server tests remove their temp dirs (backlog F1) (autonomous) | [024](docs/rounds/024/architecture.md) | [findings](docs/rounds/024/findings.md) | `f2220e8` (pre-run record) to round 024 close |
| 025 | 11-05 | The Cracked Fountain's infohazard: Flick's jingle, a containment notice (backlog B3, Fountain part) (autonomous) | [025](docs/rounds/025/architecture.md) | [findings](docs/rounds/025/findings.md) | `07ef542` (pre-run record) to round 025 close |
| 026 | 11-05 | A concrete language-mix rule in the shared prompt (backlog E1, template round) (autonomous) | [026](docs/rounds/026/architecture.md) | [findings](docs/rounds/026/findings.md) | pre-run record |
| 027 | 11-05 | The philosophy statement on first launch: content, `GET /api/onboarding`, app screen shown once (backlog C2) (autonomous) | [027](docs/rounds/027/architecture.md) | [findings](docs/rounds/027/findings.md) | `88b223b` (pre-run record) to round 027 close |
| 028 | 11-05 | Containment files in the Spellbook: the Fountain jingle and Errata, filed on completion (backlog B4) (autonomous) | [028](docs/rounds/028/architecture.md) | [findings](docs/rounds/028/findings.md) | `09248d5` (pre-run record) to round 028 close |
| 032 | 11-05 | Gerald's Dead Branch fragment after three coffee breaks: the first relationship unlock (backlog A12) (autonomous) | [032](docs/rounds/032/architecture.md) | [findings](docs/rounds/032/findings.md) | `f1589f1` (pre-run record) to round 032 close |
| 033 | 11-05 | Journey fragments for Mortimer, Flick and Marginalia after three party conversations; wider stem check (backlog A12) (autonomous) | [033](docs/rounds/033/architecture.md) | [findings](docs/rounds/033/findings.md) | pre-run record to round 033 close |
| 034 | 11-05 | App type scale and palette tokens; every text style sized, map labels undimmed, contrast tests (backlog C3a) (autonomous) | [034](docs/rounds/034/architecture.md) | [findings](docs/rounds/034/findings.md) | pre-run record to round 034 close |
| 035 | 11-05 | Fade-in transitions that respect Reduce Motion; line-height tokens (backlog C3b) (autonomous) | [035](docs/rounds/035/architecture.md) | [findings](docs/rounds/035/findings.md) | pre-run record to round 035 close |
| 036 | 11-05 | Journey fragments name who told them or where they were found, in the Spellbook (autonomous) | [036](docs/rounds/036/architecture.md) | [findings](docs/rounds/036/findings.md) | pre-run record to round 036 close |
| 037 | 11-05 | Two synthesized UI cues on progress only, and a sound switch (backlog C4a) (autonomous) | [037](docs/rounds/037/architecture.md) | [findings](docs/rounds/037/findings.md) | pre-run record to round 037 close |
| 038 | 11-05 | Remove a non-current save from the device after a system alert; no label reuse (backlog A11b) (autonomous) | [038](docs/rounds/038/architecture.md) | [findings](docs/rounds/038/findings.md) | pre-run record to round 038 close |
| 039 | 11-05 | Removing a save deletes it on the server too (`DELETE /api/learner`) (autonomous) | [039](docs/rounds/039/architecture.md) | [findings](docs/rounds/039/findings.md) | pre-run record to round 039 close |
| 064 | 11-06 | Speech stops in the background; the ambience is undocked on return when nothing speaks (backlog C10d) (autonomous) | [064](docs/rounds/064/architecture.md) | [findings](docs/rounds/064/findings.md) | pre-run record to round 064 close |
| 065 | 11-06 | A loading line and a failure state between reviews; a late review reply no longer pulls the player back (round 063 critique) (autonomous) | [065](docs/rounds/065/architecture.md) | [findings](docs/rounds/065/findings.md) | pre-run record to round 065 close |
| 066 | 11-06 | A playtest kit for the owner (prototype.md Phase 4) and a README refresh (autonomous) | [066](docs/rounds/066/architecture.md) | [findings](docs/rounds/066/findings.md) | pre-run record to round 066 close |
| 067 | 11-06 | A live regression tour, it and es, after rounds 051–066 (autonomous) | [067](docs/rounds/067/architecture.md) | [findings](docs/rounds/067/findings.md) | pre-run record to round 067 close |
| 068 | 11-06 | Atmosphere variety: no generic office humour, one detail kind per place and state (backlog A10b) (autonomous) | [068](docs/rounds/068/architecture.md) | [findings](docs/rounds/068/findings.md) | pre-run record to round 068 close |
| 069 | 11-06 | Kept lines live: paid sentence reveals through the save and Spellbook with real text (autonomous) | [069](docs/rounds/069/architecture.md) | [findings](docs/rounds/069/findings.md) | pre-run record to round 069 close |
| 070 | 11-06 | The verdict before the NPC's reply: a progress route and app polling (backlog I1) (autonomous) | [070](docs/rounds/070/architecture.md) | [findings](docs/rounds/070/findings.md) | pre-run record to round 070 close |
| 071 | 11-06 | A resent answer replays a committed turn; a stale session reloads (round 070, critique 1.2) (autonomous) | [071](docs/rounds/071/architecture.md) | [findings](docs/rounds/071/findings.md) | pre-run record to round 071 close |
| 072 | 11-06 | A live regression tour (it) after rounds 069–071 (autonomous) | [072](docs/rounds/072/architecture.md) | [findings](docs/rounds/072/findings.md) | pre-run record to round 072 close |
| 073 | 11-06 | A waiting line while an encounter starts (backlog I3) (autonomous) | [073](docs/rounds/073/architecture.md) | [findings](docs/rounds/073/findings.md) | pre-run record to round 073 close |
| 074 | 11-06 | A live regression tour (es) after rounds 069–073 (autonomous) | [074](docs/rounds/074/architecture.md) | [findings](docs/rounds/074/findings.md) | pre-run record to round 074 close |
| 075 | 11-06 | Three minor notes from the review of rounds 070–073: a reconciled replay, a "Counted." line, progress ids (autonomous) | [075](docs/rounds/075/architecture.md) | [findings](docs/rounds/075/findings.md) | pre-run record to round 075 close |
| 076 | 11-06 | The greeting prefetched on arrival, behind `PARALLANG_PREFETCH` (autonomous) | [076](docs/rounds/076/architecture.md) | [findings](docs/rounds/076/findings.md) | pre-run record to round 076 close |
| 077 | 11-06 | The greeting prefetch over HTTP through `server.js` (autonomous) | [077](docs/rounds/077/architecture.md) | [findings](docs/rounds/077/findings.md) | pre-run record to round 077 close |
| 078 | 11-06 | An NPC line with no target language is written again once (autonomous) | [078](docs/rounds/078/architecture.md) | [findings](docs/rounds/078/findings.md) | pre-run record to round 078 close |
| 079 | 11-06 | `verify:cli` in Spanish with codex-cli (autonomous) | [079](docs/rounds/079/architecture.md) | [findings](docs/rounds/079/findings.md) | pre-run record to round 079 close |
| 080 | 11-06 | A live Italian regression tour after round 078 (autonomous) | [080](docs/rounds/080/architecture.md) | [findings](docs/rounds/080/findings.md) | pre-run record to round 080 close |
| 081 | 11-06 | Narrator footnotes, now and then, without pack vocabulary (autonomous) | [081](docs/rounds/081/architecture.md) | [findings](docs/rounds/081/findings.md) | pre-run record to round 081 close |
| 082 | 11-06 | Inscriptions: lore in the target language at each location, found by visiting (autonomous) | [082](docs/rounds/082/architecture.md) | [findings](docs/rounds/082/findings.md) | pre-run record to round 082 close |
| 083 | 11-06 | Fragments under the inscriptions' answer check; six target-language rewrites (autonomous) | [083](docs/rounds/083/architecture.md) | [findings](docs/rounds/083/findings.md) | pre-run record to round 083 close |
| 084 | 11-06 | The Spellbook refreshed on opening it, the map, and the return from the background (autonomous) | [084](docs/rounds/084/architecture.md) | [findings](docs/rounds/084/findings.md) | pre-run record to round 084 close |
| 085 | 11-06 | The Saves screen's due count refreshed on opening it, after a remove and after a failed switch (autonomous) | [085](docs/rounds/085/architecture.md) | [findings](docs/rounds/085/findings.md) | pre-run record to round 085 close |
| 086 | 11-06 | Three fixes from a review of rounds 081–085: a move's Spellbook guarded, footnote inflections, the foreground refresh (autonomous) | [086](docs/rounds/086/architecture.md) | [findings](docs/rounds/086/findings.md) | pre-run record to round 086 close |
| 087 | 11-06 | Fixes from a review of rounds 076–080: stale prefetches aborted, one timeout at most, runner and adapter aborts (autonomous) | [087](docs/rounds/087/architecture.md) | [findings](docs/rounds/087/findings.md) | pre-run record to round 087 close |
| 088 | 11-06 | Fixes from a review of rounds 054–064: a kept line hidden while any due card stands in it (autonomous) | [088](docs/rounds/088/architecture.md) | [findings](docs/rounds/088/findings.md) | pre-run record to round 088 close |
| 089 | 11-06 | Fixes from a review of rounds 040–053: no answers in the atmosphere line, atmosphere calls give way to the player's on a CLI provider (autonomous) | [089](docs/rounds/089/architecture.md) | [findings](docs/rounds/089/findings.md) | pre-run record to round 089 close |
| 090 | 11-06 | Fixes from a review of rounds 029–039: startup knows the server's encounter, no due answer in other cards' examples, saves reachable after a failed start (autonomous) | [090](docs/rounds/090/architecture.md) | [findings](docs/rounds/090/findings.md) | pre-run record to round 090 close |
| 091 | 11-06 | Fixes from a review of rounds 017–028: a conversation under way is not replaced by the map's Talk; a way back and a way out (autonomous) | [091](docs/rounds/091/architecture.md) | [findings](docs/rounds/091/findings.md) | pre-run record to round 091 close |
| 108 | 11-06 | Fixes from a second review of rounds 105–107: no token proxy in `vite preview`, the client declares `dotenv`, withholding tests for every Spellbook route (autonomous) | [108](docs/rounds/108/architecture.md) | [findings](docs/rounds/108/findings.md) | pre-run record to round 108 close |
| 109 | 11-06 | Owner-notes audit; two fragments of The Journey, the archway's telling and Journathan still on his way (autonomous) | [109](docs/rounds/109/architecture.md) | [findings](docs/rounds/109/findings.md) | pre-run record to round 109 close |
| 146 | 11-22 | A guide to the GitHub save in Settings, with where the server keeps its saves now; on Journathan Returns a day of 45 minutes, rain 30 % of the time, a blended sky, rain, snow, stars, fireflies, lightning, wind and the sound of rain; the narrator told the weather; deployed | [146](docs/rounds/146/architecture.md) | [findings](docs/rounds/146/findings.md) | round 146 build, merged to `main` |
| 147 | 11-22 | Sunsets in orange, red and purple and sunrises in gold and pink on Journathan Returns, the sun's disc down to the horizon; a layer of drifting clouds lit by the sky; the road's map as an isometric picture of the landscape with relief; deployed with round 148 | [147](docs/rounds/147/architecture.md) | [findings](docs/rounds/147/findings.md) | round 147 build, merged to `main` |
| 148 | 11-22 | A slider in Settings for how much of the language the characters speak, 100 % by default: the narrator is told to speak the language only, and at 100 % the line's translation shows with it, free; the server's default and the iPhone app unchanged; no model called; deployed | [148](docs/rounds/148/architecture.md) | [findings](docs/rounds/148/findings.md) | round 148 build, merged to `main` |
| 149 | 11-22 | The translation directly under a character's line, the word buttons after it; the web client only; deployed | [149](docs/rounds/149/architecture.md) | [findings](docs/rounds/149/findings.md) | round 149 build, merged to `main` |
| 150 | 11-22 | The icons of the web app and the iPhone app are a snapshot of the road's isometric map with a walk on it (issue #22); deployed | [150](docs/rounds/150/architecture.md) | [findings](docs/rounds/150/findings.md) | round 150 build, merged to `main` |
| 151 | 11-22 | The lore book says what the roads are: the graph is a web of threads stitched to other worlds, and no character knows (issue #12); a text only; on `main` | [151](docs/rounds/151/architecture.md) | [findings](docs/rounds/151/findings.md) | round 151 build, merged to `main` |
| 152 | 11-22 | The road's name is Journathan Returns (issue #10): the world map, the top bar, the narrator's scene, the documents; ids and saves unchanged; deployed | [152](docs/rounds/152/architecture.md) | [findings](docs/rounds/152/findings.md) | round 152 build, merged to `main` |
| 153 | 11-22 | Light mode beside strict mode (issue #1): one call that reads the answer and replies, nothing checked; a Strict / Light choice in Settings; strict mode unchanged | [153](docs/rounds/153/architecture.md) | [findings](docs/rounds/153/findings.md) | on `main` with `5ae0627` (the deploy of rounds 153 to 164) |
| 154 | 11-22 | A light conversation is an exchange of three to five turns (issue #2): a floor of three, a ceiling of five, the objectives decide between; follow-ups and questions back asked of the model and nudged on the screen | [154](docs/rounds/154/architecture.md) | [findings](docs/rounds/154/findings.md) | on `main` with `5ae0627` (the deploy of rounds 153 to 164) |
| 155 | 11-22 | The characters belong to the world (issue #3): what everybody knows, a region's lore and one thing noticed, as one block of the narrator's prompt; the road acts as Tuscany; A levels ordinary, B levels more knowing | [155](docs/rounds/155/architecture.md) | [findings](docs/rounds/155/findings.md) | on `main` with `5ae0627` (the deploy of rounds 153 to 164) |
| 156 | 11-22 | The italic text is a narrator (issue #6): a storybook told to "you" that knows more than it says, as rules in the style guide; 26 written passages for the road and the dungeons' sites; segments and the save's `told` as hooks for issues #4 and #5; Gerald's pinned prompts regenerated | [156](docs/rounds/156/architecture.md) | [findings](docs/rounds/156/findings.md) | on `main` with `5ae0627` (the deploy of rounds 153 to 164) |
| 157 | 11-22 | The guidebook (issue #5): entries as content, entered when their event first happens, kept in the save, told once on the place's card and read in a panel behind the top bar's "?" | [157](docs/rounds/157/architecture.md) | [findings](docs/rounds/157/findings.md) | on `main` with `5ae0627` (the deploy of rounds 153 to 164) |
| 158 | 11-22 | Untranslatable text in the narration (issue #4): ten texts a pack in the language being learned only, set into written passages in turmeric with nothing to tap; the guidebook's "Turmeric text" entry and the texts found; the vault's "Understood Later" | [158](docs/rounds/158/architecture.md) | [findings](docs/rounds/158/findings.md) | on `main` with `5ae0627` (the deploy of rounds 153 to 164) |
| 159 | 11-22 | Three characters utter a deeper truth (issue #7): an encounter's `revelation`, told by the narrator on completion in turmeric and kept by the guidebook; Marginalia, Bambieshart and Errata | [159](docs/rounds/159/architecture.md) | [findings](docs/rounds/159/findings.md) | on `main` with `5ae0627` (the deploy of rounds 153 to 164) |
| 160 | 11-23 | Biomes, and the legacy dungeons as nodes of the road (issue #8): jungle, woodland and steppe, the road starting in the jungle; a point's old "biome" renamed cover; a unit's gate stands in a legacy dungeon whose node is on the map ("Enter Ta Prohm") and whose level is built on entry | [160](docs/rounds/160/architecture.md) | [findings](docs/rounds/160/findings.md) | on `main` with `5ae0627` (the deploy of rounds 153 to 164) |
| 161 | 11-23 | The whole journey, saved and painted on the map (issue #9): `road.walk` as node ids, its own route, and the map's "Show Journey so far" | [161](docs/rounds/161/architecture.md) | [findings](docs/rounds/161/findings.md) | on `main` with `5ae0627` (the deploy of rounds 153 to 164) |
| 162 | 11-23 | Pulled tree models for the road (issue #11): fifteen CC0 models by flo-bit in one 34 kB file, its source and licence in `ASSETS.md`, stamped into the five nearest chunks, loaded on the road only, with a switch in Settings | [162](docs/rounds/162/architecture.md) | [findings](docs/rounds/162/findings.md) | on `main` with `5ae0627` (the deploy of rounds 153 to 164) |
| 145 | 11-22 | Saves written to GitHub by the server: one JSON file per learner on a `saves` branch, with the place in the curriculum, read back when the disk has lost it; off until the owner sets a token; rounds 144 and 145 deployed | [145](docs/rounds/145/architecture.md) | [findings](docs/rounds/145/findings.md) | round 145 build, merged to `main` |
| 144 | 11-22 | Journathan Returns: an endless fractal landscape, a graph of sites over it, a curriculum from A1 to B1 with generated characters and pacing, travel on rails or by the map, and a copy of the save that survives the server (on a branch) | [144](docs/rounds/144/architecture.md) | [findings](docs/rounds/144/findings.md) | round 144 build on `claude/admiring-mendel-zuqioq` |
| 141 | 11-20 | The answer boxes grow with their text, up to twelve lines | [141](docs/rounds/141/architecture.md) | [findings](docs/rounds/141/findings.md) | round 141 build |
| 140 | 11-20 | The text's position is pinned to the player's scrolling | [140](docs/rounds/140/architecture.md) | [findings](docs/rounds/140/findings.md) | round 140 build |
| 139 | 11-19 | The walk back at its original speed | [139](docs/rounds/139/architecture.md) | [findings](docs/rounds/139/findings.md) | round 139 build |
| 138 | 11-19 | The conversation text stays where the player scrolled it | [138](docs/rounds/138/architecture.md) | [findings](docs/rounds/138/findings.md) | round 138 build |
| 137 | 11-19 | The correction card's practice box grows and wraps, Check below | [137](docs/rounds/137/architecture.md) | [findings](docs/rounds/137/findings.md) | round 137 build |
| 136 | 11-19 | Courier New everywhere; the text stands at the character's reply | [136](docs/rounds/136/architecture.md) | [findings](docs/rounds/136/findings.md) | round 136 build |
| 135 | 11-19 | A faster walk; a move between any two discovered places | [135](docs/rounds/135/architecture.md) | [findings](docs/rounds/135/findings.md) | round 135 build |
| 134 | 11-19 | A minimal Micromort Mountain: Eduardo on a ledge halfway up, a snowy summit with a wine festival | [133](docs/rounds/134/architecture.md) | [findings](docs/rounds/134/findings.md) | round 133 build |
| 133 | 11-19 | The Kiln: a third level built from Ta Prohm's plan and textures under an ember theme (lava floor and moat, glowing stone, charred bare trees), a second dungeon on it and a second open place on the world map (deployed) | [133](docs/rounds/133/architecture.md) | [findings](docs/rounds/133/findings.md) | `98c1fc4` (pre-run record) to round 133 close; build `b0c2b08` |
| 132 | 11-19 | Settings scrolls; the objective box follows the opening line and folds into a bar; the conversation panel drags from the top bar down to its grip | [132](docs/rounds/132/architecture.md) | [findings](docs/rounds/132/findings.md) | `74f16da` (pre-run record) to round 132 close; build `16ec3f9` |
| 131 | 11-19 | A turn asks for a paragraph: the character asks for everything open and a question of its own; the card lists the open objectives; a reply box of several lines (server half waits for a deploy) | [131](docs/rounds/131/architecture.md) | [findings](docs/rounds/131/findings.md) | `15bb752` (pre-run record) to round 131 close; build `5af7179` |
| 130 | 11-19 | Target-language words in the narration, each tapped for its meaning (half the line's share; listed by the model, filtered by the server) | [130](docs/rounds/130/architecture.md) | [findings](docs/rounds/130/findings.md) | `2ca2b2b` (pre-run record) to round 130 close; build `d5ece33` |
| 129 | 11-19 | Beginner mode: a mistake is understood, corrected for one heart and the player moves on; three hearts a conversation; a practice box checked in the app | [129](docs/rounds/129/architecture.md) | [findings](docs/rounds/129/findings.md) | `8502225` (pre-run record) to round 129 close; build `2363b42` |
| 128 | 11-19 | No internet slang; the humour in Pratchett's manner (style guide, four character quirks, a tone test); a second prefetch test race fixed | [128](docs/rounds/128/architecture.md) | [findings](docs/rounds/128/findings.md) | `9cb64ee` (pre-run record) to round 128 close; build `83534c8` |
| 127 | 11-19 | Quiet ambient music made in the browser: generated chords, ducked under speech, a Settings switch | [127](docs/rounds/127/architecture.md) | [findings](docs/rounds/127/findings.md) | `9c52599` (pre-run record) to round 127 close; build `8a974a6` |
| 126 | 11-19 | Character voices by type and a spoken answer in the web dungeon (the browser's speech); the Claude CLI defaults to Sonnet; what a turn does (on a branch) | [126](docs/rounds/126/architecture.md) | [findings](docs/rounds/126/findings.md) | `5055562` (pre-run record) to round 126 close; build `c9a2ce7` |
| 125 | 11-19 | Tilt to look: the phone's orientation turns the encounter camera's look at a site (a Settings checkbox, off by default; on a branch) | [125](docs/rounds/125/architecture.md) | [findings](docs/rounds/125/findings.md) | `25d1d0f` (pre-run record) to round 125 close; build `747dbda` |
| 124 | 11-16 | A legend line for the temple map's fog patches; the patches less dark (0.42 to 0.3 per disc) | [124](docs/rounds/124/architecture.md) | [findings](docs/rounds/124/findings.md) | `17282b3` (pre-run record) to round 124 close; build `77cdf04` |
| 123 | 11-15 | Opened and only logged: New Game Plus on reused assets (no design yet) | [interview](docs/rounds/123/trail/interview.md) | — | `17282b3` |
| 122 | 11-15 | Characters at the sites: seven figures built in code in the PS1 look, one per character, in place of the beacons (autonomous, the owner away) | [122](docs/rounds/122/architecture.md) | [findings](docs/rounds/122/findings.md) | `98bb0e4` (pre-run record) to round 122 close, merged to `main` |
| 121 | 11-15 | Levels in the dungeon: XP for objectives, resolves and due reviews; a derived level; level seals on the Library and the Sanctuary; more of the target language per level (autonomous, the owner away) | [121](docs/rounds/121/architecture.md) | [findings](docs/rounds/121/findings.md) | `29f7271` (pre-run record) to round 121 close, merged to `main` |
| 120 | 11-15 | The party in the dungeon: the offer after a saveable site, the invitation on a site card, a Party panel, a conversation with a member from anywhere outside a conversation (autonomous, the owner away) | [120](docs/rounds/120/architecture.md) | [findings](docs/rounds/120/findings.md) | `b176f30` (pre-run record) to round 120 close, merged to `main` |
| 119 | 11-15 | The map in the dungeon, in two layers: Ta Prohm as a free map of seven sites with fog, a seal and a pass rule; a world map of places above it; walks along any path with a turn on the spot (autonomous, the owner away) | [119](docs/rounds/119/architecture.md) | [findings](docs/rounds/119/findings.md) | `4713727` (pre-run record) to round 119 close, merged to `main` |
| 118 | 11-15 | Round 117's strip fix cut the screen's bottom on the iPhone: a 100vh document with the panels kept out of the gap; the build and a reload in Settings | [118](docs/rounds/118/architecture.md) | [findings](docs/rounds/118/findings.md) | `ea04174` (pre-run record) to round 118 close; build `6076b49` |
| 117 | 11-15 | The owner's first phone run: the installed page fills the screen on iOS, a slider for the text panels' opacity, a PS1 menu look | [117](docs/rounds/117/architecture.md) | [findings](docs/rounds/117/findings.md) | `bd91573` (pre-run record) to round 117 close; builds `7eeadfd`, `f728a16` |
| 116 | 11-14 | The gameplay drives the camera inside an encounter (closed objectives, verdicts, the resolve); the dungeon deployed | [116](docs/rounds/116/architecture.md) | [findings](docs/rounds/116/findings.md) | `f299da0` (pre-run record) to round 116 close; merge `d01c8a0` |
| 115 | 11-14 | The Ta Prohm dungeon crawl in the web client: three sites, five camera transitions, the dialogue as a bottom sheet, a victory screen (merged to `main` in round 116) | [115](docs/rounds/115/architecture.md) | [findings](docs/rounds/115/findings.md) | `76a59f7` (pre-run record) to round 115 close |
| 114 | 11-14 | Infrastructure for the web client on GitHub Pages and a hosted server on Render (the dungeon itself moved to a later round) | [114](docs/rounds/114/architecture.md) | [findings](docs/rounds/114/findings.md) | `4200fe4` (pre-run record) to round 114 close |
| 113 | 11-14 | The High Gate: Bambieshart from Zanzibart and a Micromort Mountain signpost, in both packs | [113](docs/rounds/113/architecture.md) | [findings](docs/rounds/113/findings.md) | this commit |
| 110 | 11-06 | Spores: a fragment of The Journey on the mushrooms of the dead branches, after the Butcher's Stall (autonomous) | [110](docs/rounds/110/architecture.md) | [findings](docs/rounds/110/findings.md) | pre-run record to round 110 close |
| 107 | 11-06 | play-market matches narration calls within the step that committed each line (autonomous) | [107](docs/rounds/107/architecture.md) | [findings](docs/rounds/107/findings.md) | pre-run record to round 107 close |
| 106 | 11-06 | The server withholds card meanings during encounters and on due cards (autonomous) | [106](docs/rounds/106/architecture.md) | [findings](docs/rounds/106/findings.md) | pre-run record to round 106 close |
| 105 | 11-06 | The web client's Vite proxy sends `PARALLANG_TOKEN` (autonomous) | [105](docs/rounds/105/architecture.md) | [findings](docs/rounds/105/findings.md) | pre-run record to round 105 close |
| 104 | 11-06 | Fixes from a review of rounds 100–103: the leak scan's kinds and old count, the web Spellbook's due cards (autonomous) | [104](docs/rounds/104/architecture.md) | [findings](docs/rounds/104/findings.md) | pre-run record to round 104 close |
| 103 | 11-06 | The frozen web client tested against the real server; its Spellbook hides meanings during encounters (autonomous) | [103](docs/rounds/103/architecture.md) | [findings](docs/rounds/103/findings.md) | pre-run record to round 103 close |
| 102 | 11-06 | A replayed answer after a server restart no longer leaves a conversation the server forgot on screen (autonomous) | [102](docs/rounds/102/architecture.md) | [findings](docs/rounds/102/findings.md) | pre-run record to round 102 close |
| 101 | 11-06 | The leak scan counts optional frame words and *espresso* apart from leaks in NPC lines (autonomous) | [101](docs/rounds/101/architecture.md) | [findings](docs/rounds/101/findings.md) | pre-run record to round 101 close |
| 100 | 11-06 | The leak scan reads narratives and grader feedback too; a measure over the committed reports (autonomous) | [100](docs/rounds/100/architecture.md) | [findings](docs/rounds/100/findings.md) | pre-run record to round 100 close |
| 099 | 11-06 | Fixes from a second review of rounds 093–098: help after a lost send, lost-save notice, write counters, review replies off-screen, runner and Codex failure categories (autonomous) | [099](docs/rounds/099/architecture.md) | [findings](docs/rounds/099/findings.md) | pre-run record to round 099 close |
| 098 | 11-06 | The CLI runner sweeps stale run dirs a killed process left in the temp root (autonomous) | [098](docs/rounds/098/architecture.md) | [findings](docs/rounds/098/findings.md) | pre-run record to round 098 close |
| 097 | 11-06 | Fixes from a review of the live-run tools: retried narrations in reports, the leak scan's order and echo rules, verify-cli by objective (autonomous) | [097](docs/rounds/097/architecture.md) | [findings](docs/rounds/097/findings.md) | pre-run record to round 097 close |
| 096 | 11-06 | Fixes from a review of the mobile store: review resends replay, a start keeps the player's screen, stale reads never undo a recruit, stale help reloads, a lost save is announced (autonomous) | [096](docs/rounds/096/architecture.md) | [findings](docs/rounds/096/findings.md) | pre-run record to round 096 close |
| 095 | 11-06 | Fixes from a review of the LLM layer: the atmosphere abort reaches the real adapter, CLI failures keep their category, a child holding its pipes no longer wedges the slot (autonomous) | [095](docs/rounds/095/architecture.md) | [findings](docs/rounds/095/findings.md) | pre-run record to round 095 close |
| 094 | 11-06 | Each card keeps its 20 newest evidence entries: the save is bounded by its cards (backlog F15) (autonomous) | [094](docs/rounds/094/architecture.md) | [findings](docs/rounds/094/findings.md) | pre-run record to round 094 close |
| 093 | 11-06 | Assessment receipts pruned to the 20 newest, without Spellbook snapshots: the save stops growing per turn (backlog F13) (autonomous) | [093](docs/rounds/093/architecture.md) | [findings](docs/rounds/093/findings.md) | pre-run record to round 093 close |
| 092 | 11-06 | Fixes from a review of the core server paths (rounds 001–016): the token check no longer bypassed by the URL's case; grader evidence in context; the reveal cap (autonomous) | [092](docs/rounds/092/architecture.md) | [findings](docs/rounds/092/findings.md) | pre-run record to round 092 close |
| 063 | 11-06 | Speech stops when the Spellbook or Review screen goes; `speak` gives way to a stop during its wait (backlog C10c) (autonomous) | [063](docs/rounds/063/architecture.md) | [findings](docs/rounds/063/findings.md) | pre-run record to round 063 close |
| 062 | 11-06 | The narrator on the map card ("Hear the place") and the companion card ("Hear the briefing") (backlog C10b) (autonomous) | [062](docs/rounds/062/architecture.md) | [findings](docs/rounds/062/findings.md) | pre-run record to round 062 close |
| 061 | 11-06 | Hear the narrator: a 🔊 per NPC narration, English device voice, on demand (backlog C10) (autonomous) | [061](docs/rounds/061/architecture.md) | [findings](docs/rounds/061/findings.md) | pre-run record to round 061 close |
| 060 | 11-06 | Lines the player paid to translate kept in the save and shown in the Spellbook, hidden while their cards are due (backlog C9) (autonomous) | [060](docs/rounds/060/architecture.md) | [findings](docs/rounds/060/findings.md) | pre-run record to round 060 close |
| 059 | 11-06 | Word class on Spellbook cards (class word coloured) and on the review prompt (backlog C8) (autonomous) | [059](docs/rounds/059/architecture.md) | [findings](docs/rounds/059/findings.md) | pre-run record to round 059 close |
| 058 | 11-05 | The matcher tries every form longest first across entries; every form matches its own entry (backlog F3) (autonomous) | [058](docs/rounds/058/architecture.md) | [findings](docs/rounds/058/findings.md) | pre-run record to round 058 close |
| 057 | 11-05 | Chip words marked inside the NPC line at the server's spans, by class (backlog C7) (autonomous) | [057](docs/rounds/057/architecture.md) | [findings](docs/rounds/057/findings.md) | pre-run record to round 057 close |
| 056 | 11-05 | Word chips coloured and labelled by class: noun, verb, adjective (backlog C6) (autonomous) | [056](docs/rounds/056/architecture.md) | [findings](docs/rounds/056/findings.md) | pre-run record to round 056 close |
| 055 | 11-05 | A 🔊 per word chip in encounter lines, free of hints (backlog C5) (autonomous) | [055](docs/rounds/055/architecture.md) | [findings](docs/rounds/055/findings.md) | pre-run record to round 055 close |
| 054 | 11-05 | Typographic apostrophes fold to ' in the matcher, reviews and the grader-evidence check (backlog F2) (autonomous) | [054](docs/rounds/054/architecture.md) | [findings](docs/rounds/054/findings.md) | pre-run record to round 054 close |
| 053 | 11-05 | An LLM atmosphere line under each location's description, off by default (backlog A10) (autonomous) | [053](docs/rounds/053/architecture.md) | [findings](docs/rounds/053/findings.md) | pre-run record to round 053 close |
| 052 | 11-05 | Numbers 2–12 in Flick's slow walk: a bargaining objective, reinforcement for the hours (backlog H2) (autonomous) | [052](docs/rounds/052/architecture.md) | [findings](docs/rounds/052/findings.md) | pre-run record to round 052 close |
| 051 | 11-05 | An early pass in an ordered encounter is no longer reported as a success: grading ORDER line, `held` marks (backlog H1) (autonomous) | [051](docs/rounds/051/architecture.md) | [findings](docs/rounds/051/findings.md) | pre-run record to round 051 close |
| 050 | 11-05 | Telling the time at the Cracked Fountain: a fourth objective for Flick, four authored constructions per pack (backlog G5) (autonomous) | [050](docs/rounds/050/architecture.md) | [findings](docs/rounds/050/findings.md) | pre-run record to round 050 close |
| 049 | 11-05 | Other-target exposure in the leak scan: NPC lines that carry another party conversation's target (backlog G7) (autonomous) | [049](docs/rounds/049/architecture.md) | [findings](docs/rounds/049/findings.md) | pre-run record to round 049 close |
| 048 | 11-05 | Deeper conversations after three: Mortimer's oath, Flick's lotus, Marginalia's folded page (backlog G6) (autonomous) | [048](docs/rounds/048/architecture.md) | [findings](docs/rounds/048/findings.md) | pre-run record to round 048 close |
| 047 | 11-05 | Relationship tiers: a deeper party conversation after N conversations, Gerald's confidence first (backlog G4) (autonomous) | [047](docs/rounds/047/architecture.md) | [findings](docs/rounds/047/findings.md) | pre-run record to round 047 close (row added in round 048) |
| 046 | 11-05 | A second share estimate (`folded`) that survives glitched English and gloss translations (autonomous) | [046](docs/rounds/046/architecture.md) | [findings](docs/rounds/046/findings.md) | pre-run record to round 046 close |
| 045 | 11-05 | Objectives met in any order (`objectives_unordered`), Mortimer's tasting first (autonomous) | [045](docs/rounds/045/architecture.md) | [findings](docs/rounds/045/findings.md) | pre-run record to round 045 close |
| 044 | 11-05 | Leak scan over every live report: words inside authored phrases, echo and quoted kinds; near-leaks are rare topic words (autonomous) | [044](docs/rounds/044/architecture.md) | [findings](docs/rounds/044/findings.md) | pre-run record to round 044 close |
| 043 | 11-05 | The Party screen counts down to each member's next story (autonomous) | [043](docs/rounds/043/architecture.md) | [findings](docs/rounds/043/findings.md) | pre-run record to round 043 close |
| 042 | 11-05 | A display font for titles: Literata Bold (OFL), loaded at runtime, system font for the rest (autonomous) | [042](docs/rounds/042/architecture.md) | [findings](docs/rounds/042/findings.md) | pre-run record to round 042 close |
| 041 | 11-05 | Ambient audio per location: six synthesized loops behind the Sounds switch, ducked under speech (autonomous) | [041](docs/rounds/041/architecture.md) | [findings](docs/rounds/041/findings.md) | pre-run record to round 041 close |
| 040 | 11-05 | The app sends the optional server token (`EXPO_PUBLIC_PARALLANG_TOKEN`) (autonomous) | [040](docs/rounds/040/architecture.md) | [findings](docs/rounds/040/findings.md) | pre-run record to round 040 close |
| 031 | 11-05 | Save slots: up to three learners per device, Saves screen, stale-reply guards (backlog A11) (autonomous) | [031](docs/rounds/031/architecture.md) | [findings](docs/rounds/031/findings.md) | `2c5e2ae` (pre-run record) to round 031 close |
| 030 | 11-05 | Fragments of The Journey: three authored passages per pack in the Spellbook, found on completion, translation behind a toggle (backlog A9) (autonomous) | [030](docs/rounds/030/architecture.md) | [findings](docs/rounds/030/findings.md) | `d6e2e51` (pre-run record) to round 030 close |
| 029 | 11-05 | Forced repetition before the Rift: one due card per answer slot, DRILL_REQUIRED, map drill note (backlog C1) (autonomous) | [029](docs/rounds/029/architecture.md) | [findings](docs/rounds/029/findings.md) | `4942a58` (pre-run record) to round 029 close |
| 019 | 11-05 | Portia's own words: ambient vocabulary so the tutorial speaks its share of target language (backlog E1, E2) (autonomous) | [019](docs/rounds/019/architecture.md) | [findings](docs/rounds/019/findings.md) | `55eacb2` (pre-run record) to round 019 close |
| 018 | 11-05 | claude-cli accepts a subscription OAuth token from the environment (supervisor note) (autonomous) | [018](docs/rounds/018/architecture.md) | [findings](docs/rounds/018/findings.md) | `b6fbd9e` (pre-run record) to round 018 close |
| 017 | 11-05 | The Spellbook stops giving answers away: no meanings or reviews during an encounter, due cards hide theirs, notes shown (backlog D3) (autonomous) | [017](docs/rounds/017/architecture.md) | [findings](docs/rounds/017/findings.md) | `7657879` (pre-run record) to round 017 close |
| 016 | 11-05 | Expo patch and minor updates so expo-doctor passes again (backlog D4) (autonomous) | [016](docs/rounds/016/architecture.md) | [findings](docs/rounds/016/findings.md) | `76dea06` (pre-run record) to round 016 close |
| 015 | 11-05 | The Rift boss: Errata, an infohazard in glitched mixed language, reviewing every earlier vocabulary file (autonomous) | [015](docs/rounds/015/architecture.md) | [findings](docs/rounds/015/findings.md) | `82371f9` (pre-run record) to round 015 close |
| 014 | 11-05 | The Rift gate: sealed on the map until the other five encounters are complete; live full-market tour (autonomous) | [014](docs/rounds/014/architecture.md) | [findings](docs/rounds/014/findings.md) | `14a5830` (pre-run record) to round 014 close |
| 013 | 11-05 | The Old Bookshop: Marginalia the Bookworm, reading passages of *The Journey* (Journathan, the Cyclops trick) (autonomous) | [013](docs/rounds/013/architecture.md) | [findings](docs/rounds/013/findings.md) | `c1505f5` (pre-run record) to round 013 close |
| 012 | 11-05 | No menus of the answers: narration rule against listing an open objective's targets; Gerald's golden prompts regenerated (autonomous) | [012](docs/rounds/012/architecture.md) | [findings](docs/rounds/012/findings.md) | `9e87913` (pre-run record) to round 012 close |
| 011 | 11-05 | The Cracked Fountain: Flick the Letharger (commands, directions, now not later); play-market route and `--lines` (autonomous) | [011](docs/rounds/011/architecture.md) | [findings](docs/rounds/011/findings.md) | `f078d3e` (pre-run record) to round 011 close |
| 010 | 11-05 | The Butcher's Stall: Mortimer the Charcutier (meats, quantities); grading rubric shows surface forms (autonomous) | [010](docs/rounds/010/architecture.md) | [findings](docs/rounds/010/findings.md) | `a90ff32` (pre-run record) to round 010 close |
| 009 | 11-05 | Market Entrance tutorial: Portia the Archway (greetings, pronouns), companion briefing, per-encounter narration matching (autonomous) | [009](docs/rounds/009/architecture.md) | [findings](docs/rounds/009/findings.md) | `a59f548` (pre-run record) to round 009 close |
| 008 | 11-05 | Grader feedback stops giving the answer away (autonomous) | [008](docs/rounds/008/architecture.md) | [findings](docs/rounds/008/findings.md) | `e525608` (pre-run record) to round 008 close |
| 007 | 11-05 | Tone layer: style guide in the narration prompt (Pratchett × meme culture), no dictated answers (autonomous) | [007](docs/rounds/007/architecture.md) | [findings](docs/rounds/007/findings.md) | `d9b0861` (pre-run record) to round 007 close |
| 006 | 11-05 | Multi-encounter engine: encounters per location from pack content, location-checked start, names from content (autonomous) | [006](docs/rounds/006/architecture.md) | [findings](docs/rounds/006/findings.md) | `e01baf1` (pre-run record) to round 006 close |
| 005 | 11-05 | The Crumbling Market map: six locations, paths, fog of war, saved position; Gerald entered from The Coffee Cart (autonomous) | [005](docs/rounds/005/architecture.md) | [findings](docs/rounds/005/findings.md) | `1a21bdb` (pre-run record) to round 005 close |
| 004 | 10-31 | iPhone app first: Expo / React Native app in `mobile/`, tested in the iOS Simulator against the local server; web client frozen | [004](docs/rounds/004/architecture.md) | [findings](docs/rounds/004/findings.md) | `8f4c456` (pre-run record) to round 004 close |
| 003 | 10-31 | Italian by default: configurable target language packs, Italian Gerald content, per-language Spellbooks | [003](docs/rounds/003/architecture.md) | [findings](docs/rounds/003/findings.md) | `4f7bbd3` (pre-run record) to round 003 close |
| 002 | 10-11 | Playtest ParaLLang through Codex and Claude Code subscriptions: CLI providers for narration and grading, provider check, live verification | [002](docs/rounds/002/architecture.md) and pipeline files | [verify-1](docs/rounds/002/verify-1.md) | `baca831` (architecture and packet) to `8577c26` (finish) |
| 001 | 10-11 | Phase 2 Language Engine at The Coffee Cart: grading, companion help, Spellbook, spaced review, persistence | [001](docs/rounds/001/architecture.md) and pipeline files | [audit-1](docs/rounds/001/audit-1.md) | `3c6ce2b` (architecture and packet) to `d272a1e` (finish) |
