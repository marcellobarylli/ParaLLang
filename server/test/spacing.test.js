// Round 255: the graph's spacing, a developer's setting (src/road/graph.js `spacing`): the graph's cell is 1, 2 or
// 2.5 times 88 m; a settlement keeps its 88 m streets at every spacing; a save is moved over to a new spacing.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTerrain } from '../src/road/terrain.js';
import { GRAPH, createGraph, crossingId, spacingOf } from '../src/road/graph.js';
import { TOWNS } from '../src/road/towns.js';
import { createPull, PULL, withPulls } from '../src/road/pulls.js';
import { ringAround } from '../src/road/mushrooms.js';
import { api } from './helpers.js';
import { moveTo, road, roadRuntime, talkHere } from './road-helpers.js';
import { freshRoad } from '../src/road/service.js';

const SEEDS = [1, 42, 4242];
const WIDER = [2, 2.5];
const setSpacing = (runtime, learnerId, spacing) => api(runtime, '/api/road/spacing', { learnerId, method: 'POST', body: { spacing } });

// The settlements within `cells` of the landscape's 88 m cells round the origin, each once.
function settlements(terrain, cells = 24) {
  const found = new Map();
  for (let i = -cells; i < cells; i += 1) for (let j = -cells; j < cells; j += 1) { const town = terrain.towns.ofCell(i, j); if (town) found.set(town.id, town); }
  return [...found.values()];
}

test('a spacing is 1, 2 or 2.5, anything else is 1, and at 1x the graph is the one it always was', () => {
  assert.deepEqual(GRAPH.spacings, [1, 2, 2.5]);
  assert.deepEqual([spacingOf(2), spacingOf('2.5'), spacingOf(3), spacingOf(undefined), spacingOf(null)], [2, 2.5, 1, 1, 1]);
  const terrain = createTerrain(4242);
  const [plain, one] = [createGraph(terrain), createGraph(terrain, { spacing: 1 })];
  assert.deepEqual([plain.cell, plain.spacing], [88, 1]);
  for (const node of plain.nodesNear(0, 0, 6)) {
    assert.deepEqual(one.node(node.id), node);
    assert.deepEqual(one.neighbours(node.id), plain.neighbours(node.id));
    assert.ok(!node.id.startsWith('t:'), 'no crossing has an id of its own at 1x');
  }
  assert.equal(plain.node(crossingId(0, 0)), null);
});

test('a wider graph: its cell, a site of the open country in each cell, ways both ways, and every site reached from the start', () => {
  for (const spacing of WIDER) {
    for (const seed of SEEDS) {
      const graph = createGraph(createTerrain(seed), { spacing });
      assert.equal(graph.cell, 88 * spacing);
      const sites = graph.nodesNear(0, 0, 4);
      const seen = new Set([graph.start]);
      const queue = [graph.start];
      while (queue.length && seen.size < 3000) for (const next of graph.neighbours(queue.shift())) if (!seen.has(next)) { seen.add(next); queue.push(next); }
      for (const node of sites) {
        assert.ok(node.y >= GRAPH.dry, `${spacing}x ${seed}: ${node.id} stands above the water`);
        if (!node.town) assert.ok(node.x >= node.i * graph.cell && node.x < (node.i + 1) * graph.cell && node.z >= node.j * graph.cell && node.z < (node.j + 1) * graph.cell, 'a site of the open country stands in its cell');
        const next = graph.neighbours(node.id);
        assert.ok(next.length > 0, `${spacing}x ${seed}: ${node.id} has a way`);
        for (const other of next) {
          assert.ok(graph.neighbours(other).includes(node.id), `${spacing}x ${seed}: ${node.id} - ${other} both ways`);
          assert.equal(graph.edge(node.id, other).through ?? null, null, 'no way runs through a settlement');
        }
        assert.ok(seen.has(node.id), `${spacing}x ${seed}: ${node.id} is reached from the start`);
      }
      // Its sites are further apart: the nearest other site of the open country is about a cell away.
      const country = sites.filter((node) => !node.town);
      const nearest = country.map((node) => Math.min(...country.filter((other) => other !== node).map((other) => Math.hypot(other.x - node.x, other.z - node.z))));
      const mean = nearest.reduce((sum, value) => sum + value, 0) / nearest.length;
      assert.ok(mean > 0.55 * graph.cell && mean < 1.1 * graph.cell, `${spacing}x ${seed}: sites ${Math.round(mean)} m apart`);
    }
  }
});

