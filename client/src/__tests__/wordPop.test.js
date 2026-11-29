// Round 228: Word Pop, the waiting game, as a game alone (no canvas, no clock).
import { expect, test } from 'vitest';
import { WORD_POP, aim, boxAt, boxFor, hold, limitsOf, lineOf, moveHeld, newPop, release, shotOf, spellbookWords, spinOf, stepPop, windUp } from '../wordPop.js';

const WORDS = [
  { id: 'a', target: 'ciao', meaning: 'hello', meanings: ['hello', 'hi'] },
  { id: 'b', target: 'grazie', meaning: 'thank you', meanings: ['thank you'] },
  { id: 'c', target: 'gatto', meaning: 'cat', meanings: ['cat'] },
  { id: 'd', target: 'buongiorno', meaning: 'good morning', meanings: ['good morning'] },
];
const seeded = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const run = (game, seconds, options = {}) => { for (let t = 0; t < seconds && !game.done; t += 1 / 60) stepPop(game, { dt: 1 / 60, ...options }); return game; };
const indexOf = (game, right) => game.options.findIndex((option) => option.right === right);
/** A box thrown from straight below the word, at it. */
function throwAt(game, index, { vx = 0 } = {}) {
  hold(game, index);
  moveHeld(game, index, game.prompt.x, game.height - 40);
  game.prompt.vx = 0; // the word held still, for the test
  release(game, index, vx, -1800);
}

test('fewer than three words make no game; three make a word at the top and three answers, one right', () => {
  expect(newPop({ words: WORDS.slice(0, 2) })).toBeNull();
  expect(newPop({ words: [...WORDS.slice(0, 2), { id: 'x', target: 'ciao', meaning: 'hello' }] })).toBeNull(); // the same word twice is one word
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), block: false });
  expect(game.prompt.y).toBe(WORD_POP.promptY);
  expect(game.options).toHaveLength(3);
  expect(game.options.filter((option) => option.right)).toHaveLength(1);
  const right = game.options.find((option) => option.right);
  const word = WORDS.find((each) => each.id === game.prompt.id);
  expect(right.text).toBe(game.prompt.sense === 'target' ? word.meaning : word.target);
  expect(new Set(game.options.map((option) => option.text)).size).toBe(3);
  for (const option of game.options) { expect(option.y).toBeGreaterThan(lineOf(game)); expect(option.x - option.w / 2).toBeGreaterThanOrEqual(0); expect(option.x + option.w / 2).toBeLessThanOrEqual(390); }
});

test('a wrong answer that shares a word with the right one is taken only when no other will do', () => {
  const words = [
    { id: 's', target: 'come stai', meaning: 'how are you', meanings: ['how are you'] },
    { id: 'v', target: 'come va', meaning: 'how is it going', meanings: ['how is it going'] },
    { id: 'g', target: 'gatto', meaning: 'cat', meanings: ['cat'] },
    { id: 'c', target: 'cane', meaning: 'dog', meanings: ['dog'] },
  ];
  const random = seeded(11);
  for (let i = 0; i < 40; i += 1) {
    const game = newPop({ words, random });
    if (game.prompt.id === 's' && game.prompt.sense === 'target') expect(game.options.map((option) => option.text).sort()).toEqual(['cat', 'dog', 'how are you']);
  }
});

test('both ways: the word at the top is sometimes the language, sometimes English', () => {
  const senses = new Set();
  const random = seeded(3);
  for (let i = 0; i < 20; i += 1) senses.add(newPop({ words: WORDS, random }).prompt.sense);
  expect([...senses].sort()).toEqual(['meaning', 'target']);
});

test('the word drifts from wall to wall, as in pong', () => {
  const game = newPop({ words: WORDS, width: 300, height: 420, random: seeded(), block: false });
  const xs = [];
  for (let i = 0; i < 60 * 12; i += 1) { stepPop(game, { dt: 1 / 60 }); xs.push(game.prompt.x); }
  expect(Math.min(...xs)).toBeCloseTo(game.prompt.w / 2, 0);
  expect(Math.max(...xs)).toBeCloseTo(300 - game.prompt.w / 2, 0);
});

