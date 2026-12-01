// Celery Man's figure (the owner, 2026-12-01): a man in a silver suit with brown hair, human-like and not blocky.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Vector3 } from 'three';
import { CELERY, createCeleryMan, createEndlessWorld } from '../src/index.js';
import { createTerrain } from '../../server/src/road/terrain.js';

const meshes = (object) => { const out = []; object.traverse((o) => o.isMesh && out.push(o)); return out; };

describe("Celery Man's figure", () => {
  const { materials } = createEndlessWorld({ terrain: createTerrain(4242) });
  const man = createCeleryMan(materials);
  const [mesh] = meshes(man.group);
  const { position, normal, color } = mesh.geometry.attributes;

  test('one mesh in the plain material, a man of about 1.8 m standing on his origin', () => {
    assert.equal(meshes(man.group).length, 1);
    assert.equal(mesh.material, materials.plain);
    let top = -Infinity;
    for (let k = 0; k < position.count; k += 1) {
      top = Math.max(top, position.getY(k));
      assert.ok(position.getY(k) >= -0.01 && Math.hypot(position.getX(k), position.getZ(k)) < 0.55, 'within reach of his axis');
    }
    assert.ok(top > 1.78 && top < 1.9 && Math.abs(top - man.height) < 0.03, `${top} m tall`);
    assert.ok(man.focus > 1.55 && man.focus < top, 'the camera looks at his face');
    assert.ok(man.triangles < 9000, `${man.triangles} triangles`);
  });

  test('a silver suit and dark brown hair', () => {
    let [silver, hair] = [0, 0];
    for (let k = 0; k < position.count; k += 1) {
      const [r, g, b] = [color.getX(k), color.getY(k), color.getZ(k)];
      const y = position.getY(k);
      if (y > 0.5 && y < 1.4 && Math.abs(r - b) < 0.12 && r > 0.4) silver += 1; // grey to white, no hue
      if (y > 1.72 && r > g && g > b && r < 0.4) hair += 1; // brown, and dark
    }
    assert.ok(silver > 500, `${silver} silver vertices on his body`);
    assert.ok(hair > 100, `${hair} brown vertices on his crown`);
    assert.deepEqual(CELERY.colours.hair.map((v) => v < 0.35), [true, true, true]);
  });

  test('smooth, not blocky: neighbouring vertices of a surface share curving normals', () => {
    // A flat-shaded figure has one normal per face; his normals are a vertex's own, so the normals of most triangles'
    // three corners differ.
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    const index = mesh.geometry.index;
    let curved = 0;
    for (let t = 0; t < index.count; t += 3) {
      a.fromBufferAttribute(normal, index.getX(t));
      b.fromBufferAttribute(normal, index.getX(t + 1));
      c.fromBufferAttribute(normal, index.getX(t + 2));
      if (a.dot(b) < 0.9999 || a.dot(c) < 0.9999) curved += 1;
    }
    assert.ok(curved / (index.count / 3) > 0.95, `${curved} of ${index.count / 3} triangles curve`);
  });
});
