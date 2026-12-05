// Round 246: villages and towns on the endless landscape (src/road/towns.js): where they are founded, what they do to
// the ground and to the graph, what stands in them, and what a conversation at one of their crossings is told.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BIOMES, TERRAIN, createTerrain } from '../src/road/terrain.js';
import { GRAPH, createGraph } from '../src/road/graph.js';
import { TOWNS } from '../src/road/towns.js';
import { settingOf } from '../src/road/encounters.js';
import { placeName } from '../src/road/characters.js';
import { selectPassage } from '../src/narration.js';
import { fullAnswer, answer, moveTo, road, roadRuntime, startHere, talkHere } from './road-helpers.js';

const SEEDS = [1, 7, 42, 4242, 99, 31337];
const { cell, region, margin } = TOWNS;

// The settlements whose cells lie within `cells` cells of the origin, each once.
function settlements(terrain, cells = 60) {
  const found = new Map();
  for (let i = -cells; i < cells; i += 1) for (let j = -cells; j < cells; j += 1) { const town = terrain.towns.ofCell(i, j); if (town) found.set(town.id, town); }
  return [...found.values()];
}
const home = (town) => town.id === '0,0';
const cellsOf = (town) => Array.from({ length: town.w * town.h }, (unused, n) => [town.i0 + (n % town.w), town.j0 + Math.floor(n / town.w)]);
// A house's footprint: `w` along its street and `d` deep, centred on (x, z).
const inHouse = (house, x, z, slack = 0) => {
  const [hx, hz] = house.along === 'x' ? [house.w / 2, house.d / 2] : [house.d / 2, house.w / 2];
  return Math.abs(x - house.x) <= hx + slack && Math.abs(z - house.z) <= hz + slack;
};
// How far round its middle a feature stands, by kind (the level's builder draws them no larger).
const FEATURE_RADIUS = { shrine: 4.5, well: 2, temple: 15, lion: 1.5, fountain: 3, stall: 2.5, stele: 1.2, haystack: 2.4 };

test('the streets of a settlement are one graph cell apart, and a settlement keeps inside its region', () => {
  assert.equal(TOWNS.cell, GRAPH.cell);
  // The reach of a settlement (its levelled ground, its skirt, its fields) is less than the margin it keeps, so a
  // point's own region is the only one that can reach it, and two settlements never touch.
  assert.ok(TOWNS.pad + Math.max(TOWNS.skirt, TOWNS.fields.gap + TOWNS.fields.reach) < (margin + 0.5) * cell);
  let seen = 0;
  for (const seed of SEEDS) {
    for (const town of settlements(createTerrain(seed))) {
      seen += 1;
      const [ri, rj] = town.id.split(',').map(Number);
      const [lowI, lowJ] = [ri * region - region / 2, rj * region - region / 2];
      assert.ok(town.i0 >= lowI + margin && town.i0 + town.w <= lowI + region - margin, `${town.id} across`);
      assert.ok(town.j0 >= lowJ + margin && town.j0 + town.h <= lowJ + region - margin, `${town.id} down`);
      assert.ok(TOWNS.sizes[town.kind].some(([w, h]) => w === town.w && h === town.h));
    }
  }
  assert.ok(seen > 60, `${seen} settlements in the six landscapes`);
});

