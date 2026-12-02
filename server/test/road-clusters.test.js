// Round 259: the road's look changes by neighbourhood: about fifty sites to a neighbourhood, ten surfaces, and two
// neighbourhoods side by side never alike.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrain } from '../src/road/terrain.js';
import { GRAPH, createGraph, roadClusterAt } from '../src/road/graph.js';

test('a neighbourhood holds about fifty cells, and its neighbours look different', () => {
  const cell = GRAPH.cell;
  const sizes = new Map();
  const of = new Map();
  const span = 120;
  for (let i = -span / 2; i < span / 2; i += 1) for (let j = -span / 2; j < span / 2; j += 1) {
    const { key, style } = roadClusterAt(4242, cell, (i + 0.5) * cell, (j + 0.5) * cell);
    assert.ok(Number.isInteger(style) && style >= 0 && style < 10);
    sizes.set(key, (sizes.get(key) ?? 0) + 1);
    of.set(`${i},${j}`, { key, style });
  }
  const whole = [...sizes.values()];
  const mean = whole.reduce((a, b) => a + b, 0) / whole.length;
  assert.ok(Math.abs(mean - 50) < 6, `mean ${mean}`);
  for (const [at, here] of of) {
    const [i, j] = at.split(',').map(Number);
    for (const other of [of.get(`${i + 1},${j}`), of.get(`${i},${j + 1}`)]) {
      if (other && other.key !== here.key) assert.notEqual(other.style, here.style, `two neighbourhoods alike at ${at}`);
    }
  }
  assert.equal(new Set([...of.values()].map((v) => v.style)).size, 10, 'all ten surfaces are used');
});

test('a site\'s neighbourhood is the same on every graph of the seed', () => {
  const graph = createGraph(createTerrain(4242));
  const again = createGraph(createTerrain(4242));
  const ids = graph.nodesNear(0, 0, 6).map((node) => node.id);
  assert.ok(ids.length > 20);
  for (const id of ids) assert.deepEqual(graph.clusterOf(id), again.clusterOf(id));
  assert.equal(graph.clusterOf('99999999,0'), null);
});
