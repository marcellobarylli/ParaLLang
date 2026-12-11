import { expect, test } from 'vitest';
import { LEVELS, immersionOf, levelOf, loadDisplay, saveDisplay } from '../display.js';

const memory = () => { const values = new Map(); return { values, getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) }; };

// 2026-12-11 (the owner): two levels, half and all of it; an old game's 'some' reads as having spoken it.
test('two levels: half for one who has never spoken it, all of it otherwise', () => {
  expect(LEVELS.map((entry) => [entry.id, entry.share])).toEqual([['new', 0.5], ['basic', 1]]);
  expect(levelOf('some')).toBe('basic');
});

test('a level is stored with its share and is sent in place of the stage\'s', () => {
  const storage = memory();
  const fresh = LEVELS[0];
  const display = saveDisplay({ ...loadDisplay(storage), level: fresh.id, immersion: fresh.share, immersionAuto: false }, storage);
  expect(loadDisplay(storage).level).toBe('new');
  expect(immersionOf({ display })).toBe(0.5);
  expect(levelOf('expert')).toBeNull();
  expect(loadDisplay(memory()).level).toBeNull();
});

import { createGameStore } from '../stores/gameStore.js';
import { LEVEL_KEY, NEW_GAME_KEY, SLOT_KEY } from '../slots.js';
const LEARNER = 'parallang.learnerId';

test('a level belongs to its slot: a new slot is asked again and does not inherit the share', () => {
  const storage = memory();
  const first = createGameStore({ api: {}, storage, dungeon: { id: 'd', sites: [], start: null } });
  first.getState().setLevel('new');
  expect(storage.values.get(LEVEL_KEY)).toBe('new');
  expect(first.getState().display.level).toBe('new');
  storage.setItem(SLOT_KEY, '2');
  const second = createGameStore({ api: {}, storage, dungeon: { id: 'd', sites: [], start: null } });
  expect(second.getState().display.level).toBeNull();
  expect(immersionOf(second.getState())).toBeNull();
});

// Round 218: the review of round 216. The slider and "Follow my level" move the slot's own share, which a reload
// keeps; another slot's game is not moved; a game reloaded on its title before setting out is still asked.
const store = (storage) => createGameStore({ api: {}, storage, dungeon: { id: 'd', sites: [], start: null } });

test('Settings moves the slot\'s share after the level, and a reload keeps it', () => {
  const storage = memory();
  store(storage).getState().setLevel('basic');
  const again = store(storage);
  expect(again.getState().display).toMatchObject({ level: 'basic', immersion: 1, immersionAuto: false });
  again.getState().setImmersion(0.6);
  expect(store(storage).getState().display).toMatchObject({ level: 'basic', immersion: 0.6, immersionAuto: false });
  store(storage).getState().setImmersionAuto(true);
  expect(store(storage).getState().display).toMatchObject({ level: 'basic', immersionAuto: true });
  // Another setting leaves the share where it is.
  store(storage).getState().setMusic(false);
  expect(store(storage).getState().display).toMatchObject({ level: 'basic', immersionAuto: true, music: false });
});

test('a level said in one slot does not move another slot\'s game', () => {
  const storage = memory();
  // Slot 2 holds a game begun before levels, following its level.
  storage.setItem(SLOT_KEY, '2');
  storage.setItem(`${LEARNER}.2`, 'learner-two');
  expect(store(storage).getState().display).toMatchObject({ level: null, immersionAuto: true });
  storage.setItem(SLOT_KEY, '1');
  const first = store(storage);
  first.getState().setLevel('new');
  first.getState().setImmersion(0.4);
  expect(first.getState().display).toMatchObject({ level: 'new', immersion: 0.4 });
  storage.setItem(SLOT_KEY, '2');
  expect(store(storage).getState().display).toMatchObject({ level: null, immersionAuto: true });
});

test('a new game reloaded on its title before setting out is still new', () => {
  const storage = memory();
  expect(store(storage).getState().freshGame).toBe(true);
  storage.setItem(LEARNER, 'made-on-the-title'); // initialize() made the learner as soon as the title was up
  expect(store(storage).getState().freshGame).toBe(true);
  storage.values.delete(NEW_GAME_KEY); // the journey set out
  expect(store(storage).getState().freshGame).toBe(false);
});

// The title asks a new game's language before its level. Choosing the game's own language marks it chosen in the
// slot, so a reload goes on to the level; "Change" asks again. A game under way is never asked.
test('a new game\'s language is asked first, and once chosen a reload goes on to the level', async () => {
  const { LANGUAGE_KEY, LANGUAGE_SAID_KEY } = await import('../slots.js');
  const storage = memory();
  storage.removeItem = (k) => storage.values.delete(k);
  storage.setItem(LANGUAGE_KEY, 'it');
  const first = store(storage);
  expect(first.getState()).toMatchObject({ freshGame: true, languageSaid: false });
  expect(await first.getState().chooseLanguage('it')).toBe(false); // the game's own: no reload
  expect(first.getState().languageSaid).toBe(true);
  expect(storage.values.get(LANGUAGE_SAID_KEY)).toBe('1');
  expect(store(storage).getState().languageSaid).toBe(true);
  first.getState().changeLanguage();
  expect(first.getState().languageSaid).toBe(false);
  expect(store(storage).getState().languageSaid).toBe(false);
  // A game under way.
  const begun = memory();
  begun.setItem(LEARNER, 'learner-one');
  expect(store(begun).getState()).toMatchObject({ freshGame: false, languageSaid: true });
});

test('a slot that said "a couple of things" plays as one that has spoken it', () => {
  const storage = memory();
  storage.setItem(LEVEL_KEY, 'some');
  expect(store(storage).getState().display).toMatchObject({ level: 'basic', immersion: 1 });
});
