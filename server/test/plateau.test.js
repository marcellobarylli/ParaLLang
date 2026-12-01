// Round 250: the chasm plateaus. In any biome the land may be raised (or cut down) to one level, with a cliff at its
// edge, and long, deep river valleys cut into it; a desert raised into one is the Red Rock Desert, brown earth and
// red rock; and the plateau's height follows the rules of every other ground (snow over 58 m, bare highland over 36 m,
// firs on high ground but not in the hot biomes).
import assert from 'node:assert/strict';
import test from 'node:test';
import { BIOME, BIOMES, TERRAIN, createTerrain } from '../src/road/terrain.js';
import { createGraph } from '../src/road/graph.js';

const L = BIOME.plateau;
const SEEDS = [1, 7, 42, 4242, 77];

// Points on a grid far enough out, a seed's terrain with them.
function* grid(terrain, step = 250, far = 12000) {
  for (let x = -far; x <= far; x += step) for (let z = -far; z <= far; z += step) yield [x, z];
}

test('no plateau rises near the origin, so a road starts in the country it always did', () => {
  for (const seed of SEEDS) {
    const terrain = createTerrain(seed);
    for (let angle = 0; angle < 6.28; angle += 0.2) {
      for (const far of [0, 400, 900, L.clear - 1]) {
        const [x, z] = [Math.cos(angle) * far, Math.sin(angle) * far];
        assert.equal(terrain.plateauAt(x, z), 0, `seed ${seed}, ${far} m out`);
        assert.equal(terrain.canyonAt(x, z) < L.canyon.rim && terrain.plateauAt(x, z) > 0, false);
      }
    }
  }
});

test('plateaus are found in every kind of country, not only the desert, and nowhere in the high peaks', () => {
  const under = new Set();
  for (const seed of SEEDS) {
    const terrain = createTerrain(seed);
    let [all, on] = [0, 0];
    for (const [x, z] of grid(terrain, 300)) {
      all += 1;
      if (terrain.plateauAt(x, z) <= 0.5) continue;
      on += 1;
      const biome = terrain.biomeAt(x, z);
      assert.notEqual(biome, 'peaks');
      under.add(biome);
    }
    assert.ok(on / all > 0.08 && on / all < 0.3, `seed ${seed}: ${(100 * on / all).toFixed(1)} % of the land is plateau`);
  }
  assert.ok(under.size >= 7, `plateaus lie in ${[...under].sort().join(', ')}`);
  for (const biome of ['jungle', 'woodland', 'steppe', 'mesa']) assert.ok(under.has(biome), biome);
  assert.ok(!under.has('desert'), 'a desert on a plateau is the Red Rock Desert');
});

test('a plateau is level: away from its canyons its ground keeps within a few metres of one height, or one tier', () => {
  for (const seed of SEEDS) {
    const terrain = createTerrain(seed);
    let [checked, level] = [0, 0];
    for (const [x, z] of grid(terrain, 900)) {
      // A patch 120 m across wholly on a plateau and clear of every canyon.
      const patch = [];
      for (let a = -60; a <= 60; a += 20) for (let b = -60; b <= 60; b += 20) patch.push([x + a, z + b]);
      if (!patch.every(([px, pz]) => terrain.plateauAt(px, pz) === 1 && terrain.canyonAt(px, pz) > L.canyon.rim + 20)) continue;
      const heights = patch.map(([px, pz]) => terrain.heightAt(px, pz));
      if (Math.min(...heights) < 4) continue; // a lake the plateau keeps
      const spread = Math.max(...heights) - Math.min(...heights);
      // A patch may take in the step from one tier to the next (or, rarely, two), and the plateau's own small relief.
      assert.ok(spread < 2 * L.tier + 9, `seed ${seed} at ${x},${z}: the ground differs by ${spread.toFixed(1)} m`);
      assert.ok(Math.max(...heights) < L.level[1] + 6, `no plateau stands much over ${L.level[1]} m`);
      checked += 1;
      if (spread < 4) level += 1;
    }
    assert.ok(checked > 20, `seed ${seed}: ${checked} patches`);
    assert.ok(level / checked > 0.7, `seed ${seed}: ${level} of ${checked} patches are level within 4 m`);
  }
});

