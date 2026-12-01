// Round 255: the Hollow, the cave under the world, seen from inside a cracked world tree. Its trees stand at the
// road graph's own sites in the crack's view, its roots follow the graph's ways along the roof, it is built the
// same way every time, and it costs a handful of draw calls.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPS1Uniforms } from '../src/index.js';
import { HOLLOW, createHollow, hollowSites } from '../src/scene/hollow.js';
import { createSpores } from '../src/scene/spores.js';
import { createTerrain } from '../../server/src/road/terrain.js';
import { createGraph } from '../../server/src/road/graph.js';

const graph = createGraph(createTerrain(4242));
const at = graph.start;
const meshes = (object) => { const out = []; object.traverse((o) => (o.isMesh || o.isPoints) && out.push(o)); return out; };

test('its trees are the graph\'s sites in the crack\'s view, at their own positions times the spread', () => {
  const sites = hollowSites(graph, at, [1, 0]);
  assert.ok(sites.length > 100, `many trees (${sites.length})`);
  const origin = graph.node(at);
  for (const site of sites) {
    assert.ok(site.distance <= HOLLOW.reach);
    assert.ok(Math.abs(Math.atan2(site.z, site.x)) <= HOLLOW.wedge + 1e-9, 'inside the wedge');
    assert.equal(site.x, site.node.x - origin.x);
  }
  assert.ok(!sites.some((site) => site.id === at), 'the player\'s own tree is the inside');
  const spread = hollowSites(graph, at, [1, 0], { spread: 2.5 });
  assert.ok(spread.length < sites.length, 'spread out, fewer fit in the same reach');
  const same = spread.find((site) => sites.some((other) => other.id === site.id));
  assert.equal(same.x, (same.node.x - origin.x) * 2.5);
  assert.deepEqual(hollowSites(graph, at, [1, 0]).map((site) => site.id), sites.map((site) => site.id), 'deterministic');
});

test('the scene: a handful of draw calls, roots along ways between built sites, the follower in the crack', () => {
  const uniforms = createPS1Uniforms();
  const started = performance.now();
  const hollow = createHollow({ graph, at, facing: [0, 1], uniforms });
  const took = performance.now() - started;
  const drawn = meshes(hollow.scene);
  assert.ok(drawn.length <= 12, `draw calls: ${drawn.length}`);
  assert.ok(hollow.stats.trees > 100 && hollow.stats.roots > 50, JSON.stringify({ trees: hollow.stats.trees, roots: hollow.stats.roots }));
  assert.ok(hollow.scene.getObjectByName('follower') || drawn.some((mesh) => /void/.test(mesh.material.name)), 'the follower is there');
  // The crack shot looks from inside the tree, out at the follower on the ledge.
  assert.ok(hollow.shot.look.z > hollow.shot.eye.z, 'it looks the crack\'s way');
  assert.equal(hollow.shot.ledge, HOLLOW.height * HOLLOW.ledgeAt);
  // The veil: black, then the pale blue far out.
  hollow.veil(0, 0);
  assert.deepEqual([uniforms.uFogColor.value.x, uniforms.uFogFar.value], [0, 1]);
  hollow.veil(1, 1);
  assert.deepEqual([uniforms.uFogNear.value, uniforms.uFogFar.value], [HOLLOW.fog.near, HOLLOW.fog.far]);
  assert.ok(Math.abs(uniforms.uFogColor.value.z - HOLLOW.fog.colour[2]) < 1e-6);
  console.log(`  built in ${took.toFixed(0)} ms: ${hollow.stats.trees} trees, ${hollow.stats.roots} roots, ${drawn.length} draw calls`);
  hollow.dispose();
});

test('the spores stream past the camera the other way, and stay round it', () => {
  const spores = createSpores({ count: 20 });
  const camera = { position: { x: 0, y: 100, z: 0 } };
  spores.update(0, camera, 0);
  const before = Array.from(spores.object.geometry.attributes.position.array);
  spores.update(0.1, camera, -10); // the camera going down
  const after = spores.object.geometry.attributes.position.array;
  let up = 0;
  for (let i = 1; i < before.length; i += 3) if (after[i] > before[i]) up += 1;
  assert.ok(up >= 18, 'they go up past a camera going down');
  for (let i = 1; i < after.length; i += 3) assert.ok(Math.abs(after[i] - 100) <= 14 + 1e-6);
  spores.dispose();
});

test('the crack turns, a little, away from a trunk straight ahead', async () => {
  const { clearestFacing } = await import('../src/scene/hollow.js');
  const blocked = [{ x: 200, z: 0 }, { x: 200, z: 300 }];
  const facing = clearestFacing(blocked, [1, 0], () => 30);
  const angle = Math.atan2(facing[1], facing[0]);
  assert.ok(Math.abs(angle) > 0.1 && Math.abs(angle) <= HOLLOW.turn + 1e-9, `turned by ${angle}`);
  assert.deepEqual(clearestFacing([], [1, 0], () => 30).map((v) => Math.round(v * 1000) / 1000), [1, 0], 'nothing ahead: straight on');
});

test('a tube can take its radius from a function of the way along it (a roof root: thick at both ends)', async () => {
  const { CatmullRomCurve3, Vector3 } = await import('three');
  const { taperedTube } = await import('../src/scene/geometry.js');
  const curve = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(50, 0, 0), new Vector3(100, 0, 0)]);
  const tube = taperedTube(curve, 8, 6, (t) => 10 * (0.5 + 0.5 * (2 * t - 1) ** 2));
  const position = tube.attributes.position;
  const radiusAtRing = (ring) => Math.hypot(position.getY(ring * 7), position.getZ(ring * 7));
  assert.ok(Math.abs(radiusAtRing(0) - 10) < 1e-6 && Math.abs(radiusAtRing(8) - 10) < 1e-6, 'thick at both ends');
  assert.ok(Math.abs(radiusAtRing(4) - 5) < 1e-6, 'half midway');
  assert.equal(taperedTube(curve, 8, 6, 4, 2).attributes.position.count, position.count, 'the plain taper is as before');
});
