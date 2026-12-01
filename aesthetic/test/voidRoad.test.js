// Round 256: what is left of the road at the end of the game: a broken stretch of the first way walked, hanging in the
// dark, roots and pieces drifting round it; the follower on it in front of the camera, and its T-pose for the landing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPS1Uniforms } from '../src/index.js';
import { VOID_ROAD, createVoidRoad, stretchLine } from '../src/scene/voidRoad.js';
import { createFollower } from '../src/scene/endless.js';

const draws = (object) => { let n = 0; object.traverse((o) => { if (o.isMesh && o.visible !== false) n += 1; }); return n; };

test('the stretch follows the first way\'s bends, laid along +x, VOID_ROAD.length long and centred', () => {
  const line = stretchLine([[100, 100], [140, 130], [180, 120], [220, 160]]);
  assert.ok(Math.abs(line[0].x + VOID_ROAD.length / 2) < 1e-9 && Math.abs(line.at(-1).x - VOID_ROAD.length / 2) < 1e-9);
  assert.ok(line.some((point) => Math.abs(point.z) > 0.1), 'it bends');
  assert.ok(Math.abs(line[0].z) < 1e-9 && Math.abs(line.at(-1).z) < 1e-9, 'its ends on the axis');
  assert.deepEqual(stretchLine(null).every((point) => point.z === 0), true, 'with no way, straight');
});

test('the scene: the road, the pieces, the roots and the follower, deterministic, a few draw calls; the shot holds the follower', () => {
  const uniforms = createPS1Uniforms();
  const shape = [[0, 0], [30, 10], [70, 0]];
  const made = createVoidRoad({ uniforms, shape });
  const again = createVoidRoad({ uniforms, shape });
  assert.equal(made.scene.background.getHex(), 0);
  assert.ok(made.stats.roots >= VOID_ROAD.roots * 2);
  assert.ok(draws(made.scene) <= 40, `${draws(made.scene)} draw calls`);
  const positions = (scene) => scene.getObjectByName('void-road:surface').geometry.attributes.position.array;
  assert.deepEqual([...positions(made.scene)].slice(0, 30), [...positions(again.scene)].slice(0, 30));
  assert.ok(Math.abs(made.shot.eye.distanceTo(made.shot.follower) - Math.hypot(VOID_ROAD.talk, VOID_ROAD.eye)) < 1);
  assert.equal(made.flying.group.visible, false);
  made.veil(1);
  assert.deepEqual([uniforms.uFogNear.value, uniforms.uFogFar.value], [VOID_ROAD.fog.near, VOID_ROAD.fog.far]);
  const before = made.scene.getObjectByName('void-road:shard').rotation.y;
  made.update(2);
  assert.notEqual(made.scene.getObjectByName('void-road:shard').rotation.y, before, 'the pieces turn');
  made.dispose();
  again.dispose();
});

test('the follower\'s T-pose: its arms straight out, more white points along them', () => {
  const materials = { void: { isMaterial: true } };
  const t = createFollower(materials, { pose: 'T' });
  const standing = createFollower(materials);
  const span = (figure) => { const p = figure.group.children[0].geometry.attributes.position.array; let most = 0; for (let i = 2; i < p.length; i += 3) most = Math.max(most, Math.abs(p[i])); return most; };
  assert.ok(span(t) > 0.85 && span(standing) < 0.4, `${span(t)} against ${span(standing)}`);
  assert.equal(t.points, standing.points + 2);
});