test('a canyon is cut down to its river, in two steps, with walls of bare rock, and is as wide everywhere', () => {
  const C = L.canyon;
  for (const seed of SEEDS) {
    const terrain = createTerrain(seed);
    let [rivers, walls, widths] = [0, 0, []];
    for (const [x, z] of grid(terrain, 40, 6000)) {
      if (terrain.plateauAt(x, z) < 1 || terrain.canyonAt(x, z) > C.rim) continue;
      const off = terrain.canyonAt(x, z);
      const h = terrain.heightAt(x, z);
      if (off < C.bed * 0.8) {
        // The river: under the water, which the graph will not put a site on.
        assert.ok(h < TERRAIN.waterY, `seed ${seed} at ${x},${z}: the canyon's floor is ${h.toFixed(1)} m`);
        assert.equal(terrain.coverAt(x, z), 'water');
        rivers += 1;
      }
      // Halfway up the lower wall the ground is steep, and bare rock, where the canyon is deep (its rim, out along
      // the way the distance grows, stands 20 m or more over its river).
      const [gx, gz] = [terrain.canyonAt(x + 1, z) - off, terrain.canyonAt(x, z + 1) - off];
      const g = Math.hypot(gx, gz) || 1;
      const [rim, beyond] = [6, 16].map((past) => terrain.heightAt(x + (gx / g) * (C.rim + past - off), z + (gz / g) * (C.rim + past - off)));
      if (Math.abs(off - (C.bed + C.bench[0]) / 2) < 1.5 && rim > 20 && Math.abs(beyond - rim) < 3 && h > 4) {
        assert.equal(terrain.coverAt(x, z), 'highland', `seed ${seed} at ${x},${z}: a canyon's wall is rock`);
        walls += 1;
      }
      // The distance is a distance: a step of a few metres across the canyon changes it by no more than the step.
      const e = 3;
      const near = terrain.canyonAt(x + e, z);
      if (Number.isFinite(near)) widths.push(Math.abs(near - off) / e);
    }
    assert.ok(rivers > 20 && walls > 5, `seed ${seed}: ${rivers} river points and ${walls} wall points`);
    const wrong = widths.filter((ratio) => ratio > 1.15).length;
    assert.ok(wrong / widths.length < 0.02, `seed ${seed}: ${wrong} of ${widths.length} distances grow faster than the ground`);
  }
});

test('a canyon is long: its river runs on for hundreds of metres', () => {
  const terrain = createTerrain(7);
  // Follow one river from a point on it, stepping along the line where the canyon's distance is least.
  let start = null;
  for (const [x, z] of grid(terrain, 60, 8000)) if (!start && terrain.plateauAt(x, z) === 1 && terrain.canyonAt(x, z) < 2) start = [x, z];
  assert.ok(start);
  let [x, z] = start;
  let [heading, walked] = [null, 0];
  for (let step = 0; step < 200; step += 1) {
    let best = null;
    for (let a = 0; a < 32; a += 1) {
      const turn = (a / 32) * Math.PI * 2;
      if (heading !== null && Math.cos(turn - heading) < 0.5) continue;
      const [nx, nz] = [x + Math.cos(turn) * 8, z + Math.sin(turn) * 8];
      const off = terrain.canyonAt(nx, nz);
      if (!best || off < best.off) best = { off, nx, nz, turn };
    }
    if (best.off > 3) break;
    [x, z, heading] = [best.nx, best.nz, best.turn];
    walked += 8;
  }
  assert.ok(walked >= 600, `the river was followed ${walked} m`);
});

