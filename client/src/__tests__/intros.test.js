// The waiting games' cards (intros.js): shown once per save slot. Their text was a guidebook entry until the guidebook
// was removed (the owner, 2026-12-06).
import { expect, test } from 'vitest';
import { INTROS, INTROS_KEY, introAhead, introsToldIn } from '../intros.js';
import { createGameStore } from '../stores/gameStore.js';
import { DUNGEON } from '../dungeon.js';
import { ATLAS } from '../atlas.js';

function memoryStorage(entries = {}) {
  const values = new Map(Object.entries(entries));
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key), values };
}

test('each card is offered until it is told, and the slot remembers it', () => {
  const storage = memoryStorage();
  const store = createGameStore({ api: {}, storage, dungeon: DUNGEON, atlas: ATLAS });
  expect(introAhead(store.getState(), 'breath_wait').title).toBe('A breath while you wait');
  expect(introAhead(store.getState(), 'pop_wait').title).toBe('Word Hockey');
  store.getState().tellIntro('pop_wait');
  expect(introAhead(store.getState(), 'pop_wait')).toBe(null);
  expect(introAhead(store.getState(), 'breath_wait')).toBe(INTROS.breath_wait);
  expect(JSON.parse(storage.values.get(INTROS_KEY))).toEqual(['pop_wait']);
  // A reload keeps it; another slot has its own.
  expect(createGameStore({ api: {}, storage, dungeon: DUNGEON, atlas: ATLAS }).getState().introsTold).toEqual(['pop_wait']);
  storage.setItem('parallang.slot', '2');
  expect(createGameStore({ api: {}, storage, dungeon: DUNGEON, atlas: ATLAS }).getState().introsTold).toEqual([]);
});

test('an unreadable or unknown record is read as nothing told', () => {
  expect(introsToldIn(memoryStorage({ [INTROS_KEY]: 'not json' }))).toEqual([]);
  expect(introsToldIn(memoryStorage({ [INTROS_KEY]: '["pop_wait","the_road"]' }))).toEqual(['pop_wait']);
  expect(introAhead({ introsTold: [] }, 'road_enter')).toBe(null);
});
