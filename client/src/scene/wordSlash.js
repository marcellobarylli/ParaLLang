// 2026-12-05 (the owner): Word Slash, a game played in a duel while the reply is on its way. The word to translate
// hangs on the placard on the character's chest (as in the 3D Word Pop, wordThrow.js), into English or into the
// language at random, so the roles reverse; three answers are buttons at the bottom of the page (WordSlash.jsx). A
// tap on the right one: the player's sword strikes the character (the duel's own swing, started after the lunge). A
// tap on a wrong one: the character's blow gets through (the duel's own wound). Then new words. Once the reply has
// come, the next tap is the last. Whatever happens (a strike, a clash, a wound) the word goes to the bottom of the
// stack and new words come: the words cycle.
// 2026-12-06 (the owner): a race. Both swing as the words are dealt: the character winds up while the player reads
// (duel.setWindup). A right tap within `slash` seconds lands first (the player's strike); one within `hit` seconds
// meets the character's blade half way (a clash: the swords meet, nobody is hurt); after `hit` seconds the character's
// blow lands by itself (a wound, as a wrong tap's). The windows are SLASH_WINDOWS.
import { DUEL_SLASH_FROM, DUEL_WIND } from './duel.js';
import { dealThrow, hangPlacardOn, hangScreenOn, newThrow, scoreHit, toBottom } from './wordThrow.js';

export const WORD_SLASH = Object.freeze({
  afterHit: 1.2, // seconds from a right tap to the next words: the swing lands at about 0.35 s
  afterWound: 1.4, // and from a wrong one: the blow lands at 0.42 s, and the right answer is shown a while
  afterClash: 1.1, // and from a clash: the blades meet at about 0.2 s
  ending: 0.5,
});

// 2026-12-06 (the owner): the race's windows in seconds, the same for everyone: a right tap before `slash` strikes,
// before `hit` clashes, and at `hit` the character's blow lands. Later the same day (the owner: a bit too easy): a
// strike within 1 s (it was 1.5 s); the blow still lands at 2.5 s. Later still (the owner): the deflect within 2 s at
// most; the blow lands at 2 s.
export const SLASH_WINDOWS = Object.freeze({ slash: 1, hit: 2 });

/** The windows of one deal: { slash, hit } in seconds. */
export const slashWindows = () => ({ ...SLASH_WINDOWS });

/** How far the character has wound up `elapsed` seconds into a deal whose blow lands at `hit`: 0 to 1. Pure. */
export function windupAt(elapsed, hit) {
  const u = Math.min(1, Math.max(0, elapsed / Math.max(0.1, hit)));
  return u * u * (3 - 2 * u);
}

// Where an exchange starts so that the character's swing goes on from how far it had wound up (0 to 1): the time on
// the lunge's wind-up (duel.js, peaking at DUEL_WIND) with that much wound.
function windFrom(wound) {
  let [lo, hi] = [0, 1];
  for (let step = 0; step < 12; step += 1) { const mid = (lo + hi) / 2; if (mid * mid * (3 - 2 * mid) < wound) lo = mid; else hi = mid; }
  return DUEL_WIND * lo;
}

/**
 * The game in a view. `duel` is the view's (scene/duel.js).
 *
 *   start({ words, seen, onEvent, random })  a new game; false when there are not three words or nobody to fight
 *   setReady(on)                             the reply has come: the next tap is the last
 *   pick(index)                              a tap on an answer: 'hit', 'wound', or null when it cannot be taken now
 *   stop()                                   all of it taken away at once
 *   update(dt)                               once a frame, after the duel
 *   state                                    for the page and the checks
 */
