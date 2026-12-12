// The waiting games' cards (intros.js): shown once per save slot. Their text was a guidebook entry until the guidebook
// was removed (the owner, 2026-12-06).
import { expect, test } from 'vitest';
import { INTROS, INTROS_KEY, introAhead, introTold, introsToldIn, rulesCard } from '../intros.js';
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

// 2026-12-10 (the owner): the class games' cards, and the rules once under the objectives, shown once each.
test('the Knight\'s and the Ninja\'s games have cards of their own', () => {
  expect(introAhead({ introsTold: [] }, 'slash_wait').title).toBe('Word Slash');
  expect(introAhead({ introsTold: [] }, 'throw_wait').title).toBe('Word Pop 3D');
  expect(introAhead({ introsTold: ['throw_wait'] }, 'throw_wait')).toBe(null);
});

test('the rules card: answering at the first conversation, the duel at the first duel, in the class\'s words', () => {
  expect(rulesCard({})).toBe(null);
  const both = rulesCard({ answer: true, duel: true, languageName: 'Italian', name: 'Portia' });
  expect(both.title).toBe('How a conversation works');
  expect(both.events).toEqual(['answer_rules', 'duel_rules']);
  expect(both.sections.map((section) => section.heading)).toEqual(['Answering', 'The duel']);
  expect(both.sections[1].lines[0]).toMatch(/^Block: /);
  const ninja = rulesCard({ duel: true, ninja: true, languageName: 'Italian', name: 'Portia' });
  expect(ninja.title).toBe('How the duel works');
  expect(ninja.events).toEqual(['duel_rules']);
  expect(ninja.sections[0].lines.join(' ')).toMatch(/Dodge: .*Throw: ask Portia a question to throw a shuriken/);
  expect(ninja.sections[0].lines.join(' ')).not.toMatch(/Once all of it is done/); // 2026-12-11 (the owner)
  expect(rulesCard({ answer: true }).title).toBe('How to answer');
});

test('the rules told are remembered with the cards', () => {
  const storage = memoryStorage();
  const store = createGameStore({ api: {}, storage, dungeon: DUNGEON, atlas: ATLAS });
  expect(introTold(store.getState(), 'answer_rules')).toBe(false);
  store.getState().tellIntro('answer_rules');
  store.getState().tellIntro('duel_rules');
  expect(createGameStore({ api: {}, storage, dungeon: DUNGEON, atlas: ATLAS }).getState().introsTold).toEqual(['answer_rules', 'duel_rules']);
});

// 2026-12-11 (the owner): the Monk: its breathing's card, and its meeting's rules under their own event.
test('the Monk\'s breathing has a short card, and its rules are the meeting\'s', () => {
  expect(introAhead({ introsTold: [] }, 'monk_wait').segments[0].text).toMatch(/perfect breath fills half a heart/);
  const card = rulesCard({ duel: true, monk: true, languageName: 'Italian', name: 'Portia' });
  expect(card.title).toBe('How the meeting works');
  expect(card.events).toEqual(['harmony_rules']);
  expect(card.sections[0].heading).toBe('The meeting');
  // 2026-12-12 (the owner): three lines; nothing of "your hearts" and "their hearts", which fill together.
  expect(card.sections[0].lines).toEqual([
    'Fill your hearts by completing the objective.',
    'Critical: what you say in Italian primes a critical (✦ Critical primed). A question to Portia in Italian then fills an extra heart.',
    'A perfect breath while you wait fills half a heart.',
  ]);
  expect(introsToldIn({ getItem: () => '["harmony_rules"]' })).toEqual(['harmony_rules']);
});
