// Round 144: the endless level. Chunks are built around a point and dropped behind it, every mesh is in the PS1
// materials with the attributes the shaders read, neighbouring chunks meet without a crack, and the whole stays
// inside the style's triangle budget wherever the camera stands.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ENDLESS, PS1_STYLE, buildChunk, chunkHeightAt, createCairn, createEndlessWorld, createFollower, createHole, createStandIn, createTrack, createRoadTrack, roadTiles, ROAD_SURFACES } from '../src/index.js';
import { TERRAIN, createTerrain } from '../../server/src/road/terrain.js';
import { createGraph } from '../../server/src/road/graph.js';
import { ABYSS, PULL, withPulls } from '../../server/src/road/pulls.js';
import { SPECIALS } from '../../server/src/road/eggs.js';
import { FIGURES } from '../src/scene/figures.js';

// 2026-12-05: seed 3, a road that starts in the jungle (startBiome); 4242's now starts in the desert.
const terrain = createTerrain(3);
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
    assert.equal(of(after, ['mist']).length, 0, 'one pull of a site some metres over the sea makes no abyss and no fog');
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

  test('round 243: in the abyss the sea is gone and the ground is there; the sea bends down to the pit\'s edge; a black fog lies in sheets at the bottom', () => {
    const graph = createGraph(terrain);
    const start = graph.node(graph.start);
    const pulls = (count) => Array.from({ length: count }, (unused, n) => ({ step: n + 1, depth: PULL.depth, sites: n === 0 ? [graph.start] : [] }));
    const { terrain: pulled } = withPulls(terrain, graph, pulls(3));
    const world = createEndlessWorld({ terrain: pulled });
    const { materials } = world;
    assert.ok(materials.void.uniforms.uLit.value === 0 && materials.void.uniforms.uFogAmount.value === 0, 'the void takes no light and no fog');
    assert.ok(materials.mist.transparent && Math.abs(materials.mist.uniforms.uOpacity.value - ABYSS.fog.opacity) < 1e-9, 'the fog is translucent, as the map paints it');
    const [cx, cz] = [Math.floor(start.x / 48), Math.floor(start.z / 48)];
    const chunk = buildChunk(pulled, materials, cx, cz);
    const of = (names) => meshes(chunk).filter((mesh) => names.includes(mesh.material.name));
    assert.equal(of(['void']).length, 0, 'nothing of the level is a black sheet');
    // The ground: every cell of it, on the pulled terrain, down in the pit.
    const size = ENDLESS.chunk / ENDLESS.cells;
    let [cells, lowest] = [0, Infinity];
    for (const mesh of of(['ground', 'rock', 'snow'])) {
      const at = mesh.geometry.attributes.position;
      cells += at.count / 6;
      for (let k = 0; k < at.count; k += 1) {
        assert.ok(Math.abs(at.getY(k) - pulled.heightAt(at.getX(k), at.getZ(k))) < 1e-4);
        lowest = Math.min(lowest, at.getY(k));
      }
    }
    assert.equal(cells, ENDLESS.cells ** 2, 'the pit has its ground');
    assert.ok(lowest < terrain.waterY - ABYSS.depth - 10, `the ground goes down to ${lowest} m`);
    // The sea: never over the abyss, never under its bed, and at the pit's edge it is on the ground.
    const [water] = of(['water']);
    assert.ok(water, 'the sea is still round it');
    let [atEdge, level] = [0, 0];
    for (let k = 0; k < water.geometry.attributes.position.count; k += 1) {
      const [x, y, z] = [water.geometry.attributes.position.getX(k), water.geometry.attributes.position.getY(k), water.geometry.attributes.position.getZ(k)];
      assert.ok(pulled.underAt(x, z) <= ABYSS.depth + 0.5, 'no water over the abyss');
      assert.ok(y <= terrain.waterY + 1e-9);
      if (y === terrain.waterY) level += 1;
      const bed = chunkHeightAt(pulled, x, z);
      if (bed < terrain.waterY) assert.ok(y >= bed - 0.01, `the water is never under its bed (${y} over ${bed})`);
      if (y < terrain.waterY - ABYSS.depth + ABYSS.lip && Math.abs(y - bed) < 0.01) atEdge += 1; // a point of the pit's edge: the water is on the ground
    }
    assert.ok(atEdge > 0, 'the water comes down to the pit\'s edge and ends there');
    // The fog: sheets under one another from the fog's top down, each only over ground lower than itself, in the abyss.
    const { fogTop, fog } = pulled.abyss;
    assert.ok(fogTop !== null && fogTop < terrain.waterY - ABYSS.depth);
    const [mist] = of(['mist']);
    assert.ok(mist, 'the bottom of the pit has its fog');
    const heights = new Set();
    for (let k = 0; k < mist.geometry.attributes.position.count; k += 1) {
      const [x, y, z] = [mist.geometry.attributes.position.getX(k), mist.geometry.attributes.position.getY(k), mist.geometry.attributes.position.getZ(k)];
      heights.add(Math.round(y * 1000) / 1000);
      assert.ok(y <= fogTop + 1e-3 && y > fogTop - fog.band);
      assert.ok(chunkHeightAt(pulled, x, z) <= y + 0.05, 'a sheet lies over ground that is lower than it');
      assert.equal(mist.geometry.attributes.color.getX(k), 0);
    }
    assert.ok(heights.size >= 2 && heights.size <= fog.layers, `${heights.size} sheets`);
    // One more stitching: the fog is a pull lower. With one or two, the sea is still over the site and there is no fog.
    const deeper = withPulls(terrain, graph, pulls(4)).terrain;
    assert.ok(Math.abs(deeper.abyss.fogTop - (fogTop - PULL.depth)) < 1e-6);
    const shallow = buildChunk(withPulls(terrain, graph, pulls(2)).terrain, materials, cx, cz);
    assert.equal(meshes(shallow).filter((mesh) => mesh.material.name === 'mist').length, 0);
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
    const two = meshes(buildChunk(createTerrain(3), materials, 2, -3))[0].geometry.attributes.position.array;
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

  // Round 259: a special character's road look is Celery Man's own figure or a dungeon's figure by name (the road's
  // view draws it): Bambieshart is the dungeons' wanderer.
  test('every special character\'s look is a figure the road can draw', () => {
    const looks = Object.values(SPECIALS).flatMap((spec) => spec.parts.map((part) => part.look).filter(Boolean));
    assert.ok(looks.includes('wanderer') && looks.includes('celery'));
    for (const look of looks) assert.ok(look === 'celery' || Object.hasOwn(FIGURES, look), look);
    assert.equal(SPECIALS.bambieshart.parts[0].look, 'wanderer');
  });

  // Round 259: the road's ten surfaces, and a way that changes from one to the other half way along.
  test('the road has ten different surfaces', () => {
    const tiles = roadTiles(7);
    assert.equal(tiles.length, 10);
    assert.deepEqual(tiles.map((t) => t.name), [...ROAD_SURFACES]);
    assert.equal(new Set(tiles.map((t) => Buffer.from(t.tile.data).toString('base64'))).size, 10, 'no two alike');
    const { materials } = createEndlessWorld({ terrain });
    for (let k = 0; k < 10; k += 1) assert.ok(materials[`road${k}`]?.uniforms, `road${k} is a material`);
  });

  test('a road track takes its start\'s surface to the middle of the way and its end\'s after', () => {
    const { materials } = createEndlessWorld({ terrain });
    const flat = () => 0;
    const track = createRoadTrack(materials, [[0, 0], [7, 0], [20, 0]], flat, { styles: [2, 5] });
    const parts = meshes(track);
    assert.deepEqual(parts.map((m) => m.material.name), ['road2', 'road5']);
    const xs = (mesh) => Array.from({ length: mesh.geometry.attributes.position.count }, (u, k) => mesh.geometry.attributes.position.getX(k));
    assert.equal(Math.max(...xs(parts[0])), 10, 'the first surface ends at the middle');
    assert.equal(Math.min(...xs(parts[1])), 10, 'the second starts there');
    for (const mesh of parts) for (let k = 0; k < mesh.geometry.attributes.normal.count; k += 1) assert.ok(mesh.geometry.attributes.normal.getY(k) > 0);
    // The texture spans the width once and repeats along every width (1.6 m) of road.
    const uv = parts[1].geometry.attributes.uv;
    const vs = Array.from({ length: uv.count }, (u, k) => uv.getY(k));
    assert.ok(Math.abs(Math.max(...vs) - 20 / 1.6) < 1e-6);
    assert.equal(meshes(createRoadTrack(materials, [[0, 0], [9, 0]], flat, { styles: [3, 3] })).length, 1);
  });
});