test('a held box stays below the line and inside the field; a throw is capped', () => {
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), block: false });
  hold(game, 0);
  moveHeld(game, 0, -50, 0);
  expect(game.options[0].y).toBe(lineOf(game) + game.options[0].h / 2);
  expect(game.options[0].x).toBe(game.options[0].w / 2);
  release(game, 0, 9000, -9000);
  expect(Math.hypot(game.options[0].vx, game.options[0].vy)).toBeCloseTo(WORD_POP.maxThrow, 5);
  hold(game, 1);
  release(game, 1, 0, -1000); // round 230: half the thumb's speed
  expect(game.options[1].vy).toBeCloseTo(-500, 5);
  expect(boxAt(game, game.options[1].x, game.options[1].y)).toBe(1);
  expect(boxAt(game, 5, 5)).toBe(-1);
});

test('a wrong answer passes through the word and rebounds off the walls; the word stays', () => {
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), block: false });
  const wrong = indexOf(game, false);
  throwAt(game, wrong);
  run(game, 0.6);
  const option = game.options[wrong];
  expect(game.popped).toBe(0);
  expect(game.prompt).not.toBeNull();
  expect(option.through).toBeGreaterThanOrEqual(1);
  expect(option.bounces).toBeGreaterThanOrEqual(1); // off the top wall
  run(game, 20);
  expect(option.vx).toBe(0); // it slows and stops, as on an air-hockey table
  expect(option.vy).toBe(0);
});

test('the right answer pops the word; then a new one comes', () => {
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), block: false });
  const first = game.prompt.id;
  throwAt(game, indexOf(game, true));
  run(game, 0.4);
  expect(game.popped).toBe(1);
  expect(game.banks).toBe(0);
  expect(game.effects[0]?.kind ?? 'pop').toBe('pop');
  expect(game.particles.length).toBeGreaterThan(0);
  run(game, 1);
  expect(game.phase).toBe('play');
  expect(game.prompt.id).not.toBe(first);
  expect(game.options).toHaveLength(3);
});

/** The right box thrown off the left wall first: up and to the left from near it, it comes back across to the word. */
function bankAt(game) {
  const index = indexOf(game, true);
  hold(game, index);
  moveHeld(game, index, 30, game.height - 40);
  game.prompt.vx = 0;
  game.prompt.x = 195;
  const option = game.options[index];
  const time = (option.y - game.prompt.y) / 1700;
  release(game, index, -(option.x - option.w / 2 + 195) / time, -1700);
}
const untilPopped = (game) => { for (let t = 0; t < 2 && game.popped === 0; t += 1 / 60) stepPop(game, { dt: 1 / 60 }); return game; };

test('a pop off a wall is a bank shot: grander (more sparks, the letters of the word, a flash, a shake)', () => {
  const plain = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), block: false });
  throwAt(plain, indexOf(plain, true));
  untilPopped(plain);
  expect(plain.banks).toBe(0);
  expect(plain.flash).toBe(0);
  const bank = untilPopped((() => { const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), block: false }); bankAt(game); return game; })());
  expect(bank.popped).toBe(1);
  expect(bank.banks).toBe(1);
  expect(bank.effects[0]).toMatchObject({ kind: 'bank', bounces: 1 });
  expect(bank.flash).toBeGreaterThan(0.9);
  expect(bank.shake).toBeGreaterThan(0);
  expect(bank.particles.length).toBeGreaterThan(plain.particles.length);
  expect(bank.particles.some((p) => p.shape === 'letter')).toBe(true);
  expect(bank.effects[0].life).toBeGreaterThan(plain.effects[0].life);
});

test('when the reply is ready the game goes on, and ends only at the next pop', () => {
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), block: false });
  run(game, 10, { ready: true });
  expect(game.done).toBe(false); // not interrupted mid-game
  aim(game, indexOf(game, true));
  run(game, 0.5, { ready: true });
  expect(game.popped).toBe(1);
  run(game, 4, { ready: true });
  expect(game.done).toBe(true);
  expect(game.round).toBe(1); // no new word after the last pop
});

test('a long translation wraps to fit (round 237), and only past three lines is drawn smaller; the page\'s own Spellbook gives words only where it shows meanings', () => {
  const wrapped = boxFor('the quick brown fox jumps over the lazy dog', 160);
  expect(wrapped.w).toBeLessThanOrEqual(160);
  expect(wrapped.font).toBe(WORD_POP.font);
  expect(wrapped.lines).toEqual(['the quick brown', 'fox jumps over', 'the lazy dog']);
  expect(wrapped.h).toBeGreaterThan(boxFor('cat', 160).h);
  const small = boxFor('the quick brown fox jumps over the lazy dog again', 160);
  expect(small.lines).toHaveLength(3);
  expect(small.font).toBeLessThan(WORD_POP.font);
  const long = boxFor('precipitevolissimevolmente', 120); // one word too long for any font: cut
  expect(long.w).toBeLessThanOrEqual(120);
  expect(long.lines.join('')).toBe('precipitevolissimevolmente');
  expect(spellbookWords({ cards: [{ vocabularyId: 'a', target: 'ciao', meanings: ['hello'], discoveredAt: '2026-01-01' }, { vocabularyId: 'b', target: 'gatto', meanings: null }, { vocabularyId: 'c', target: 'cane', meanings: ['dog'], due: true, discoveredAt: '2025-12-01' }, { vocabularyId: 'd', target: 'mare', meanings: ['sea'], discoveredAt: '2026-02-01' }] }).map((word) => word.id)).toEqual(['d', 'a', 'c']); // newest first
});