test('a settlement is a pure function of the seed: two readings of a landscape agree on it and on what stands in it', () => {
  const [a, b] = [createTerrain(4242), createTerrain(4242)];
  const [first, second] = [settlements(a), settlements(b)];
  assert.ok(first.length >= 8);
  assert.deepEqual(JSON.parse(JSON.stringify(first)), JSON.parse(JSON.stringify(second)));
  assert.ok(first.some((town) => town.kind === 'town') && first.some((town) => town.kind === 'village'));
  for (const town of first) {
    const twin = second.find((other) => other.id === town.id);
    const [mine, theirs] = [a.towns.layoutOf(town), b.towns.layoutOf(twin)];
    for (const key of ['streets', 'houses', 'features', 'fields']) assert.deepEqual(mine[key], theirs[key]);
    assert.equal(a.towns.layoutOf(town), mine, 'the layout is kept');
    // Its streets have names, no two the same, and a name of its own.
    assert.equal(new Set([...town.cols, ...town.rows]).size, town.w + town.h);
    assert.match(town.name, /^[A-Z][a-z]+( [A-Z][a-z]+)?$/);
    // A village has a shrine and a well; a town a temple, a fountain and market stalls.
    const kinds = new Set(mine.features.map((feature) => feature.kind));
    if (town.kind === 'village') assert.ok(kinds.has('shrine') && kinds.has('well'), town.id);
    else assert.ok(kinds.has('temple') && kinds.has('fountain') && kinds.has('stall'), town.id);
    assert.equal(mine.features.filter((feature) => feature.kind === (town.kind === 'village' ? 'shrine' : 'temple')).length, 1);
    assert.ok(mine.houses.length >= (town.kind === 'village' ? 8 : 60), `${town.id} has ${mine.houses.length} houses`);
  }
  // Another seed, other settlements.
  assert.notDeepEqual(settlements(createTerrain(4243)).map((town) => [town.id, town.i0, town.j0]), first.map((town) => [town.id, town.i0, town.j0]));
});

test('a settlement is founded only on dry, low, flat enough ground, never in the peaks, and levels its plot', () => {
  const kinds = { village: 0, town: 0 };
  for (const seed of SEEDS) {
    const terrain = createTerrain(seed);
    for (const town of settlements(terrain)) {
      kinds[town.kind] += 1;
      assert.notEqual(town.biome, 'peaks');
      assert.notEqual(BIOMES[town.biome].settled, false);
      // The land's own heights at its crossings, between them and half a cell round them.
      let [low, high] = [Infinity, -Infinity];
      for (let a = -1; a <= 2 * town.w - 1; a += 1) {
        for (let b = -1; b <= 2 * town.h - 1; b += 1) {
          const y = terrain.baseHeightAt(town.x0 + (a * cell) / 2, town.z0 + (b * cell) / 2);
          low = Math.min(low, y);
          high = Math.max(high, y);
        }
      }
      // The village by the start is founded on the flattest plot there is, whatever it is (towns.js `makeHome`).
      if (!home(town)) {
        assert.ok(high - low <= TOWNS.relief[town.kind], `${seed} ${town.id}: the land differed by ${(high - low).toFixed(1)} m`);
        assert.ok(low >= TOWNS.dry && high <= TOWNS.high, `${seed} ${town.id}: ${low.toFixed(1)} to ${high.toFixed(1)} m`);
      }
      assert.ok(town.level >= TOWNS.dry && town.level <= (home(town) ? 42 : TOWNS.high));
      // Levelled: along every street, and out to the outer houses, the ground is within a little of one level, and dry.
      let [least, most] = [Infinity, -Infinity];
      for (let x = town.x0 - TOWNS.pad; x <= town.x1 + TOWNS.pad; x += 11) {
        for (let z = town.z0 - TOWNS.pad; z <= town.z1 + TOWNS.pad; z += 11) {
          // The levelled ground's corners are round: `pad` metres from the outer streets, measured straight.
          if (Math.hypot(Math.max(town.x0 - x, 0, x - town.x1), Math.max(town.z0 - z, 0, z - town.z1)) > TOWNS.pad) continue;
          const y = terrain.heightAt(x, z);
          least = Math.min(least, y);
          most = Math.max(most, y);
          assert.ok(Math.abs(y - (town.level + (terrain.baseHeightAt(x, z) - town.level) * TOWNS.keep)) < 1e-9);
        }
      }
      assert.ok(least > TERRAIN.waterY + 1, `${seed} ${town.id}: its lowest ground is ${least.toFixed(2)} m`);
      if (!home(town)) assert.ok(most - least <= 5, `${seed} ${town.id}: its levelled ground differs by ${(most - least).toFixed(2)} m`);
      // Beyond the skirt the land is its own, and the skirt has no step in it.
      const out = TOWNS.pad + TOWNS.skirt + 1;
      assert.equal(terrain.heightAt(town.x1 + out, town.cz), terrain.baseHeightAt(town.x1 + out, town.cz));
      assert.equal(terrain.heightAt(town.cx, town.z0 - out), terrain.baseHeightAt(town.cx, town.z0 - out));
      // A metre on, the ground has moved by what the land's own does and at most a little more.
      let previous = [terrain.heightAt(town.x1, town.cz), terrain.baseHeightAt(town.x1, town.cz)];
      for (let d = 1; d <= out + 20; d += 1) {
        const now = [terrain.heightAt(town.x1 + d, town.cz), terrain.baseHeightAt(town.x1 + d, town.cz)];
        assert.ok(Math.abs(now[0] - previous[0]) < Math.abs(now[1] - previous[1]) + (home(town) ? 0.8 : 0.4), `${seed} ${town.id}: a step of ${(now[0] - previous[0]).toFixed(2)} m, ${d} m out`);
        previous = now;
      }
    }
  }
  assert.ok(kinds.village > 1.5 * kinds.town && kinds.town >= 6, `villages ${kinds.village}, towns ${kinds.town}`); // about two villages to a town
});

