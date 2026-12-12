// 2026-12-05 (the owner): the sword of the duels (src/scene/sword.js).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { INSCRIPTION, RUNES, SWORD, createSword } from '../src/index.js';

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

  test('2026-12-12: a broader blade, inscribed on both faces in runes, all within the fuller', () => {
    assert.ok(SWORD.blade.width >= 0.08, 'broader than the first sword (52 mm)');
    for (const letter of INSCRIPTION.text) assert.ok(RUNES[letter], `a rune for ${letter}`);
    const sword = createSword(materials);
    const p = sword.mesh.geometry.attributes.position.array;
    const c = sword.mesh.geometry.attributes.color.array;
    const rune = SWORD.colours.rune;
    const marks = { front: 0, back: 0 };
    const fuller = (SWORD.blade.width / 2) * SWORD.blade.fuller;
    for (let k = 0; k < p.length; k += 3) {
      const isRune = Math.abs(c[k] - rune[0]) < 1e-6 && Math.abs(c[k + 1] - rune[1]) < 1e-6 && Math.abs(c[k + 2] - rune[2]) < 1e-6
        || Math.abs(c[k] - rune[0] * 0.85) < 1e-6 && Math.abs(c[k + 1] - rune[1] * 0.85) < 1e-6;
      if (!isRune) continue;
      marks[p[k + 2] > 0 ? 'front' : 'back'] += 1;
      assert.ok(Math.abs(p[k]) < fuller, `a rune's stroke within the fuller (x ${p[k]})`);
      assert.ok(p[k + 1] > SWORD.blade.from && p[k + 1] < SWORD.blade.to, 'on the blade');
      assert.ok(Math.abs(p[k + 2]) >= SWORD.blade.thick / 2 * 0.85, 'over the fuller, not in it');
    }
    assert.ok(marks.front > 0 && marks.front === marks.back, `both faces alike (${marks.front}, ${marks.back})`);
  });
});
