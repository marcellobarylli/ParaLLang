// @vitest-environment node
// Round 256 (Codex critique 2, finding 2): when the final conversation fails to start, the landing on the broken road
// never opens the surface conversation that led there ("Follow me", finished): the card says why and offers it again.
import { expect, test } from 'vitest';
import { createRoadSlice } from '../roadSlice.js';

function storeWith(api) {
  let state = {};
  const set = (patch) => { state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }; };
  const get = () => state;
  const guard = { epoch: () => 1, site: () => 1, bumpSite: () => 1 };
  const slice = createRoadSlice({ set, get, api, quiet: {}, withSpellbook: (x) => x, takeProgression: () => {}, guard, backup: () => {} });
  set(slice);
  return { get, set };
}

test('a failed start of the final conversation lands on the card, not on the surface conversation', async () => {
  const api = { startEncounter: () => Promise.reject(Object.assign(new Error('timed out'), { code: 'TIMEOUT' })) };
  const { get, set } = storeWith(api);
  const surface = { state: 'resolved', road: { node: '3,4', part: null, finale: true } };
  set({ mode: 'road', learnerId: 'l1', roadPhase: 'encounter', encounter: surface, road: { at: '3,4', current: { kind: 'void', part: 'road' } } });
  await get().roadFinaleStart();
  expect(get().encounter).toBe(null);
  expect(get().roadError).toBe('timed out');
  get().onRoadFinaleLanded();
  expect([get().roadPhase, get().roadFinale]).toEqual(['hub', null]);
});

test('the final conversation, once written, opens on landing', async () => {
  const final = { state: 'ongoing', road: { node: '3,4', part: 'road', finale: true } };
  const { get, set } = storeWith({ startEncounter: async () => ({ encounter: final }) });
  set({ mode: 'road', learnerId: 'l1', roadPhase: 'encounter', encounter: null, road: { at: '3,4', current: { kind: 'void', part: 'road' } } });
  await get().roadFinaleStart();
  expect(get().roadPhase).toBe('finale');
  get().onRoadFinaleLanded();
  expect([get().roadPhase, get().encounter]).toEqual(['encounter', final]);
});
