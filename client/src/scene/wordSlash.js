// 2026-12-05 (the owner): Word Slash, a game played in a duel while the reply is on its way. The word to translate
// hangs on the placard on the character's chest (as in the 3D Word Pop, wordThrow.js), into English or into the
// language at random, so the roles reverse; three answers are buttons (WordSlash.jsx). Once the reply has come, the
// next tap is the last.
//
// 2026-12-06 (the owner): turn by turn. The player strikes first, then the character attacks, then the player strikes,
// and so on.
//   - A strike turn: the answers are at the bottom. The right one: the player's sword strikes the character (the
//     duel's own swing). A wrong one: the character's blade meets the swing (`blocked`); nobody is hurt.
//   - A deflect turn: the character raises its sword and holds it, trembling (duel.raise), and the answers come up as a
//     guard round the placard, red, with the time left draining (`deflectWindow`). The right one in time: the blade
//     comes down on the player's sword (a parry, a clang). A wrong one, or none in time: the blow gets through (the
//     duel's own wound).
import { DUEL_RAISED_FROM, DUEL_SLASH_FROM } from './duel.js';
import { dealThrow, hangPlacardOn, newThrow, scoreHit } from './wordThrow.js';

export const WORD_SLASH = Object.freeze({
  afterHit: 1.2, // seconds from a right tap to the next words: the swing lands at about 0.35 s
  afterBlock: 1.1, // from a wrong strike: the blades meet at about 0.35 s, and the right answer is shown a while
  afterParry: 0.9, // from a right deflect: the blade lands 0.16 s after the tap
  afterWound: 1.4, // from a wrong or late deflect: the blow lands at 0.16 s, and the right answer is shown a while
  deflectWindow: 4.5, // seconds the character holds its sword raised before it comes down
  ending: 0.5,
});

/** The turn after `turn`: the player's strike and the character's attack take turns. Pure. */
export const nextTurn = (turn) => (turn === 'strike' ? 'deflect' : 'strike');

/**
 * The game in a view. `duel` is the view's (scene/duel.js).
 *
 *   start({ words, seen, onEvent, random })  a new game; false when there are not three words or nobody to fight
 *   setReady(on)                             the reply has come: the next tap is the last
 *   pick(index)                              a tap on an answer: 'hit', 'blocked', 'parry', 'wound', or null when it
 *                                            cannot be taken now
 *   stop()                                   all of it taken away at once
 *   update(dt)                               once a frame, after the duel
 *   state                                    for the page and the checks
 *
 * Events: { kind: 'deal', turn, text, sense, options, window }, then one of 'hit', 'blocked', 'parry' or 'wound'
 * ({ index, right, late }), and at the end 'done' ({ hits, wounds, parries, blocks, picks, popIds }).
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
    const score = { kind: 'done', hits: game.hits, wounds: game.wounds, parries: game.parries, blocks: game.blocks, picks: game.picks, popIds: [...game.popIds] };
    dropPlacard();
    duel.raise?.(false);
    game = null;
    ending = null;
    onEvent(score);
  }
  // A deflected word is learnt as a struck one is (to the bottom of the stack), without counting as a hit.
  function learnt() {
    scoreHit(game, false);
    game.hits -= 1;
  }
  function dealt() {
    game.left = game.turn === 'deflect' ? WORD_SLASH.deflectWindow : null;
    duel.raise?.(game.turn === 'deflect');
    onEvent({ kind: 'deal', turn: game.turn, text: game.prompt.text, sense: game.prompt.sense, options: game.options.map((option) => option.text), window: game.left });
  }

  // The answer to the round: `index` is the tapped answer, or null when the time ran out.
  function answer(index) {
    const option = index === null ? null : game.options[index];
    const right = game.options.findIndex((each) => each.right);
    const correct = Boolean(option?.right);
    let kind;
    if (game.turn === 'strike') {
      kind = correct ? 'hit' : 'blocked';
      if (correct) { scoreHit(game, false); game.wait = WORD_SLASH.afterHit; }
      else { game.blocks += 1; game.wait = WORD_SLASH.afterBlock; }
      duel.play({ deflected: true, struck: true, blocked: !correct, from: DUEL_SLASH_FROM });
    } else {
      kind = correct ? 'parry' : 'wound';
      if (correct) { learnt(); game.parries += 1; game.wait = WORD_SLASH.afterParry; }
      else { game.wounds += 1; game.wait = WORD_SLASH.afterWound; }
      duel.play({ deflected: correct, from: DUEL_RAISED_FROM });
    }
    if (index !== null) game.picks += 1;
    game.picked = index;
    game.left = null;
    game.phase = 'between';
    const first = kind === 'hit' ? game.hits === 1 : kind === 'wound' ? game.wounds === 1 : false;
    onEvent({ kind, turn: game.turn, index, right, late: index === null, text: game.prompt.text, answer: game.options[right].text, picked: option?.text ?? null, first });
    return kind;
  }

  const api = {
    start({ words, seen = {}, onEvent: listener = () => {}, random: draw = Math.random } = {}) {
      api.stop();
      random = draw;
      const foe = duel.foe;
      const made = foe ? newThrow({ words, seen, random }) : null;
      if (!made) return false;
      game = Object.assign(made, { turn: 'strike', wounds: 0, parries: 0, blocks: 0, picks: 0, picked: null, left: null });
      onEvent = listener;
      placard = hangPlacardOn(foe, materials, game.prompt.text);
      dealt();
      return true;
    },
    setReady(on) { if (game) game.ready = Boolean(on); },
    pick(index) {
      if (!game || game.phase !== 'play' || ending !== null) return null;
      if (!game.options[index]) return null;
      return answer(index);
    },
    stop() {
      dropPlacard();
      if (game) duel.raise?.(false);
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
        // The deflect turn's time runs out: the blade comes down.
        if (game.left !== null) {
          game.left -= dt;
          if (game.left <= 0) answer(null);
        }
        return;
      }
      game.wait -= dt;
      if (game.wait > 0) return;
      if (game.ready) { ending = 0; return; }
      game.picked = null;
      if (!dealThrow(game, random)) { ending = 0; return; }
      game.turn = nextTurn(game.turn);
      placard?.setText(game.prompt.text);
      dealt();
    },
    get playing() { return Boolean(game); },
    get state() {
      if (!game) return { playing: false };
      return {
        playing: true, phase: ending !== null ? 'ending' : game.phase, turn: game.turn, left: game.left, ready: Boolean(game.ready), prompt: { ...game.prompt },
        options: game.options.map((option) => ({ text: option.text, right: option.right })), picked: game.picked,
        hits: game.hits, wounds: game.wounds, parries: game.parries, blocks: game.blocks, picks: game.picks, placard: placard ? { text: placard.text, width: placard.width } : null,
      };
    },
    dispose() { api.stop(); },
  };
  return api;
}
