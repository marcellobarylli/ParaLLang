// Round 213 (issue #23): the pull on the screen, against the real server logic and with no canvas (jsdom has none,
// so the event shows nothing to watch and offers the way on at once; what is drawn is checked in a browser,
// scripts/pull-check.mjs). Settings' "Developer" jumps to the gate that ends A1; its conversation is finished; Continue
// leads to the event over everything, and its own Continue back to the road on the pulled land.
import { afterAll, afterEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DungeonScreen from '../DungeonScreen.jsx';
import SettingsSheet, { jumpTargets } from '../SettingsSheet.jsx';
import { createGameStore } from '../../stores/gameStore.js';
import { DUNGEON, DUNGEONS, GATE_DUNGEONS } from '../../dungeon.js';
import { ATLAS } from '../../atlas.js';
import { cleanUp, createRoadServer } from '../../__tests__/roadServer.js';

vi.setConfig({ testTimeout: 40_000 });
afterEach(cleanup);
afterAll(cleanUp);

function memoryStorage(display = { strict: true, breathing: false }) {
  const values = new Map([['parallang.display', JSON.stringify(display)], ['parallang.welcomed', '1']]);
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), values };
}
const silent = { speaker: { supported: false, speaking: false, speak() {}, stop() {}, prime() {} }, listener: { supported: false, listening: false, start() { return false; }, stop() {} } };
const noMusic = { supported: false, start() {}, stop() {}, setLevel() {} };

async function mount({ storage = memoryStorage(), speech = silent } = {}) {
  const server = createRoadServer();
  const useStore = createGameStore({ api: server.api, storage, dungeon: DUNGEON, dungeons: DUNGEONS, gates: GATE_DUNGEONS, atlas: ATLAS });
  const user = userEvent.setup();
  render(<DungeonScreen useStore={useStore} speech={speech} ambience={noMusic} />);
  await user.click(await screen.findByLabelText(/comfortable with basic/, {}, { timeout: 20_000 }));
  await user.click(await screen.findByRole('button', { name: 'The Journey 2: Journathan Returns (again)' }, { timeout: 20_000 }));
  await screen.findByRole('button', { name: /^Talk to / }, { timeout: 20_000 });
  return { server, user, storage, s: () => useStore.getState() };
}

test('the places to jump to are every unit and, streamlined, the gate after every third; the gates that end a level say so', async () => {
  const { s } = await mount();
  const streamlined = jumpTargets(s().curriculum, true);
  expect(streamlined.filter((target) => target.value.startsWith('unit:'))).toHaveLength(36);
  expect(streamlined.filter((target) => target.value.startsWith('gate:'))).toHaveLength(12);
  expect(streamlined[0]).toEqual({ value: 'unit:greetings', label: 'A1 · 1. Hello and goodbye' });
  expect(streamlined.filter((target) => /the land is pulled/.test(target.label)).map((target) => target.label)).toEqual([
    'A1 · the gate after 6, its last conversation (then A1.2: the land is pulled)',
    'A1 · the gate after 12, its last conversation (then A2.1: the land is pulled)',
    'A2 · the gate after 18, its last conversation (then A2.2: the land is pulled)',
    'A2 · the gate after 24, its last conversation (then B1.1: the land is pulled)',
    'B1 · the gate after 30, its last conversation (then B1.2: the land is pulled)',
  ]);
  // The full pacing has a gate to every unit: only the two that end a level are offered.
  const full = jumpTargets(s().curriculum, false);
  expect(full.filter((target) => target.value.startsWith('gate:')).map((target) => target.label)).toEqual([
    'A1 · the gate after 6 (then A1.2: the land is pulled)',
    'A1 · the gate after 12 (then A2.1: the land is pulled)',
    'A2 · the gate after 18 (then A2.2: the land is pulled)',
    'A2 · the gate after 24 (then B1.1: the land is pulled)',
    'B1 · the gate after 30 (then B1.2: the land is pulled)',
  ]);
  expect(jumpTargets(null)).toEqual([]);
});

test('Settings has "Developer": the mode is off until ticked and kept; without a curriculum it says where the units come from', async () => {
  const user = userEvent.setup();
  const onDev = vi.fn();
  const onJump = vi.fn(async () => true);
  const base = { settings: { serverUrl: 'https://s.example', token: 't' }, onSave() {}, onClose() {}, site: { build: 'b', latestBuild: async () => 'b', reload() {}, viewport: () => ({ installed: false, window: [390, 844], layoutHeight: 844, unitHeight: 844, screen: [390, 844], gap: 0 }) } };
  const view = render(<SettingsSheet {...base} onDev={onDev} onJump={onJump} />);
  expect(screen.queryByLabelText('Jump to')).toBe(null);
  await user.click(screen.getByLabelText('Developer mode'));
  expect(onDev).toHaveBeenCalledWith(true);
  view.rerender(<SettingsSheet {...base} dev onDev={onDev} onJump={onJump} />);
  expect(screen.getByText(/Open the road once/)).toBeTruthy();
  expect(screen.queryByLabelText('Jump to')).toBe(null);
  // With a curriculum: the list, the jump and what it answers.
  const curriculum = { stages: [{ cefr: 'A1', units: [{ id: 'one', title: 'One' }, { id: 'two', title: 'Two' }, { id: 'three', title: 'Three' }] }, { cefr: 'A2', units: [{ id: 'four', title: 'Four' }] }] };
  view.rerender(<SettingsSheet {...base} dev onDev={onDev} onJump={onJump} curriculum={curriculum} />);
  await user.click(screen.getByRole('button', { name: 'Jump' }));
  expect(onJump).toHaveBeenLastCalledWith({ unitId: 'one', gate: false, first: false, unpull: false });
  expect(await screen.findByText(/conversation waits where you stand/)).toBeTruthy();
  await user.selectOptions(screen.getByLabelText('Jump to'), 'gate:three');
  await user.click(screen.getByLabelText('Undo the pulls first'));
  await user.click(screen.getByRole('button', { name: 'Jump' }));
  expect(onJump).toHaveBeenLastCalledWith({ unitId: 'three', gate: true, first: false, unpull: true });
  expect(await screen.findByText(/The gate is the next site/)).toBeTruthy();
  // Round 251: the gate that ends a level, from its first conversation (its whole route in Angkor Wat).
  await user.selectOptions(screen.getByLabelText('Jump to'), 'gatefirst:three');
  await user.click(screen.getByRole('button', { name: 'Jump' }));
  expect(onJump).toHaveBeenLastCalledWith({ unitId: 'three', gate: true, first: true, unpull: true });
  onJump.mockResolvedValueOnce(false);
  await user.click(screen.getByRole('button', { name: 'Jump' }));
  expect(await screen.findByText(/The jump failed/)).toBeTruthy();
});

