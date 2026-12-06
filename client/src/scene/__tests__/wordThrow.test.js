// @vitest-environment node
// 2026-12-05 (the owner): the 3D Word Pop (scene/wordThrow.js): a flick's aim and reach, the flight and its curve, and
// a game in a scene: a hit on the placard, a miss that comes back, the last throw once the reply has come.
import { describe, expect, test } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three';
import { createDuel } from '../duel.js';
import { WORD_THROW, aimPoint, createWordThrow, crossing, flightStep, insideAny, launchVelocity, newThrow, reachOf, throwSpeed } from '../wordThrow.js';

const WORDS = [
  { id: 'ciao', target: 'ciao', meaning: 'hello' },
  { id: 'grazie', target: 'grazie', meaning: 'thank you' },
  { id: 'casa', target: 'casa', meaning: 'house' },
  { id: 'cane', target: 'cane', meaning: 'dog' },
  { id: 'pane', target: 'pane', meaning: 'bread' },
];

describe('a throw', () => {
  test('a flick up the screen aims where its line meets the placard\'s height; one down the screen aims nowhere', () => {
    expect(aimPoint({ x: 200, y: 700 }, { vx: 0, vy: -1000 }, 300)).toEqual({ x: 200, y: 300 });
    expect(aimPoint({ x: 200, y: 700 }, { vx: 500, vy: -1000 }, 300)).toEqual({ x: 400, y: 300 });
    expect(aimPoint({ x: 200, y: 700 }, { vx: 0, vy: 600 }, 300)).toBeNull();
  });

  test('a slow flick falls short, a fast one reaches; its speed is the throw\'s, within bounds', () => {
    expect(reachOf(WORD_THROW.minFlick)).toBeCloseTo(0.35);
    expect(reachOf(WORD_THROW.fullFlick)).toBe(1);
    expect(reachOf(3000)).toBe(1);
    expect(throwSpeed(100)).toBe(WORD_THROW.speed[0]);
    expect(throwSpeed(1e5)).toBe(WORD_THROW.speed[1]);
  });

  test('a launched board arrives where it was aimed; a spinning one is pulled aside, and turns as it flies', () => {
    const fly = (spin) => {
      const board = { pos: new Vector3(0, 1.4, 0), vel: launchVelocity(new Vector3(0, 1.4, 0), new Vector3(0, 1.2, -4), 10), spin, angle: 0, curve: 0 };
      const right = new Vector3(1, 0, 0);
      for (let k = 0; k < 400 && board.pos.z > -4; k += 1) flightStep(board, 0.002, right);
      return board;
    };
    const straight = fly(0);
    expect(straight.pos.x).toBeCloseTo(0, 3);
    expect(straight.pos.y).toBeCloseTo(1.2, 1);
    expect(Math.abs(straight.angle)).toBeGreaterThan(3); // a shuriken turns even unspun
    const curved = fly(20);
    expect(curved.pos.x).toBeGreaterThan(0.3); // clockwise on the screen curves right
    expect(curved.curve).toBeGreaterThan(WORD_THROW.curveMin);
    expect(fly(-20).pos.x).toBeLessThan(-0.3);
  });

  test('the crossing of a plane is found between two steps, from its front only (signed distances)', () => {
    expect(crossing(0.5, -0.5)).toBeCloseTo(0.5);
    expect(crossing(0.3, -0.1)).toBeCloseTo(0.75);
    expect(crossing(-0.5, 0.5)).toBeNull();
    expect(crossing(-0.1, -0.5)).toBeNull();
  });

  test('a point is inside a flat triangle whichever way round it is wound', () => {
    expect(insideAny([[0, 0, 1, 0, 0, 1]], 0.2, 0.2)).toBe(true);
    expect(insideAny([[0, 0, 0, 1, 1, 0]], 0.2, 0.2)).toBe(true);
    expect(insideAny([[0, 0, 1, 0, 0, 1]], 0.6, 0.6)).toBe(false);
    expect(insideAny([[5, 5, 6, 5, 5, 6], [0, 0, 1, 0, 0, 1]], 0.1, 0.1)).toBe(true);
    expect(insideAny([], 0, 0)).toBe(false);
  });

  test('a game needs three words', () => {
    expect(newThrow({ words: WORDS.slice(0, 2) })).toBeNull();
    const game = newThrow({ words: WORDS, random: () => 0.3 });
    expect(game.options).toHaveLength(3);
    expect(game.options.filter((option) => option.right)).toHaveLength(1);
  });
});

