// Device link codes (2026-12-02): a code made on one device brings its game to another.
import { expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SLOT_KEY } from '../slots.js';
import { createGameStore } from '../stores/gameStore.js';
import { DUNGEON } from '../dungeon.js';
import { ATLAS } from '../atlas.js';
import SaveSlots from '../components/SaveSlots.jsx';
import SettingsSheet from '../components/SettingsSheet.jsx';

function memoryStorage(entries = {}) {
  const values = new Map(Object.entries(entries));
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: (key) => values.delete(key), values };
}
const offline = async () => { throw new Error('offline'); };
const run = { learnerId: 'laptop-learner', language: 'fr', slot: { level: 'a2', share: '{"immersion":0.4,"immersionAuto":false}', placeId: 'kiln' }, copy: { save: { learnerId: 'laptop-learner' }, language: 'fr', exportedAt: '2026-12-02T10:00:00.000Z' } };

test('a code is asked for with the slot\'s level, share and place', async () => {
  const storage = memoryStorage({ 'parallang.learnerId.2': 'mine', 'parallang.level.2': 'b1', 'parallang.placeId.2': 'ta-prohm', [SLOT_KEY]: '2' });
  const createLink = vi.fn(async () => ({ code: 'K7M-Q2X', expiresAt: '2026-12-02T10:10:00.000Z' }));
  const store = createGameStore({ api: { createLearner: async () => ({ learnerId: 'mine' }), getDungeon: offline, createLink }, storage, dungeon: DUNGEON, atlas: ATLAS, reload: vi.fn() });
  store.setState({ learnerId: 'mine' });
  expect(await store.getState().linkDevice()).toEqual({ code: 'K7M-Q2X', expiresAt: '2026-12-02T10:10:00.000Z' });
  expect(createLink).toHaveBeenCalledWith('mine', { level: 'b1', placeId: 'ta-prohm' });
});

test('joining from the title of a new game puts the run in this slot, removes the unused learner and reloads', async () => {
  const storage = memoryStorage({ 'parallang.learnerId': 'fresh', 'parallang.newGame': '1', 'parallang.language': 'it' });
  const deleteLearner = vi.fn(async () => ({}));
  const redeemLink = vi.fn(async () => run);
  const reload = vi.fn();
  const store = createGameStore({ api: { createLearner: async () => ({ learnerId: 'fresh' }), getDungeon: offline, redeemLink, deleteLearner }, storage, dungeon: DUNGEON, atlas: ATLAS, reload });
  expect(await store.getState().joinRun('k7m q2x')).toEqual({ reloading: true, slot: 1 });
  expect(redeemLink).toHaveBeenCalledWith('k7m q2x');
  expect(deleteLearner).toHaveBeenCalledWith('fresh');
  const v = storage.values;
  expect(v.get('parallang.learnerId')).toBe('laptop-learner');
  expect(v.get('parallang.language')).toBe('fr');
  expect(v.get('parallang.level')).toBe('a2');
  expect(v.get('parallang.share')).toBe(run.slot.share);
  expect(v.get('parallang.placeId')).toBe('kiln');
  expect(JSON.parse(v.get('parallang.save')).save.learnerId).toBe('laptop-learner');
  expect(v.has('parallang.newGame')).toBe(false);
  expect(v.get(SLOT_KEY)).toBe('1');
  expect(reload).toHaveBeenCalledTimes(1);
});

test('a game under way is kept: the run goes into the first empty slot', async () => {
  const storage = memoryStorage({ 'parallang.learnerId': 'playing', 'parallang.learnerId.2': 'other' });
  const deleteLearner = vi.fn();
  const reload = vi.fn();
  const store = createGameStore({ api: { createLearner: async () => ({ learnerId: 'playing' }), getDungeon: offline, redeemLink: async () => run, deleteLearner }, storage, dungeon: DUNGEON, atlas: ATLAS, reload });
  expect(await store.getState().joinRun('K7MQ2X')).toEqual({ reloading: true, slot: 3 });
  expect(deleteLearner).not.toHaveBeenCalled();
  expect(storage.values.get('parallang.learnerId')).toBe('playing');
  expect(storage.values.get('parallang.learnerId.3')).toBe('laptop-learner');
  expect(storage.values.get('parallang.language.3')).toBe('fr');
  expect(storage.values.get(SLOT_KEY)).toBe('3');
  expect(reload).toHaveBeenCalledTimes(1);
});

