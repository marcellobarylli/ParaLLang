// @vitest-environment node
// 2026-12-06 (the owner): Word Slash as a race. Both swing as the words are dealt. A right tap before the window's
// `slash` strikes first, before its `hit` the blades clash; at `hit` the character's blow lands by itself. A wrong tap
// is a wound at any time.
import { describe, expect, test } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene } from 'three';
import { createDuel } from '../duel.js';
import { SLASH_WINDOWS, WORD_SLASH, createWordSlash, slashWindows, windupAt } from '../wordSlash.js';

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
  slash.start({ words: WORDS, onEvent: (event) => events.push(event) });
  return { duel, slash, events, wounds };
}
const run = (slash, duel, seconds) => { for (let t = 0; t < seconds - 1e-9; t += 1 / 40) { duel.update(1 / 40); slash.update(1 / 40); } };
const rightOf = (slash) => slash.state.options.findIndex((option) => option.right);

describe('Word Slash, the race', () => {
  test('the windows are the owner\'s, the same for everyone; the wind-up eases in to the blow', () => {
    expect(SLASH_WINDOWS).toEqual({ slash: 1.5, hit: 2.5 });
    expect(slashWindows()).toEqual({ slash: 1.5, hit: 2.5 });
    expect(windupAt(0, 2.5)).toBe(0);
    expect(windupAt(2.5, 2.5)).toBe(1);
    expect(windupAt(1.25, 2.5)).toBeCloseTo(0.5, 6);
  });

  test('the deal tells its windows, and the character winds up while the player reads', () => {
    const { duel, slash, events } = setup();
    expect(events[0].windows).toEqual(slash.state.windows);
    run(slash, duel, 1);
    expect(duel.state.windup).toBeGreaterThan(0.2);
    expect(duel.state.windup).toBeLessThan(1);
  });

  test('fast and right: the player strikes first', () => {
    const { duel, slash } = setup();
    run(slash, duel, 0.5);
    expect(slash.pick(rightOf(slash))).toBe('hit');
    expect(duel.state.exchange).toMatchObject({ struck: true, deflected: true });
    expect(duel.state.windup).toBe(0);
  });

  test('slower and right: the blades clash, nobody is hurt, the word counts as known', () => {
    const { duel, slash, events, wounds } = setup();
    const { slash: fast } = slash.state.windows;
    run(slash, duel, fast + 0.3);
    expect(slash.pick(rightOf(slash))).toBe('clash');
    expect(duel.state.exchange).toMatchObject({ struck: false, deflected: true });
    expect(duel.state.exchange.t).toBeGreaterThan(0); // the swing goes on from how far it had wound up
    run(slash, duel, WORD_SLASH.afterClash + 0.1);
    expect(wounds).toHaveLength(0);
    expect(slash.state.hits).toBe(0);
    expect(slash.state.clashes).toBe(1);
    expect(events.find((event) => event.kind === 'clash')).toMatchObject({ first: false });
    expect(events.at(-1).kind).toBe('deal'); // new words
  });

  test('too slow: the character\'s blow lands by itself, once, and new words follow', () => {
    const { duel, slash, events, wounds } = setup();
    run(slash, duel, slash.state.windows.hit + 0.05);
    const late = events.filter((event) => event.kind === 'wound');
    expect(late).toHaveLength(1);
    expect(late[0]).toMatchObject({ late: true, index: null, first: true });
    expect(duel.state.exchange).toMatchObject({ deflected: false });
    expect(slash.pick(0)).toBeNull(); // too late to tap
    run(slash, duel, WORD_SLASH.afterWound + 0.1);
    expect(wounds).toHaveLength(1);
    expect(events.at(-1).kind).toBe('deal');
  });

  test('wrong is a wound at any time; once the reply has come the late blow ends the game', () => {
    const { duel, slash, events } = setup();
    run(slash, duel, 0.3);
    const wrong = slash.state.options.findIndex((option) => !option.right);
    expect(slash.pick(wrong)).toBe('wound');
    run(slash, duel, WORD_SLASH.afterWound + 0.1);
    slash.setReady(true);
    run(slash, duel, slash.state.windows.hit + WORD_SLASH.afterWound + WORD_SLASH.ending + 0.3);
    expect(events.at(-1)).toMatchObject({ kind: 'done', wounds: 2, hits: 0, clashes: 0 });
    expect(slash.playing).toBe(false);
  });

  test('the words cycle whatever happens: struck, clashed, wrong or too slow, each word waits for all the others', () => {
    const { duel, slash } = setup();
    const shown = [slash.state.prompt.id];
    const outcomes = ['hit', 'wrong', 'late', 'clash', 'wrong'];
    for (const outcome of outcomes) {
      if (outcome === 'late') run(slash, duel, slash.state.windows.hit + 0.05);
      else if (outcome === 'clash') { run(slash, duel, slash.state.windows.slash + 0.2); slash.pick(rightOf(slash)); }
      else if (outcome === 'wrong') slash.pick(slash.state.options.findIndex((option) => !option.right));
      else slash.pick(rightOf(slash));
      run(slash, duel, WORD_SLASH.afterWound + 0.1);
      shown.push(slash.state.prompt.id);
    }
    // Five words in the deck: the first five shown are five different ones.
    expect(new Set(shown.slice(0, WORDS.length)).size).toBe(WORDS.length);
  });
});