describe('a game in a scene', () => {
  const setup = () => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(60, 0.5, 0.1, 900);
    camera.position.set(0, 1.6, 0);
    camera.lookAt(0, 1.2, -4);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const figure = new Group();
    figure.add(new Mesh(new BoxGeometry(0.4, 1.85, 0.4).translate(0, 0.925, 0))); // a figure standing on the ground
    figure.position.set(0, 0, -4);
    scene.add(figure);
    const materials = { plain: new MeshBasicMaterial() };
    const frame = () => ({ width: 400, height: 800, centreX: 200, centreY: 400, viewWidth: 400, viewHeight: 800 });
    const duel = createDuel({ scene, camera, materials, frame });
    duel.setOpponent(figure, { facing: 'z', height: 1.85 });
    duel.setActive(true);
    const game = createWordThrow({ scene, camera, materials, duel, canvasRect: () => ({ left: 0, top: 0, width: 400, height: 800 }) });
    const events = [];
    const run = (seconds) => { for (let k = 0; k < seconds * 60; k += 1) { duel.update(1 / 60); game.update(1 / 60); } };
    return { scene, camera, figure, duel, game, events, run };
  };

  test('the word is in a grey box over the head, and three boards rest at the bottom of the screen', () => {
    const { game, events, figure } = setup();
    expect(game.start({ words: WORDS, onEvent: (event) => events.push(event), random: () => 0.3 })).toBe(true);
    const { state } = game;
    expect(state.placard.text).toBe(state.prompt);
    expect(state.placard.y).toBeLessThan(450); // the chest, aimed at: above the boards
    expect(state.look).toBe('screen');
    expect(state.word.kind).toBe('screen');
    expect(state.word.y).toBeLessThan(state.placard.y - 50); // the box is over the head
    expect(figure.getObjectByName('sign-screen')).toBeTruthy();
    expect(figure.getObjectByName('sign-target')).toBeUndefined();
    expect(state.boards).toHaveLength(3);
    for (const board of state.boards) expect(board.y).toBeGreaterThan(650);
    expect(events[0]).toMatchObject({ kind: 'deal' });
  });
  test('the old look (developer mode): the placard on the chest', () => {
    const { game, figure } = setup();
    expect(game.start({ words: WORDS, random: () => 0.3, classic: true })).toBe(true);
    expect(game.state.look).toBe('classic');
    expect(figure.getObjectByName('sign-target')).toBeTruthy();
    expect(figure.getObjectByName('sign-screen')).toBeUndefined();
  });

  // 2026-12-06 (the owner): the character itself is the target: the right word at its legs hits; in the old placard
  // look it knocks off the body; over its head it misses.
  test('the target is the character itself: the legs hit, over the head misses; with the placard the legs knock off', () => {
    for (const [classic, legs] of [[false, 'hit'], [true, 'miss']]) {
      const { game, events, run } = setup();
      game.start({ words: WORDS, onEvent: (event) => events.push(event), random: () => 0.3, classic });
      const right = game.state.boards.findIndex((board) => board.right);
      game.throwAt(right, { rise: 110 });
      run(0.9);
      expect(events.find((event) => event.kind === 'hit' || event.kind === 'miss')?.kind, `classic ${classic}`).toBe(legs);
    }
    const { game, events, run } = setup();
    game.start({ words: WORDS, onEvent: (event) => events.push(event), random: () => 0.3 });
    game.throwAt(game.state.boards.findIndex((board) => board.right), { rise: -190 });
    run(1.5);
    expect(events.find((event) => event.kind === 'hit' || event.kind === 'miss')).toMatchObject({ kind: 'miss' });
  });

  // 2026-12-06 (the owner), later: the target as it is seen: a throw hits when more than half of the shuriken is seen on
  // the figure at the moment it reaches it, and only then. Throws swept across the figure's edge.
  test('a hit is more than half of the shuriken seen on the figure', () => {
    const seen = [];
    for (let offset = 0; offset <= 90; offset += 6) {
      const { game, events, run } = setup();
      game.start({ words: WORDS, onEvent: (event) => events.push(event), random: () => 0.3 });
      game.throwAt(game.state.boards.findIndex((board) => board.right), { offset });
      run(1.5);
      const landing = game.state.landing;
      const kind = events.find((event) => event.kind === 'hit' || event.kind === 'miss')?.kind;
      expect(landing, `offset ${offset}`).toBeTruthy();
      expect(kind, `offset ${offset}: ${Math.round(landing.share * 100)}% on the figure`).toBe(landing.share > 0.5 ? 'hit' : 'miss');
      seen.push(landing.share);
    }
    expect(seen[0]).toBeGreaterThan(0.95); // the middle: all of it on the figure
    expect(seen.at(-1)).toBe(0); // well beside it: none
    expect(seen.some((share) => share > 0.5 && share < 0.9)).toBe(true); // over the edge, more on than off: a hit
    expect(seen.some((share) => share > 0.1 && share <= 0.5)).toBe(true); // more off than on: a miss
  });

  test('the right board thrown at the placard hits: the character flinches and new words come', () => {
    const { game, events, duel, run } = setup();
    game.start({ words: WORDS, onEvent: (event) => events.push(event), random: () => 0.3 });
    const first = game.state.prompt;
    const right = game.state.boards.findIndex((board) => board.right);
    expect(game.throwAt(right)).toBe(true);
    run(0.7); // 2026-12-06: at 4 m a throw flies as one at 6.26 m did (WORD_THROW.depth): slower
    expect(events.some((event) => event.kind === 'hit')).toBe(true);
    expect(duel.state.flinching).toBe(true);
    expect(game.state.hits).toBe(1);
    run(1.2);
    expect(game.state.phase).toBe('play');
    expect(game.state.prompt).not.toBe(first);
  });

  test('a wrong board knocks off and comes back; a wide one flies past and comes back', () => {
    const { game, events, run } = setup();
    game.start({ words: WORDS, onEvent: (event) => events.push(event), random: () => 0.3 });
    const wrong = game.state.boards.findIndex((board) => !board.right);
    game.throwAt(wrong);
    run(0.7);
    expect(events.find((event) => event.kind === 'miss')).toMatchObject({ how: 'knocked' });
    run(1.2);
    expect(game.state.boards[wrong].state).toBe('rest');
    game.throwAt(wrong, { offset: 300 });
    run(1.5);
    expect(events.filter((event) => event.kind === 'miss').at(-1)).toMatchObject({ how: 'wide' });
    run(1);
    expect(game.state.boards[wrong].state).toBe('rest');
    expect(game.state.hits).toBe(0);
  });

  // 2026-12-06 (the owner's playtest): a throw beside the character went on behind it, its seal drawn over the body.
  test('a throw that passes beside the character fades out at once, and comes back whole', () => {
    const { game, events, run } = setup();
    game.start({ words: WORDS, onEvent: (event) => events.push(event), random: () => 0.3 });
    const wrong = game.state.boards.findIndex((board) => !board.right);
    game.throwAt(wrong, { offset: 300 });
    for (let k = 0; k < 200 && !game.state.boards[wrong].crossed; k += 1) run(0.01);
    expect(game.state.boards[wrong].crossed).toBe(true);
    run(WORD_THROW.behind + 0.02);
    expect(game.state.boards[wrong].scale).toBeLessThan(0.01);
    run(2.5);
    expect(events.filter((event) => event.kind === 'miss').at(-1)).toMatchObject({ how: 'wide' });
    expect(game.state.boards[wrong]).toMatchObject({ state: 'rest', crossed: false });
    expect(game.state.boards[wrong].scale).toBeGreaterThan(0.99);
  });

  test('once the reply has come, the next throw is the last, hit or miss', () => {
    const { game, events, run, figure } = setup();
    game.start({ words: WORDS, onEvent: (event) => events.push(event), random: () => 0.3 });
    game.setReady(true);
    const wrong = game.state.boards.findIndex((board) => !board.right);
    game.throwAt(wrong);
    run(1.5);
    expect(events.at(-1)).toMatchObject({ kind: 'done', hits: 0, throws: 1 });
    expect(game.state.playing).toBe(false);
    expect(figure.getObjectByName('sign-screen')).toBeUndefined();
  });
});