test('the cells of a settlement have their sites at their middles, joined as a grid of streets and no other way', () => {
  for (const seed of SEEDS) {
    const terrain = createTerrain(seed);
    const graph = createGraph(terrain);
    for (const town of settlements(terrain, 40)) {
      const places = new Set();
      for (const [i, j] of cellsOf(town)) {
        const node = graph.nodeAt(i, j);
        assert.deepEqual([node.x, node.z], [(i + 0.5) * cell, (j + 0.5) * cell]);
        assert.equal(node.y, terrain.heightAt(node.x, node.z));
        assert.deepEqual({ id: node.town.id, kind: node.town.kind, name: node.town.name, crossings: node.town.crossings }, { id: town.id, kind: town.kind, name: town.name, crossings: town.w * town.h });
        assert.equal(node.town.place, `${town.cols[i - town.i0]} at ${town.rows[j - town.j0]}`);
        assert.equal(placeName(seed, node), `${node.town.place}, ${town.name}`);
        places.add(node.town.place);
        const joined = graph.neighbours(node.id);
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const other = graph.nodeAt(i + di, j + dj);
          if (other?.town?.id !== town.id) continue;
          if (di && dj) { assert.ok(!joined.includes(other.id), `${node.id} and ${other.id} are joined across a block`); continue; }
          assert.ok(joined.includes(other.id), `${node.id} and ${other.id} are not joined`);
          const street = graph.edge(node.id, other.id);
          assert.equal(street.kind, 'street');
          assert.ok(Math.abs(street.length - cell) < 1e-9);
          // Straight: every point of it on the line between the two crossings.
          for (const [x, z] of street.points) assert.ok(di ? Math.abs(z - node.z) < 1e-9 : Math.abs(x - node.x) < 1e-9);
        }
      }
      assert.equal(places.size, town.w * town.h, 'every crossing has a place name of its own');
      // The crossing its shrine or temple is known by, and no other, carries that feature.
      const main = graph.nodeAt(town.i0 + town.main[0], town.j0 + town.main[1]);
      assert.equal(main.town.feature, town.kind === 'village' ? 'shrine' : 'temple');
    }
    // A site of the open country carries no town, and is named as it always was.
    const start = graph.node(graph.start);
    assert.equal(start.town, undefined);
    assert.match(placeName(seed, start), /^The /);
  }
});

