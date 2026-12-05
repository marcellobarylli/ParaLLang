// 2026-12-05 (the owner): the sword of the duels (src/scene/sword.js).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { SWORD, createSword } from '../src/index.js';

const materials = { plain: { name: 'plain' } };
const bounds = (mesh) => {
  const p = mesh.geometry.attributes.position.array;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < p.length; k += 3) for (let a = 0; a < 3; a += 1) { min[a] = Math.min(min[a], p[k + a]); max[a] = Math.max(max[a], p[k + a]); }
  return { min, max };
};

describe('the sword', () => {
  test('a one-handed sword about a metre long, the grip at the origin and the tip up +y', () => {
    const sword = createSword(materials);
    const { min, max } = bounds(sword.mesh);
    assert.ok(sword.length > 1 && sword.length < 1.2, `length ${sword.length}`);
    assert.ok(Math.abs(max[1] - SWORD.blade.tip) < 1e-6, 'the tip is the highest point');
    assert.ok(min[1] < -0.1 && min[1] > -0.2, 'the pommel is just under the hand');
    assert.ok(max[0] <= SWORD.guard.span + 1e-6 && min[0] >= -SWORD.guard.span - 1e-6, 'the guard is the widest part');
    assert.ok(max[2] - min[2] < 0.08, 'a flat blade, a narrow guard');
  });

  test('few triangles, in the plain material, one mesh; `scale` sizes all of it', () => {
    const sword = createSword(materials);
    assert.ok(sword.triangles > 100 && sword.triangles < 800, `${sword.triangles} triangles`);
    assert.equal(sword.mesh.material, materials.plain);
    assert.equal(sword.group.children.length, 1);
    const big = createSword(materials, { scale: 2 });
    assert.ok(Math.abs(big.length - 2 * sword.length) < 1e-6);
    assert.ok(Math.abs(bounds(big.mesh).max[1] - 2 * SWORD.blade.tip) < 1e-6);
  });

  test('every colour is a colour', () => {
    const colours = createSword(materials).mesh.geometry.attributes.color.array;
    for (const v of colours) assert.ok(v >= 0 && v <= 1);
  });
});