test('round 232: the Spellbook is a stack: the top word is asked, a popped one goes to the bottom, and the game works through them all', () => {
  const deck = Array.from({ length: 6 }, (_, n) => ({ id: `w${n}`, target: `parola${n}`, meaning: `word ${n}`, meanings: [`word ${n}`] })); // newest first
  const game = newPop({ words: deck, width: 390, height: 420, random: seeded(5) });
  const asked = [];
  for (let n = 0; n < 6; n += 1) {
    asked.push(game.prompt.id);
    aim(game, indexOf(game, true));
    for (let t = 0; t < 2 && game.phase !== 'between'; t += 1 / 60) stepPop(game, { dt: 1 / 60 });
    for (let t = 0; t < 2 && game.phase !== 'play'; t += 1 / 60) stepPop(game, { dt: 1 / 60 });
  }
  expect(asked).toEqual(['w0', 'w1', 'w2', 'w3', 'w4', 'w5']); // never popped: newest first, each once
  expect(game.prompt.id).toBe('w0'); // round again: the one popped longest ago
  expect(game.popIds).toEqual(asked); // each pop reported, for the page to keep
});

test('the stack carries over from game to game: the words popped longest ago, or never, come first', async () => {
  const { stackOf } = await import('../wordPop.js');
  const deck = ['a', 'b', 'c', 'd'].map((id) => ({ id, target: id, meaning: `${id}!` }));
  expect(stackOf(deck, {}).map((word) => word.id)).toEqual(['a', 'b', 'c', 'd']);
  expect(stackOf(deck, { a: 300, b: 100 }).map((word) => word.id)).toEqual(['c', 'd', 'b', 'a']);
  const game = newPop({ words: [...deck, { id: 'e', target: 'e', meaning: 'e!' }], random: seeded(), seen: { a: 1, b: 2, c: 3, d: 4 } });
  expect(game.prompt.id).toBe('e');
});

test('round 237: two rebounds are a double bank, rewarded too; three or more pop as a direct hit does', () => {
  const shot = (bounces) => {
    const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), block: false });
    const index = indexOf(game, true);
    hold(game, index);
    moveHeld(game, index, game.prompt.x, game.height - 40);
    game.prompt.vx = 0;
    release(game, index, 0, -1000, { raw: true });
    game.options[index].bounces = bounces; // as if it had come off that many walls
    return untilPopped(game);
  };
  const double = shot(2);
  expect([double.popped, double.banks, double.doubles, double.stars, double.effects[0].kind, double.effects[0].label]).toEqual([1, 1, 1, 2, 'bank', 'DOUBLE BANK!']);
  const single = shot(1);
  expect([single.stars, single.effects[0].label]).toEqual([1, 'BANK SHOT!']);
  expect(double.particles.length).toBeGreaterThan(single.particles.length); // grander than a bank shot
  const triple = shot(3);
  expect([triple.popped, triple.banks, triple.stars, triple.effects[0].kind]).toEqual([1, 0, 0, 'pop']);
  expect(triple.flash).toBe(0);
});

// Round 237: curveballs, the block across the middle, the rule that nothing is jammed, and combinations.
/** A thumb's path: `turns` circles of `radius` in `seconds`, sampled every 16 ms (clockwise on the screen when `way` is 1). */
const circles = ({ turns = 2, seconds = 0.5, radius = 30, way = 1 } = {}) => Array.from({ length: Math.round((seconds * 1000) / 16) + 1 }, (_, i) => {
  const a = way * (i * 16 / 1000 / seconds) * turns * 2 * Math.PI;
  return { t: 1000 + i * 16, x: 200 + radius * Math.cos(a), y: 300 + radius * Math.sin(a) };
});