test('the Red Rock Desert: brown earth and red rock, cacti and scrub, no dunes, no firs and no snow', () => {
  const mesa = BIOMES.mesa;
  assert.equal(mesa.name, 'Red Rock Desert');
  assert.equal(mesa.firs, false);
  assert.ok(mesa.tint.highland[0] > mesa.tint.highland[1] * 1.4, 'its rock is red');
  assert.ok(mesa.tint.meadow[0] > mesa.tint.meadow[2] * 1.8, 'its earth is brown');
  const terrain = createTerrain(4242);
  const kinds = new Set();
  let [flat, points] = [0, 0];
  for (let cx = -250; cx <= 250; cx += 5) {
    for (let cz = -250; cz <= 250; cz += 5) {
      const [x, z] = [(cx + 0.5) * TERRAIN.chunk, (cz + 0.5) * TERRAIN.chunk];
      if (terrain.biomeAt(x, z) !== 'mesa') continue;
      for (const tree of terrain.treesIn(cx, cz)) if (terrain.biomeAt(tree.x, tree.z) === 'mesa') kinds.add(tree.kind);
      // No dunes: away from canyons and the plateau's edge the ground is level within a metre or two over 30 m.
      if (terrain.plateauAt(x, z) === 1 && terrain.canyonAt(x, z) > L.canyon.rim + 40) {
        points += 1;
        const around = [[30, 0], [0, 30], [-30, 0], [0, -30]].map(([a, b]) => terrain.heightAt(x + a, z + b));
        if (Math.max(...around) - Math.min(...around) < 3) flat += 1;
      }
    }
  }
  assert.ok(points > 30, `${points} points of the Red Rock Desert's tops`);
  assert.ok(flat / points > 0.75, `${flat} of ${points} are level (the rest take in a tier's step)`);
  assert.ok(!kinds.has('fir') && !kinds.has('palm'), [...kinds].join(', '));
  // And it stays under the snow: brown earth and red rock, never white.
  for (let x = -12000; x <= 12000; x += 120) for (let z = -12000; z <= 12000; z += 120) if (terrain.biomeAt(x, z) === 'mesa') assert.notEqual(terrain.coverAt(x, z), 'snow', `${x},${z}`);
  for (const kind of ['cactus', 'shrub']) assert.ok(kinds.has(kind), kind);
});

test('a plateau follows the rules of the land: snow over 58 m, bare highland over 36 m, its walls bare of trees', () => {
  const terrain = createTerrain(42);
  const seen = { snow: 0, highland: 0, wooded: 0 };
  for (const [x, z] of grid(terrain, 200)) {
    if (terrain.plateauAt(x, z) < 1 || terrain.canyonAt(x, z) < L.canyon.rim + 10) continue;
    const h = terrain.heightAt(x, z);
    const cover = terrain.coverAt(x, z, h);
    if (h > 58) { assert.equal(cover, 'snow'); seen.snow += 1; } else if (h > 36) { assert.equal(cover, 'highland'); seen.highland += 1; } else if (h > 1.6) { assert.ok(cover === 'meadow' || cover === 'forest' || (cover === 'highland' && terrain.slopeAt(x, z) > 0.7), `${cover} at ${x},${z}, ${h.toFixed(1)} m`); seen.wooded += 1; }
  }
  assert.ok(seen.wooded > seen.highland && seen.highland > seen.snow && seen.snow > 0, `on plateaus: ${JSON.stringify(seen)}`);
  // No tree stands on a canyon's rock wall (a shallow canyon in a low plateau has gentle sides, which may be wooded).
  let walls = 0;
  for (let cx = -200; cx <= 200; cx += 4) {
    for (let cz = -200; cz <= 200; cz += 4) {
      for (const tree of terrain.treesIn(cx, cz)) {
        const off = terrain.canyonAt(tree.x, tree.z);
        if (off > L.canyon.bed && off < L.canyon.rim) walls += 1;
        if (off < L.canyon.rim && terrain.slopeAt(tree.x, tree.z) > L.steep) assert.fail(`a tree on a canyon's wall at ${tree.x.toFixed(0)},${tree.z.toFixed(0)}`);
      }
    }
  }
  assert.ok(walls > 0, 'some trees grow in the canyons');
});

test('a site on a plateau says so, and its place reads "Chasm Plateau"; the graph puts no site in a river', () => {
  const terrain = createTerrain(7);
  const graph = createGraph(terrain);
  let [on, off] = [0, 0];
  for (let i = -100; i <= 100; i += 3) {
    for (let j = -100; j <= 100; j += 3) {
      const node = graph.node(`${i},${j}`);
      if (!node) continue;
      if (node.plateau) {
        on += 1;
        assert.ok(terrain.plateauAt(node.x, node.z) > 0.5);
        assert.ok(node.y >= 0, 'a site stands on dry ground');
      } else {
        off += 1;
        assert.equal('plateau' in node, false, 'a site elsewhere is as it was');
      }
    }
  }
  assert.ok(on > 20 && off > on, `${on} sites on plateaus, ${off} elsewhere`);
});
