// Round 246: a village in the endless level, and what a pull does to it. On the land as it is, the chunks of a
// village hold its thatch, its walls and its lanes. Once the pulls have drawn its ground under the sea's level,
// nothing built is left there: no house, and no lane lying on the water or hanging over a sea dragged down or an
// abyss (the first build laid a drowned lane at the sea's level).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ENDLESS, buildChunk, createEndlessWorld } from '../src/index.js';
import { createTerrain } from '../../server/src/road/terrain.js';
import { createGraph } from '../../server/src/road/graph.js';
import { PULL, withPulls } from '../../server/src/road/pulls.js';

const terrain = createTerrain(4242);
const graph = createGraph(terrain);
const { materials } = createEndlessWorld({ terrain, radius: 1 });
// The village by the start, its crossings, and the chunks its streets run through.
const village = (() => { for (let i = -4; i <= 3; i += 1) for (let j = -4; j <= 3; j += 1) { const town = terrain.towns.ofCell(i, j); if (town) return town; } return null; })();
const crossings = [];
for (let i = village.i0; i < village.i0 + village.w; i += 1) for (let j = village.j0; j < village.j0 + village.h; j += 1) crossings.push(`${i},${j}`);
const chunks = [];
for (let cx = Math.floor(village.x0 / ENDLESS.chunk); cx <= Math.floor(village.x1 / ENDLESS.chunk); cx += 1) for (let cz = Math.floor(village.z0 / ENDLESS.chunk); cz <= Math.floor(village.z1 / ENDLESS.chunk); cz += 1) chunks.push([cx, cz]);

// What the village's chunks hold on `land`: triangles by material, and every point of the plain material.
function built(land) {
  const count = {};
  const plain = [];
  for (const [cx, cz] of chunks) {
    buildChunk(land, materials, cx, cz).traverse((object) => {
      if (!object.isMesh) return;
      const at = object.geometry.attributes.position;
      count[object.material.name] = (count[object.material.name] ?? 0) + at.count / 3;
      if (object.material.name === 'plain') for (let n = 0; n < at.count; n += 1) plain.push([at.getX(n), at.getY(n), at.getZ(n)]);
    });
  }
  return { count, plain };
}

describe('a village in the level', () => {
  test('on the land as it is: thatch, timber-framed walls and lanes on the ground', () => {
    const { count, plain } = built(terrain);
    assert.ok(count.thatch > 100 && count.daub > 100, JSON.stringify(count));
    const lanes = plain.filter(([x, y, z]) => Math.abs(y - terrain.heightAt(x, z) - 0.09) < 1e-6);
    assert.ok(lanes.length > 300, `${lanes.length} points of lane lie on the ground`);
  });

  for (const pulls of [1, 2, 3]) {
    test(`after ${pulls} pull${pulls > 1 ? 's' : ''} of every crossing its ground is under the sea's level, and nothing built is left over it`, () => {
      const pulled = withPulls(terrain, graph, Array.from({ length: pulls }, (unused, n) => ({ step: n + 1, depth: PULL.depth, sites: n === 0 ? crossings : [] }))).terrain;
      for (const id of crossings) { const node = graph.node(id); assert.ok(pulled.heightAt(node.x, node.z) < terrain.waterY, `${id} is under the sea's level`); }
      const { count, plain } = built(pulled);
      assert.equal(count.thatch ?? 0, 0, 'no roof');
      assert.equal(count.daub ?? 0, 0, 'no wall');
      // Nothing of the plain material (a lane, a door, a pole) stands over ground that is well under the sea's level,
      // and nothing is far over the surface there (the sea, the sea dragged down, or the bed of the abyss).
      for (const [x, y, z] of plain) {
        assert.ok(pulled.heightAt(x, z) > terrain.waterY - 1.5, `something at ${x.toFixed(0)}, ${z.toFixed(0)} over ground ${pulled.heightAt(x, z).toFixed(1)} m`);
        assert.ok(y < pulled.surfaceAt(x, z) + 3, `something ${(y - pulled.surfaceAt(x, z)).toFixed(1)} m over the surface at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      }
    });
  }
});