test('round 237: quick circles while held give spin in proportion; a straight drag or a wiggle gives none', () => {
  const fast = spinOf(circles({ turns: 2, seconds: 0.5 }));
  const slow = spinOf(circles({ turns: 1, seconds: 0.55 }));
  expect(fast).toBeGreaterThan(15);
  expect(slow).toBeGreaterThan(5);
  expect(slow).toBeLessThan(fast * 0.6); // quicker circles, more spin
  expect(spinOf(circles({ turns: 2, seconds: 0.5, way: -1 }))).toBeCloseTo(-fast, 5); // the other way round
  expect(spinOf(circles({ turns: 0.25, seconds: 0.5 }))).toBeLessThan(slow * 0.3); // a quarter turn is hardly any
  expect(spinOf(Array.from({ length: 30 }, (_, i) => ({ t: i * 16, x: 100 + i * 8, y: 300 - i * 5 })))).toBe(0);
  expect(Math.abs(spinOf(Array.from({ length: 30 }, (_, i) => ({ t: i * 16, x: 100 + (i % 2) * 20, y: 300 }))))).toBeLessThan(1);
  expect(Math.abs(spinOf(circles({ turns: 6, seconds: 0.3, radius: 60 })))).toBe(WORD_POP.maxSpin); // capped
});

test('round 237: a spinning box curves (the way it spun), and a pop on a curved path is a curveball', () => {
  const flight = (spin) => {
    const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), block: false });
    const index = indexOf(game, false); // a wrong one, so nothing pops
    hold(game, index);
    moveHeld(game, index, 195, game.height - 40);
    windUp(game, index, spin);
    expect(game.options[index].spin).toBe(spin); // shown as it winds up
    release(game, index, 0, -600, { raw: true, spin });
    stepPop(game, { dt: 0.05 });
    stepPop(game, { dt: 0.05 });
    stepPop(game, { dt: 0.05 });
    return game.options[index];
  };
  expect(flight(0).x).toBeCloseTo(195, 5);
  expect(flight(20).x).toBeGreaterThan(205); // clockwise: going up, it bends right
  expect(flight(-20).x).toBeLessThan(185);
  expect(flight(20).curve).toBeGreaterThan(0.3);
  // A set-down box keeps no spin.
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), block: false });
  hold(game, 0);
  release(game, 0, 0, 0, { spin: 20 });
  expect(game.options[0].spin).toBe(0);
  // The right box thrown with spin, aimed so its curve brings it onto the word.
  const curved = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), block: false });
  const right = indexOf(curved, true);
  curved.prompt.vx = 0;
  curved.prompt.x = 240;
  hold(curved, right);
  moveHeld(curved, right, 150, curved.height - 40);
  release(curved, right, 0, -900, { raw: true, spin: 20 });
  untilPopped(curved);
  expect([curved.popped, curved.curves, curved.banks, curved.stars]).toEqual([1, 1, 0, 1]);
  expect(curved.effects[0]).toMatchObject({ kind: 'bank', label: 'CURVEBALL!', curve: true });
});

test('round 237: shots combine: BANK CURVEBALL!, DOUBLE BANK CURVEBALL!, and no more for three rebounds', () => {
  const curve = WORD_POP.curveMin + 0.1;
  expect(shotOf({ bounces: 0, curve: 0 })).toMatchObject({ tier: 0, label: null });
  expect(shotOf({ bounces: 1, curve: 0 })).toMatchObject({ tier: 1, label: 'BANK SHOT!' });
  expect(shotOf({ bounces: 2, curve: 0 })).toMatchObject({ tier: 2, label: 'DOUBLE BANK!' });
  expect(shotOf({ bounces: 0, curve })).toMatchObject({ tier: 1, label: 'CURVEBALL!' });
  expect(shotOf({ bounces: 1, curve })).toMatchObject({ tier: 2, label: 'BANK CURVEBALL!' });
  expect(shotOf({ bounces: 2, curve })).toMatchObject({ tier: 3, label: 'DOUBLE BANK CURVEBALL!' });
  expect(shotOf({ bounces: 3, curve })).toMatchObject({ tier: 1, label: 'CURVEBALL!' });
  expect(shotOf({ bounces: 3, curve: 0 })).toMatchObject({ tier: 0, label: null });
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), block: false });
  const index = indexOf(game, true);
  hold(game, index);
  moveHeld(game, index, game.prompt.x, game.height - 40);
  game.prompt.vx = 0;
  release(game, index, 0, -1000, { raw: true });
  Object.assign(game.options[index], { bounces: 2, curve });
  untilPopped(game);
  expect([game.stars, game.doubles, game.curves, game.effects[0].label, game.effects[0].tier]).toEqual([3, 1, 1, 'DOUBLE BANK CURVEBALL!', 3]);
});