test('with every slot full the code is not used; a run already here is switched to', async () => {
  const full = memoryStorage({ 'parallang.learnerId': 'a', 'parallang.learnerId.2': 'b', 'parallang.learnerId.3': 'c' });
  const redeemLink = vi.fn(async () => run);
  const store = createGameStore({ api: { createLearner: async () => ({ learnerId: 'a' }), getDungeon: offline, redeemLink }, storage: full, dungeon: DUNGEON, atlas: ATLAS, reload: vi.fn() });
  expect((await store.getState().joinRun('K7MQ2X')).error).toMatch(/all three save slots/i);
  expect(redeemLink).not.toHaveBeenCalled();

  const holding = memoryStorage({ 'parallang.learnerId': 'a', 'parallang.learnerId.2': 'laptop-learner' });
  const reload = vi.fn();
  const again = createGameStore({ api: { createLearner: async () => ({ learnerId: 'a' }), getDungeon: offline, redeemLink }, storage: holding, dungeon: DUNGEON, atlas: ATLAS, reload });
  expect(await again.getState().joinRun('K7MQ2X')).toEqual({ reloading: true });
  expect(holding.values.get(SLOT_KEY)).toBe('2');
  expect(holding.values.has('parallang.learnerId.3')).toBe(false);
  expect(reload).toHaveBeenCalledTimes(1);
});

test('a code the server refuses leaves this browser as it was and says why', async () => {
  const storage = memoryStorage({ 'parallang.learnerId': 'fresh', 'parallang.newGame': '1' });
  const deleteLearner = vi.fn();
  const reload = vi.fn();
  const store = createGameStore({ api: { createLearner: async () => ({ learnerId: 'fresh' }), getDungeon: offline, deleteLearner, redeemLink: async () => { throw new Error('That code is not in use.'); } }, storage, dungeon: DUNGEON, atlas: ATLAS, reload });
  expect(await store.getState().joinRun('AAA-AAA')).toEqual({ error: 'That code is not in use.' });
  expect(storage.values.get('parallang.learnerId')).toBe('fresh');
  expect(deleteLearner).not.toHaveBeenCalled();
  expect(reload).not.toHaveBeenCalled();
});

test('Save slots takes a code and shows the server\'s answer when it is refused', async () => {
  const onJoin = vi.fn(async () => ({ error: 'That code is not in use.' }));
  render(<SaveSlots slots={[{ slot: 1, current: true, used: true }]} onSwitch={vi.fn()} onDelete={vi.fn()} onClose={vi.fn()} onJoin={onJoin} />);
  const join = screen.getByRole('button', { name: 'Join' });
  expect(join.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Join a game from another device'), { target: { value: 'k7m-q2x' } });
  fireEvent.click(join);
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('That code is not in use.'));
  expect(onJoin).toHaveBeenCalledWith('k7m-q2x');
});

test('Settings shows the code made for another device', async () => {
  const onLinkDevice = vi.fn(async () => ({ code: 'K7M-Q2X', expiresAt: '2026-12-02T10:10:00.000Z' }));
  render(<SettingsSheet settings={{ serverUrl: '', token: '' }} onSave={vi.fn()} onClose={vi.fn()} onExportCopy={vi.fn()} onImportCopy={vi.fn()} onLinkDevice={onLinkDevice}
    site={{ build: 'x', latestBuild: async () => 'x', reload() {}, viewport: () => ({ installed: false, window: [390, 844], layoutHeight: 844, unitHeight: 844, screen: [390, 844], gap: 0 }) }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Link another device' }));
  await waitFor(() => expect(screen.getByText('K7M-Q2X')).toBeTruthy());
  expect(screen.getByRole('button', { name: 'Make a new code' })).toBeTruthy();
});
