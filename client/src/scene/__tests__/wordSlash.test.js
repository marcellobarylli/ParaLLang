// @vitest-environment node
// 2026-12-05 (the owner): Word Slash (scene/wordSlash.js): the word on the placard, a right tap a strike, a wrong one a
// wound, new words after each, the last tap once the reply has come; and the duel's strike begun after the lunge.
// 2026-12-06 (the owner): turn by turn, a strike and then a deflect against a sword held raised.
import { describe, expect, test } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene } from 'three';
import { DUEL_RAISED_FROM, DUEL_SLASH_FROM, createDuel } from '../duel.js';
import { WORD_SLASH, createWordSlash } from '../wordSlash.js';
import { WORD_THROW } from '../wordThrow.js';

const WORDS = [
  { id: 'ciao', target: 'ciao', meaning: 'hello' },
  { id: 'grazie', target: 'grazie', meaning: 'thank you' },
  { id: 'casa', target: 'casa', meaning: 'house' },
  { id: 'cane', target: 'cane', meaning: 'dog' },
  { id: 'pane', target: 'pane', meaning: 'bread' },
];

function setup() {
  const scene = new Scene();
  const camera = new PerspectiveCamera(60, 0.5, 0.3, 900);
  const figure = new Group();
  figure.add(new Mesh(new BoxGeometry(0.4, 1.8, 0.4)));
  scene.add(figure);
  const wounds = [];
  const materials = { plain: new MeshBasicMaterial() };
  const duel = createDuel({ scene, camera, materials, frame: () => ({ width: 400, height: 800, centreX: 200, centreY: 400, viewWidth: 400, viewHeight: 800 }), onWound: () => wounds.push(1) });
  duel.setOpponent(figure, { facing: 'x', height: 1.85 });
  duel.setActive(true);
  const slash = createWordSlash({ materials, duel });
  const events = [];
  return { scene, figure, duel, slash, events, wounds, onEvent: (event) => events.push(event) };
}
const run = (slash, duel, seconds) => { for (let t = 0; t < seconds; t += 1 / 40) { duel.update(1 / 40); slash.update(1 / 40); } };