test('every settlement is joined to the country round it', () => {
  let checked = 0;
  for (let seed = 1; seed <= 24; seed += 1) {
    const terrain = createTerrain(seed * 104729);
    const graph = createGraph(terrain);
    for (const town of settlements(terrain, 28)) {
      checked += 1;
      const crossings = cellsOf(town).map(([i, j]) => graph.nodeAt(i, j));
      const out = crossings.flatMap((node) => graph.neighbours(node.id).map((id) => graph.node(id)).filter((other) => other.town?.id !== town.id).map((other) => [node, other]));
      assert.ok(out.length >= 1, `seed ${seed} ${town.id} (${town.name}) has no way out`);
      // And the way out leads on: from the far corner of the settlement to a site two cells and more outside it.
      let target = null;
      for (let d = 2; d <= 6 && !target; d += 1) for (const [i, j] of [[town.i0 - d, town.j0], [town.i0 + town.w - 1 + d, town.j0], [town.i0, town.j0 - d], [town.i0, town.j0 + town.h - 1 + d]]) { target ??= graph.nodeAt(i, j); }
      if (!target) continue; // an island with nothing near it
      assert.ok(graph.route(crossings.at(-1).id, target.id), `seed ${seed} ${town.id}: no walk from ${crossings.at(-1).id} to ${target.id}`);
    }
  }
  assert.ok(checked > 60, `${checked} settlements checked`);
});

