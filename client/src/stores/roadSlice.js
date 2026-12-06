// Round 144: Journathan Returns in the web client's store (gameStore.js spreads this slice into its state). The
// road is a mode beside the dungeon: `mode` is 'dungeon' or 'road', and in road mode `roadPhase` says what the dock
// shows:
//
//   hub        the player stands at a site: who is here, what waits ahead, the map, the curriculum
//   travel     the camera glides to a site; the conversation there is being written meanwhile
//   encounter  the conversation (the dialogue sheet of the dungeon, with the road's way on under it)
//
//   descent    (round 255) after the stitching from A2 to B1 the follower's conversation ends "Follow me": once its
//              last line has been read, the follower goes down its hole and the camera follows it into the Hollow
//              (roadView.js `descend`); the conversation below is written meanwhile and opens at the crack.
//   ascent     (round 255) that conversation ends with the question of the stitching: once read, the camera rises
//              back out of the hole (roadView.js `ascend`) and the player is at the site's card again.
//
//   finale     (round 256) after the B2 test the follower's conversation ends "Follow me": once its last line has
//              been read, the follower rises and the camera with it, they fly back over the journey and go down into
//              the dark to the broken road (roadView.js `finale`); the final conversation is written meanwhile and opens
//              once the camera holds on the road. Its last line read, the road fades and the end card is shown;
//              "Back to the road" returns to the site's card (`roadFinale`: 'flight', 'fading', 'ended').
//
//   apparition (round 243) after a pull has been watched, a follower of the void comes up out of the ground where the
//              player stands: nothing is on the screen but the level, where a black hole opens, is watched, and the
//              follower rises out of it (roadView.js `appear`). Its conversation is being written meanwhile and opens
//              once the follower is up.
//
//   world --enterRoad--> hub --roadTalk--> encounter --(resolved) roadContinue | roadTravel(id)--> travel --> encounter
//   encounter (ongoing) --leaveRoadConversation--> hub        hub --leaveRoad--> world
//
// Round 213 (issue #23): when the server's road owes a world event (`road.event`: a pull, at a change of level) the
// way on leads to it first: playRoadEvent puts it on the whole screen, endRoadEvent tells the server it was watched
// and returns to the hub, on the pulled land.
//
// Round 175: the title screen (the dungeon store's `attract` phase) is the road's: it shows the landscape of
// `titleSeed` from above the clouds, over `titleAt`, both remembered in this browser (TITLE_KEY) from the last road
// read, or a seed drawn here for a new player. While it is up the road is read (preloadRoad), and a new player's road
// is made on that same seed. startJourney goes from the title into the road; toTitle comes back. From the map a
// player in a conversation may walk on: the conversation is left unfinished (roadTravel).
//
// The server decides everything (server/src/road/service.js): where the player may walk, what waits at each site
// and what a finished conversation does to the curriculum. `road` and `curriculum` are its view, as sent. The road is
// always on rails (round 249): Continue takes the server's `road.rails`, the pacing's own choice; the map takes any other.

import { immersionOf } from '../display.js';
import { NEW_GAME_KEY } from '../slots.js';
import { hollowSpread, treesUnderSites } from '../devSettings.js';

// Round 175: the landscape the title screen shows, kept in this browser: { seed, at }.
export const TITLE_KEY = 'parallang.title';
const SEED_MAX = 2 ** 31 - 1;
// Round 180: the opening message at the start of the journey, shown once per save slot.
export const WELCOME_KEY = 'parallang.welcomed';
const welcomedIn = (storage) => { try { return storage?.getItem?.(WELCOME_KEY) === '1'; } catch { return false; } };
/** The title's landscape from `storage`, or a new seed (and no site: the landscape's start) when there is none. */
export function titleOf(storage, random = Math.random) {
  try {
    const kept = JSON.parse(storage?.getItem?.(TITLE_KEY) ?? 'null');
    // Round 213: with the pulls the land had, so the title shows the land as it was left.
    const pulled = Array.isArray(kept?.pulled) && kept.pulled.every((pull) => Number.isFinite(pull?.depth) && Array.isArray(pull?.sites)) ? kept.pulled : [];
    if (Number.isInteger(kept?.seed) && kept.seed >= 1 && kept.seed <= SEED_MAX) return { seed: kept.seed, at: typeof kept.at === 'string' ? kept.at : null, pulled };
  } catch { /* unreadable: a new one */ }
  return { seed: 1 + Math.floor(random() * (SEED_MAX - 1)), at: null, pulled: [] };
}

/**
 * Round 243: what names the follower of the void waiting at the player's site (the site and the conversations
 * finished), or null when the one waiting there is not one. Its coming is played once for each.
 */
export const voidKey = (road) => (road?.current?.kind === 'void' && !['hollow', 'road'].includes(road.current.part) ? `${road.at}#${road.step}` : null); // round 255: not the conversation below; round 256: nor the final one

/**
 * Round 255: how long the last line of a conversation is left on the screen before the descent or the rise begins
 * by itself (milliseconds): long enough to read it, or hear it read.
 */