test('a settlement keeps 88 m between its crossings at every spacing, and its crossings are sites of the graph', () => {
  let checked = 0;
  for (const seed of SEEDS) {
    const terrain = createTerrain(seed);
    for (const spacing of GRAPH.spacings) {
      const graph = createGraph(terrain, { spacing });
      for (const town of settlements(terrain, 16)) {
        const at = (a, b) => graph.node(spacing === 1 ? `${town.i0 + a},${town.j0 + b}` : crossingId(town.i0 + a, town.j0 + b));
        let hooked = 0;
        for (let a = 0; a < town.w; a += 1) {
          for (let b = 0; b < town.h; b += 1) {
            const crossing = at(a, b);
            assert.ok(crossing?.town && crossing.town.id === town.id, `${spacing}x ${seed}: crossing ${a},${b} of ${town.name} is a site`);
            assert.deepEqual([crossing.x, crossing.z], [(town.i0 + a + 0.5) * TOWNS.cell, (town.j0 + b + 0.5) * TOWNS.cell]);
            for (const [da, db] of [[1, 0], [0, 1]]) {
              if (a + da >= town.w || b + db >= town.h) continue;
              const other = at(a + da, b + db);
              const street = graph.edge(crossing.id, other.id);
              assert.equal(street?.kind, 'street', `${spacing}x ${seed}: a street joins two crossings side by side`);
              assert.equal(Math.round(street.length), TOWNS.cell);
            }
            hooked += graph.neighbours(crossing.id).filter((id) => !graph.node(id).town).length;
            checked += 1;
          }
        }
        assert.ok(hooked > 0, `${spacing}x ${seed}: ${town.name} has a way out`);
        // Wider, no site of the open country stands on its streets.
        if (spacing !== 1) {
          for (const node of graph.nodesNear((town.x0 + town.x1) / 2, (town.z0 + town.z1) / 2, 2)) {
            if (node.town) continue;
            const gap = Math.hypot(Math.max(town.x0 - node.x, 0, node.x - town.x1), Math.max(town.z0 - node.z, 0, node.z - town.z1));
            assert.ok(gap >= GRAPH.keepOff, `${spacing}x ${seed}: ${node.id} keeps off ${town.name}`);
          }
        }
      }
    }
  }
  assert.ok(checked > 300, `${checked} crossings checked`);
});

test('the pulls and the fairy rings reach as far in cells of the graph as at 1x', () => {
  const terrain = createTerrain(4242);
  for (const spacing of GRAPH.spacings) {
    const graph = createGraph(terrain, { spacing });
    const near = graph.nodesNear(0, 0, 2).filter((node) => !node.town).slice(0, 3);
    const { pull } = withPulls(terrain, graph, [{ step: 1, depth: PULL.depth, sites: near.map((node) => node.id) }]);
    assert.equal(pull.radius, PULL.radius * 88 * spacing);
    assert.equal(createPull([{ x: 0, z: 0, depth: 10 }], 1, { radius: pull.radius }).radius, pull.radius);
    const ring = ringAround(graph, near.map((node) => node.id));
    assert.ok(ring.length > 0, `${spacing}x: a ring comes up`);
    for (const id of ring) for (const site of near) assert.ok(Math.hypot(graph.node(id).x - site.x, graph.node(id).z - site.z) >= pull.radius);
  }
});