test('no way runs through a house or a feature, and nothing grows on a street, a house or a field', () => {
  let ways = 0;
  let grown = 0;
  for (const seed of SEEDS) {
    const terrain = createTerrain(seed);
    const graph = createGraph(terrain);
    for (const town of settlements(terrain, 36)) {
      const layout = terrain.towns.layoutOf(town);
      const blocked = (x, z) => layout.houses.find((house) => inHouse(house, x, z, 0.3)) ?? layout.features.find((feature) => Math.hypot(x - feature.x, z - feature.z) < FEATURE_RADIUS[feature.kind]) ?? null;
      const done = new Set();
      for (let i = town.i0 - 2; i < town.i0 + town.w + 2; i += 1) {
        for (let j = town.j0 - 2; j < town.j0 + town.h + 2; j += 1) {
          const node = graph.nodeAt(i, j);
          if (!node) continue;
          for (const other of graph.neighbours(node.id)) {
            const pair = node.id < other ? `${node.id}|${other}` : `${other}|${node.id}`;
            if (done.has(pair)) continue;
            done.add(pair);
            ways += 1;
            const points = graph.pathPoints(node.id, other);
            for (let n = 1; n < points.length; n += 1) {
              for (let t = 0; t <= 1; t += 0.1) {
                const [x, z] = [points[n - 1][0] + (points[n][0] - points[n - 1][0]) * t, points[n - 1][1] + (points[n][1] - points[n - 1][1]) * t];
                const hit = blocked(x, z);
                assert.equal(hit, null, `seed ${seed} ${town.id}: the way ${pair} runs through ${JSON.stringify(hit)} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
              }
            }
          }
        }
      }
      // Houses keep off the streets and off each other, and a feature off both.
      const half = TOWNS.street[town.kind] / 2;
      for (const house of layout.houses) {
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
          const [hx, hz] = house.along === 'x' ? [house.w / 2, house.d / 2] : [house.d / 2, house.w / 2];
          assert.notEqual(terrain.towns.groundAt(house.x + sx * hx, house.z + sz * hz)?.kind, 'street');
        }
        assert.ok(TOWNS.corner - house.w / 2 > half + 9, 'the corners of a crossing are open, for a camera turning round it');
      }
      for (let a = 0; a < layout.houses.length; a += 1) {
        for (let b = a + 1; b < layout.houses.length; b += 1) {
          const [p, q] = [layout.houses[a], layout.houses[b]];
          const [px, pz, qx, qz] = [p.along === 'x' ? p.w / 2 : p.d / 2, p.along === 'x' ? p.d / 2 : p.w / 2, q.along === 'x' ? q.w / 2 : q.d / 2, q.along === 'x' ? q.d / 2 : q.w / 2];
          assert.ok(Math.abs(p.x - q.x) >= px + qx - 1e-6 || Math.abs(p.z - q.z) >= pz + qz - 1e-6, `seed ${seed} ${town.id}: two houses overlap at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
        }
      }
      for (const feature of layout.features) {
        if (feature.kind === 'temple') continue; // in the middle of its block, far from every street
        assert.equal(layout.houses.find((house) => inHouse(house, feature.x, feature.z, FEATURE_RADIUS[feature.kind] * 0.7)) ?? null, null, `seed ${seed} ${town.id}: a ${feature.kind} in a house`);
        assert.notEqual(terrain.towns.groundAt(feature.x, feature.z)?.kind, 'street', `seed ${seed} ${town.id}: a ${feature.kind} on a street`);
        // A camera turns round a crossing nine metres out (client/src/scene/roadDirector.js): nothing stands in its way.
        for (const x of layout.xs) for (const z of layout.zs) assert.ok(Math.hypot(feature.x - x, feature.z - z) - FEATURE_RADIUS[feature.kind] > 6, `seed ${seed} ${town.id}: a ${feature.kind} ${Math.hypot(feature.x - x, feature.z - z).toFixed(1)} m from a crossing`);
      }
      // What grows in the chunks the settlement reaches.
      const { chunk } = TERRAIN;
      for (let cx = Math.floor((town.x0 - 100) / chunk); cx <= Math.floor((town.x1 + 100) / chunk); cx += 1) {
        for (let cz = Math.floor((town.z0 - 100) / chunk); cz <= Math.floor((town.z1 + 100) / chunk); cz += 1) {
          for (const plant of [...terrain.treesIn(cx, cz), ...terrain.undergrowthIn(cx, cz)]) {
            grown += 1;
            const ground = terrain.towns.groundAt(plant.x, plant.z);
            assert.ok(ground?.kind !== 'street' && ground?.kind !== 'field', `seed ${seed} ${town.id}: a ${plant.kind} on a ${ground?.kind}`);
            assert.equal(blocked(plant.x, plant.z), null, `seed ${seed} ${town.id}: a ${plant.kind} in something built`);
          }
        }
      }
    }
  }
  assert.ok(ways > 500 && grown > 2000, `${ways} ways and ${grown} plants looked at`);
});

test('most roads have a village near their start, never on it', () => {
  let found = 0;
  for (let n = 1; n <= 200; n += 1) {
    const terrain = createTerrain(n * 7919);
    let village = null;
    for (let i = -region / 2; i < region / 2 && !village; i += 1) for (let j = -region / 2; j < region / 2 && !village; j += 1) village = terrain.towns.ofCell(i, j);
    if (!village) continue;
    found += 1;
    assert.equal(village.kind, 'village');
    assert.equal(village.id, '0,0');
    for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) assert.equal(terrain.towns.ofCell(i, j), null, `seed ${n * 7919}: the village holds the cell ${i},${j}`);
    if (n % 10) continue; // the graph of every tenth
    const graph = createGraph(terrain);
    assert.equal(graph.node(graph.start).town, undefined);
    const walk = graph.route(graph.start, `${village.i0},${village.j0}`);
    assert.ok(walk && walk.length <= 12, `seed ${n * 7919}: the village is ${walk?.length} sites away`);
  }
  assert.ok(found >= 170, `${found} of 200 roads have a village by their start`);
});

test('no cell loses its site to a settlement: where the land has a dry point, there is a site', () => {
  for (const seed of SEEDS) {
    const terrain = createTerrain(seed);
    const graph = createGraph(terrain);
    for (const town of settlements(terrain, 30)) {
      for (let i = town.i0 - 3; i < town.i0 + town.w + 3; i += 1) {
        for (let j = town.j0 - 3; j < town.j0 + town.h + 3; j += 1) {
          if (graph.candidates(i, j).some(([x, z]) => terrain.baseHeightAt(x, z) >= GRAPH.dry)) assert.ok(graph.nodeAt(i, j), `seed ${seed}: the cell ${i},${j} by ${town.id} has lost its site`);
        }
      }
    }
  }
});

test('reading a graph through a town costs little', () => {
  const terrain = createTerrain(4242);
  const town = settlements(terrain).find((found) => found.kind === 'town');
  const fresh = createTerrain(4242);
  const started = process.hrtime.bigint();
  const graph = createGraph(fresh);
  let sites = 0;
  for (const [i, j] of cellsOf(town)) { const node = graph.nodeAt(i, j); for (const near of graph.neighbours(node.id)) { sites += 1; graph.edge(node.id, near); } }
  fresh.towns.layoutOf(fresh.towns.ofCell(town.i0, town.j0));
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  assert.ok(sites >= 2 * (town.w * (town.h - 1) + town.h * (town.w - 1)));
  assert.ok(ms < 400, `a town's crossings, ways and layout took ${ms.toFixed(1)} ms`);
});

test('what a conversation at a crossing is told of where it is', () => {
  const village = settingOf({ kind: 'village', name: 'Nether Wattle', place: 'Pudding Lane at Tallow Row', feature: 'shrine' }, 'jungle', 'Mungo');
  assert.match(village, /^This conversation takes place in the village of Nether Wattle, at the corner where Pudding Lane meets Tallow Row\./);
  assert.match(village, /a village in the jungle: thatched cottages .* shrine of the one faith\. The village shrine stands at this corner\./);
  assert.match(village, /Mungo lives or works here, .* at home in a village, not as someone met on an empty road\.$/);
  const town = settingOf({ kind: 'town', name: 'Gristlewick', place: 'Bell Street at Fish Gate', feature: 'market' }, 'desert', 'Dorcas');
  assert.match(town, /a town in the desert: stone and timber houses with tiled roofs on a grid of cobbled streets, a market, and a temple of the one faith with stone towers\. The market stalls are set up at this corner\./);
  assert.doesNotMatch(settingOf({ kind: 'town', name: 'Gristlewick', place: 'Bell Street at Fish Gate', feature: null }, 'steppe', 'Dorcas'), /at this corner\./);
  assert.equal(settingOf(null, 'jungle', 'Mungo'), null);
  // The follower of the boids is met in a street as a visitor: he knows where he stands and is not of the place.
  const visitor = settingOf({ kind: 'village', name: 'Nether Wattle', place: 'Pudding Lane at Tallow Row', feature: 'well' }, 'jungle', 'Barnaby', { visitor: true });
  assert.match(visitor, /village of Nether Wattle/);
  assert.match(visitor, /does not live here/);
  assert.doesNotMatch(visitor, /lives or works here/);
});

test('an arrival in a village or a town gets a passage of its own, before the country\'s, and no once-told passage of the open road', async (t) => {
  const { content } = await roadRuntime(t);
  const { passages } = content;
  const pick = (event, told = {}) => [0, 0.2, 0.4, 0.6, 0.8, 0.99].map((value) => selectPassage(passages, { event: 'road_arrive', ...event }, { pick: value, told }).id);
  assert.deepEqual([...new Set(pick({ way: 'street', cover: 'meadow', biome: 'jungle', town: 'village', step: 9, cefr: 'A1' }))], ['village_thatch', 'village_shrine', 'village_fields']);
  assert.deepEqual([...new Set(pick({ way: 'path', cover: 'forest', biome: 'woodland', town: 'town', step: 9, cefr: 'B1' }))], ['town_right_angles', 'town_temple_towers', 'town_customer']);
  // The same arrival in open country still gets the once-told passage of the forest's edge first.
  assert.deepEqual([...new Set(pick({ way: 'path', cover: 'forest', biome: 'woodland', step: 9, cefr: 'B1' }))], ['truth_forest_edge']);
  // Each of the six new biomes has a passage for an arrival by path (the place picks between it and the country's).
  const all = Object.fromEntries(passages.filter((passage) => passage.once).map((passage) => [passage.id, 1]));
  for (const [biome, id] of [['redwood', 'redwood_trunks'], ['emberwood', 'emberwood_leaves'], ['blossom', 'blossom_petals'], ['savanna', 'savanna_grass'], ['desert', 'desert_sand'], ['peaks', 'peaks_needle']]) {
    assert.ok(pick({ way: 'path', cover: 'meadow', biome, step: 9, cefr: 'A1' }, all).includes(id), biome);
  }
});

test('on the road: a walk into the village by the start, and the conversation there knows where it is', async (t) => {
  const seed = 42;
  const { runtime, provider, learnerId } = await roadRuntime(t, { seed, spacing: 1 });
  const terrain = createTerrain(seed);
  const graph = createGraph(terrain);
  const village = settlements(terrain, 4).find(home);
  assert.ok(village, 'seed 42 has a village by its start');
  // The nearest of its crossings by the ways, and the walk there: each site of it is next to the one before.
  const walk = cellsOf(village).map(([i, j]) => graph.route(graph.start, `${i},${j}`)).filter(Boolean).sort((a, b) => a.length - b.length)[0];
  assert.ok(walk.length >= 3, 'the village is not next to the start');
  let view = (await road(runtime, learnerId)).data.road;
  assert.equal(view.here.town, null);
  let moved = null;
  for (const id of walk.slice(1)) {
    await talkHere(runtime, learnerId);
    view = (await road(runtime, learnerId)).data.road;
    const ahead = view.frontier.find((site) => site.id === id);
    assert.ok(ahead, `${id} is a way on`);
    assert.equal(Boolean(ahead.town), Boolean(graph.node(id).town));
    moved = (await moveTo(runtime, learnerId, id)).data;
  }
  const crossing = graph.node(walk.at(-1));
  view = moved.road;
  assert.deepEqual(view.here.town, { kind: 'village', name: village.name });
  assert.equal(view.here.name, `${crossing.town.place}, ${village.name}`);
  assert.match(view.narration.id, /^village_/);
  // The conversation there: its scene is the crossing, in the village, and the narrator is told the setting.
  const started = await startHere(runtime, learnerId);
  assert.equal(started.status, 200);
  const definition = runtime.service.definition(runtime.service.encounters.get(learnerId));
  assert.deepEqual({ name: definition.scene.name, place: definition.scene.place }, { name: crossing.town.place, place: `the village of ${village.name}` });
  assert.equal(definition.road.place, `${crossing.town.place}, ${village.name}`);
  const first = definition.character.name.split(' ')[0];
  // 2026-12-05: and the thing the character stands beside there (road/props.js).
  assert.ok(definition.setting.startsWith(settingOf(crossing.town, crossing.biome, first)));
  assert.match(definition.setting, new RegExp(`${first} stands beside .*, at the corner, out of doors\\. ${first}.s hands are empty`));
  const turnOf = (call) => JSON.parse(call.messages.at(-1).content.split('TURN DATA: ').at(-1).trim());
  const greeting = turnOf(provider.calls.filter((call) => call.options.schemaName !== 'dialogue_assessment').at(-1));
  assert.equal(greeting.task, 'greeting');
  assert.ok(greeting.scene.startsWith(`The player approaches ${definition.character.name} at ${crossing.town.place} in the village of ${village.name}.`));
  assert.ok(greeting.scene.endsWith(definition.setting));
  // And every later turn carries it too.
  await answer(runtime, learnerId, started.data.encounter, fullAnswer(runtime, learnerId));
  const reply = turnOf(provider.calls.filter((call) => call.options.schemaName !== 'dialogue_assessment').at(-1));
  assert.notEqual(reply.task, 'greeting');
  assert.equal(reply.setting, definition.setting);
  // A street on to the next crossing is a way of kind `street`.
  view = (await road(runtime, learnerId)).data.road;
  const next = view.frontier.find((site) => site.town && site.from === view.at);
  assert.ok(next, 'another crossing of the village is a way on');
  assert.equal(next.way, 'street');
  // A conversation in the open country is told it is out of doors, with only its prop there (2026-12-05).
  const { runtime: other, provider: plain, learnerId: walker } = await roadRuntime(t, { seed });
  await startHere(other, walker);
  const open = other.service.definition(other.service.encounters.get(walker)).setting;
  assert.match(open, /^This conversation takes place out of doors, on the open road/);
  assert.doesNotMatch(open, /village|town/);
  assert.ok(turnOf(plain.calls.at(-1)).scene.endsWith(open));
});