export function readTime(encounter) {
  const last = [...(encounter?.transcript ?? [])].reverse().find((item) => item.role === 'npc');
  const characters = `${last?.narrative ?? ''} ${last?.dialogue?.native ?? ''}`.length;
  return Math.min(16000, Math.max(6000, 2500 + 55 * characters));
}

// 2026-12-06 (the owner): into a legacy dungeon and out of it the screen fades to black, and up again on the other side:
// milliseconds down, milliseconds up, and the longest the black waits for the new view.
export const VEIL = Object.freeze({ down: 700, up: 1100, longest: 12000 });

export function createRoadSlice({ set, get, api, quiet, withSpellbook, takeProgression, guard, backup, storage = null, veil = VEIL }) {
  // `roadVeil`: 'closing' (going black), 'closed' (black, the place changed behind it), 'opening' (fading in), or null.
  let veilTimer = null;
  const setVeil = (roadVeil) => {
    clearTimeout(veilTimer);
    set({ roadVeil });
    if (roadVeil === 'closed') veilTimer = setTimeout(() => get().liftRoadVeil(), veil.longest); // never left black
    else if (roadVeil === 'opening') veilTimer = setTimeout(() => setVeil(null), veil.up);
  };
  const usable = (view) => typeof view?.road?.at === 'string' && Array.isArray(view.road.frontier) && Boolean(view.curriculum);
  const title = titleOf(storage);
  const takeRoad = (view) => {
    const pulled = view.road.pulled ?? [];
    set({ road: view.road, curriculum: view.curriculum, titleSeed: view.road.seed, titleAt: view.road.at, titlePulled: pulled });
    try { storage?.setItem?.(TITLE_KEY, JSON.stringify({ seed: view.road.seed, at: view.road.at, ...(pulled.length ? { pulled } : {}) })); } catch { /* private mode */ }
    takeProgression(view.progression);
  };

  // The newest read of the road wins, and one from before a move or another learner is dropped.
  let roadRequest = 0;
  const refreshRoad = async (learnerId) => {
    const request = ++roadRequest;
    const epoch = guard.epoch();
    try {
      const view = await api.getRoad(learnerId);
      if (request !== roadRequest || epoch !== guard.epoch() || get().learnerId !== learnerId || !usable(view)) return null;
      takeRoad(view);
      return view;
    } catch { return null; }
  };

  // Round 173: the view of the road in this browser's streamlined mode: as it is, or as the server answers once told
  // (a server from before the mode answers views without `streamlined` and is left as it is).
  const modeFor = async (learnerId, view) => {
    const wanted = get().display?.streamlined !== false;
    if (!api.setRoadMode || (view.road.streamlined ?? wanted) === wanted) return view;
    try { const told = await api.setRoadMode(learnerId, wanted); return usable(told) ? told : view; } catch { return view; }
  };

  // The owner (2026-12-05): with "Trees under the sites" on (the default) the road is laid out at the Hollow's spread
  // (2.5x unless the developer's setting says otherwise). A save at another spacing (a road from before) is moved over
  // once, as the setting itself does; a server without the route, or a failed move, leaves the road as it is.
  const spacingFor = async (learnerId, view) => {
    const wanted = treesUnderSites() ? hollowSpread() : null;
    if (!wanted || !api.setRoadSpacing || !Number.isFinite(view.road?.spacing) || view.road.spacing === wanted) return view;
    try { const moved = await api.setRoadSpacing(learnerId, wanted); return usable(moved) ? moved : view; } catch { return view; }
  };

  // Round 231 (the owner): something is played over the walk only when Settings' "While you wait" chose it: the
  // meditation, or Space Invaders. With Word Pop (the default) the walk is the walk.
  // 2026-12-06 (the owner): the mini games are the class's; the meditation and the invaders are no longer chosen, so a walk
  // is never breathed.
  const walkBreathed = () => false;

  let aheadRequest = null; // round 233: the site request of the last start ahead
  // The conversation is on the screen once the camera is there and the conversation of this site is loaded.
  const maybeOpen = () => {
    const s = get();
    // Round 256: the final conversation opens once the camera holds on the broken road.
    if (s.mode === 'road' && s.roadPhase === 'finale') {
      if (!s.roadFinaleLanded || s.roadFinale !== 'flight') return;
      // Codex critique 2, finding 2: only the final conversation itself, never the surface one that led here.
      if (s.encounter?.road?.part === 'road' && s.encounter.road.node === s.road?.at) set({ roadPhase: 'encounter' });
      else if (!s.encounterLoading) set({ roadPhase: 'hub', roadFinale: null }); // the start failed: the card says why and offers it again
      return;
    }
    // Round 255: the conversation below opens once the camera holds on the crack.
    if (s.mode === 'road' && s.roadPhase === 'descent') {
      if (!s.roadDescended) return;
      if (s.encounter?.road && s.encounter.road.node === s.road?.at) set({ roadPhase: 'encounter' });
      else if (!s.encounterLoading) set({ roadPhase: 'hub' }); // the start failed: the card says why and offers it again
      return;
    }
    // Round 243: a follower of the void's conversation opens once the follower has come up out of the ground.
    if (s.mode === 'road' && s.roadPhase === 'apparition') {
      if (s.roadRisen !== voidKey(s.road)) return;
      if (s.encounter?.road && s.encounter.road.node === s.road?.at) set({ roadPhase: 'encounter' });
      else if (!s.encounterLoading) set({ roadPhase: 'hub' }); // the start failed: the hub says why and offers it again
      return;
    }
    if (s.mode !== 'road' || s.roadPhase !== 'travel' || !s.roadArrived || s.roadBreathing) return; // round 216: the breathing ends first
    if (s.encounter?.road && s.encounter.road.node === s.road?.at) set({ roadPhase: 'encounter' });
    else if (!s.encounterLoading) set({ roadPhase: 'hub' }); // the start failed: the hub says why and offers it again
  };

  return {
    mode: 'dungeon',
    road: null, // the server's view of the road
    curriculum: null, // the curriculum with the learner's marks
    roadPhase: 'hub',
    roadFrom: null, // the site the camera comes from, while it travels
    roadArrival: 'arrive', // how the 3D view should get to `road.at`: 'arrive' (from the sky), 'travel', 'stand'
    roadArrived: false,
    roadVeil: null, // 2026-12-06: the black between the road and a legacy dungeon (setVeil)
    // Called by the screen once the view of the place the player is now in is drawn.
    liftRoadVeil: () => { if (get().roadVeil === 'closed') setVeil('opening'); },
    roadBreathing: false, // round 216: the breathing is played over the walk; the conversation opens once it has ended
    // Round 229: the conversation of the site is started while the hub is read (roadPrepare). `roadAhead` while it is
    // being written so; `roadTalkWanted` once Talk is pressed meanwhile; `roadReady` is the site whose conversation
    // waits, written, behind the hub.
    roadAhead: false,
    roadTalkWanted: false,
    roadReady: null,
    roadAheadFailed: null, // round 233: the site whose start ahead failed (not tried ahead again)
    roadShown: 0, // counts the camera moves asked for, so the view takes each once
    roadLoading: false,
    roadTravelling: false, // a move is with the server
    roadError: null,
    roadResult: null, // what the last finished conversation did: { kind, score, passed?, opened? }
    roadPanel: null, // 'map' | 'curriculum' | 'journal' | null
    // Round 161 (issue #9): the map's "Show Journey so far". `journey` is the whole walk as the server keeps it
    // ({ seed, nodes, hops, kept }), read when the switch is turned on and after each walk while it is on.
    journeyShown: false,
    journey: null,
    journeyLoading: false,
    journeyRemark: null, // round 163: the narrator's remark on the journey shown ({ id, segments }), or null
    titleSeed: title.seed, // round 175: the landscape of the title screen
    titleAt: title.at, // and the site it looks down on (null: the landscape's start)
    titlePulled: title.pulled, // round 213: and the pulls that land had
    // Round 213 (issue #23): the world event of a pull. The server's road says one is owed (`road.event`); the way on
    // leads to it instead of walking; `roadEventOpen` while it is on the screen, with the journey it draws.
    roadEventOpen: false,
    roadEventLoading: false,
    roadEventWalk: null,
    // Round 243: the follower of the void (voidKey) whose coming up out of the ground is being played or was played.
    roadApparition: null,
    roadRisen: null,
    // Round 255: the descent into the Hollow: null, 'descent' (going down), 'below' (at the crack) or 'ascent'; `skip`
    // when it opens on the crack at once (a reload); `roadDescended` once the camera holds there.
    roadBelow: null,
    roadBelowSkip: false,
    roadDescended: false,
    // Round 256: the finale: null, 'flight' (from the rise to the road), 'fading' (after the last words) or 'ended' (the
    // end card); `skip` when it opens on the road at once (a reload); `line` the follower's line in flight ('back',
    // 'began') or the narrator's ('road'); `landed` once the camera holds on the road.
    roadFinale: null,
    roadFinaleSkip: false,
    roadFinaleLine: null,
    roadFinaleLanded: false,
    devJumping: false, // round 213: the developer's jump is with the server
    journeyStarting: false, // round 175: the title's button was pressed and the road is not here yet
    // Round 180: false until the opening message, shown once the camera has come down, is closed (in this slot).
    roadWelcomed: welcomedIn(storage),
    dismissWelcome: () => {
      try { storage?.setItem?.(WELCOME_KEY, '1'); } catch { /* private mode: it greets again next time */ }
      set({ roadWelcomed: true });
    },

    // Round 175: the road read while the title is up. The road it brings (and, for a new player, makes on the
    // title's seed) is kept, so the start finds the world loaded.
    preloadRoad: async () => {
      const s = get();
      if (!s.learnerId || s.mode === 'road' || s.road) return;
      const learnerId = s.learnerId;
      const request = ++roadRequest;
      const epoch = guard.epoch();
      try {
        const view = await api.getRoad(learnerId, { seed: get().titleSeed });
        if (request !== roadRequest || epoch !== guard.epoch() || get().learnerId !== learnerId || !usable(view)) return;
        takeRoad(view);
      } catch { /* the start reads it again and says what went wrong */ }
    },

    // Round 175: the title's one button: into the road. The camera zooms down once the road is here.
    startJourney: async () => {
      const s = get();
      if (!['attract', 'world'].includes(s.phase) || s.mode === 'road' || s.journeyStarting) return;
      set({ phase: 'world', journeyStarting: true });
      try { await get().enterRoad(); } finally { set({ journeyStarting: false }); }
      // Round 218: the game has set out: its level and language are no longer asked, here or after a reload.
      if (get().mode === 'road' && get().road) {
        try { storage?.removeItem?.(NEW_GAME_KEY); } catch { /* private mode */ }
        set({ freshGame: false });
      }
    },

    // Round 175: back to the title screen, from the road or from a place of the world map. A conversation under way
    // stays on the server, as it does when the road is left.
    toTitle: () => {
      const s = get();
      if (s.isLoading) return;
      if (s.mode === 'road') get().leaveRoad();
      else if (!['attract', 'world', 'overview', 'site', 'victory'].includes(s.phase) && !(s.phase === 'encounter' && s.encounter?.state !== 'ongoing')) return;
      set({ ...quiet, phase: 'attract' });
    },

    // From the world map into the road. The first look creates the road on the server.
    enterRoad: async () => {
      const s = get();
      if (s.phase !== 'world' || s.roadLoading) return;
      guard.bumpSite();
      set({ ...quiet, mode: 'road', roadPhase: 'hub', roadError: null, roadResult: null, roadPanel: null, roadLoading: true, roadFrom: null, roadArrival: 'arrive', roadArrived: false, roadShown: s.roadShown + 1 }); // the banner stays: it may say the save was put back
      try {
        if (get().connection !== 'ready') await get().initialize();
        if (get().mode !== 'road') return;
        if (get().connection !== 'ready') throw new Error(get().serverProblem ?? 'The server is not connected yet.');
        const learnerId = get().learnerId;
        let view = await api.getRoad(learnerId, { seed: get().titleSeed });
        if (get().mode !== 'road' || get().learnerId !== learnerId) return;
        if (!usable(view)) throw new Error('The server is being updated. Try again in a few minutes.');
        // Round 173: the road takes this browser's streamlined setting before it is shown.
        view = await modeFor(learnerId, view);
        if (get().mode !== 'road' || get().learnerId !== learnerId) return;
        view = await spacingFor(learnerId, view); // the owner (2026-12-05): 2.5x with the trees under the sites
        if (get().mode !== 'road' || get().learnerId !== learnerId) return;
        roadRequest += 1;
        takeRoad(view);
        set({ roadLoading: false });
      } catch (error) {
        // A server from before the road has no such route.
        const message = error.status === 404 ? 'This server does not know the road yet. It is being updated: try again in a few minutes.' : error.message;
        if (get().mode === 'road') set({ roadLoading: false, roadError: error.code === 'RUN_LOST' ? null : message });
      }
    },

    // Back to the world map. A conversation under way stays on the server until another one starts.
    leaveRoad: () => {
      const s = get();
      if (s.mode !== 'road' || s.isLoading) return;
      guard.bumpSite();
      roadRequest += 1;
      setVeil(null);
      set({ ...quiet, mode: 'dungeon', phase: 'world', roadPhase: 'hub', roadPanel: null, roadError: null, roadResult: null, roadTravelling: false, roadLoading: false, cameraArrived: false, roadEventOpen: false, roadEventWalk: null, roadApparition: null, roadBelow: null, roadDescended: false, roadFinale: null, roadFinaleLine: null, roadFinaleLanded: false }); // round 256: no finale off the road
    },

    // The conversation waiting at the site the player stands at: a new one, or the one the store or the server holds.
    // Round 229: `ahead` starts it while the hub is still read; it then waits behind the hub until Talk is pressed
    // (or opens as soon as it is written, if Talk was pressed meanwhile). A start ahead that fails says nothing: Talk
    // tries again.
    roadTalk: async ({ restart = false, ahead = false } = {}) => {
      const s = get();
      if (s.mode !== 'road' || !s.learnerId) return;
      if (s.encounterLoading) { if (!ahead && s.roadAhead) set({ roadTalkWanted: true }); return; }
      const held = !restart && s.encounter?.state === 'ongoing' && s.encounter.road?.node === s.road?.at;
      if (held && ahead) return;
      if (held) { set({ roadPhase: 'encounter', roadReady: null, roadError: null, error: null }); return; }
      const learnerId = s.learnerId;
      const request = guard.bumpSite();
      const epoch = guard.epoch();
      const stale = () => request !== guard.site() || epoch !== guard.epoch() || get().mode !== 'road';
      set({ encounterLoading: true, roadAhead: ahead, roadTalkWanted: false, roadReady: null, ...(ahead ? {} : { roadError: null, error: null }) });
      const start = (again) => api.startEncounter(learnerId, { road: true, restart: again, immersion: immersionOf(get()) });
      const waitsBehind = () => ahead && !get().roadTalkWanted;
      // Round 233: a start ahead dropped by something else (a jump, a landscape that failed to come) lets the hub go:
      // unless another start has taken the loading over, it is cleared, and a Talk pressed meanwhile is pressed again.
      if (ahead) aheadRequest = request;
      const dropped = () => {
        if (!ahead || aheadRequest !== request || !get().roadAhead) return;
        const wanted = get().roadTalkWanted;
        set({ encounterLoading: false, roadAhead: false, roadTalkWanted: false });
        if (wanted && get().mode === 'road' && get().roadPhase === 'hub') get().roadTalk();
      };
      try {
        let result;
        try { result = await start(restart); }
        catch (error) {
          // A conversation from elsewhere (a dungeon site, a party member) is in the way: the road replaces it.
          if (restart || error.code !== 'CONVERSATION_UNDER_WAY' || stale()) throw error;
          result = await start(true);
        }
        if (stale()) { dropped(); return; }
        set({ encounter: result.encounter, spellbook: withSpellbook(result.spellbook), encounterLoading: false, roadAhead: false, assessment: null, closedObjectives: 0, draft: '', pendingInput: null, xpGained: 0, levelUp: null, roadResult: null });
        if (waitsBehind()) { set({ roadReady: result.encounter.road?.node ?? get().road?.at ?? null }); return; }
        set({ roadTalkWanted: false });
        if (['travel', 'apparition', 'descent', 'finale'].includes(get().roadPhase)) maybeOpen(); // round 243: or once the follower is up; round 255: or at the crack; round 256: or on the road
        else set({ roadPhase: 'encounter' });
      } catch (error) {
        if (stale()) { dropped(); return; }
        if (waitsBehind()) { set({ encounterLoading: false, roadAhead: false, roadAheadFailed: get().road?.at ?? null }); return; }
        set({ encounterLoading: false, roadAhead: false, roadTalkWanted: false, roadError: error.code === 'RUN_LOST' ? null : error.message });
        maybeOpen();
      }
    },

    // A walk to a site of the frontier. The conversation there starts being written at once, so it is ready, or
    // nearly, when the camera arrives.
    // Round 229 (the owner): the conversation of the site the hub shows starts being written as soon as the hub is on
    // the screen, so that it is ready, or nearly, when the player has read down to "Talk to".
    roadPrepare: () => {
      const s = get();
      if (s.mode !== 'road' || s.roadPhase !== 'hub' || !s.learnerId || !s.road?.current || s.road?.event || s.encounterLoading || s.isLoading || s.roadTravelling || s.roadLoading) return undefined;
      if (s.encounter?.road?.node === s.road.at && s.encounter.state === 'ongoing') return undefined; // held, or ready
      if (s.roadAheadFailed === s.road.at) return undefined; // round 233: one try ahead per site; Talk tries again
      if (voidKey(s.road) && s.roadRisen !== voidKey(s.road)) return undefined; // round 243: its coming is played first (roadAppear)
      return get().roadTalk({ ahead: true });
    },

    roadTravel: async (nodeId) => {
      const s = get();
      // Round 213: a world event owed is watched before the walk on.
      if (s.mode === 'road' && s.road?.event) { await get().playRoadEvent(); return; }
      const resolved = s.roadPhase === 'encounter' && s.encounter?.state === 'resolved';
      if (s.mode !== 'road' || !s.road || !s.learnerId || s.roadTravelling || (s.encounterLoading && !s.roadAhead) || s.isLoading) return;
      // Round 175: from the map, a conversation under way may be left unfinished to walk on.
      const leaving = s.roadPhase === 'encounter' && s.encounter?.state === 'ongoing';
      if (s.roadPhase !== 'hub' && !resolved && !leaving) return;
      if (!s.road.frontier.some((site) => site.id === nodeId)) return;
      const learnerId = s.learnerId;
      const epoch = guard.epoch();
      const from = s.road.at;
      // 2026-12-06 (the owner): a walk into a legacy dungeon, or out of one, goes through black. The map stays up until then.
      const inside = s.road.here?.dungeon?.id ?? null;
      const crosses = (s.road.frontier.find((site) => site.id === nodeId).offer?.dungeon?.id ?? null) !== inside;
      const dark = crosses ? new Promise((done) => { setTimeout(done, veil.down); }) : null;
      if (crosses) setVeil('closing');
      const current = () => epoch === guard.epoch() && get().learnerId === learnerId && get().mode === 'road';
      const move = (leave) => api.moveRoad(learnerId, { nodeId, ...(leave ? { leave: true } : {}) });
      set({ roadTravelling: true, roadError: null, error: null, ...(crosses ? {} : { roadPanel: null }), roadReady: null, roadAhead: false, roadTalkWanted: false, encounterLoading: false }); // round 229: a start ahead is dropped
      guard.bumpSite();
      roadRequest += 1;
      try {
        let view;
        try { view = await move(s.encounter?.state === 'ongoing'); }
        catch (error) {
          if (error.code !== 'CONVERSATION_UNDER_WAY' || !current()) throw error;
          view = await move(true);
        }
        await dark;
        if (!current()) { if (crosses) setVeil(null); return; }
        if (!usable(view)) throw new Error('The server is being updated. Try again in a few minutes.');
        roadRequest += 1;
        takeRoad(view);
        // Out of a dungeon the camera starts over the next site and flies down to it.
        const out = inside !== null && !view.road.here?.dungeon;
        set({ ...quiet, roadPanel: null, roadPhase: 'travel', roadFrom: from, roadArrival: out ? 'arrive' : 'travel', roadArrived: false, roadBreathing: walkBreathed(get().display), roadShown: get().roadShown + 1, roadTravelling: false, roadResult: null });
        if (crosses) setVeil('closed');
        backup(learnerId);
        await get().roadTalk();
      } catch (error) {
        if (!current()) { if (crosses) setVeil(null); return; }
        if (crosses) setVeil('opening');
        set({ roadTravelling: false, roadPanel: null, roadError: error.code === 'RUN_LOST' ? null : error.message });
        await refreshRoad(learnerId);
      }
    },

    // Round 213 (issue #23): the world event the road owes (the pull), on the whole screen. The journey it draws is
    // read first (without it the event draws the sites the pulls name).
    playRoadEvent: async () => {
      const s = get();
      if (s.mode !== 'road' || !s.road?.event || !s.learnerId || s.roadEventOpen || s.roadEventLoading) return;
      const learnerId = s.learnerId;
      const epoch = guard.epoch();
      set({ roadEventLoading: true, roadError: null, error: null });
      let nodes = null;
      try {
        const data = await api.getRoadWalk?.(learnerId);
        if (Array.isArray(data?.walk?.nodes) && data.walk.seed === s.road.seed) nodes = data.walk.nodes;
      } catch { /* the event draws the pulled sites instead */ }
      if (epoch !== guard.epoch() || get().learnerId !== learnerId || get().mode !== 'road' || !get().road?.event) { set({ roadEventLoading: false }); return; }
      set({ roadEventLoading: false, roadEventOpen: true, roadEventWalk: nodes, roadPanel: null });
    },
    // The event was watched to its end: the server is told, the land is the pulled one from now on, and the player is
    // at the site's card with the way on. If the server cannot be told, the event is still owed and plays again.
    endRoadEvent: async () => {
      const s = get();
      if (!s.roadEventOpen) return;
      const learnerId = s.learnerId;
      const number = s.road?.event?.number ?? null;
      const inside = Boolean(s.road?.here?.dungeon);
      const epoch = guard.epoch();
      let problem = null;
      try {
        if (number !== null && api.seeRoadEvent) {
          const view = await api.seeRoadEvent(learnerId, number);
          if (epoch === guard.epoch() && get().learnerId === learnerId && usable(view)) { roadRequest += 1; takeRoad(view); }
        }
      } catch (error) { problem = error.code === 'RUN_LOST' ? null : `The road could not be told what you saw: ${error.message}`; }
      if (epoch !== guard.epoch() || get().learnerId !== learnerId) { set({ roadEventOpen: false, roadEventWalk: null }); return; }
      // 2026-12-06 (the owner): a pull after a gate leaves the player outside the dungeon. The event ended in black: it
      // stays until the road is drawn, and the camera flies down; the follower comes up once it is there (DungeonScreen).
      const out = inside && get().mode === 'road' && !get().road?.here?.dungeon;
      if (out) setVeil('closed');
      set({ ...(get().mode === 'road' ? { ...quiet, roadPhase: 'hub', roadFrom: null, roadArrival: out ? 'arrive' : 'stand', roadArrived: false, roadShown: get().roadShown + 1, roadResult: null } : {}), roadEventOpen: false, roadEventWalk: null, roadError: problem });
      backup(learnerId);
      if (out) return;
      // Round 243: on the pulled land a follower of the void comes up where the player stands.
      get().roadAppear();
    },

    // Round 243: the coming of the follower of the void who waits at the player's site: the level alone, a black hole,
    // and the follower rising out of it (roadView.js). Its conversation starts being written at once and opens when
    // the follower is up (onRoadRisen). Played once for each follower; a reload plays it again.
    roadAppear: () => {
      const s = get();
      const key = voidKey(s.road);
      if (s.mode !== 'road' || s.roadPhase !== 'hub' || !key || s.roadRisen === key || s.roadApparition === key || s.road?.event || s.roadEventOpen) return undefined;
      set({ ...quiet, roadPhase: 'apparition', roadApparition: key, roadPanel: null, roadError: null, roadResult: null });
      return get().roadTalk();
    },
    // Called by the 3D view when the follower stands on the ground and the hole has closed.
    onRoadRisen: () => {
      const s = get();
      const key = voidKey(s.road);
      if (!key || s.roadApparition !== key) return;
      set({ roadRisen: key, roadApparition: null });
      maybeOpen();
    },

    // Round 213: the developer's jump (Settings, "Developer"): the server puts the player down at a unit of the
    // curriculum, or before a gate, where they stand. Answers whether it was done.
    devJump: async ({ unitId, gate = false, first = false, unpull = false } = {}) => {
      const s = get();
      if (!s.learnerId || !api.jumpRoad || s.devJumping || s.isLoading) return false;
      const learnerId = s.learnerId;
      const epoch = guard.epoch();
      set({ devJumping: true });
      guard.bumpSite();
      roadRequest += 1;
      try {
        const view = await api.jumpRoad(learnerId, { unitId, ...(gate ? { gate: true } : {}), ...(gate && first ? { first: true } : {}), ...(unpull ? { unpull: true } : {}) });
        if (epoch !== guard.epoch() || get().learnerId !== learnerId || !usable(view)) return false;
        roadRequest += 1;
        takeRoad(view);
        // On the road the player is at the site's card; a conversation of the road on the screen is gone.
        if (get().mode === 'road') set({ ...quiet, roadPhase: 'hub', roadPanel: null, roadResult: null, roadError: null, roadTravelling: false, roadFrom: null, roadArrival: 'stand', roadArrived: false, roadShown: get().roadShown + 1, roadEventOpen: false, roadEventWalk: null });
        backup(learnerId);
        return true;
      } catch (error) {
        if (epoch === guard.epoch()) set({ roadError: `The jump failed: ${error.message}` });
        return false;
      } finally { if (epoch === guard.epoch()) set({ devJumping: false }); }
    },

    // Round 255: the developer's setting of the graph's spacing (Settings, "Developer"): the server moves the save over
    // to it, and the player is at the card of the site they now stand at. Answers whether it was done.
    devSpacing: async (spacing) => {
      const s = get();
      if (!s.learnerId || !api.setRoadSpacing || s.devJumping || s.isLoading) return false;
      const learnerId = s.learnerId;
      const epoch = guard.epoch();
      set({ devJumping: true });
      guard.bumpSite();
      roadRequest += 1;
      try {
        const view = await api.setRoadSpacing(learnerId, spacing);
        if (epoch !== guard.epoch() || get().learnerId !== learnerId || !usable(view)) return false;
        roadRequest += 1;
        takeRoad(view);
        if (get().mode === 'road') set({ ...quiet, roadPhase: 'hub', roadPanel: null, roadResult: null, roadError: null, roadTravelling: false, roadFrom: null, roadArrival: 'stand', roadArrived: false, roadShown: get().roadShown + 1, roadEventOpen: false, roadEventWalk: null });
        backup(learnerId);
        return true;
      } catch (error) {
        if (epoch === guard.epoch()) set({ roadError: `The spacing could not be changed: ${error.message}` });
        return false;
      } finally { if (epoch === guard.epoch()) set({ devJumping: false }); }
    },

    // Round 173: the server's road in the streamlined mode of this browser's setting, after the setting changed.
    // Only once the road is read; entering the road tells it too. A failed call is tried again on the next entry.
    syncRoadMode: async () => {
      const s = get();
      if (!s.road || !s.learnerId) return;
      const learnerId = s.learnerId;
      const epoch = guard.epoch();
      const view = await modeFor(learnerId, { road: s.road, curriculum: s.curriculum });
      if (view.road === s.road || epoch !== guard.epoch() || get().learnerId !== learnerId || get().mode !== 'road') return;
      roadRequest += 1;
      takeRoad(view);
    },

    // On rails: the pacing's own next site.
    roadContinue: () => { const rails = get().road?.rails; return rails ? get().roadTravel(rails) : undefined; },

    // Called by the 3D view when the camera is at the site (at once, with no WebGL).
    onRoadArrived: () => {
      if (get().mode !== 'road' || get().roadArrived) return;
      set({ roadArrived: true });
      maybeOpen();
    },

    // Round 216: the breathing over the walk has ended, on a breath out: the conversation opens if it is ready.
    roadBreathed: () => { if (!get().roadBreathing) return; set({ roadBreathing: false }); maybeOpen(); },

    // Round 255: down into the Hollow with the follower (`skip`: straight to the crack, after a reload). The
    // conversation below starts being written at once and opens when the camera holds on the crack.
    roadDescend: ({ skip = false } = {}) => {
      const s = get();
      if (s.mode !== 'road' || s.roadBelow || s.road?.current?.part !== 'hollow') return undefined;
      set({ ...quiet, roadPhase: 'descent', roadBelow: 'descent', roadBelowSkip: skip, roadDescended: false, roadPanel: null, roadError: null, roadResult: null });
      return get().roadTalk();
    },
    onRoadDescended: () => {
      if (get().roadBelow !== 'descent') return;
      set({ roadBelow: 'below', roadDescended: true });
      maybeOpen();
    },
    // Round 255: back up out of the hole, once the last line below has been read; then the site's card.
    roadAscend: () => {
      const s = get();
      if (s.mode !== 'road' || s.roadBelow !== 'below') return;
      set({ ...quiet, roadPhase: 'ascent', roadBelow: 'ascent', roadPanel: null });
    },
    onRoadAscended: () => {
      if (get().roadBelow !== 'ascent') return;
      set({ ...quiet, roadPhase: 'hub', roadBelow: null, roadDescended: false, roadBelowSkip: false, roadArrived: true, roadResult: null });
    },

    // Round 256: the finale after the B2 test (`skip`: straight to the road, after a reload). The final conversation
    // starts being written at once and opens when the camera holds on the road.
    roadFinaleStart: ({ skip = false } = {}) => {
      const s = get();
      if (s.mode !== 'road' || s.roadFinale || s.road?.current?.part !== 'road') return undefined;
      set({ ...quiet, encounter: null, roadPhase: 'finale', roadFinale: 'flight', roadFinaleSkip: skip, roadFinaleLine: null, roadFinaleLanded: false, roadPanel: null, roadError: null, roadResult: null });
      return get().roadTalk();
    },
    onRoadFinaleLine: (line) => { if (get().roadFinale === 'flight') set({ roadFinaleLine: line ?? null }); },
    onRoadFinaleLanded: () => {
      if (get().roadFinale !== 'flight') return;
      set({ roadFinaleLanded: true, roadFinaleLine: null });
      maybeOpen();
    },
    onRoadFinaleEnded: () => { if (get().roadFinale === 'fading') set({ ...quiet, roadPhase: 'finale', roadFinale: 'ended' }); },
    // Round 256: from the end card, back to the road over the ground: the site's card, the road going on.
    roadFinaleHome: () => {
      if (get().roadFinale !== 'ended') return;
      set({ ...quiet, roadPhase: 'hub', roadFinale: null, roadFinaleSkip: false, roadFinaleLine: null, roadFinaleLanded: false, roadArrived: true, roadResult: null });
    },

    leaveRoadConversation: () => {
      const s = get();
      if (s.roadBelow || s.roadFinale) return; // round 255: there is no leaving the follower below; round 256: nor on the road
      if (s.mode === 'road' && s.roadPhase === 'encounter' && s.encounter?.state === 'ongoing' && !s.isLoading) set({ roadPhase: 'hub', assessment: null, error: null });
    },
    // After a finished conversation, to the site's card (the map and the choices are there).
    toRoadHub: () => {
      const s = get();
      if (s.mode === 'road' && s.roadPhase === 'encounter' && s.encounter?.state === 'resolved') set({ ...quiet, roadPhase: 'hub' });
    },
    restartRoadConversation: () => { if (get().roadPhase === 'encounter' && !get().isLoading) return get().roadTalk({ restart: true }); return undefined; },

    toggleJourney: async () => {
      const s = get();
      if (s.mode !== 'road' || !s.learnerId) return;
      if (s.journeyShown) { set({ journeyShown: false }); return; }
      set({ journeyShown: true });
      await get().readJourney();
    },
    readJourney: async () => {
      const { learnerId } = get();
      if (!learnerId || !api.getRoadWalk || get().journeyLoading) return;
      const epoch = guard.epoch();
      set({ journeyLoading: true });
      try {
        const data = await api.getRoadWalk(learnerId);
        if (epoch !== guard.epoch() || get().learnerId !== learnerId) return;
        // Round 163: with the narrator's remark on a long journey, when it has one.
        if (Array.isArray(data?.walk?.nodes)) set({ journey: data.walk, journeyRemark: data.narration ?? null });
      } catch (error) {
        if (epoch === guard.epoch()) set({ journeyShown: false, roadError: error.code === 'RUN_LOST' ? null : `The journey could not be read: ${error.message}` });
      } finally { if (epoch === guard.epoch()) set({ journeyLoading: false }); }
    },

    openRoadPanel: (panel) => {
      set({ roadPanel: panel, error: null });
      const { learnerId } = get();
      if (learnerId && get().mode === 'road') refreshRoad(learnerId);
      // The journey shown is read again: the player may have walked since.
      if (panel === 'map' && get().journeyShown) get().readJourney();
    },
    closeRoadPanel: () => set({ roadPanel: null }),

    // Another landscape. The curriculum's marks are kept unless `forget` is true.
    newRoad: async ({ forget = false } = {}) => {
      const s = get();
      if (s.mode !== 'road' || !s.learnerId || s.roadLoading || (s.encounter?.state === 'ongoing' && s.roadReady !== s.road?.at) || (s.encounterLoading && !s.roadAhead)) return; // round 229: not for one started ahead
      const learnerId = s.learnerId;
      guard.bumpSite();
      roadRequest += 1;
      set({ roadLoading: true, roadError: null, roadPanel: null });
      try {
        const view = await api.resetRoad(learnerId, forget ? { forget: true } : {});
        if (get().learnerId !== learnerId || get().mode !== 'road') return;
        takeRoad(view);
        set({ ...quiet, roadPhase: 'hub', roadLoading: false, roadFrom: null, roadArrival: 'arrive', roadArrived: false, roadShown: get().roadShown + 1, roadResult: null });
        backup(learnerId);
      } catch (error) { if (get().mode === 'road') set({ roadLoading: false, roadError: error.message }); }
    },

    // What the store does when a road conversation resolves (gameStore's sendMessage calls it with the reply).
    roadFinished: async (result, learnerId) => {
      set({ roadResult: result.roadResult ?? null });
      await refreshRoad(learnerId);
      backup(learnerId);
      // Round 255: after the follower's last words the descent (or the rise) begins by itself, once they are read.
      // Round 256: so does the finale's flight, and after the last words of the game the fade.
      const descent = result.roadResult?.descent;
      const finale = result.roadResult?.finale;
      if (!descent && !finale) return;
      const epoch = guard.epoch();
      setTimeout(() => {
        if (epoch !== guard.epoch() || get().mode !== 'road' || get().learnerId !== learnerId) return;
        if (finale === 'follow') get().roadFinaleStart();
        else if (finale === 'end') { if (get().roadFinale === 'flight') set({ ...quiet, roadPhase: 'finale', roadFinale: 'fading' }); }
        else if (descent === 'follow') get().roadDescend();
        else get().roadAscend();
      }, readTime(result.encounter));
    },
    refreshRoad: () => { const { learnerId } = get(); return learnerId ? refreshRoad(learnerId) : null; },
  };
}