export function createWordSlash({ materials, duel }) {
  let game = null;
  let placard = null;
  let onEvent = () => {};
  let random = Math.random;
  let ending = null;

  function dropPlacard() {
    if (!placard) return;
    placard.group.parent?.remove(placard.group);
    placard.dispose();
    placard = null;
  }
  // A deal: the words shown, the clock started at nothing, the character on guard again.
  function deal() {
    game.elapsed = 0;
    game.windows = slashWindows();
    duel.setWindup?.(0);
    onEvent({ kind: 'deal', text: game.prompt.text, sense: game.prompt.sense, options: game.options.map((option) => option.text), windows: { ...game.windows } });
  }
  function finish() {
    const score = { kind: 'done', hits: game.hits, wounds: game.wounds, clashes: game.clashes, picks: game.picks, popIds: [...game.popIds] };
    dropPlacard();
    game = null;
    ending = null;
    onEvent(score);
  }

  const api = {
    start({ words, seen = {}, onEvent: listener = () => {}, random: draw = Math.random, classic = false } = {}) {
      api.stop();
      random = draw;
      const foe = duel.foe;
      const made = foe ? newThrow({ words, seen, random }) : null;
      if (!made) return false;
      game = Object.assign(made, { wounds: 0, clashes: 0, picks: 0, picked: null, elapsed: 0, windows: null });
      onEvent = listener;
      // 2026-12-06 (the owner): the word in the grey box over the head; with `classic` (developer mode), on the placard.
      placard = (classic ? hangPlacardOn : hangScreenOn)(foe, materials, game.prompt.text);
      deal();
      return true;
    },
    setReady(on) { if (game) game.ready = Boolean(on); },
    pick(index) {
      if (!game || game.phase !== 'play') return null;
      const option = game.options[index];
      if (!option) return null;
      game.picks += 1;
      game.picked = index;
      const right = game.options.findIndex((each) => each.right);
      const time = game.elapsed;
      const kind = !option.right ? 'wound' : time < game.windows.slash ? 'hit' : 'clash';
      if (kind === 'hit') {
        scoreHit(game, false);
        duel.play({ deflected: true, struck: true, from: DUEL_SLASH_FROM });
        game.wait = WORD_SLASH.afterHit;
      } else if (kind === 'clash') {
        // The swords meet half way: the character's swing, from as far as it had wound up, parried.
        scoreHit(game, false);
        game.hits -= 1; // a clash is no hit: the word counts as known (popped), the character keeps its heart
        game.clashes += 1;
        duel.play({ deflected: true, from: windFrom(windupAt(time, game.windows.hit)) });
        game.wait = WORD_SLASH.afterClash;
      } else {
        game.wounds += 1;
        toBottom(game); // 2026-12-06 (the owner): the words cycle whatever happens
        duel.play({ deflected: false, from: windFrom(windupAt(time, game.windows.hit)) });
        game.wait = WORD_SLASH.afterWound;
      }
      duel.setWindup?.(0);
      game.phase = 'between';
      onEvent({ kind, index, right, time, text: game.prompt.text, answer: game.options[right].text, picked: option.text, first: kind === 'hit' ? game.hits === 1 : kind === 'wound' ? game.wounds === 1 : false });
      return kind;
    },
    stop() {
      duel.setWindup?.(0);
      dropPlacard();
      game = null;
      ending = null;
    },
    update(dt) {
      if (!game) return;
      if (ending !== null) {
        ending += dt;
        if (ending >= WORD_SLASH.ending) finish();
        return;
      }
      if (game.phase === 'play') {
        // The race: the character winds up while the player reads, and its blow lands at the window's end.
        game.elapsed += dt;
        duel.setWindup?.(windupAt(game.elapsed, game.windows.hit));
        if (game.elapsed < game.windows.hit) return;
        const right = game.options.findIndex((each) => each.right);
        game.wounds += 1;
        toBottom(game);
        duel.setWindup?.(0);
        duel.play({ deflected: false, from: DUEL_WIND });
        game.wait = WORD_SLASH.afterWound;
        game.phase = 'between';
        onEvent({ kind: 'wound', late: true, index: null, right, time: game.elapsed, text: game.prompt.text, answer: game.options[right].text, picked: null, first: game.wounds === 1 });
        return;
      }
      if (game.phase !== 'between') return;
      game.wait -= dt;
      if (game.wait > 0) return;
      if (game.ready) { ending = 0; return; }
      game.picked = null;
      if (!dealThrow(game, random)) { ending = 0; return; }
      placard?.setText(game.prompt.text);
      deal();
    },
    get playing() { return Boolean(game); },
    /** 2026-12-06: seconds into the race of the words shown (it stops at the tap), for the page's border. */
    get elapsed() { return game?.elapsed ?? 0; },
    get state() {
      if (!game) return { playing: false };
      return {
        playing: true, phase: ending !== null ? 'ending' : game.phase, ready: Boolean(game.ready), prompt: { ...game.prompt },
        options: game.options.map((option) => ({ text: option.text, right: option.right })), picked: game.picked,
        hits: game.hits, wounds: game.wounds, clashes: game.clashes, picks: game.picks, elapsed: game.elapsed, windows: game.windows ? { ...game.windows } : null, placard: placard ? { text: placard.text, width: placard.width, kind: placard.kind } : null,
      };
    },
    dispose() { api.stop(); },
  };
  return api;
}