describe('Word Slash', () => {
  test('the word hangs on the placard on the character\'s chest; the answers are three, one of them right', () => {
    const { figure, slash, events, onEvent } = setup();
    expect(slash.start({ words: WORDS, onEvent })).toBe(true);
    const { state } = slash;
    expect(state.options).toHaveLength(3);
    expect(state.options.filter((option) => option.right)).toHaveLength(1);
    expect(state.placard.text).toBe(state.prompt.text);
    expect(state.placard.width).toBeCloseTo(WORD_THROW.placard.width);
    expect(figure.getObjectByName('sign-target')).toBeTruthy();
    expect(events[0]).toMatchObject({ kind: 'deal', text: state.prompt.text, options: state.options.map((option) => option.text) });
    expect(['target', 'meaning']).toContain(events[0].sense);
  });

  test('a right tap strikes the character with the player\'s sword, begun after the lunge; new words follow', () => {
    const { duel, slash, events, wounds, onEvent } = setup();
    slash.start({ words: WORDS, onEvent });
    const before = slash.state.prompt.text;
    const right = slash.state.options.findIndex((option) => option.right);
    expect(slash.pick(right)).toBe('hit');
    expect(duel.state.exchange).toMatchObject({ struck: true, deflected: true });
    expect(duel.state.exchange.t).toBeCloseTo(DUEL_SLASH_FROM);
    expect(slash.pick(right)).toBeNull(); // nothing more until the next words
    run(slash, duel, WORD_SLASH.afterHit + 0.1);
    expect(wounds).toHaveLength(0);
    expect(events.filter((event) => event.kind === 'hit')).toHaveLength(1);
    expect(events.at(-1).kind).toBe('deal');
    expect(slash.state).toMatchObject({ hits: 1, wounds: 0, phase: 'play', picked: null });
    expect(slash.state.prompt.text).not.toBe(before);
  });

  // 2026-12-06 (the owner): turn by turn: a wrong strike is met by the character's blade, and nobody is hurt.
  test('a wrong tap on a strike turn: the character\'s blade meets the swing, and nobody is hurt', () => {
    const { duel, slash, events, wounds, onEvent } = setup();
    slash.start({ words: WORDS, onEvent });
    expect(slash.state.turn).toBe('strike');
    const right = slash.state.options.findIndex((option) => option.right);
    const wrong = slash.state.options.findIndex((option) => !option.right);
    expect(slash.pick(wrong)).toBe('blocked');
    expect(duel.state.exchange).toMatchObject({ struck: true, blocked: true, deflected: true });
    run(slash, duel, 0.6);
    expect(wounds).toHaveLength(0);
    expect(events.find((event) => event.kind === 'blocked')).toMatchObject({ index: wrong, right });
    expect(slash.state).toMatchObject({ hits: 0, wounds: 0, blocks: 1 });
  });

  test('the turns alternate: strike, deflect, strike; the deflect turn holds the character\'s sword raised', () => {
    const { duel, slash, events, onEvent } = setup();
    slash.start({ words: WORDS, onEvent });
    slash.pick(slash.state.options.findIndex((option) => option.right));
    run(slash, duel, WORD_SLASH.afterHit + 0.1);
    expect(slash.state.turn).toBe('deflect');
    expect(events.at(-1)).toMatchObject({ kind: 'deal', turn: 'deflect', window: WORD_SLASH.deflectWindow });
    expect(duel.state.raised).toBe(true);
    expect(slash.pick(slash.state.options.findIndex((option) => option.right))).toBe('parry');
    expect(duel.state.raised).toBe(false);
    expect(duel.state.exchange).toMatchObject({ deflected: true, struck: false });
    expect(duel.state.exchange.t).toBeCloseTo(DUEL_RAISED_FROM);
    run(slash, duel, WORD_SLASH.afterParry + 0.1);
    expect(slash.state).toMatchObject({ turn: 'strike', hits: 1, parries: 1, wounds: 0 });
  });

  test('on a deflect turn a wrong tap, or none in time, lets the character\'s blow through; the right answer is told', () => {
    const { duel, slash, events, wounds, onEvent } = setup();
    slash.start({ words: WORDS, onEvent });
    slash.pick(slash.state.options.findIndex((option) => !option.right));
    run(slash, duel, WORD_SLASH.afterBlock + 0.1);
    const right = slash.state.options.findIndex((option) => option.right);
    const wrong = slash.state.options.findIndex((option) => !option.right);
    expect(slash.pick(wrong)).toBe('wound');
    expect(duel.state.exchange).toMatchObject({ deflected: false, struck: false });
    run(slash, duel, 0.6);
    expect(wounds).toHaveLength(1);
    expect(events.find((event) => event.kind === 'wound')).toMatchObject({ index: wrong, right, first: true, late: false, answer: slash.state.options[right].text });
    // Strike, then the deflect turn again: this time no tap at all.
    run(slash, duel, WORD_SLASH.afterWound);
    slash.pick(slash.state.options.findIndex((option) => option.right));
    run(slash, duel, WORD_SLASH.afterHit + 0.1);
    expect(slash.state.turn).toBe('deflect');
    run(slash, duel, WORD_SLASH.deflectWindow + 0.6);
    expect(events.filter((event) => event.kind === 'wound').at(-1)).toMatchObject({ index: null, late: true });
    expect(wounds).toHaveLength(2);
  });

  test('once the reply has come the next tap is the last; the score is given and the placard taken down', () => {
    const { figure, duel, slash, events, onEvent } = setup();
    slash.start({ words: WORDS, onEvent });
    slash.setReady(true);
    slash.pick(slash.state.options.findIndex((option) => !option.right));
    run(slash, duel, WORD_SLASH.afterBlock + WORD_SLASH.ending + 0.2);
    expect(slash.playing).toBe(false);
    expect(events.at(-1)).toMatchObject({ kind: 'done', hits: 0, wounds: 0, blocks: 1, picks: 1 });
    expect(figure.getObjectByName('sign-target')).toBeUndefined();
  });

  test('without a character or three words it does not start', () => {
    const { duel, slash, onEvent } = setup();
    expect(slash.start({ words: WORDS.slice(0, 2), onEvent })).toBe(false);
    duel.setOpponent(null);
    expect(slash.start({ words: WORDS, onEvent })).toBe(false);
  });
});
