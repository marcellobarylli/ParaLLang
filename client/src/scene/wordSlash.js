// 2026-12-05 (the owner): Word Slash, a game played in a duel while the reply is on its way. The word to translate
// hangs on the placard on the character's chest (as in the 3D Word Pop, wordThrow.js), into English or into the
// language at random, so the roles reverse; three answers are buttons at the bottom of the page (WordSlash.jsx). A
// tap on the right one: the player's sword strikes the character (the duel's own swing, started after the lunge). A
// tap on a wrong one: the character's blow gets through (the duel's own wound). Then new words. Once the reply has
// come, the next tap is the last.
import { DUEL_SLASH_FROM } from './duel.js';
import { dealThrow, hangPlacardOn, newThrow, scoreHit } from './wordThrow.js';

export const WORD_SLASH = Object.freeze({
  afterHit: 1.2, // seconds from a right tap to the next words: the swing lands at about 0.35 s
  afterWound: 1.4, // and from a wrong one: the blow lands at 0.42 s, and the right answer is shown a while
  ending: 0.5,
});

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
  function finish() {
    const score = { kind: 'done', hits: game.hits, wounds: game.wounds, picks: game.picks, popIds: [...game.popIds] };
    dropPlacard();
    game = null;
    ending = null;
    onEvent(score);
  }

  const api = {
    start({ words, seen = {}, onEvent: listener = () => {}, random: draw = Math.random } = {}) {
      api.stop();
      random = draw;
      const foe = duel.foe;
      const made = foe ? newThrow({ words, seen, random }) : null;
      if (!made) return false;
      game = Object.assign(made, { wounds: 0, picks: 0, picked: null });
      onEvent = listener;
      placard = hangPlacardOn(foe, materials, game.prompt.text);
      onEvent({ kind: 'deal', text: game.prompt.text, sense: game.prompt.sense, options: game.options.map((option) => option.text) });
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
      if (option.right) {
        scoreHit(game, false);
        duel.play({ deflected: true, struck: true, from: DUEL_SLASH_FROM });
        game.wait = WORD_SLASH.afterHit;
      } else {
        game.wounds += 1;
        duel.play({ deflected: false });
        game.wait = WORD_SLASH.afterWound;
      }
      game.phase = 'between';
      const kind = option.right ? 'hit' : 'wound';
      onEvent({ kind, index, right, text: game.prompt.text, answer: game.options[right].text, picked: option.text, first: kind === 'hit' ? game.hits === 1 : game.wounds === 1 });
      return kind;
    },
    stop() {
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
      if (game.phase !== 'between') return;
      game.wait -= dt;
      if (game.wait > 0) return;
      if (game.ready) { ending = 0; return; }
      game.picked = null;
      if (!dealThrow(game, random)) { ending = 0; return; }
      placard?.setText(game.prompt.text);
      onEvent({ kind: 'deal', text: game.prompt.text, sense: game.prompt.sense, options: game.options.map((option) => option.text) });
    },
    get playing() { return Boolean(game); },
    get state() {
      if (!game) return { playing: false };
      return {
        playing: true, phase: ending !== null ? 'ending' : game.phase, ready: Boolean(game.ready), prompt: { ...game.prompt },
        options: game.options.map((option) => ({ text: option.text, right: option.right })), picked: game.picked,
        hits: game.hits, wounds: game.wounds, picks: game.picks, placard: placard ? { text: placard.text, width: placard.width } : null,
      };
    },
    dispose() { api.stop(); },
  };
  return api;
}
