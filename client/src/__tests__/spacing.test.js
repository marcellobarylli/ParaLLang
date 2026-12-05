// @vitest-environment node
// Round 255: the graph's spacing as the web client reads it (land.js, pullEvent.js's web, the road's walks) and the
// Hollow's spread this browser keeps (devSettings.js).
import { describe, expect, test } from 'vitest';
import { landKey, landOf } from '../land.js';
import { createWebWave } from '../pullEvent.js';
import { HOLLOW_SPREAD, HOLLOW_SPREADS, SPACINGS, hollowSpread, setHollowSpread, setTreesUnderSites, treesUnderSites } from '../devSettings.js';
import { hollowSites } from '@parallang/aesthetic/hollow';
import { ROAD_CAMERA, createRoadDirector } from '../scene/roadDirector.js';

const SEED = 4242;

function memory() {
  const values = new Map();
  return { getItem: (key) => (values.has(key) ? values.get(key) : null), setItem: (key, value) => values.set(key, String(value)), removeItem: (key) => values.delete(key), values };
}

describe('the land at a spacing', () => {
  test('a land at 1x has the key and the graph it always had; a wider one is another land on the same landscape', () => {
    expect(landKey(SEED, [])).toBe(`${SEED}#`);
    expect(landKey(SEED, [], 1)).toBe(`${SEED}#`);
    expect(landKey(SEED, [], 2)).toBe(`${SEED}@2#`);
    const [one, two, wide] = SPACINGS.map((spacing) => landOf(SEED, [], spacing));
    expect([one.graph.cell, two.graph.cell, wide.graph.cell]).toEqual([88, 176, 220]);
    expect(two.plain.terrain).toBe(one.plain.terrain);
    expect(landOf(SEED, [], 2)).toBe(two);
  });

  test('the web of a pull on a wider graph is drawn cell by cell of that graph, the crossings of a settlement too', () => {
    const { graph } = landOf(SEED, [], 2);
    const bounds = { i0: -6, i1: 6, j0: -6, j1: 6 };
    const wave = createWebWave(graph, { x: 0, z: 0 }, { inside: () => true, bounds, limit: 10_000 });
    const items = wave.advance(Infinity);
    const crossings = items.filter((item) => item.site?.id.startsWith('t:'));
    expect(crossings.length).toBeGreaterThan(3);
    for (const item of crossings) expect(item.tried).toHaveLength(1);
    // Every site in those cells is made once, and every way between two of them is drawn once.
    const sites = [];
    for (let i = -6; i <= 6; i += 1) for (let j = -6; j <= 6; j += 1) sites.push(...graph.sitesInCell(i, j));
    expect(items.filter((item) => item.site).map((item) => item.site.id).sort()).toEqual(sites.map((node) => node.id).sort());
    const drawn = items.flatMap((item) => item.ways.map((way) => [way.from, way.to].sort().join('|')));
    expect(new Set(drawn).size).toBe(drawn.length);
  });
});

test('a walk on a wider graph glides as fast and may take as much longer as the graph is wider', () => {
  const points = Array.from({ length: 200 }, (unused, n) => [n * 4, 0]); // 796 m
  const durations = SPACINGS.map((spacing) => {
    const director = createRoadDirector({ heightAt: () => 0, waterY: -Infinity, spacing });
    director.stand({ x: -10, z: 0, y: 0 });
    director.travel(points, { x: 796, z: 0, y: 0 });
    let time = 0;
    while (director.mode === 'travel' && time < 60) { director.update(1 / 30); time += 1 / 30; }
    return time;
  });
  expect(durations[0]).toBeCloseTo(ROAD_CAMERA.travel.max, 0);
  expect(durations[1]).toBeCloseTo(ROAD_CAMERA.travel.max * 2, 0);
  expect(durations[2]).toBeGreaterThan(durations[1]);
});

test('the Hollow\'s spread is kept in this browser: 1, 2 or 2.5, the owner\'s 2.5 when none is kept or it cannot be read', () => {
  const storage = memory();
  expect(HOLLOW_SPREADS).toEqual([1, 2, 2.5]);
  expect(HOLLOW_SPREAD).toBe(2.5);
  expect(hollowSpread(storage)).toBe(2.5);
  expect(setHollowSpread(1, storage)).toBe(1);
  expect(storage.values.get('parallang.hollowSpreadPick')).toBe('1'); // the key roadView.js reads
  expect(hollowSpread(storage)).toBe(1);
  // 2026-12-05 (the owner): a spread kept under round 255's key was picked before 2.5 was the default: not read.
  const old = memory();
  old.setItem('parallang.hollowSpread', '1');
  expect(hollowSpread(old)).toBe(2.5);
  expect(setHollowSpread(7, storage)).toBe(2.5);
  expect(hollowSpread(storage)).toBe(2.5);
  expect(hollowSpread({ getItem() { throw new Error('private'); } })).toBe(2.5);
});

// The owner (2026-12-05): "Trees under the sites" (the graph at the spread, the Hollow at 1x).
test('with the trees under the sites, each of the Hollow\'s trees stands exactly below a site of the wider graph', () => {
  const storage = memory();
  expect(treesUnderSites(storage)).toBe(true); // on by default (the owner, later on 2026-12-05)
  expect(setTreesUnderSites(false, storage)).toBe(false);
  expect(storage.values.get('parallang.hollowUnder')).toBe('0'); // the key roadView.js reads
  expect(treesUnderSites(storage)).toBe(false);
  expect(setTreesUnderSites(true, storage)).toBe(true);
  expect(storage.values.get('parallang.hollowUnder')).toBe('1');
  expect(treesUnderSites({ getItem() { throw new Error('private'); } })).toBe(true);

  const { graph } = landOf(SEED, [], 2.5);
  const origin = graph.node(graph.start);
  const trees = hollowSites(graph, graph.start, [1, 0], { spread: 1 });
  expect(trees.length).toBeGreaterThan(20);
  for (const tree of trees) {
    expect(tree.x).toBe(tree.node.x - origin.x);
    expect(tree.z).toBe(tree.node.z - origin.z);
    expect(graph.node(tree.id)).toEqual(tree.node);
  }
  // Nearest trees are about one wider cell apart (220 m), not 2.5 times 88 m of the players' graph spread again.
  expect(trees[0].distance).toBeGreaterThan(88);
});
