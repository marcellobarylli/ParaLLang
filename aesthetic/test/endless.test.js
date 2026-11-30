// Round 144: the endless level. Chunks are built around a point and dropped behind it, every mesh is in the PS1
// materials with the attributes the shaders read, neighbouring chunks meet without a crack, and the whole stays
// inside the style's triangle budget wherever the camera stands.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ENDLESS, PS1_STYLE, buildChunk, chunkHeightAt, createCairn, createEndlessWorld, createFollower, createHole, createStandIn, createTrack } from '../src/index.js';
import { TERRAIN, createTerrain } from '../../server/src/road/terrain.js';
import { createGraph } from '../../server/src/road/graph.js';
import { ABYSS, PULL, withPulls } from '../../server/src/road/pulls.js';

const terrain = createTerrain(4242);
const meshes = (object) => { const out = []; object.traverse((o) => o.isMesh && out.push(o)); return out; };

describe('the endless level', () => {
  test('its chunk is the terrain\'s chunk', () => {
    assert.equal(ENDLESS.chunk, TERRAIN.chunk);
    assert.equal(ENDLESS.cells, TERRAIN.cells);
  });

  test('keeps the chunks around a point and drops the ones left behind', () => {
    const world = createEndlessWorld({ terrain, radius: 2 });
    assert.equal(world.chunkCount, 0);
    let left = world.streamTo(10, 10, 3);
    assert.equal(world.chunkCount, 3);
    assert.equal(left, 25 - 3);
    while (left > 0) left = world.streamTo(10, 10, 4);
    assert.equal(world.chunkCount, 25);
    assert.ok(world.scene.getObjectByName('chunk:0,0'), 'the chunk under the point exists');
    assert.equal(world.streamTo(10, 10), 0, 'nothing more to build');
    // A long way off: the old chunks go, the new ones come, and the count stays what it was.
    while (world.streamTo(5000, -3000, 8) > 0);
    assert.equal(world.chunkCount, 25);
    assert.equal(world.scene.getObjectByName('chunk:0,0'), undefined);
    assert.ok(world.scene.getObjectByName(`chunk:${Math.floor(5000 / 48)},${Math.floor(-3000 / 48)}`));
  });

  test('every mesh uses a PS1 material with positions, normals, uvs and vertex colours', () => {
    const world = createEndlessWorld({ terrain, radius: 1 });
    while (world.streamTo(0, 0, 9) > 0);
    const ground = world.scene.getObjectByName('endless-ground');
    assert.ok(meshes(ground).length >= 9);
    for (const mesh of meshes(ground)) {
      assert.ok(mesh.material.userData.ps1, `${mesh.name} is not a PS1 material`);
      for (const attribute of ['position', 'normal', 'uv', 'color']) assert.ok(mesh.geometry.attributes[attribute], `${mesh.name} lacks ${attribute}`);
      for (const value of mesh.geometry.attributes.position.array) assert.ok(Number.isFinite(value));
    }
  });

  test('the ground follows the terrain, faces up, and two chunks share their edge', () => {
    const a = buildChunk(terrain, createEndlessWorld({ terrain }).materials, 0, 0);
    const b = buildChunk(terrain, createEndlessWorld({ terrain }).materials, 1, 0);
    const edge = (group, x) => {
      const out = new Map();
      for (const mesh of meshes(group).filter((m) => ['ground', 'rock', 'snow'].includes(m.material.name))) {
        const position = mesh.geometry.attributes.position;
        const normal = mesh.geometry.attributes.normal;
        for (let k = 0; k < position.count; k += 1) {
          assert.ok(Math.abs(position.getY(k) - terrain.heightAt(position.getX(k), position.getZ(k))) < 1e-4, 'a ground vertex is on the terrain');
          assert.ok(normal.getY(k) > 0.2, 'the ground faces up');
          if (position.getX(k) === x) out.set(position.getZ(k), [position.getY(k), normal.getX(k), normal.getY(k), normal.getZ(k)].map((v) => Math.round(v * 1e4)));
        }
      }
      return out;
    };
    const [left, right] = [edge(a, 48), edge(b, 48)];
    assert.equal(left.size, ENDLESS.cells + 1);
    assert.deepEqual([...left].sort(), [...right].sort(), 'the same heights and normals on both sides of the seam');
  });

  test('round 215: where a pull has taken the ground under the sea, the chunk has water over it, at the sea\'s level', () => {
    const graph = createGraph(terrain);
    const start = graph.node(graph.start);
    const { terrain: pulled } = withPulls(terrain, graph, [{ step: 1, depth: PULL.depth, sites: [graph.start] }]);
    const materials = createEndlessWorld({ terrain: pulled }).materials;
    const [cx, cz] = [Math.floor(start.x / 48), Math.floor(start.z / 48)];
    const [before, after] = [buildChunk(terrain, materials, cx, cz), buildChunk(pulled, materials, cx, cz)];
    const of = (group, names) => meshes(group).filter((mesh) => names.includes(mesh.material.name));
    assert.equal(of(before, ['water']).length, 0, 'the start of a road is dry land');
    const [water] = of(after, ['water']);
    assert.ok(water, 'the pulled start has water');
    // Round 243: at the sea's level, or a little under it where the pull has drawn the land far down (pulls.js seaDip).
    for (let k = 0; k < water.geometry.attributes.position.count; k += 1) {
      const [x, y, z] = [water.geometry.attributes.position.getX(k), water.geometry.attributes.position.getY(k), water.geometry.attributes.position.getZ(k)];
      assert.ok(Math.abs(y - pulled.waterAt(x, z)) < 1e-4 && y <= terrain.waterY && y > terrain.waterY - 8, `the water at ${y} m`);
    }
    assert.equal(of(after, ['void']).length, 0, 'one pull of a site some metres over the sea makes no abyss');
    // The ground is the pulled ground, and some of it is under that water.
    let lowest = Infinity;
    for (const mesh of of(after, ['ground', 'rock', 'snow'])) {
      const position = mesh.geometry.attributes.position;
      for (let k = 0; k < position.count; k += 1) {
        assert.ok(Math.abs(position.getY(k) - pulled.heightAt(position.getX(k), position.getZ(k))) < 1e-4, 'a ground vertex is on the pulled terrain');
        lowest = Math.min(lowest, position.getY(k));
      }
    }
    assert.ok(lowest < terrain.waterY - 5, `the ground of the chunk is ${lowest} m: under the sea`);
    // Away from any pull a chunk of the pulled land is the chunk it always was.
    const shape = (group) => meshes(group).map((mesh) => [mesh.material.name, mesh.geometry.attributes.position.count]);
    assert.deepEqual(shape(buildChunk(pulled, materials, cx + 40, cz + 40)), shape(buildChunk(terrain, materials, cx + 40, cz + 40)));
  });

  test('round 243: the abyss is a black sheet where the land was drawn 25 m under the sea, and the sea bends down to its edge', () => {
    const graph = createGraph(terrain);
    const start = graph.node(graph.start);
    const { terrain: pulled } = withPulls(terrain, graph, [{ step: 1, depth: PULL.depth, sites: [graph.start] }, { step: 2, depth: PULL.depth, sites: [] }]);
    const world = createEndlessWorld({ terrain: pulled });
    const { materials } = world;
    assert.ok(materials.void && materials.void.uniforms.uLit.value === 0 && materials.void.uniforms.uFogAmount.value === 0, 'the void takes no light and no fog');
    const [cx, cz] = [Math.floor(start.x / 48), Math.floor(start.z / 48)];
    const chunk = buildChunk(pulled, materials, cx, cz);
    const of = (names) => meshes(chunk).filter((mesh) => names.includes(mesh.material.name));
    const edge = terrain.waterY - ABYSS.depth;
    const [sheet] = of(['void']);
    assert.ok(sheet, 'the chunk of a site pulled twice has the abyss in it');
    const { position, color } = sheet.geometry.attributes;
    assert.ok(position.count >= 6 && position.count % 3 === 0);
    for (let k = 0; k < position.count; k += 1) {
      const [x, y, z] = [position.getX(k), position.getY(k), position.getZ(k)];
      assert.deepEqual([color.getX(k), color.getY(k), color.getZ(k)], [0, 0, 0], 'the abyss is black and nothing else');
      assert.ok(y <= edge + 1e-4, `the sheet is at or under the abyss's edge (${y})`);
      assert.ok(Math.abs(y - (terrain.waterY - pulled.underAt(x, z))) < 0.6, 'and lies where the surface the land had was drawn to');
    }
    // The sea: never under the abyss's edge, and at the edge itself it is black.
    const [water] = of(['water']);
    assert.ok(water, 'the sea is still round it');
    let lowest = Infinity;
    let atEdge = 0;
    for (let k = 0; k < water.geometry.attributes.position.count; k += 1) {
      const y = water.geometry.attributes.position.getY(k);
      assert.ok(y >= edge - 1e-4 && y <= terrain.waterY + 1e-9);
      lowest = Math.min(lowest, y);
      if (Math.abs(y - edge) < 1e-4) { atEdge += 1; assert.equal(water.geometry.attributes.color.getX(k), 0); }
    }
    assert.ok(atEdge > 0 && Math.abs(lowest - edge) < 1e-4, 'the water goes down to the abyss\'s edge and ends there');
    // The ground is gone where every corner of a cell is abyss: no ground vertex stands in the middle of the abyss.
    const size = ENDLESS.chunk / ENDLESS.cells;
    for (const mesh of of(['ground', 'rock', 'snow'])) {
      const at = mesh.geometry.attributes.position;
      for (let k = 0; k < at.count; k += 6) {
        const corners = [0, 1, 2, 5].map((n) => pulled.underAt(at.getX(k + n), at.getZ(k + n)));
        assert.ok(corners.some((under) => under < ABYSS.depth), 'a cell of ground has a corner out of the abyss');
        assert.ok(Math.abs(at.getX(k + 2) - at.getX(k)) <= size + 1e-9);
      }
    }
    // The level stays inside the budget with the abyss in it.
    while (world.streamTo(start.x, start.z, 12) > 0);
    assert.ok(world.triangleCount <= PS1_STYLE.geometry.maxTrianglesPerScene, `${world.triangleCount} triangles`);
    // The ground as a chunk's mesh has it: the terrain's own height at the cells' corners, flat between them.
    const [gx, gz] = [Math.floor(start.x / size) * size, Math.floor(start.z / size) * size];
    assert.ok(Math.abs(chunkHeightAt(terrain, gx, gz) - terrain.heightAt(gx, gz)) < 1e-9);
    const middle = chunkHeightAt(terrain, gx + size / 2, gz + size / 2);
    assert.ok(Math.abs(middle - (terrain.heightAt(gx, gz) + terrain.heightAt(gx + size, gz + size)) / 2) < 1e-9, 'the middle of a cell is on its diagonal');
  });

  test('round 243: a follower of the void is a black mannequin with a cap and a handful of white points; the hole is a black disc on the ground', () => {
    const { materials } = createEndlessWorld({ terrain });
    const follower = createFollower(materials);
    const [mesh] = meshes(follower.group);
    assert.equal(meshes(follower.group).length, 1);
    assert.equal(mesh.material, materials.void);
    assert.ok(follower.triangles <= 700 && follower.height > 1.8 && follower.height < 2.2 && follower.focus > 1.4, `${follower.triangles} triangles`);
    assert.ok(follower.points >= 5 && follower.points <= 12, 'a handful of points');
    const { position, color } = mesh.geometry.attributes;
    let [black, white, other, top, widest] = [0, 0, 0, -Infinity, 0];
    for (let k = 0; k < position.count; k += 1) {
      const [r, g, b] = [color.getX(k), color.getY(k), color.getZ(k)];
      // Black, or a white point (its faces a little lighter and darker, with no colour to them).
      if (r + g + b === 0) black += 1; else if (r === g && g === b && r > 0.5) white += 1; else other += 1;
      top = Math.max(top, position.getY(k));
      if (position.getY(k) > 1.7) widest = Math.max(widest, Math.hypot(position.getX(k), position.getZ(k)));
      assert.ok(position.getY(k) >= -0.03 && Math.hypot(position.getX(k), position.getZ(k)) < 0.45, 'it stands on its origin, within reach of its axis');
    }
    assert.equal(other, 0, 'black and white and nothing else');
    assert.equal(white, follower.points * 24, 'each point is eight small faces');
    assert.ok(black > white * 5);
    assert.ok(top > 1.85 && widest > 0.15 && widest < 0.26, `the cap is wider than the head it sits on (${widest})`);
    // The hole: laid on the ground round a point, following its slope, black.
    const [x, z] = [30, -14];
    const hole = createHole(materials, x, z, (a, b) => chunkHeightAt(terrain, a, b));
    const disc = meshes(hole.group)[0];
    assert.equal(disc.material, materials.void);
    assert.deepEqual([hole.group.position.x, hole.group.position.z], [x, z]);
    const at = disc.geometry.attributes.position;
    for (let k = 0; k < at.count; k += 1) {
      assert.ok(Math.hypot(at.getX(k), at.getZ(k)) <= hole.radius + 1e-6);
      const ground = chunkHeightAt(terrain, x + at.getX(k), z + at.getZ(k));
      assert.ok(Math.abs(hole.group.position.y + at.getY(k) - ground - 0.2) < 1e-4, 'a little over the ground, and over a track');
      assert.ok(disc.geometry.attributes.normal.getY(k) > 0, 'it faces up');
      assert.equal(disc.geometry.attributes.color.getX(k), 0);
    }
  });

  test('stays inside the triangle budget in the densest forest it can find', () => {
    // The spot with the most trees in a square mile of this seed.
    let best = [0, 0, -1];
    for (let cx = -16; cx <= 16; cx += 4) {
      for (let cz = -16; cz <= 16; cz += 4) {
        const count = terrain.treesIn(cx, cz).length;
        if (count > best[2]) best = [cx, cz, count];
      }
    }
    const world = createEndlessWorld({ terrain });
    while (world.streamTo(best[0] * 48 + 24, best[1] * 48 + 24, 12) > 0);
    assert.equal(world.chunkCount, (2 * ENDLESS.radius + 1) ** 2);
    assert.ok(world.triangleCount > 5000, `${world.triangleCount} triangles`);
    assert.ok(world.triangleCount <= PS1_STYLE.geometry.maxTrianglesPerScene, `${world.triangleCount} triangles exceed ${PS1_STYLE.geometry.maxTrianglesPerScene}`);
    assert.ok(best[2] > 0, 'there are trees');
  });

  test('the same seed builds the same chunk', () => {
    const materials = createEndlessWorld({ terrain }).materials;
    const one = meshes(buildChunk(terrain, materials, 2, -3))[0].geometry.attributes.position.array;
    const two = meshes(buildChunk(createTerrain(4242), materials, 2, -3))[0].geometry.attributes.position.array;
    assert.deepEqual(Array.from(one), Array.from(two));
  });

  test('the stand-in, the cairn and a track are small plain meshes', () => {
    const { materials } = createEndlessWorld({ terrain });
    const figure = createStandIn(materials, { hue: 0.6 });
    assert.ok(figure.triangles <= 40 && figure.height < 2.2 && figure.focus > 1.2);
    assert.notDeepEqual(Array.from(createStandIn(materials, { hue: 0.1 }).group.children[0].geometry.attributes.color.array.slice(0, 3)), Array.from(figure.group.children[0].geometry.attributes.color.array.slice(0, 3)), 'the hue colours the cloak');
    assert.equal(meshes(createCairn(materials).group).length, 1);
    const track = createTrack(materials, [[0, 0], [8, 0], [16, 4]], terrain.heightAt);
    assert.equal(track.geometry.attributes.position.count, 12);
    for (let k = 0; k < 12; k += 1) assert.ok(track.geometry.attributes.normal.getY(k) > 0, 'the track faces up');
  });
});
