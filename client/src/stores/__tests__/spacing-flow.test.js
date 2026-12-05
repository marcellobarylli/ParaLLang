// @vitest-environment node
// Round 255: the developer's setting of the graph's spacing in the store, against the real server logic
// (src/__tests__/roadServer.js): the save is moved over, the player is at the card of the nearest site, and a walk
// on the wider graph prepares the next conversation while it is played.
import { afterAll, expect, test, vi } from 'vitest';
import { createGameStore } from '../gameStore.js';
import { DUNGEON } from '../../dungeon.js';
import { ATLAS } from '../../atlas.js';
import { landOf } from '../../land.js';
import { cleanUp, createRoadServer } from '../../__tests__/roadServer.js';

vi.setConfig({ testTimeout: 30_000 });
afterAll(cleanUp);

function memoryStorage() {
  const values = new Map([['parallang.display', '{"strict":true,"breathing":false}']]);
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), values };
}

test('the spacing moves the save over, and a walk on the wider graph has its conversation written while it is played', async () => {
  const server = createRoadServer();
  const store = createGameStore({ api: server.api, storage: memoryStorage(), dungeon: DUNGEON, atlas: ATLAS });
  const s = () => store.getState();
  await s().initialize();
  s().enter();
  await s().enterRoad();
  s().onRoadArrived();
  await s().roadTalk();
  expect(s().roadPhase).toBe('encounter');
  await s().sendMessage(server.fullAnswer(s().learnerId));
  await vi.waitFor(() => expect(s().road.current).toBe(null));
  expect(s().road.spacing).toBe(2.5); // a new road (the owner, 2026-12-05)
  expect(await s().devSpacing(1)).toBe(true);
  expect(s().road.spacing).toBe(1);
  const shown = s().roadShown;

  expect(await s().devSpacing(2.5)).toBe(true);
  expect([s().road.spacing, s().roadPhase, s().roadArrival, s().devJumping, s().roadShown]).toEqual([2.5, 'hub', 'stand', false, shown + 1]);
  const { graph } = landOf(s().road.seed, s().road.pulled ?? [], s().road.spacing);
  expect(graph.cell).toBe(220);
  expect(graph.node(s().road.at)).toBeTruthy();
  for (const site of s().road.frontier) expect(graph.edge(site.from, site.id)).toBeTruthy();

  // A walk: the conversation there is started at once, before the camera has arrived.
  const talk = vi.spyOn(server.service, 'startEncounter');
  await s().roadContinue();
  expect(s().roadPhase).toBe('travel');
  await vi.waitFor(() => expect(s().encounter?.state).toBe('ongoing'));
  expect(s().roadArrived).toBe(false);
  expect(talk).toHaveBeenCalled();
  expect(await s().devSpacing(1)).toBe(true);
  expect(s().road.spacing).toBe(1);
});

// The owner (2026-12-05): 2.5x with the trees under the sites is the default. A save still at 1x is moved over once
// on entering the road; with the setting off ('0') it is left where it is.
test('a road at 1x is moved to 2.5x on entering the road, unless "Trees under the sites" is off', async () => {
  const kept = new Map();
  vi.stubGlobal('localStorage', { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) });
  try {
    const server = createRoadServer();
    const store = createGameStore({ api: server.api, storage: memoryStorage(), dungeon: DUNGEON, atlas: ATLAS });
    const s = () => store.getState();
    await s().initialize();
    s().enter();
    await s().enterRoad();
    expect(s().road.spacing).toBe(2.5);
    expect(await s().devSpacing(1)).toBe(true);
    s().leaveRoad();
    await s().enterRoad();
    expect(s().road.spacing).toBe(2.5);
    kept.set('parallang.hollowUnder', '0');
    expect(await s().devSpacing(1)).toBe(true);
    s().leaveRoad();
    await s().enterRoad();
    expect(s().road.spacing).toBe(1);
  } finally { vi.unstubAllGlobals(); }
});