test('round 237: the block drifts across the middle, between the word and the line; a box rebounds off it, and that counts as a bank', () => {
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded() });
  const { block } = game;
  expect(block.y - block.h / 2).toBeGreaterThan(WORD_POP.promptY);
  expect(block.y + block.h / 2).toBeLessThan(lineOf(game));
  const xs = [];
  for (let i = 0; i < 60 * 30; i += 1) { stepPop(game, { dt: 1 / 60 }); xs.push(game.block.x); }
  expect(Math.min(...xs)).toBeCloseTo(block.w / 2, 0); // wall to wall, slowly
  expect(Math.max(...xs)).toBeCloseTo(390 - block.w / 2, 0);
  game.block.x = 195;
  game.block.vx = 0;
  const index = indexOf(game, false);
  hold(game, index);
  moveHeld(game, index, 195, game.height - 40);
  release(game, index, 0, -700, { raw: true });
  for (let t = 0; t < 0.6 && game.options[index].vy < 0; t += 1 / 60) stepPop(game, { dt: 1 / 60 });
  expect(game.options[index].vy).toBeGreaterThan(0); // back down off the block's underside
  expect(game.options[index].y).toBeGreaterThan(game.block.y);
  expect(game.options[index].bounces).toBe(1);
  // A throw from the keyboard does not see the block: it passes it.
  const keyed = newPop({ words: WORDS, width: 390, height: 420, random: seeded() });
  keyed.block.vx = 0;
  keyed.block.x = keyed.prompt.x;
  aim(keyed, indexOf(keyed, true));
  untilPopped(keyed);
  expect(keyed.popped).toBe(1);
});

test('round 237: the widths rule: beside the block there is always room for the widest box, so none is jammed', () => {
  for (let width = 200; width <= 900; width += 7) {
    const { puck, block } = limitsOf(width);
    if (block) expect(block + puck + 2 * WORD_POP.clearance).toBeLessThanOrEqual(width);
    expect(boxFor('una parola lunghissima che non finisce mai e poi mai', puck).w).toBeLessThanOrEqual(Math.max(44, puck));
  }
  expect(limitsOf(120).block).toBe(0); // too narrow a field: no block
  // A box at rest in the block's way is pushed along, and out above or below it at the wall: never inside the block.
  const game = newPop({ words: WORDS, width: 320, height: 420, random: seeded() });
  const box = game.options[0];
  Object.assign(box, { x: 280, y: game.block.y, vx: 0, vy: 0 });
  game.block.x = 150;
  game.block.vx = WORD_POP.blockSpeed;
  const inside = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.5 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 0.5;
  for (let i = 0; i < 60 * 20; i += 1) {
    stepPop(game, { dt: 1 / 60 });
    expect(inside(box, game.block)).toBe(false);
    expect(box.x - box.w / 2).toBeGreaterThanOrEqual(-0.01);
    expect(box.x + box.w / 2).toBeLessThanOrEqual(320.01);
  }
});

test('round 237: a minute of wild throws with spin: no box ends inside the block or outside the field', () => {
  const random = seeded(19);
  const game = newPop({ words: [...WORDS, ...WORDS.map((word) => ({ ...word, id: `${word.id}2`, target: `${word.target} di nuovo per favore`, meaning: `${word.meaning} once again please` }))], width: 340, height: 440, random });
  const inside = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.5 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 0.5;
  for (let frame = 0; frame < 60 * 60; frame += 1) {
    if (frame % 40 === 0 && game.phase === 'play') {
      const index = Math.floor(random() * game.options.length);
      if (hold(game, index)) release(game, index, (random() - 0.5) * 3000, -random() * 3000, { spin: (random() - 0.5) * 2 * WORD_POP.maxSpin });
    }
    stepPop(game, { dt: 1 / 60, random });
    for (const option of game.options) {
      if (option.leaving) continue;
      expect(inside(option, game.block)).toBe(false);
      expect(option.x - option.w / 2).toBeGreaterThanOrEqual(-0.01);
      expect(option.x + option.w / 2).toBeLessThanOrEqual(340.01);
      expect(option.y + option.h / 2).toBeLessThanOrEqual(440.01);
    }
  }
  expect(game.popped).toBeGreaterThan(0);
});
