// Round 247: sunk country is not walked into. A site whose ground the pulls have drawn under the sea (or into the
// abyss) on the land the learner has been shown is not a site of the frontier: the frontier reaches through such
// sites to the dry ones beyond, and a walk to a sunk site is refused. A walk's route goes round sunk sites where it can.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTerrain, hash } from '../src/road/terrain.js';
import { createGraph } from '../src/road/graph.js';
import { PULL, withPulls } from '../src/road/pulls.js';
import { ROAD, frontierOf, sunkOn } from '../src/road/service.js';
import { moveTo, road, roadRuntime, talkHere } from './road-helpers.js';

const SEED = 4242;
const graph = createGraph(createTerrain(SEED));
// A walk of fifteen sites from the start, each next to one already walked.
const cleared = [graph.start];
for (let n = 0, at = graph.start; n < 14; n += 1) {
  const next = graph.neighbours(at).filter((id) => !cleared.includes(id));
  const pool = next.length ? next : cleared.flatMap((id) => graph.neighbours(id)).filter((id) => !cleared.includes(id));
  at = pool[Math.floor(hash(n, cleared.length, SEED + 5) * pool.length)];
  cleared.push(at);
}
const pulls = (count) => Array.from({ length: count }, (unused, n) => ({ step: n + 1, depth: PULL.depth, sites: n === 0 ? cleared : [] }));
const roadWith = (count, seen = count) => ({ seed: SEED, at: cleared.at(-1), cleared, current: null, pulled: pulls(count), pullsSeen: seen });

test('with no pull watched nothing is sunk, and the frontier is the sites next to the learner\'s country', () => {
  assert.equal(sunkOn(roadWith(0)), null);
  assert.equal(sunkOn(roadWith(2, 0)), null, 'a pull not yet watched has not sunk the land the learner is shown');
  const frontier = frontierOf(graph, roadWith(0));
  assert.ok(frontier.length > 5);
  for (const { id, from } of frontier) assert.ok(cleared.includes(from) && graph.neighbours(from).includes(id));
});

for (const count of [1, 2, 3]) {
  test(`after ${count} pull${count > 1 ? 's' : ''}: no sunk site is in the frontier, which reaches through them to dry ground`, () => {
    const stored = roadWith(count);
    const sunk = sunkOn(stored);
    const land = withPulls(graph.terrain, graph, pulls(count));
    const before = frontierOf(graph, stored);
    const after = frontierOf(graph, stored, { sunk });
    const wasSunk = before.filter(({ id }) => sunk(id));
    assert.ok(wasSunk.length >= 2, `${wasSunk.length} of the sites next to the walked country are sunk`);
    assert.ok(after.length >= 3, 'there is a way on');
    for (const { id, from } of after) {
      const node = land.graph.node(id);
      assert.ok(!node.drowned && !node.abyss, `${id} stands on dry ground`);
      assert.ok(node.ground > land.terrain.waterY);
      assert.ok(graph.neighbours(from).includes(id), 'and is joined to the site it is reached from');
      assert.ok(cleared.includes(from) || sunk(from), 'which is the learner\'s own or a sunk site passed through');
    }
    // Every dry site that was in the frontier still is; the sunk ones are gone; and some are new, beyond them.
    const ids = new Set(after.map(({ id }) => id));
    for (const { id } of before) assert.equal(ids.has(id), !sunk(id), id);
    assert.ok(after.some(({ id }) => !before.some((entry) => entry.id === id)), 'a site beyond a sunk one is offered');
  });
}

test('should everything within reach be sunk, the sunk sites are the way on after all', () => {
  const stored = roadWith(1);
  const all = frontierOf(graph, stored, { sunk: () => true });
  assert.deepEqual(all.map(({ id }) => id), frontierOf(graph, stored).map(({ id }) => id));
  assert.ok(ROAD.through >= 4);
});

test('a walk\'s route goes round sunk sites where there is a way round, and still leaves sunk country', () => {
  const land = withPulls(graph.terrain, graph, pulls(2));
  const sunk = (id) => { const node = land.graph.node(id); return Boolean(node.drowned || node.abyss); };
  const frontier = frontierOf(graph, roadWith(2), { sunk: sunkOn(roadWith(2)) }).map(({ id }) => id);
  const weigh = (id) => (sunk(id) ? 6 : 1);
  let [straight, round] = [0, 0];
  for (let n = 0; n < frontier.length; n += 1) {
    const [a, b] = [frontier[n], frontier[(n + Math.floor(frontier.length / 2)) % frontier.length]];
    straight += graph.route(a, b).slice(1, -1).filter(sunk).length;
    const walk = graph.route(a, b, { weigh });
    assert.ok(walk && walk[0] === a && walk.at(-1) === b);
    round += walk.slice(1, -1).filter(sunk).length;
  }
  assert.ok(straight > 0, 'the shortest walks between sites on either side of the sunk country cross it');
  assert.equal(round, 0, 'weighed, none does');
  // From inside the sunk country a walk still leaves it.
  const out = graph.route(cleared[0], frontier[0], { weigh });
  assert.ok(out && out.at(-1) === frontier[0]);
});

test('on the road: once a pull is watched the sites ahead are all on dry ground, and a walk to a sunk site is refused', async (t) => {
  const { runtime, learnerId } = await roadRuntime(t, { seed: SEED });
  // A walk of a few conversations, then the save is given two pulls of those sites, both watched.
  for (let n = 0; n < 5; n += 1) { await talkHere(runtime, learnerId); await moveTo(runtime, learnerId, (await road(runtime, learnerId)).data.road.rails); }
  await talkHere(runtime, learnerId);
  const envelope = await runtime.service.loadEnvelope(learnerId);
  const walked = envelope.road.cleared;
  const before = (await road(runtime, learnerId)).data.road.frontier.map((site) => site.id);
  envelope.road = { ...envelope.road, pulled: [{ step: 1, depth: PULL.depth, sites: walked }, { step: 2, depth: PULL.depth, sites: [] }], pullsSeen: 2 };
  await runtime.service.storage.save(envelope);
  const sunk = sunkOn(envelope.road);
  const view = (await road(runtime, learnerId)).data.road;
  assert.ok(view.frontier.length > 0);
  for (const site of view.frontier) assert.equal(sunk(site.id), false, `${site.id} (${site.name}) is not sunk`);
  const gone = before.filter((id) => sunk(id));
  assert.ok(gone.length > 0, 'some of the sites that were ahead are sunk now');
  const refused = await moveTo(runtime, learnerId, gone[0]);
  assert.equal(refused.status, 409);
  assert.equal(refused.data.error.code, 'NOT_ADJACENT');
  const walkedOn = await moveTo(runtime, learnerId, view.rails ?? view.frontier[0].id);
  assert.equal(walkedOn.status, 200);
});