test('a save moved over to 2x and 2.5x and back keeps a valid road: where it stands, its sites and its pulls are sites of the new graph', async (t) => {
  const { runtime, learnerId } = await roadRuntime(t, { spacing: 1 });
  // A few conversations and walks on the rails, then a pull and a special character placed on the walk.
  for (let n = 0; n < 5; n += 1) {
    await talkHere(runtime, learnerId);
    const next = (await road(runtime, learnerId)).data.road.frontier.find((site) => site.recommended);
    assert.equal((await moveTo(runtime, learnerId, next.id)).status, 200);
  }
  const saved = await runtime.storage.load(learnerId);
  saved.road.pulled = [{ step: 3, depth: PULL.depth, sites: saved.road.cleared.slice(0, 3), from: 'A1.1', to: 'A1.2' }, { step: 5, depth: PULL.depth, sites: saved.road.cleared.slice(3), from: 'A1.2', to: 'A2.1' }];
  saved.road.pullsSeen = 2;
  saved.eggs = { walks: 5, celery: { part: 1, seed: saved.road.seed, node: saved.road.trail[1] } };
  await runtime.storage.save(saved);
  const before = (await road(runtime, learnerId)).data;
  const progress = structuredClone(saved.road.progress);

  let previous = { spacing: 1, at: saved.road.at };
  for (const spacing of [2, 2.5, 1, 2.5, 1]) {
    const moved = await setSpacing(runtime, learnerId, spacing);
    assert.equal(moved.status, 200, JSON.stringify(moved.data.error));
    const view = moved.data;
    assert.equal(view.road.spacing, spacing);
    const graph = createGraph(createTerrain(view.road.seed), { spacing });
    const stored = (await runtime.storage.load(learnerId)).road;
    assert.equal(stored.spacing, spacing === 1 ? undefined : spacing, 'a road at 1x keeps no spacing');
    const sites = [stored.at, ...stored.trail, ...stored.cleared, ...stored.walk, ...stored.log.map((entry) => entry.node), ...stored.pulled.flatMap((entry) => entry.sites), ...(stored.current ? [stored.current.node] : [])];
    for (const id of sites) assert.ok(graph.node(id), `${spacing}x: ${id} is a site of the new graph`);
    assert.equal(new Set(stored.cleared).size, stored.cleared.length, 'a cleared site is named once');
    const pulled = stored.pulled.flatMap((entry) => entry.sites);
    assert.equal(new Set(pulled).size, pulled.length, 'a site is in one pull only');
    assert.ok(pulled.length > 0 && stored.pulled.length === 2 && stored.pullsSeen === 2);
    assert.deepEqual(stored.progress, progress, 'the curriculum is untouched');
    assert.equal(stored.step, saved.road.step);
    assert.equal(stored.walk.at(-1), stored.at);
    // Where it stands is the new graph's site nearest to where it stood.
    const was = createGraph(createTerrain(before.road.seed), { spacing: previous.spacing }).node(previous.at);
    const here = graph.node(stored.at);
    assert.ok(graph.nodesNear(was.x, was.z, 2).every((node) => Math.hypot(node.x - was.x, node.z - was.z) >= Math.hypot(here.x - was.x, here.z - was.z) - 1e-9));
    // The road goes on: there are sites ahead, each joined to the learner's country, and a walk to one is taken.
    assert.ok(view.road.frontier.length > 0, `${spacing}x: there is a way on`);
    for (const site of view.road.frontier) assert.ok(graph.edge(site.from, site.id), `${spacing}x: ${site.from} - ${site.id} is a way`);
    const egg = (await runtime.storage.load(learnerId)).eggs.celery;
    if (egg?.node) assert.ok(graph.node(egg.node), `${spacing}x: the special character stands at a site`);
    previous = { spacing, at: stored.at };
  }
  // Back at 1x: a site within a cell or so of where it started (each move takes the nearest site).
  const [start, back] = [createGraph(createTerrain(before.road.seed)), (await runtime.storage.load(learnerId)).road];
  const [first, last] = [start.node(saved.road.at), start.node(back.at)];
  assert.ok(Math.hypot(first.x - last.x, first.z - last.z) < 2.5 * 88, 'it stands near where it started');
  // A walk and a conversation at a wider spacing.
  await setSpacing(runtime, learnerId, 2.5);
  const wide = (await road(runtime, learnerId)).data;
  const next = wide.road.frontier.find((site) => site.recommended) ?? wide.road.frontier[0];
  assert.equal((await moveTo(runtime, learnerId, next.id)).status, 200);
  const turn = await talkHere(runtime, learnerId);
  assert.equal(turn.encounter.state, 'resolved');
  assert.equal((await setSpacing(runtime, learnerId, 3)).status, 400);
});

// The owner (2026-12-05): a new road is laid out at 2.5x (the Hollow's spread, its trees under the sites); a save
// from before, which keeps no spacing, stays at 1x until it is moved over.
test('a new road is 2.5x by default, and a road from before keeps 1x', async (t) => {
  const { runtime, learnerId } = await roadRuntime(t, { streamlined: true });
  const view = (await road(runtime, learnerId)).data.road;
  assert.equal(view.spacing, 2.5);
  assert.equal(createGraph(createTerrain(view.seed), { spacing: 2.5 }).node(view.at) !== null, true);
  assert.equal((await runtime.storage.load(learnerId)).road.spacing, 2.5);
  const saved = await runtime.storage.load(learnerId);
  const old = freshRoad(saved.road.seed, runtime.service.curriculum(), true, 1);
  assert.equal(old.spacing, undefined);
  saved.road = old;
  await runtime.storage.save(saved);
  assert.equal((await road(runtime, learnerId)).data.road.spacing, 1);
});
