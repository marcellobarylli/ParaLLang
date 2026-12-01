// Round 239: the fairy rings that come up after the pulls (docs/lore-book.md, "What grows in the void").
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrain, TALLEST_TREE } from '../src/road/terrain.js';
import { createGraph } from '../src/road/graph.js';
import { PULL, spreadDepths, withPulls } from '../src/road/pulls.js';
import { MUSHROOM, mushroomsOf, ringAround } from '../src/road/mushrooms.js';

const terrain = createTerrain(12345);
const graph = createGraph(terrain);
const walk = [graph.start];
for (let n = 0; n < 14; n += 1) {
  const next = graph.neighbours(walk.at(-1)).find((id) => !walk.includes(id));
  if (!next) break;
  walk.push(next);
}
const pulled = [{ step: 5, depth: PULL.depth, sites: walk.slice(0, 7) }, { step: 10, depth: PULL.depth, sites: walk.slice(7) }];

test('a mushroom is five times the tallest tree', () => {
  assert.equal(MUSHROOM.height, 5 * TALLEST_TREE);
  for (const item of mushroomsOf(graph, pulled)) assert.equal(item.height, 5 * TALLEST_TREE);
});

test('the ring is the first sites out from the pulled land whose ground did not move', () => {
  // Round 256: the sites a pull lowers are the stitched ones and those the void spread to.
  const sites = walk.slice(0, 7);
  const spread = [...spreadDepths(graph, [pulled[0]]).keys()].filter((id) => !sites.includes(id));
  assert.ok(spread.length > 3);
  const ring = ringAround(graph, sites, { spread });
  const land = withPulls(terrain, graph, [pulled[0]]);
  assert.ok(ring.length > 3, `a ring of ${ring.length}`);
  for (const id of ring) {
    const node = graph.node(id);
    assert.ok(!sites.includes(id) && !spread.includes(id));
    assert.equal(land.terrain.pullAt(node.x, node.z), 0, `${id} did not move`);
    // Each is next to a site that moved, or a pulled one: it is the first out.
    assert.ok(graph.neighbours(id).some((other) => { const near = graph.node(other); return sites.includes(other) || land.terrain.pullAt(near.x, near.z) < 0; }));
  }
});

test('every pull raises its own ring, the earlier rings stay, and the same save gives the same mushrooms', () => {
  const first = mushroomsOf(graph, pulled.slice(0, 1));
  const both = mushroomsOf(graph, pulled);
  assert.ok(first.length > 0 && first.every((item) => item.ring === 0));
  assert.deepEqual(both.filter((item) => item.ring === 0), first);
  assert.ok(both.some((item) => item.ring === 1));
  assert.deepEqual(mushroomsOf(graph, pulled), both);
  assert.deepEqual(mushroomsOf(graph, []), []);
});

test('a mushroom stands off its site, clear of where a character waits', () => {
  for (const item of mushroomsOf(graph, pulled)) {
    const node = graph.node(item.site);
    assert.ok(Math.hypot(item.x - node.x, item.z - node.z) > item.stem * 2);
  }
});
