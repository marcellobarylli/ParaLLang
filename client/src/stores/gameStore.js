import { create } from 'zustand';
import { createLearningApi } from '../api/encounter.js';
import { loadSettings, saveSettings as persistSettings, settingsProblem, SAME_ORIGIN_API } from '../api/settings.js';
import { CLASSES, DEFAULT_CLASS, LEVELS, clampImmersion, clampVolume, VOLUME_DEFAULTS, immersionOf, loadDisplay, saveDisplay, styleHeader, volumesOf, waitModeOf } from '../display.js';
import { setNarratorLanguage } from '../speech.js';
import { CLASS_KEY, LANGUAGE_KEY, LANGUAGE_SAID_KEY, SOURCE_KEY, SOURCE_SAID_KEY, LEVEL_KEY, NEW_GAME_KEY, SHARE_KEY, SLOT_COUNT, chooseSlot, clearSlot, currentSlot, learnerOf, setSlotLanguage, slotSummaries, slottedStorage } from '../slots.js';
import { unexploredSites } from '../dungeonModel.js';
import { spellbookWords } from '../wordPop.js';
export const POP_SEEN_KEY = 'parallang.popSeen'; // round 232: Word Pop's stack, per save slot
import { createRoadSlice } from './roadSlice.js';
import { INTROS_KEY, introsToldIn } from '../intros.js';

// Round 148: the share of target language the player chose (Settings), as the server takes it.
export { immersionOf } from '../display.js';

// Round 115: the web client plays a dungeon. Round 119: the dungeon is a map under a world map. The flow:
//
//   attract --enter--> world --enterPlace--> overview (the temple map; round 133: of the place entered)
//   overview --start--> approach (to the site the player stands at) --> encounter (site not cleared) | site (cleared)
//   overview | site | encounter (resolved) --travel(siteId)--> walk --> encounter | site
//   encounter (ongoing) --leaveConversation--> site          site --talk--> encounter
//   encounter (goal resolved) --leaveTemple--> victory --playAgain--> world ; --stay--> overview
//
// The camera moves during approach and walk (src/scene/director.js). The dialogue opens when the camera has arrived
// (cameraArrived, set by the 3D view) and the site's encounter has loaded; at a cleared site the camera's arrival
// opens the site card. The server decides what a move may do (server/src/dungeon.js): `progress.sites` carries each
// site's fog state and whether it can be walked to now. The encounter, help, Spellbook and review actions are the
// old single-encounter client's (rounds 001-017).
//
// Round 120: the party. A saveable character whose site is cleared can be saved (recruit), and a member can be talked
// to from anywhere outside a conversation (talkTo): the phase `party` is that conversation, and leaveParty returns
// to where it was opened. An unfinished party conversation stays on the server until another conversation starts.
//
// Round 121: experience and levels. `progression` ({ xp, level, levelStartsAt, nextLevelAt }) comes with the map and
// with each dialogue and review reply; XP in the store never goes down for one learner. A reply that raises the
// level reads the map again, because a level seal may have opened.
//
// This module imports no YAML and no three.js: server/test/web-client.test.js loads it in plain Node.
const LEARNER_KEY = 'parallang.learnerId';
// Round 133: the place on the world map the player last entered. The server keeps a run per dungeon; which place
// the player is in is the browser's to remember.
export const PLACE_KEY = 'parallang.placeId';
// Shown when the server no longer knows the learner (its saves were wiped by a restart).
export const RUN_LOST = 'The server was restarted and lost your run with it. A new run has started.';
// Round 144: the whole save is copied to this browser after each finished conversation, review and walk on the road,
// and put back when the server has lost it (the free hosting plan wipes its files on every restart).
export const BACKUP_KEY = 'parallang.save';
export const RUN_RESTORED = 'The server had lost your run. It was put back from the copy this browser keeps.';
export const COPY_LOADED = 'The saved run was loaded.';
const emptySpellbook = { cards: [], dueCount: 0, contentVersion: null };
const attemptId = () => globalThis.crypto?.randomUUID?.() ?? `attempt-${Date.now()}-${Math.random()}`;
const MOVING = new Set(['approach', 'walk']);
export const OLD_SERVER = 'The server is being updated. Try again in a few minutes.';

/** Each site's fog state and reachability, by id: the server's, or the unexplored map before it has answered. */
// Round 174: which conversation the player chose to keep chatting in, after it was complete (its id and first line).
// 2026-12-07 (the owner): duel turns in a row without a question before the nudge to ask one (noteTurnQuestion).
export const QUESTION_NUDGE_TURNS = 2;
export const chatKeyOf = (encounter) => (encounter ? `${encounter.id}:${encounter.transcript?.[0]?.id ?? ''}` : null);
export const siteStatesOf = (state) => state.progress?.sites ?? unexploredSites(state.dungeon);

function browserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

// The server's sites carry each character's name and whether the character can be saved to the party (both null
// while the fog hides the site); the bundled file does not.
function mergeDungeon(bundled, served) {
  if (!served) return bundled;
  const byId = new Map((served.sites ?? []).map((site) => [site.id, site]));
  return {
    ...bundled, name: served.name ?? bundled.name,
    sites: bundled.sites.map((site) => ({ ...site, characterName: byId.get(site.id)?.characterName ?? site.characterName, saveable: byId.get(site.id)?.saveable ?? site.saveable ?? null })),
  };
}

