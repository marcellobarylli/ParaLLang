// Round 228: Word Pop, the waiting game, as a game alone (no canvas, no clock).
import { expect, test } from 'vitest';
import { RECENCY, TUNE, WORD_POP, aim, byRecency, boxAt, boxFor, hold, lineOf, moveHeld, newPop, release, spellbookWords, stepPop } from '../wordPop.js';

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
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded() });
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
  const game = newPop({ words: WORDS, width: 300, height: 420, random: seeded() });
  const xs = [];
  for (let i = 0; i < 60 * 12; i += 1) { stepPop(game, { dt: 1 / 60 }); xs.push(game.prompt.x); }
  expect(Math.min(...xs)).toBeCloseTo(game.prompt.w / 2, 0);
  expect(Math.max(...xs)).toBeCloseTo(300 - game.prompt.w / 2, 0);
});

test('a held box stays below the line and inside the field; a throw is capped', () => {
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded() });
  hold(game, 0);
  moveHeld(game, 0, -50, 0);
  expect(game.options[0].y).toBe(lineOf(game) + game.options[0].h / 2);
  expect(game.options[0].x).toBe(game.options[0].w / 2);
  release(game, 0, 9000, -9000);
  expect(Math.hypot(game.options[0].vx, game.options[0].vy)).toBeCloseTo(TUNE.maxThrow.value, 5);
  expect(boxAt(game, game.options[1].x, game.options[1].y)).toBe(1);
  expect(boxAt(game, 5, 5)).toBe(-1);
});

test('a wrong answer passes through the word and rebounds off the walls; the word stays', () => {
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded() });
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
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded() });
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
  const plain = newPop({ words: WORDS, width: 390, height: 420, random: seeded() });
  throwAt(plain, indexOf(plain, true));
  untilPopped(plain);
  expect(plain.banks).toBe(0);
  expect(plain.flash).toBe(0);
  const bank = untilPopped((() => { const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded() }); bankAt(game); return game; })());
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
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded() });
  run(game, 10, { ready: true });
  expect(game.done).toBe(false); // not interrupted mid-game
  aim(game, indexOf(game, true));
  run(game, 0.5, { ready: true });
  expect(game.popped).toBe(1);
  run(game, 4, { ready: true });
  expect(game.done).toBe(true);
  expect(game.round).toBe(1); // no new word after the last pop
});

test('a long translation is drawn smaller to fit; the page\'s own Spellbook gives words only where it shows meanings', () => {
  const small = boxFor('the quick brown fox jumps over the lazy dog', 160);
  expect(small.w).toBeLessThanOrEqual(160);
  expect(small.font).toBeLessThan(WORD_POP.font);
  expect(spellbookWords({ cards: [{ vocabularyId: 'a', target: 'ciao', meanings: ['hello'], discoveredAt: '2026-01-01' }, { vocabularyId: 'b', target: 'gatto', meanings: null }, { vocabularyId: 'c', target: 'cane', meanings: ['dog'], due: true }, { vocabularyId: 'd', target: 'mare', meanings: ['sea'], discoveredAt: '2026-02-01' }] }).map((word) => word.id)).toEqual(['d', 'a']); // newest first
});

test('the newest words are drawn most, for the word and for the wrong answers; the old still come now and then', () => {
  const deck = Array.from({ length: 20 }, (_, n) => ({ id: `w${n}`, target: `parola${n}`, meaning: `word ${n}`, meanings: [`word ${n}`] })); // newest first
  const random = seeded(5);
  const asked = new Map();
  const offered = new Map();
  for (let i = 0; i < 1500; i += 1) {
    const game = newPop({ words: deck, random });
    asked.set(game.prompt.id, (asked.get(game.prompt.id) ?? 0) + 1);
    for (const option of game.options) if (!option.right) offered.set(option.id, (offered.get(option.id) ?? 0) + 1);
  }
  const count = (map, ids) => ids.reduce((sum, id) => sum + (map.get(id) ?? 0), 0);
  const newest = ['w0', 'w1', 'w2', 'w3', 'w4'];
  const oldest = ['w15', 'w16', 'w17', 'w18', 'w19'];
  expect(count(asked, newest)).toBeGreaterThan(5 * count(asked, oldest));
  expect(count(offered, newest)).toBeGreaterThan(5 * count(offered, oldest));
  expect(count(asked, oldest)).toBeGreaterThan(0);
  expect(RECENCY.floor).toBeGreaterThan(0);
  expect(byRecency(deck.slice(0, 3), deck, () => 0.5).map((word) => word.id)).toEqual(['w0', 'w1', 'w2']);
});

test('the tuning: clamped to its ranges and steps; the throw is scaled and capped by it; the word follows it at once', async () => {
  const { tuneOf, tuneLine } = await import('../wordPop.js');
  expect(tuneOf(null)).toEqual(Object.fromEntries(Object.entries(TUNE).map(([key, spec]) => [key, spec.value])));
  expect(tuneOf({ throwScale: 9, friction: -1, wordSpeed: 'fast', bounce: 0.871 })).toMatchObject({ throwScale: 1.5, friction: 0, wordSpeed: TUNE.wordSpeed.value, bounce: 0.88 });
  expect(tuneLine({ throwScale: 0.3 })).toMatch(/^throwScale=0\.3 maxThrow=1400 friction=0\.55 /);
  const game = newPop({ words: WORDS, width: 390, height: 420, random: seeded(), tune: { throwScale: 0.4, maxThrow: 3000 } });
  hold(game, 0);
  release(game, 0, 0, -1000);
  expect(game.options[0].vy).toBeCloseTo(-400, 5);
  stepPop(game, { dt: 1 / 60, tune: { wordSpeed: 120, wordMax: 300 } });
  expect(Math.abs(game.prompt.vx)).toBe(120);
  stepPop(game, { dt: 1 / 60, tune: { wordSpeed: 0 } });
  expect(game.prompt.vx).toBe(0);
});