test('from Settings to the gate that ends A1, through it, and Continue leads to the pull over everything, then back to the road', async () => {
  // Round 218: the narrator and the microphone, to see that the event silences them.
  const speech = { speaker: { ...silent.speaker, supported: true, say: vi.fn(), narrate: vi.fn(), stop: vi.fn() }, listener: { ...silent.listener, listening: true, stop: vi.fn() } };
  const { user, server, s, storage } = await mount({ speech });
  // Settings, Developer: on, and the jump.
  await user.click(screen.getByRole('button', { name: /^Menu/ }));
  await user.click(screen.getByRole('button', { name: /^Settings/ }));
  await user.click(screen.getByLabelText('Developer mode'));
  expect(JSON.parse(storage.values.get('parallang.display')).dev).toBe(true);
  const gate = within(screen.getByLabelText('Jump to')).getByRole('option', { name: /the gate after 12, its last conversation/ });
  await user.selectOptions(screen.getByLabelText('Jump to'), gate);
  await user.click(screen.getByRole('button', { name: 'Jump' }));
  expect(await screen.findByText(/The gate is the next site/)).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Close' }));
  // The gate is an old place, a walk away; its last conversation.
  // Round 218: the gate that ends A1 stands in Angkor Wat. Round 259: it is entered from the map, not by Continue.
  expect(await screen.findByText(/The gate into/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Enter Angkor Wat' })).toBe(null);
  await user.click(screen.getByRole('button', { name: 'Choose next destination from map' }));
  await user.click(await screen.findByRole('button', { name: 'Enter Angkor Wat' }));
  await vi.waitFor(() => expect(s().roadPhase).toBe('encounter'), { timeout: 20_000 });
  await s().sendMessage(server.fullAnswer(s().learnerId));
  await vi.waitFor(() => expect(s().road.event?.number).toBe(1), { timeout: 20_000 });
  expect(screen.queryByRole('dialog', { name: 'The land is pulled' })).toBe(null);
  // The way on is one button, and it does not walk.
  const at = s().road.at;
  const stopsBefore = speech.speaker.stop.mock.calls.length;
  await user.click(await screen.findByRole('button', { name: 'Continue' }));
  const event = await screen.findByRole('dialog', { name: 'The land is pulled' });
  // Round 218: what was being read when it opened is stopped, and the microphone closed.
  expect(speech.speaker.stop.mock.calls.length).toBeGreaterThan(stopsBefore);
  expect(speech.listener.stop).toHaveBeenCalled();
  const spoken = speech.speaker.say.mock.calls.length + speech.speaker.narrate.mock.calls.length;
  expect(s().road.at).toBe(at);
  expect(event.querySelectorAll('canvas')).toHaveLength(2);
  // With nothing to draw on, the way on is offered at once; it tells the road, and the event is gone.
  expect(speech.speaker.say.mock.calls.length + speech.speaker.narrate.mock.calls.length).toBe(spoken); // nothing is read over it
  await user.click(await within(event).findByRole('button', { name: 'Continue' }));
  await vi.waitFor(() => expect(screen.queryByRole('dialog', { name: 'The land is pulled' })).toBe(null), { timeout: 10_000 });
  // (Round 243: what is read after it is the first line of the follower who comes up, once it is up.)
  expect([s().road.event, s().road.pulled.length, s().road.current.kind]).toEqual([null, 1, 'void']);
  // Round 243: a follower of the void has come up where the player stands (with no 3D view its coming is over at
  // once), and its conversation is on the screen: nothing of the site's card was shown for it.
  await vi.waitFor(() => expect(s().roadPhase).toBe('encounter'), { timeout: 20_000 });
  expect(s().encounter.character.name).toBe('Hub');
  expect(screen.queryByRole('button', { name: /^Talk to / })).toBe(null);
  expect(await screen.findByRole('region', { name: 'Someone from below' })).toBeTruthy();
  await s().sendMessage(server.fullAnswer(s().learnerId));
  await vi.waitFor(() => expect(s().road.current).toBe(null), { timeout: 20_000 });
  expect(screen.queryByText(/said cleanly/)).toBe(null); // nothing is counted up after it
  // The road again: the way on walks now.
  expect(await screen.findByRole('button', { name: /^(Continue|Enter )/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Map' })).toBeTruthy();
});