// The server URL and access token come from the settings sheet (stored with the learner id). With no api given,
// requests read them from this store, so a saved change applies to the next request (round 114).
// Round 133: `dungeons` is every dungeon a place on the world map may open (`dungeon`, the first one, is always among
// them). The store plays one at a time: `enterPlace` switches, and a reload opens the place last entered.
export function createGameStore({ api: givenApi, storage: baseStorage = browserStorage(), dungeon: firstDungeon, dungeons = null, gates = [], atlas = null, sameOrigin = SAME_ORIGIN_API, veil = undefined, reload = () => globalThis.location?.reload?.() } = {}) {
  // Round 178: the save slot this page plays; every per-learner key the store reads or writes is the slot's own.
  const slot = currentSlot(baseStorage);
  const storage = slottedStorage(baseStorage, slot);
  // Round 181: the slot's game language (none: the server's default), and whether this page opened on a new game,
  // whose language can still be chosen on the title.
  const readSlot = (key) => { try { return storage?.getItem?.(key) || null; } catch { return null; } };
  // Round 218: a game made on this slot's title stays new (its level and language still asked) until it sets out,
  // through a reload too: the page makes the learner as soon as the title is up.
  const freshGame = !readSlot(LEARNER_KEY) || readSlot(NEW_GAME_KEY) === '1';
  if (freshGame) { try { storage?.setItem?.(NEW_GAME_KEY, '1'); } catch { /* private mode: asked again next time */ } }
  // Round 216: the level belongs to the slot's game. A new game has none until it is said on the title (and does not
  // inherit another game's share); a game begun before levels keeps the display as it was.
  // Round 218: once a level is said, the share (the slider and "Follow my level") is the slot's own (SHARE_KEY): it
  // starts at the level's share, Settings moves it, and a reload keeps what Settings set. The display all slots share
  // keeps its own share, so another slot's game is not moved.
  const readShare = () => { try { const value = JSON.parse(readSlot(SHARE_KEY)); return value && typeof value === 'object' ? value : null; } catch { return null; } };
  // 2026-12-06 (the owner): the player's class is the slot's game's own too (CLASS_KEY, state.heroClass). The Knight
  // until another is chosen: a new game's title offers the choice with the Knight picked, and a game begun before
  // classes is a Knight's.
  const classNow = () => CLASSES.find((entry) => entry.id === readSlot(CLASS_KEY))?.id ?? DEFAULT_CLASS;
  const displayOf = () => {
    const display = loadDisplay(storage);
    const level = LEVELS.find((entry) => entry.id === readSlot(LEVEL_KEY));
    if (level) {
      const share = readShare();
      return { ...display, level: level.id, immersion: share ? clampImmersion(share.immersion) : level.share, immersionAuto: share ? share.immersionAuto === true : false };
    }
    return freshGame ? { ...display, level: null, immersionAuto: true } : { ...display, level: null };
  };
  const persist = (display) => {
    if (!readSlot(LEVEL_KEY)) return saveDisplay(display, storage);
    const own = { immersion: clampImmersion(display.immersion), immersionAuto: display.immersionAuto !== false };
    try { storage?.setItem?.(SHARE_KEY, JSON.stringify(own)); } catch { /* private mode: kept for this page only */ }
    const shared = loadDisplay(storage);
    const saved = saveDisplay({ ...display, immersion: shared.immersion, immersionAuto: shared.immersionAuto, level: shared.level }, storage);
    return { ...saved, ...own, level: display.level };
  };
  if (!firstDungeon) throw new Error('createGameStore needs the dungeon (src/dungeon.js)');
  const bundled = new Map([firstDungeon, ...(dungeons ?? [])].map((entry) => [entry.id, entry]));
  let dungeon = firstDungeon; // the bundled file of the dungeon the player is in
  try {
    const stored = atlas?.places.find((place) => place.id === storage?.getItem?.(PLACE_KEY));
    if (stored?.dungeonId && bundled.has(stored.dungeonId)) dungeon = bundled.get(stored.dungeonId);
  } catch { /* no storage: the first dungeon */ }
  const startIndex = (of) => Math.max(0, of.sites.findIndex((site) => site.id === of.start));
  // Round 175: a reload opens on the title. The place the player was last in resumes its run where it was the first
  // time it is entered from the world map (as a reload itself used to): at the site the player stands at, or on the
  // victory screen of a finished run.
  const openedWith = dungeon;
  let resumed = false;
  let initializationPromise = null;
  let requestEpoch = 0; // a new learner or server: older replies are dropped
  let siteRequest = 0; // the newest site start wins
  let progressRequest = 0; // the newest read of the run wins, and a reset outdates every read before it
  let partyRequest = 0; // the newest read or write of the party wins (round 120, critique 1.6)
  let runEpoch = 0; // a new run: a move's reply from the run before it is dropped (review 1 of round 119, R1.5)
  let spellbookVersion = 0; // counts the Spellbooks taken from replies, so a slower, older read is not applied over them

  return create((set, get) => {
    // The server lost this learner: on the free hosting plan every restart of the server (each deploy) wipes its
    // saves, and the page still holds the old learner's id. Any request then fails with "Unknown learner ID". The run
    // cannot be had back, so the page says what happened and starts a new one, instead of leaving a dead conversation
    // on the screen. (The code is for a server that sends one; today's sends only the message.)
    const isLostLearner = (error) => error?.code === 'UNKNOWN_LEARNER' || /unknown learner id/i.test(error?.message ?? '');
    const rawApi = givenApi ?? createLearningApi({ getSettings: () => get().settings, getLanguage: () => readSlot(LANGUAGE_KEY), getSource: () => readSlot(SOURCE_KEY), getStyle: () => styleHeader(get().display) });
    const api = new Proxy(rawApi, {
      get(target, key) {
        const call = target[key];
        if (typeof call !== 'function' || key === 'createLearner') return call;
        return async (...args) => {
          try { return await call.apply(target, args); }
          catch (error) {
            if (!isLostLearner(error)) throw error;
            get().recoverLostRun();
            throw Object.assign(new Error(RUN_LOST), { code: 'RUN_LOST' });
          }
        };
      },
    });
      const readPopSeen = () => { try { const value = JSON.parse(storage?.getItem?.(POP_SEEN_KEY) ?? 'null'); return value && typeof value === 'object' ? value : {}; } catch { return {}; } };
  // Round 228: Word Pop's words, asked for ahead of the answer.
    let waitWordsAhead = null;
    const fetchWaitWords = async () => {
      const { learnerId, spellbook } = get();
      try {
        const result = learnerId && api.getWaitWords ? await api.getWaitWords(learnerId) : null;
        if (result?.words?.length >= 3) return result.words;
      } catch { /* an older server: the page's own */ }
      return spellbookWords(spellbook);
    };
    // Round 144: this browser's copy of the save. Read and written past the proxy above: a lost learner is what the
    // copy is for, not a reason to start again.
    const readBackup = () => {
      try { const copy = JSON.parse(storage?.getItem?.(BACKUP_KEY) ?? 'null'); return typeof copy?.save?.learnerId === 'string' ? copy : null; }
      catch { return null; }
    };
    // Round 181: the languages the server plays, for the title of a new game and the Save slots' new games. A server
    // before round 181 lists none, and the choice is not offered.
    // Round 181: a new game played in `code` (and, from 2026-12-07, from `source`, the player's own language; null
    // keeps the slot's). The language and source the game already has are chosen in place: the title goes on to the
    // level, with no reload. Otherwise the empty learner the page made on load is removed from the server (in its own
    // language), and the page reloads into a new game in the language chosen.
    const startIn = async (code, source) => {
      if (!code) return false;
      const sameSource = source === null || (source || 'en') === (readSlot(SOURCE_KEY) || 'en');
      if (code === (get().language?.code ?? readSlot(LANGUAGE_KEY)) && sameSource) {
        try { storage?.setItem?.(LANGUAGE_SAID_KEY, '1'); if (source !== null) storage?.setItem?.(SOURCE_SAID_KEY, '1'); } catch { /* private mode: asked again after a reload */ }
        set({ languageSaid: true, pendingLanguage: null, ...(source !== null ? { sourceSaid: true } : {}) });
        return false;
      }
      const id = readSlot(LEARNER_KEY);
      if (id && rawApi.deleteLearner) { try { await rawApi.deleteLearner(id); } catch { /* an empty save left on the server */ } }
      const said = [LEVEL_KEY, SHARE_KEY, CLASS_KEY].map((key) => [key, readSlot(key)]); // round 218: the level said stays (and the class)
      const keptSource = source ?? undefined;
      clearSlot(baseStorage, slot, { current: true });
      setSlotLanguage(baseStorage, slot, code, keptSource);
      for (const [key, value] of said) if (value) { try { storage?.setItem?.(key, value); } catch { /* private mode */ } }
      reload();
      return true;
    };
    let languagesRead = null;
    const readLanguages = () => {
      if (languagesRead || !rawApi.getHealth) return languagesRead;
      languagesRead = rawApi.getHealth()
        .then((health) => {
          if (!Array.isArray(health?.languages)) return;
          // 2026-12-07: the player's own languages, when the server offers more than English.
          set({ languages: health.languages, sourceLanguages: Array.isArray(health.sourceLanguages) && health.sourceLanguages.length ? health.sourceLanguages : null });
        })
        .catch(() => {})
        .finally(() => { if (!get().languages) languagesRead = null; });
      return languagesRead;
    };
    const backup = async (learnerId) => {
      if (!rawApi.exportSave || !learnerId) return;
      const epoch = requestEpoch;
      try {
        const copy = await rawApi.exportSave(learnerId);
        if (epoch !== requestEpoch || get().learnerId !== learnerId || copy?.save?.learnerId !== learnerId) return;
        try { storage?.setItem?.(BACKUP_KEY, JSON.stringify(copy)); } catch { return; } // no room, or private mode
        set({ savedAt: copy.exportedAt ?? null });
      } catch { /* the next one will do */ }
    };
    const siteIndexOf = (encounterId) => get().dungeon.sites.findIndex((site) => site.encounterId === encounterId);
    const indexOfSite = (siteId) => get().dungeon.sites.findIndex((site) => site.id === siteId);
    const clearedAt = (index, progress = get().progress) => Boolean(progress?.sites?.[get().dungeon.sites[index]?.id]?.cleared);

    // The camera is there: the dialogue opens once the site's encounter is loaded, or the site card at once when no
    // conversation was asked for (a cleared site).
    const maybeOpen = () => {
      const s = get();
      if (!MOVING.has(s.phase) || !s.cameraArrived) return;
      const site = s.dungeon.sites[s.siteIndex];
      if (s.arrival === 'site') set({ phase: 'site' });
      else if (s.encounter && s.encounter.encounterId === site?.encounterId) set({ phase: 'encounter' });
    };

    // A server from before round 119 answers without the player's position.
    const usable = (view) => typeof view?.progress?.at === 'string' && Boolean(view.progress.sites);
    // Round 121 (critique 1.1): the newest experience is the highest, so an older reply cannot put older XP back.
    // Returns the new level when this reply raised it, null otherwise.
    const takeProgression = (incoming) => {
      if (!incoming || !Number.isInteger(incoming.xp) || !Number.isInteger(incoming.level)) return null;
      const current = get().progression;
      if (current && incoming.xp < current.xp) return null;
      set({ progression: incoming });
      return current && incoming.level > current.level ? incoming.level : null;
    };
    // Round 133: what the world map shows of a dungeon's run.
    const runOf = (of, progress) => ({ cleared: of.sites.filter((site) => progress.sites[site.id]?.cleared).length, total: of.sites.length, complete: Boolean(progress.complete) });
    const takeView = (view) => {
      // Round 156: with the narrator's passage for the site the player stands at (null from a server before it).
      set({ progress: view.progress, narration: view.narration ?? null, dungeon: mergeDungeon(dungeon, view.dungeon), runs: { ...get().runs, [dungeon.id]: runOf(dungeon, view.progress) } });
      takeProgression(view.progression);
    };
    // The runs of the dungeons the player is not in, for the world map's counts. Nothing waits for them.
    const readOtherRuns = (learnerId) => {
      const epoch = requestEpoch;
      for (const other of bundled.values()) {
        if (other.id === dungeon.id) continue;
        api.getDungeon(learnerId, other.id).then((view) => {
          // Not for the dungeon the player has entered meanwhile: its own read is the newer one.
          if (epoch !== requestEpoch || get().learnerId !== learnerId || !usable(view) || other.id === dungeon.id) return;
          set({ runs: { ...get().runs, [other.id]: runOf(other, view.progress) } });
          takeProgression(view.progression);
        }).catch(() => {});
      }
    };

    // A review's reply: its result with what it earned (round 121), and the map again if it raised the level.
    const tookReview = (result, learnerId) => {
      const levelUp = takeProgression(result.progression);
      set({
        reviewResult: { ...result.result, xpGained: Number.isInteger(result.xpGained) ? result.xpGained : 0, levelUp },
        spellbook: withSpellbook(result.spellbook), reviewChallenge: null, isLoading: false,
      });
      if (levelUp) refreshProgress(learnerId);
      backup(learnerId); // round 144
    };

    // Review 1 (R1.2): a read that a reset, new settings or a newer read has overtaken is dropped.
    const refreshProgress = async (learnerId) => {
      const request = ++progressRequest;
      const epoch = requestEpoch;
      const asked = dungeon;
      try {
        const view = await api.getDungeon(learnerId, asked.id);
        if (request !== progressRequest || epoch !== requestEpoch || asked !== dungeon || get().learnerId !== learnerId || !usable(view)) return null;
        takeView(view);
        return view.progress;
      } catch { return null; }
    };

    // Round 120: the party is read beside the map, when its panel opens and after a member's conversation resolves.
    // A reply that a newer read or a recruit has overtaken is dropped.
    const refreshParty = async (learnerId) => {
      const request = ++partyRequest;
      const epoch = requestEpoch;
      try {
        const data = await api.getParty(learnerId);
        if (request !== partyRequest || epoch !== requestEpoch || get().learnerId !== learnerId || !Array.isArray(data?.party)) return;
        set({ party: data.party });
      } catch { /* the party the store holds stays */ }
    };

    // Every Spellbook from a reply goes through here (review 1, R1.4).
    const withSpellbook = (spellbook) => { spellbookVersion += 1; return spellbook; };

    // Review 1 of round 120 (R1.1): a Talk the player walked away from is no longer starting.
    const quiet = { encounter: null, encounterLoading: false, partyStarting: null, siteError: null, assessment: null, xpGained: 0, levelUp: null, closedObjectives: 0, view: 'dialogue', draft: '', pendingInput: null, roadAhead: false, roadTalkWanted: false, roadReady: null }; // round 229: and a road conversation started ahead
    const showVictory = () => set({ ...quiet, phase: 'victory', cameraArrived: false });

    // The camera sets off to site `index` (from site `walkFrom`, or down from wherever it is). A site that is not
    // cleared opens its conversation on arrival; a cleared one opens the site card.
    const setOff = (index, walkFrom, progress = get().progress) => {
      const talk = !clearedAt(index, progress);
      set({ ...quiet, phase: walkFrom === null ? 'approach' : 'walk', siteIndex: index, walkFrom, cameraArrived: false, arrival: talk ? 'encounter' : 'site', error: null });
      return talk;
    };

    // Starts the conversation of the site the player stands at (the server knows which) and takes the site from the
    // reply.
    // Returns the start of the site's conversation, when there is one to wait for.
    const resumeOnce = (entered) => {
      if (resumed || entered !== openedWith) return undefined;
      resumed = true;
      const { progress } = get();
      if (!progress) return undefined;
      if (progress.complete) { showVictory(); return undefined; }
      if (progress.clearedSiteIds.length > 0 || progress.visitedSiteIds.length > 1) {
        if (setOff(indexOfSite(progress.at), null, progress)) return loadSite();
      }
      return undefined;
    };
    const loadSite = async ({ restart = false } = {}) => {
      const { learnerId } = get();
      if (!learnerId) return;
      const request = ++siteRequest;
      const epoch = requestEpoch;
      const stale = () => request !== siteRequest || epoch !== requestEpoch;
      set({ encounterLoading: true, siteError: null, error: null });
      const startSite = (again) => api.startEncounter(learnerId, { dungeonId: dungeon.id, restart: again, immersion: immersionOf(get()) });
      try {
        let result;
        try { result = await startSite(restart); }
        catch (error) {
          // A conversation from outside the dungeon (the old client's, the market's) is in the way. The dungeon is
          // this client's only screen, so it is replaced.
          if (restart || error.code !== 'CONVERSATION_UNDER_WAY' || stale()) throw error;
          result = await startSite(true);
        }
        if (stale()) return;
        const patch = { encounter: result.encounter, spellbook: withSpellbook(result.spellbook), encounterLoading: false, assessment: null, closedObjectives: 0, draft: '', pendingInput: null };
        const index = siteIndexOf(result.encounter.encounterId);
        // Another tab moved the player: the camera goes to the site the server started.
        const elsewhere = index >= 0 && index !== get().siteIndex;
        if (elsewhere) Object.assign(patch, { siteIndex: index, phase: 'approach', walkFrom: null, cameraArrived: false, arrival: 'encounter' });
        set(patch);
        if (elsewhere) refreshProgress(learnerId); // the map this store holds is the other tab's past
        // "Talk" on the site card: the camera is already there.
        if (get().phase === 'site' && index === get().siteIndex) set({ phase: 'encounter' });
        else maybeOpen();
      } catch (error) {
        if (stale()) return;
        // A failed start on the way to a site shows in the travel caption, with a retry. A failed Start over or Talk
        // leaves the player where they are, and the banner says so (review 1, R1.5).
        if (get().phase === 'encounter') set({ error: `The conversation could not start over: ${error.message}`, encounterLoading: false });
        else if (get().phase === 'site') set({ error: `The conversation could not start: ${error.message}`, encounterLoading: false });
        else set({ siteError: error.message, encounterLoading: false });
      }
    };

    return {
      // Round 144: Journathan Returns (roadSlice.js).
      ...createRoadSlice({
        set, get, api, quiet, withSpellbook, takeProgression, backup, storage, veil,
        guard: { epoch: () => requestEpoch, site: () => siteRequest, bumpSite: () => { siteRequest += 1; return siteRequest; } },
      }),
      savedAt: null, // when this browser's copy of the save was last written (the server's clock)
      saveStore: null, // round 146: where the server keeps its saves (its health check's `saves`), read when Settings opens
      settings: loadSettings(storage),
      display: displayOf(),
      settingsOpen: false,
      learnerId: null,
      language: null,
      // Round 181: the languages the server plays ({ code, name, tag }), from its health check; null until read.
      languages: null,
      // 2026-12-07 (the owner): the player's own languages the server offers ({ code, name, tag }), or null for English
      // alone; and the language a new game's title has just been told, while it asks the player's own language.
      sourceLanguages: null,
      pendingLanguage: null,
      sourceSaid: !freshGame || readSlot(SOURCE_SAID_KEY) === '1',
      freshGame,
      // Whether a new game's language has been chosen: its title asks the language first, then the level.
      languageSaid: !freshGame || readSlot(LANGUAGE_SAID_KEY) === '1',
      dungeon,
      atlas,
      legacy: Object.fromEntries([...bundled, ...gates.map((entry) => [entry.id, entry])]), // round 160: the bundled dungeons by id: the road's gates are played in them (round 218: and Angkor Wat, which only a gate opens)
      enterable: [...bundled.keys()], // round 133: the dungeons this client holds; a place opens only one of these
      runs: {}, // round 133: { [dungeonId]: { cleared, total, complete } }, as far as the server has been read
      progress: null,
      breathingNow: false, // round 214: the breathing is being drawn over the conversation panel
      introsTold: introsToldIn(storage), // the waiting games whose card this slot has shown (intros.js)
      narration: null, // round 156: the narrator's passage for the dungeon site the player stands at
      progression: null, // round 121: { xp, level, levelStartsAt, nextLevelAt }, or null with a server that sends none
      xpGained: 0, // what the last answer earned
      levelUp: null, // the level the last answer or review reached, if it raised it
      party: [], // round 120: the server's list of members
      partyReturn: null, // the phase a party conversation returns to
      partyStarting: null, // the conversation Talk has asked the server for
      recruiting: false,
      phase: 'attract',
      siteIndex: startIndex(dungeon),
      walkFrom: null,
      cameraArrived: false,
      arrival: 'encounter', // what the camera's arrival opens: the conversation, or the site card ('site')
      travelling: false, // a move is with the server
      connection: 'idle', // idle | connecting | ready | offline
      serverProblem: null,
      starting: false,
      encounter: null,
      encounterLoading: false,
      siteError: null,
      spellbook: emptySpellbook,
      view: 'dialogue', // dialogue | spellbook | review
      reviewChallenge: null,
      reviewResult: null,
      assessment: null,
      // Round 116: what the camera follows in a conversation. closedObjectives counts the objectives closed in it,
      // and beat numbers each verdict ({ id, kind }: 'pass', 'fail' or 'resolved').
      closedObjectives: 0,
      chatKey: null, // round 174: chatKeyOf the complete conversation the player keeps chatting in
      beat: null,
      fightBeat: null, // 2026-12-06 (the owner): the beat whose exchange of the duel is being watched now
      foughtBeat: null, // and the last one watched to its end
      // 2026-12-07 (the owner): duel turns in a row whose answer asked no question, and whether the nudge to ask one is
      // up (QuestionNudge in DungeonScreen.jsx). Two in a row raise it, once the turn's exchange has been played.
      noQuestionTurns: 0,
      questionNudge: false,
      draft: '',
      pendingInput: null,
      isLoading: false,
      error: null,

      // Round 178: save slots. Switching stores the choice and reloads the page into that slot; an empty slot starts a
      // new game there. A slot other than the one in use can be emptied.
      slot,
      slotsOpen: false,
      saveSlots: [],
      openSlots: () => {
        set({ slotsOpen: true, saveSlots: slotSummaries(baseStorage) });
        if (!get().languages) readLanguages();
      },
      closeSlots: () => set({ slotsOpen: false }),
      // Round 181: an empty slot's new game is played in `language` (a code), when one is given.
      switchSlot: (next, language = null) => {
        if (next === slot) { set({ slotsOpen: false }); return false; }
        if (!chooseSlot(baseStorage, next)) return false;
        if (language && !learnerOf(baseStorage, next)) setSlotLanguage(baseStorage, next, language);
        reload();
        return true;
      },
      // Round 179: a slot deleted: its save is removed from the server, then from this browser. The slot in use is
      // started over: deleted the same way, and the page reloads into a new game in it. A server that cannot be
      // reached leaves its copy (unreachable from this browser); the slot is emptied all the same.
      // Round 181: the slot in use starts over in `language`, when one is given.
      deleteSlot: async (which, language = null) => {
        const id = learnerOf(baseStorage, which);
        let serverDeleted = !id;
        if (id && rawApi.deleteLearner) {
          try { await rawApi.deleteLearner(id); serverDeleted = true; } catch { serverDeleted = false; }
        }
        const done = clearSlot(baseStorage, which, { current: true });
        if (done && which === slot) {
          if (language) setSlotLanguage(baseStorage, which, language);
          reload();
          return { done, serverDeleted, reloading: true };
        }
        set({ saveSlots: slotSummaries(baseStorage) });
        return { done, serverDeleted, reloading: false };
      },
      // Round 181: on the title of a new game, the language it is played in. The empty learner the page made on load
      // is removed from the server (in its own language), and the page reloads into a new game in the language chosen.
      // The language the game already has is chosen in place: the title goes on to the level, with no reload.
      // 2026-12-07 (the owner): with more than one language of the player's own on offer, the title asks it next
      // (chooseSource) and the game is made once both are said.
      chooseLanguage: async (code) => {
        if (!get().freshGame || !code) return false;
        if (get().sourceLanguages?.length) { set({ pendingLanguage: code }); return false; }
        return startIn(code, null);
      },
      chooseSource: async (source) => {
        const { freshGame, pendingLanguage, language } = get();
        if (!freshGame || !source) return false;
        return startIn(pendingLanguage ?? language?.code ?? readSlot(LANGUAGE_KEY), source);
      },
      // Back from a new game's level to its language.
      changeLanguage: () => {
        if (!get().freshGame) return;
        try { storage?.removeItem?.(LANGUAGE_SAID_KEY); storage?.removeItem?.(SOURCE_SAID_KEY); } catch { /* private mode */ }
        set({ languageSaid: false, sourceSaid: false, pendingLanguage: null });
      },
      setDraft: (draft) => set({ draft }),
      clearError: () => set({ error: null }),

      // Recovers the learner and the run. A run under way resumes at the site the player stands at and a finished one
      // on the victory screen. With no server, the title, the world map and the temple map still work and
      // serverProblem says why.
      initialize: () => {
        if (initializationPromise) return initializationPromise;
        const epoch = ++requestEpoch;
        initializationPromise = (async () => {
          const problem = settingsProblem(get().settings, { sameOrigin });
          if (problem) {
            set({ connection: 'offline', serverProblem: problem });
            initializationPromise = null;
            return;
          }
          set({ connection: 'connecting', serverProblem: null });
          try {
            const storedId = storage?.getItem?.(LEARNER_KEY) || null;
            const identity = await api.createLearner(storedId);
            if (epoch !== requestEpoch) return;
            try { storage?.setItem?.(LEARNER_KEY, identity.learnerId); } catch { /* private mode: a new learner next time */ }
            // Round 181: the slot remembers the language its game is in, so a change of the server's default leaves it.
            if (identity.language?.code && !readSlot(LANGUAGE_KEY)) { try { storage?.setItem?.(LANGUAGE_KEY, identity.language.code); } catch { /* private mode */ } }
            if (Array.isArray(identity.languages)) set({ languages: identity.languages, sourceLanguages: Array.isArray(identity.sourceLanguages) && identity.sourceLanguages.length ? identity.sourceLanguages : null });
            setNarratorLanguage(identity.language?.source?.code ?? 'en'); // 2026-12-07: German narration, a German storyteller
            // Round 144: the server did not know this learner and has made an empty save for the id. If this browser
            // keeps a copy of that learner's save, it goes back in its place.
            const copy = readBackup();
            let restored = false;
            if (identity.recovered === false && storedId && copy?.save.learnerId === identity.learnerId && rawApi.restoreSave) {
              try { await rawApi.restoreSave({ ...copy, replace: true }); restored = true; } catch { /* the new, empty run stays */ }
              if (epoch !== requestEpoch) return;
            }
            set({ savedAt: copy?.save.learnerId === identity.learnerId ? (copy.exportedAt ?? null) : null, ...(restored ? { error: RUN_RESTORED } : {}) });
            const asked = dungeon;
            const view = await api.getDungeon(identity.learnerId, asked.id);
            if (epoch !== requestEpoch) return;
            if (!usable(view)) throw new Error(OLD_SERVER);
            set({ learnerId: identity.learnerId, language: identity.language ?? null, connection: 'ready' });
            if (bundled.size > 1) readOtherRuns(identity.learnerId);
            // Round 133: the player entered another place while the server was answering. Its run is read instead.
            if (asked !== dungeon) {
              if (api.getParty) refreshParty(identity.learnerId);
              await refreshProgress(identity.learnerId);
              return;
            }
            takeView(view);
            if (api.getParty) refreshParty(identity.learnerId); // beside the map; the title does not wait for it
            // Round 175: the title screen is Journathan Returns's. While it is up the road is read (and, for a new player,
            // made on the landscape the title shows), so that the world is loaded by the time the player starts.
            // A dungeon's run resumes when its place is entered from the world map.
            if (get().phase === 'attract' && get().mode !== 'road') get().preloadRoad();
          } catch (error) {
            if (epoch === requestEpoch) set({ connection: 'offline', serverProblem: error.message });
            initializationPromise = null;
          }
        })();
        return initializationPromise;
      },

      enter: () => { if (get().phase === 'attract') set({ phase: 'world' }); },
      // The world map: only a place whose dungeon this client holds can be entered. Round 133: entering another
      // place than the one the player is in switches the dungeon. Replies still on their way belong to the place
      // left and are dropped, the new place's run is read, and the place is remembered for the next visit.
      enterPlace: (placeId) => {
        const s = get();
        if (s.phase !== 'world') return;
        if (!s.atlas) { set({ phase: 'overview' }); return resumeOnce(dungeon); }
        const place = s.atlas.places.find((candidate) => candidate.id === placeId);
        const next = place?.dungeonId ? bundled.get(place.dungeonId) : null;
        if (!next) return;
        if (next !== dungeon) {
          dungeon = next;
          siteRequest += 1;
          progressRequest += 1;
          runEpoch += 1;
          set({ ...quiet, dungeon, progress: null, narration: null, siteIndex: startIndex(dungeon), walkFrom: null, cameraArrived: false, arrival: 'encounter', travelling: false, starting: false, partyReturn: null, error: null });
          if (s.learnerId) refreshProgress(s.learnerId);
        }
        try { storage?.setItem?.(PLACE_KEY, place.id); } catch { /* private mode: the first dungeon next time */ }
        set({ phase: 'overview' });
        return resumeOnce(next);
      },
      toWorld: () => { if (get().phase === 'overview') set({ phase: 'world' }); },

      // The temple map's main button: down to the site the player stands at.
      start: async () => {
        if (get().phase !== 'overview' || get().starting) return;
        set({ starting: true });
        let talk = false;
        try {
          if (get().connection !== 'ready') await get().initialize();
          if (get().connection !== 'ready' || get().phase !== 'overview') return;
          // Round 133: just after a change of place the run may not be read yet.
          if (!get().progress) await refreshProgress(get().learnerId);
          if (get().phase !== 'overview') return;
          const { progress } = get();
          talk = setOff(Math.max(0, indexOfSite(progress?.at)), null);
        } finally { set({ starting: false }); }
        if (talk) await loadSite();
      },

      // A walk to a neighbouring site the server calls reachable. A conversation the store still holds is left
      // behind (critique 1.1); one the server alone holds (a reload) is left on its refusal.
      travel: async (siteId) => {
        const s = get();
        const open = s.phase === 'overview' || s.phase === 'site' || (s.phase === 'encounter' && s.encounter?.state === 'resolved') || (MOVING.has(s.phase) && Boolean(s.siteError));
        const target = indexOfSite(siteId);
        // Not while a site start is with the server (Talk on the site card): its reply would find the player gone.
        if (!open || s.travelling || s.encounterLoading || !s.learnerId || target < 0 || !siteStatesOf(s)[siteId]?.reachable) return;
        const learnerId = s.learnerId;
        const epoch = requestEpoch;
        const from = indexOfSite(s.progress.at);
        const run = runEpoch;
        const current = () => epoch === requestEpoch && run === runEpoch && get().learnerId === learnerId;
        const move = (leave) => api.moveDungeon(learnerId, dungeon.id, { siteId, ...(leave ? { leave: true } : {}) });
        set({ travelling: true, error: null });
        siteRequest += 1; // a site start still in flight belongs to the place the player is leaving
        progressRequest += 1;
        try {
          let view;
          try { view = await move(s.encounter?.state === 'ongoing'); }
          catch (error) {
            if (error.code !== 'CONVERSATION_UNDER_WAY' || !current()) throw error;
            view = await move(true);
          }
          if (!current()) return;
          if (!usable(view)) throw new Error(OLD_SERVER);
          progressRequest += 1;
          takeView(view);
          const talk = setOff(target, from < 0 || from === target ? null : from, view.progress);
          set({ travelling: false });
          if (talk) await loadSite();
        } catch (error) {
          if (!current()) return;
          set({ error: error.message, travelling: false });
          await refreshProgress(learnerId);
        } finally { if (epoch === requestEpoch && get().learnerId === learnerId && get().travelling) set({ travelling: false }); }
      },

      // From a site (its card, a resolved conversation, a start that failed) up to the temple map.
      openMap: () => {
        const s = get();
        if (s.phase === 'site' || (s.phase === 'encounter' && s.encounter?.state === 'resolved') || (MOVING.has(s.phase) && Boolean(s.siteError))) {
          siteRequest += 1;
          set({ ...quiet, phase: 'overview', cameraArrived: false });
          // The map is read again: the read after the last answer may have failed, and the map would show its past.
          if (s.learnerId) refreshProgress(s.learnerId);
        }
      },

      // Out of a conversation under way, to the site card. The store keeps the conversation for "Back to the conversation".
      leaveConversation: () => {
        const s = get();
        if (s.phase === 'encounter' && s.encounter?.state === 'ongoing' && !s.isLoading) set({ phase: 'site', assessment: null, error: null });
      },

      // The site card's Talk: back into the conversation the store holds, or a start (a cleared site's from its first line).
      talk: async () => {
        const s = get();
        if (s.phase !== 'site' || s.encounterLoading) return;
        const site = s.dungeon.sites[s.siteIndex];
        if (s.encounter?.state === 'ongoing' && s.encounter.encounterId === site?.encounterId) { set({ phase: 'encounter', error: null }); return; }
        await loadSite();
      },

      // Called by the 3D view when the camera reaches the site (at once, with no WebGL).
      onCameraArrived: () => {
        if (!MOVING.has(get().phase) || get().cameraArrived) return;
        set({ cameraArrived: true });
        maybeOpen();
      },

      retrySite: () => loadSite(),
      // The site's conversation again from its first line.
      restartSite: async () => {
        if (get().phase !== 'encounter' || get().encounterLoading) return;
        await loadSite({ restart: true });
      },

      // Round 120: a saveable character whose site is cleared joins the party. The reply holds the whole party.
      recruit: async (encounterId) => {
        const { learnerId, recruiting } = get();
        if (!learnerId || recruiting || typeof encounterId !== 'string') return;
        const epoch = requestEpoch;
        const sent = partyRequest;
        set({ recruiting: true, error: null });
        try {
          const result = await api.recruit(learnerId, encounterId);
          if (epoch !== requestEpoch || get().learnerId !== learnerId) return;
          set({ recruiting: false });
          // Review 1 of round 120 (R1.2): a read that started after this request was sent may be newer than its reply
          // (a conversation finished meanwhile), so the party is read again instead of taking the reply.
          if (sent !== partyRequest) { await refreshParty(learnerId); return; }
          partyRequest += 1; // a read sent before this reply shows the party without the new member
          set({ party: result.party });
        } catch (error) {
          if (epoch === requestEpoch && get().learnerId === learnerId) set({ error: error.message, recruiting: false });
        }
      },

      openParty: () => {
        set({ view: 'party', reviewChallenge: null, reviewResult: null, error: null });
        const { learnerId } = get();
        if (learnerId && api.getParty) refreshParty(learnerId);
      },

      // A conversation with a party member, from anywhere outside a conversation. The camera stays where it is.
      talkTo: async (member) => {
        const s = get();
        const resolvedSite = s.phase === 'encounter' && s.encounter?.state === 'resolved';
        const outside = ['attract', 'world', 'overview', 'site', 'victory'].includes(s.phase) || resolvedSite;
        // Not while the store holds a site conversation under way (the player left it for the site's card).
        if (!outside || !s.learnerId || !member?.conversationId || s.encounterLoading || s.travelling || s.encounter?.state === 'ongoing') return;
        const learnerId = s.learnerId;
        const atGoal = s.dungeon.sites[s.siteIndex]?.id === s.dungeon.goal;
        const partyReturn = resolvedSite ? (atGoal ? 'victory' : 'site') : s.phase;
        const request = ++siteRequest;
        const epoch = requestEpoch;
        const stale = () => request !== siteRequest || epoch !== requestEpoch || get().learnerId !== learnerId;
        set({ encounterLoading: true, partyStarting: member.conversationId, error: null });
        try {
          const result = await api.startEncounter(learnerId, { encounterId: member.conversationId, immersion: immersionOf(get()) });
          if (stale()) return;
          // Review 1 of round 120 (R1.3): the Party panel closes; a Spellbook or a review opened meanwhile stays open.
          const closing = get().view === 'party';
          set({
            ...quiet, phase: 'party', partyReturn, encounter: result.encounter, spellbook: withSpellbook(result.spellbook), error: null,
            ...(closing ? { reviewChallenge: null, reviewResult: null } : { view: get().view }),
          });
        } catch (error) {
          if (!stale()) set({ error: error.message, encounterLoading: false, partyStarting: null });
        }
      },

      // The party conversation again from its first line.
      restartParty: async () => {
        const s = get();
        if (s.phase !== 'party' || !s.encounter || s.encounterLoading || s.isLoading) return;
        const learnerId = s.learnerId;
        const request = ++siteRequest;
        const epoch = requestEpoch;
        set({ encounterLoading: true, error: null });
        try {
          const result = await api.startEncounter(learnerId, { encounterId: s.encounter.encounterId, restart: true, immersion: immersionOf(get()) });
          if (request !== siteRequest || epoch !== requestEpoch) return;
          set({ encounter: result.encounter, spellbook: withSpellbook(result.spellbook), encounterLoading: false, assessment: null, closedObjectives: 0, draft: '', pendingInput: null });
        } catch (error) {
          if (request === siteRequest && epoch === requestEpoch) set({ error: `The conversation could not start over: ${error.message}`, encounterLoading: false });
        }
      },

      // Back to where the party conversation was opened. The store drops its copy; an unfinished one stays on the
      // server until another conversation starts (critique 1.2).
      leaveParty: () => {
        const s = get();
        if (s.phase !== 'party' || s.isLoading) return;
        siteRequest += 1;
        const back = s.partyReturn ?? 'overview';
        set({ ...quiet, phase: back, partyReturn: null, ...(back === 'victory' ? { cameraArrived: false } : {}) });
      },

      // After the goal's encounter resolves: out to the victory screen.
      leaveTemple: () => {
        const s = get();
        if (s.phase === 'encounter' && s.encounter?.state === 'resolved' && s.dungeon.sites[s.siteIndex]?.id === s.dungeon.goal) showVictory();
      },
      // The victory screen's other way out: the finished run stays open (critique 1.3).
      stay: () => { if (get().phase === 'victory' && !get().isLoading) set({ phase: 'overview' }); }, // not while Play again is with the server

      playAgain: async () => {
        const { learnerId, isLoading } = get();
        if (!learnerId || isLoading) return;
        const epoch = requestEpoch;
        const current = () => epoch === requestEpoch && get().learnerId === learnerId; // review 1 (R1.3): not after new settings
        set({ isLoading: true, error: null });
        try {
          const view = await api.resetDungeon(learnerId, dungeon.id);
          if (!current()) return;
          siteRequest += 1;
          progressRequest += 1; // a read of the finished run still in flight must not undo the reset (R1.2)
          runEpoch += 1; // nor a move made in it
          if (!usable(view)) throw new Error(OLD_SERVER);
          takeView(view);
          set({ ...quiet, phase: 'world', siteIndex: Math.max(0, indexOfSite(view.progress.at)), walkFrom: null, cameraArrived: false, isLoading: false });
        } catch (error) { if (current()) set({ error: error.message, isLoading: false }); }
      },

      openSettings: () => {
        set({ settingsOpen: true });
        get().readSaveStore();
      },
      // Round 146: where the server keeps its saves (its health check, which needs no token), for the guide beside
      // "Your save". A server that does not answer, or one from before round 145, leaves it unknown. Read when Settings
      // opens and again when new settings are saved; never without a server to ask.
      readSaveStore: () => {
        if (!rawApi.getHealth || settingsProblem(get().settings, { sameOrigin })) { set({ saveStore: null }); return; }
        const epoch = requestEpoch;
        rawApi.getHealth().then((health) => { if (epoch === requestEpoch) set({ saveStore: health?.saves ?? null }); }, () => { if (epoch === requestEpoch) set({ saveStore: null }); });
      },
      closeSettings: () => set({ settingsOpen: false }),
      // Round 117: a display preference. It makes no request and leaves the run and the conversation alone.
      setPanelOpacity: (value) => set({ display: persist({ ...get().display, panelOpacity: value }) }),
      // Round 125: tilt to look, another display preference.
      // Round 126: whether the characters read their lines aloud.
      setVoices: (on) => set({ display: persist({ ...get().display, voices: on !== false }) }),
      // Round 196: whether the narrator reads aloud too.
      setNarrator: (on) => set({ display: persist({ ...get().display, narrator: on !== false }) }),
      // Round 208: the hosted narrator's voice.
      setNarratorVoice: (voice) => set({ display: persist({ ...get().display, narratorVoice: voice }) }),
      // Round 127: whether the ambient music plays.
      setMusic: (on) => set({ display: persist({ ...get().display, music: on !== false }) }),
      // Round 172: one of the Audio volumes ('master', 'music', 'effects' or 'voice'), 0 to 1.
      setVolume: (channel, value) => set({ display: persist({ ...get().display, volume: { ...volumesOf(get().display?.volume), [channel]: clampVolume(value, VOLUME_DEFAULTS[channel]) } }) }),
      // Round 148: how much of a character's lines is in the language being learned; sent with each start and answer.
      setImmersion: (value) => set({ display: persist({ ...get().display, immersion: clampImmersion(value), immersionAuto: false }) }),
      // Round 216: the level said on the title; it sets the share of the language and takes the slider's place.
      setLevel: (id) => {
        const level = LEVELS.find((entry) => entry.id === id);
        if (!level) return;
        try { storage?.setItem?.(LEVEL_KEY, level.id); } catch { /* private mode: kept for this page only */ }
        set({ display: persist({ ...get().display, level: level.id, immersion: level.share, immersionAuto: false }) });
      },
      // 2026-12-06 (the owner): the player's class, said on a new game's title or changed from the menu's Class. Its
      // game is the one played in a duel while a reply is awaited (the Knight's Word Slash, the Ninja's Word Pop 3D).
      setHeroClass: (id) => {
        const chosen = CLASSES.find((entry) => entry.id === id);
        if (!chosen) return;
        try { storage?.setItem?.(CLASS_KEY, chosen.id); } catch { /* private mode: kept for this page only */ }
        // Settings no longer switches the games off; a "Nothing" kept from before ends with a class chosen.
        set({ heroClass: chosen.id, ...(get().display?.breathing === false ? { display: persist({ ...get().display, breathing: true }) } : {}) });
      },
      heroClass: classNow(),
      classesOpen: false,
      openClasses: () => set({ classesOpen: true }),
      closeClasses: () => set({ classesOpen: false }),
      // Round 177: whether the share follows the learner's level (the stage's share) instead of the slider.
      setImmersionAuto: (on) => set({ display: persist({ ...get().display, immersionAuto: on !== false }) }),
      // Round 129: beginner mode, sent with each answer.
      setBeginner: (on) => set({ display: persist({ ...get().display, beginner: on !== false }) }),
      // Round 153: strict or light checking of answers, sent with each answer.
      setLight: (on) => set({ display: persist({ ...get().display, light: on === true }) }), // 2026-12-05: strict is the default again
      setFollow: (on) => set({ display: persist({ ...get().display, follow: on !== false }) }),
      setWordReveal: (on) => set({ display: persist({ ...get().display, wordReveal: on !== false }) }),
      // The owner (2026-12-05): Minimalist (no narration; the lines in the hosted voice) and Absurdist. The server reads
      // both from every request's X-ParaLLang-Style (api/encounter.js), so the next line follows the change.
      setMinimalist: (on) => set({ display: persist({ ...get().display, minimalist: on !== false }) }),
      setAbsurdist: (on) => set({ display: persist({ ...get().display, absurdist: on === true }) }),
      setGlitch: (on) => set({ display: persist({ ...get().display, glitch: on === true }) }), // round 205
      setCloaks: (on) => set({ display: persist({ ...get().display, cloaks: on === true }) }), // 2026-12-05
      // 2026-12-06 (the owner): the minigames' old look (the placard on the chest, cream answer boxes), a developer switch.
      setClassicGames: (on) => set({ display: persist({ ...get().display, classicGames: on === true }) }),
      setDev: (on) => set({ display: persist({ ...get().display, dev: on === true }) }), // round 213: developer mode
      // Round 214: the breathing while a reply is on its way.
      // 2026-12-06 (the owner): the panel stays away while an answer's exchange of the duel is played (EncounterSheet).
      startFight: (id) => { if (get().fightBeat !== id) set({ fightBeat: id }); },
      noteTurnQuestion: (asked) => {
        if (asked) { set({ noQuestionTurns: 0 }); return; }
        const turns = get().noQuestionTurns + 1;
        set(turns >= QUESTION_NUDGE_TURNS ? { noQuestionTurns: 0, questionNudge: true } : { noQuestionTurns: turns });
      },
      dismissQuestionNudge: () => set({ questionNudge: false }),
      endFight: (id) => { if (get().fightBeat === id || get().foughtBeat !== id) set({ fightBeat: get().fightBeat === id ? null : get().fightBeat, foughtBeat: id }); },
      setBreathingNow: (on) => { if (get().breathingNow !== (on === true)) set({ breathingNow: on === true }); }, // while it is drawn: nothing is written over it
      setBreathing: (on) => {
        set({ display: persist({ ...get().display, breathing: on !== false }) });
        if (on === false && get().roadBreathing) get().roadBreathed(); // round 218: switched off mid-walk, it ends now
      },
      // Round 227: "While you wait": 'meditation', 'invaders' or 'none' (the breathing's switch is then off; the mode is kept).
      setWaitMode: (value) => {
        const on = value !== 'none';
        const display = get().display;
        set({ display: persist({ ...display, breathing: on, waitMode: on ? waitModeOf(value) : waitModeOf(display?.waitMode) }) });
        if (!on && get().roadBreathing) get().roadBreathed();
      },
      // A waiting game's card (intros.js) was shown: this slot does not show it again.
      tellIntro: (event) => {
        if (get().introsTold.includes(event)) return;
        const introsTold = [...get().introsTold, event];
        try { storage?.setItem?.(INTROS_KEY, JSON.stringify(introsTold)); } catch { /* private mode: shown again next time */ }
        set({ introsTold });
      },
      setTiltLook: (on) => set({ display: persist({ ...get().display, tiltLook: on === true }) }),
      // New settings reconnect: the learner and the run are fetched again from that server.
      // The server no longer knows this learner (see `api` above): everything of the old run is dropped, the learner
      // is created again and the player stands at a new run's start, with a line saying why.
      recoverLostRun: () => {
        if (get().error === RUN_LOST && !get().learnerId) return; // already recovering
        get().saveSettings(get().settings, { notice: RUN_LOST });
      },
      saveSettings: async (values, { notice = null } = {}) => {
        const settings = persistSettings(values, storage);
        const wasRoad = get().mode === 'road';
        requestEpoch += 1;
        siteRequest += 1;
        progressRequest += 1;
        spellbookVersion += 1;
        partyRequest += 1;
        initializationPromise = null;
        const phase = ['attract', 'world'].includes(get().phase) ? get().phase : 'overview';
        set({
          settings, settingsOpen: notice ? get().settingsOpen : false, learnerId: null, language: null, progress: null, narration: null,  runs: {}, connection: 'idle', serverProblem: null, dungeon,
          mode: 'dungeon', road: null, curriculum: null, journey: null, journeyShown: false, journeyLoading: false, journeyRemark: null, roadPhase: 'hub', roadPanel: null, roadError: null, roadResult: null, roadLoading: false, roadTravelling: false, roadEventOpen: false, roadEventLoading: false, roadEventWalk: null, devJumping: false,
          party: [], partyReturn: null, partyStarting: null, recruiting: false,
          progression: null, xpGained: 0, levelUp: null,
          phase, siteIndex: startIndex(dungeon), walkFrom: null, cameraArrived: false, arrival: 'encounter', travelling: false, encounter: null, encounterLoading: false, siteError: null, starting: false,
          spellbook: emptySpellbook, view: 'dialogue', reviewChallenge: null, reviewResult: null, assessment: null, closedObjectives: 0, isLoading: false, error: notice,
          ...(notice ? { draft: '', pendingInput: null } : {}),
        });
        if (get().settingsOpen) get().readSaveStore();
        await get().initialize();
        // Round 144: a player who was on the road is put back on it.
        if (wasRoad && get().connection === 'ready') { set({ phase: 'world' }); await get().enterRoad(); }
      },

      // Round 173: streamlined mode: kept in this browser and told to the server's road.
      setStreamlined: (on) => { set({ display: persist({ ...get().display, streamlined: on !== false }) }); return get().syncRoadMode(); },
      // Round 144: on Journathan Returns, whether the way on is chosen for the player.
      // Round 144: this browser's copy of the save as a file's text (a fresh copy when the server answers), and a
      // copy from a file put on the server in place of whatever it holds for that learner.
      exportCopy: async () => {
        const { learnerId } = get();
        if (learnerId) await backup(learnerId);
        try { return storage?.getItem?.(BACKUP_KEY) ?? null; } catch { return null; }
      },
      importCopy: async (text) => {
        let copy;
        try { copy = JSON.parse(text); } catch { copy = null; }
        if (typeof copy?.save?.learnerId !== 'string') { set({ error: 'That file is not an Journathan Returns save.' }); return false; }
        if (!rawApi.restoreSave) return false;
        try {
          await rawApi.restoreSave({ ...copy, replace: true });
          try { storage?.setItem?.(LEARNER_KEY, copy.save.learnerId); storage?.setItem?.(BACKUP_KEY, JSON.stringify(copy)); } catch { /* private mode */ }
          await get().saveSettings(get().settings, { notice: COPY_LOADED });
          return true;
        } catch (error) { set({ error: `The save could not be loaded: ${error.message}` }); return false; }
      },

      // Device link codes (2026-12-02): a short code for this run, typed on another device to play the same run there.
      // The slot's own settings (level, share of the language, place last entered) go with it.
      linkDevice: async () => {
        const { learnerId } = get();
        if (!learnerId || !rawApi.createLink) return { error: 'There is no game in this slot yet.' };
        const slotSettings = Object.fromEntries([['level', LEVEL_KEY], ['share', SHARE_KEY], ['placeId', PLACE_KEY], ['heroClass', CLASS_KEY]]
          .map(([name, key]) => [name, readSlot(key)]).filter(([, value]) => value));
        try { return await rawApi.createLink(learnerId, slotSettings); }
        catch (error) { return { error: error.message }; }
      },
      // A code from another device: its run is played here from now on. It goes into this slot when this slot's game
      // has not set out yet, else into the first empty slot; a run this browser already holds is switched to. The page
      // reloads into it. The slot is chosen before the code is used, since a code works once.
      joinRun: async (code) => {
        if (!rawApi.redeemLink) return { error: 'This server cannot link devices.' };
        const unstarted = !readSlot(LEARNER_KEY) || readSlot(NEW_GAME_KEY) === '1';
        const empty = Array.from({ length: SLOT_COUNT }, (_, index) => index + 1).find((each) => !learnerOf(baseStorage, each));
        const target = unstarted ? slot : empty;
        if (!target) return { error: 'All three save slots hold games. Delete one, then type the code again.' };
        let run;
        try { run = await rawApi.redeemLink(code); }
        catch (error) { return { error: error.message }; }
        const held = Array.from({ length: SLOT_COUNT }, (_, index) => index + 1).find((each) => learnerOf(baseStorage, each) === run.learnerId);
        if (held) {
          if (held === slot) return { error: 'This slot already plays that game.' };
          chooseSlot(baseStorage, held);
          reload();
          return { reloading: true };
        }
        // This slot's own new game, made when the title came up, is removed from the server as a new language's is.
        const unused = target === slot ? readSlot(LEARNER_KEY) : null;
        if (unused && rawApi.deleteLearner) { try { await rawApi.deleteLearner(unused); } catch { /* an empty save left on the server */ } }
        clearSlot(baseStorage, target, { current: true });
        const into = slottedStorage(baseStorage, target);
        const kept = { [LEARNER_KEY]: run.learnerId, [LANGUAGE_KEY]: run.language, [SOURCE_KEY]: run.source ?? null, [LANGUAGE_SAID_KEY]: '1', [SOURCE_SAID_KEY]: '1', [LEVEL_KEY]: run.slot?.level, [CLASS_KEY]: run.slot?.heroClass, [SHARE_KEY]: run.slot?.share, [PLACE_KEY]: run.slot?.placeId, [BACKUP_KEY]: run.copy ? JSON.stringify(run.copy) : null };
        for (const [key, value] of Object.entries(kept)) if (value) { try { into?.setItem?.(key, value); } catch { /* private mode, or no room for the copy */ } }
        chooseSlot(baseStorage, target);
        reload();
        return { reloading: true, slot: target };
      },

      // Round 174: after a conversation is complete, the player may go on talking; nothing more is counted.
      stopChatting: () => set({ chatKey: null }), // back to the end of the conversation and the way on
      keepChatting: () => { const { encounter } = get(); if (encounter?.state === 'resolved') set({ chatKey: chatKeyOf(encounter), assessment: null }); },

      sendMessage: async (providedText) => {
        const state = get();
        const text = String(providedText ?? state.draft).trim();
        const chat = state.encounter?.state === 'resolved' && state.chatKey === chatKeyOf(state.encounter);
        if (!text || !state.learnerId || !state.encounter || (state.encounter.state !== 'ongoing' && !chat) || state.isLoading) return;
        const learnerId = state.learnerId;
        const encounterId = state.encounter.id;
        const version = state.encounter.version;
        const epoch = requestEpoch;
        set({ isLoading: true, error: null, pendingInput: text, draft: text });
        try {
          // Round 129: beginner mode travels with the answer (the server grades strictly without it).
          // Round 153: so does light mode, in which the server checks nothing; it takes the place of beginner mode.
          const result = await api.sendDialogue(learnerId, { encounterId, version, attemptId: attemptId(), message: text, ...(chat ? { chat: true } : { duel: true, ...(state.encounter.gate !== true && state.display?.light === true ? { light: true } : {}) }), /* 2026-12-05: every answer is an exchange of the duel; round 242: a gate is always strict */ ...(immersionOf(state) !== null ? { immersion: immersionOf(state) } : {}) });
          if (epoch !== requestEpoch || get().learnerId !== learnerId || get().encounter?.version !== version) return;
          // A chat after the end: only the conversation grows.
          if (chat) { set({ encounter: result.encounter, spellbook: withSpellbook(result.spellbook), assessment: null, isLoading: false, pendingInput: null, draft: '' }); return; }
          await get().takeTurn(result, learnerId);
        } catch (error) {
          if (epoch === requestEpoch && get().learnerId === learnerId) set({ error: error.message, isLoading: false, pendingInput: text, draft: text });
        }
      },

      // A turn's answer taken in: the conversation, the Spellbook, experience, and what a resolution changes (the road,
      // the map, the party). Round 257: shared with a Word Pop encounter's finish.
      takeTurn: async (result, learnerId) => {
        // A held pass (said too early in an ordered encounter) closes nothing (round 051).
        const closed = (result.assessment?.objectiveResults ?? []).filter((entry) => entry.passed && !entry.held).length;
        const kind = result.encounter.state === 'resolved' ? 'resolved' : closed > 0 ? 'pass' : 'fail';
        const levelUp = takeProgression(result.progression);
        set({
          encounter: result.encounter, spellbook: withSpellbook(result.spellbook), assessment: result.assessment, isLoading: false, pendingInput: null, draft: '',
          closedObjectives: get().closedObjectives + closed, beat: { id: (get().beat?.id ?? 0) + 1, kind },
          xpGained: Number.isInteger(result.xpGained) ? result.xpGained : 0, levelUp,
        });
        // A finished site conversation changes the map; a finished party conversation changes the party (critique 1.9).
        const resolved = result.encounter.state === 'resolved';
        // Round 144: a conversation of the road changes the road and the curriculum instead.
        if (result.encounter.road) {
          if (resolved) await get().roadFinished(result, learnerId);
          return;
        }
        if (resolved) backup(learnerId);
        const readsMap = resolved && !result.encounter.partyConversation;
        // Round 121 (critique 1.1): a new level may open a seal, so the map is read again whatever earned it.
        if (levelUp && !readsMap) refreshProgress(learnerId);
        if (resolved) await (result.encounter.partyConversation ? refreshParty(learnerId) : refreshProgress(learnerId));
      },

      // Round 257: a Word Pop encounter played to its goal is finished on the server like a resolving turn. (When the
      // model's credit runs out mid-conversation, the server's answer to the turn is the same conversation as Word Pop.)
      finishPop: async (score = {}) => {
        const { learnerId, encounter, isLoading } = get();
        if (!learnerId || !encounter?.pop || encounter.state !== 'ongoing' || isLoading) return;
        const epoch = requestEpoch;
        const version = encounter.version;
        set({ isLoading: true, error: null });
        try {
          const result = await api.finishPop(learnerId, { encounterId: encounter.id, version, attemptId: attemptId(), popped: Number(score.popped) || 0 });
          if (epoch !== requestEpoch || get().learnerId !== learnerId || get().encounter?.version !== version) return;
          await get().takeTurn(result, learnerId);
        } catch (error) {
          if (epoch === requestEpoch && get().learnerId === learnerId) set({ error: error.message, isLoading: false });
        }
      },

      // 2026-12-05 (the owner): a word thrown home in the 3D Word Pop costs the character one more heart. It is sent
      // once the game is over, after the answer's reply has been taken, so it names the conversation as it now is.
      // The turn's verdict stays on the screen, its duel marked with the hit; a hit on the last heart wins.
      duelHit: async (via = 'throw') => { // 'throw' (the 3D Word Pop) or 'slash' (Word Slash)
        const { learnerId, encounter, isLoading } = get();
        if (!learnerId || !encounter?.duel || encounter.duel.void || encounter.state !== 'ongoing' || isLoading || !(encounter.duel.hearts.foe.left > 0)) return; // 2026-12-06: a follower of the void takes no harm
        const epoch = requestEpoch;
        const version = encounter.version;
        try {
          const result = await api.duelHit(learnerId, { encounterId: encounter.id, version, attemptId: attemptId() });
          if (epoch !== requestEpoch || get().learnerId !== learnerId || get().encounter?.version !== version) return;
          const levelUp = takeProgression(result.progression);
          const before = get().assessment;
          const assessment = before
            ? { ...before, duel: { ...(before.duel ?? {}), ...result.assessment.duel, hit: true, hitBy: via }, ...(result.assessment.heartBonus ? { heartBonus: result.assessment.heartBonus } : {}) }
            : result.assessment;
          const resolved = result.encounter.state === 'resolved';
          set({
            encounter: result.encounter, spellbook: withSpellbook(result.spellbook), assessment,
            xpGained: (get().xpGained ?? 0) + (Number.isInteger(result.xpGained) ? result.xpGained : 0), levelUp: levelUp || get().levelUp,
          }); // no new beat: the answer's exchange, played after the game, ends with the character beaten
          if (!resolved) return;
          if (result.encounter.road) { await get().roadFinished(result, learnerId); return; }
          backup(learnerId);
          await (result.encounter.partyConversation ? refreshParty(learnerId) : refreshProgress(learnerId));
        } catch {
          // A hit that cannot be counted (the conversation moved on) is let go: it was a game played while waiting.
        }
      },

      // 2026-12-05 (the owner): a wrong tap in Word Slash lets the character's blow through: the player loses a heart,
      // once an answer, sent once the game is over (before any hit, which may end the conversation).
      duelWound: async () => {
        const { learnerId, encounter, isLoading } = get();
        if (!learnerId || !encounter?.duel || encounter.duel.void || encounter.state !== 'ongoing' || isLoading) return; // 2026-12-06: nor deals any
        const epoch = requestEpoch;
        const version = encounter.version;
        try {
          const result = await api.duelWound(learnerId, { encounterId: encounter.id, version, attemptId: attemptId() });
          if (epoch !== requestEpoch || get().learnerId !== learnerId || get().encounter?.version !== version) return;
          const before = get().assessment;
          const assessment = before ? { ...before, duel: { ...(before.duel ?? {}), ...result.assessment.duel, wound: true } } : result.assessment;
          set({ encounter: result.encounter, spellbook: withSpellbook(result.spellbook), assessment });
        } catch {
          // A wound that cannot be counted (the conversation moved on) is let go, as a hit is.
        }
      },

      revealHelp: async ({ kind, messageId, vocabularyId }) => {
        const { learnerId, encounter, isLoading } = get();
        if (!learnerId || !encounter || isLoading) return;
        const version = encounter.version;
        set({ isLoading: true, error: null });
        try {
          const result = await api.revealHelp(learnerId, { encounterId: encounter.id, version, kind, messageId, vocabularyId });
          if (get().learnerId !== learnerId || get().encounter?.version !== version) return;
          set({ encounter: result.encounter, spellbook: withSpellbook(result.spellbook), isLoading: false });
        } catch (error) { set({ error: error.message, isLoading: false }); }
      },

      // Round 228: the words of Word Pop, the waiting game: the server's (round 234: the whole Spellbook, topped up
      // from the curriculum only when it is too short to play), else the meanings this page's Spellbook shows.
      // They are asked for when a character's line arrives (`prefetchWaitWords`), so the game opens at once.
      loadWaitWords: async () => {
        const early = waitWordsAhead;
        waitWordsAhead = null;
        const words = early ? await early : [];
        return words.length >= 3 ? words : fetchWaitWords();
      },
      prefetchWaitWords: () => { waitWordsAhead = fetchWaitWords(); },
      // Round 232: when each Spellbook word was last popped in Word Pop, kept in this save slot; the game asks the one
      // popped longest ago (or never) first, so it works through the whole Spellbook.
      popSeen: readPopSeen(),
      markPopped: (id) => {
        if (!id) return;
        const popSeen = { ...get().popSeen, [id]: Date.now() };
        try { storage?.setItem?.(POP_SEEN_KEY, JSON.stringify(popSeen)); } catch { /* private mode: this page only */ }
        set({ popSeen });
      },
      // The Spellbook shows the last snapshot at once and the server's when it answers (cards fall due by the clock).
      openSpellbook: () => {
        set({ view: 'spellbook', reviewChallenge: null, reviewResult: null, error: null });
        const { learnerId } = get();
        if (!learnerId || !api.getSpellbook) return;
        const epoch = requestEpoch;
        const version = spellbookVersion;
        api.getSpellbook(learnerId).then((spellbook) => {
          // Not over a newer Spellbook: a read sent before a conversation opened would show its meanings (R1.4).
          const fresh = epoch === requestEpoch && version === spellbookVersion && get().learnerId === learnerId && get().view === 'spellbook';
          if (fresh && spellbook?.cards) set({ spellbook: withSpellbook(spellbook) });
        }).catch(() => {});
      },
      returnToDialogue: () => set({ view: 'dialogue', reviewChallenge: null, reviewResult: null, error: null }),

      startReview: async (vocabularyId) => {
        const { learnerId } = get();
        if (!learnerId) return;
        set({ isLoading: true, error: null, reviewResult: null });
        try {
          const result = await api.createReview(learnerId, vocabularyId);
          set({ reviewChallenge: result.challenge, spellbook: withSpellbook(result.spellbook), view: result.challenge ? 'review' : 'spellbook', isLoading: false });
        } catch (error) { set({ error: error.message, isLoading: false }); }
      },

      submitReview: async (answer) => {
        const { learnerId, reviewChallenge, isLoading } = get();
        if (!learnerId || !reviewChallenge || isLoading || !String(answer).trim()) return;
        const epoch = requestEpoch;
        const current = () => epoch === requestEpoch && get().learnerId === learnerId; // review R1.3 of round 121
        set({ isLoading: true, error: null });
        try {
          const result = await api.submitReview(learnerId, { challengeId: reviewChallenge.id, attemptId: attemptId(), action: 'answer', answer: String(answer).trim() });
          if (current()) tookReview(result, learnerId);
        } catch (error) { if (current()) set({ error: error.message, isLoading: false }); }
      },

      revealReviewAnswer: async () => {
        const { learnerId, reviewChallenge, isLoading } = get();
        if (!learnerId || !reviewChallenge || isLoading) return;
        const epoch = requestEpoch;
        const current = () => epoch === requestEpoch && get().learnerId === learnerId;
        set({ isLoading: true, error: null });
        try {
          const result = await api.submitReview(learnerId, { challengeId: reviewChallenge.id, attemptId: attemptId(), action: 'reveal', answer: '' });
          if (current()) tookReview(result, learnerId);
        } catch (error) { if (current()) set({ error: error.message, isLoading: false }); }
      },
    };
  });
}
