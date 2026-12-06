// 2026-12-06 (the owner): the Ninja's shuriken (src/scene/shuriken.js) and the 3D Word Pop's shuriken answers (sign.js 'star').
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Box3, MeshBasicMaterial, Vector3 } from 'three';
import { SHURIKEN, createShuriken, createSign } from '../src/index.js';

const materials = { plain: new MeshBasicMaterial() };
const bounds = (mesh) => {
  const p = mesh.geometry.attributes.position.array;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < p.length; k += 3) for (let a = 0; a < 3; a += 1) { min[a] = Math.min(min[a], p[k + a]); max[a] = Math.max(max[a], p[k + a]); }
  return { min, max };
};

describe('the shuriken', () => {
  test('a flat four-pointed star about 22 cm across its tips, centred on the origin', () => {
    const star = createShuriken(materials);
    const { min, max } = bounds(star.mesh);
    assert.equal(star.radius, SHURIKEN.radius);
    // Its points on the diagonals: each reaches radius / √2 along x and y.
    for (const a of [0, 1]) {
      assert.ok(Math.abs(max[a] - SHURIKEN.radius / Math.SQRT2) < 1e-6, `max ${max[a]}`);
      assert.ok(Math.abs(min[a] + SHURIKEN.radius / Math.SQRT2) < 1e-6, `min ${min[a]}`);
    }
    assert.ok(max[2] - min[2] < 0.012, 'thin through the middle');
  });

  test('few triangles, one mesh in the plain material; `scale` sizes it; every colour a colour', () => {
    const star = createShuriken(materials);
    assert.ok(star.triangles > 40 && star.triangles < 400, `${star.triangles} triangles`);
    assert.equal(star.mesh.material, materials.plain);
    assert.equal(star.group.children.length, 1);
    assert.ok(Math.abs(createShuriken(materials, { scale: 3 }).radius - 3 * star.radius) < 1e-9);
    for (const v of star.mesh.geometry.attributes.color.array) assert.ok(v >= 0 && v <= 1);
  });
});

describe('a word on a shuriken (the Ninja\'s 3D Word Pop)', () => {
  test('as wide as asked across its tips, as high as wide, the seal in front on the faces\' layer', async () => {
    const { SIGN } = await import('../src/index.js');
    const sign = createSign(materials, { text: 'ciao', width: 0.3, kind: 'star' });
    const size = new Box3().setFromObject(sign.board).getSize(new Vector3());
    assert.ok(Math.abs(size.x - 0.3) < 0.02 && Math.abs(size.y - 0.3) < 0.02, `size ${size.x} × ${size.y}`);
    assert.equal(sign.kind, 'star');
    assert.equal(sign.height, sign.width);
    assert.ok(sign.face.position.z > 0);
    assert.ok(sign.face.layers.isEnabled(SIGN.layer));
    assert.equal(sign.text, 'ciao');
    sign.setText('buongiorno');
    assert.equal(sign.text, 'buongiorno');
    sign.dispose();
  });
});
