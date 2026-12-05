// The owner (2026-12-05): the things a road character stands beside (src/scene/props.js), so that what a conversation
// says is at the site is there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PROPS, createProp } from '../src/index.js';

const materials = { plain: { name: 'plain' } };

test('every prop builds as one mesh in the plain material, small, beside the character and clear of it', () => {
  assert.ok(Object.keys(PROPS).length >= 8);
  for (const id of Object.keys(PROPS)) {
    const prop = createProp(materials, id);
    assert.equal(prop.group.name, `prop:${id}`);
    assert.equal(prop.group.children.length, 1);
    assert.equal(prop.group.children[0].material, materials.plain);
    assert.ok(prop.triangles > 20 && prop.triangles <= 600, `${id}: ${prop.triangles} triangles`);
    const position = prop.group.children[0].geometry.attributes.position;
    let [top, low, nearest, sumZ] = [0, Infinity, Infinity, 0];
    for (let k = 0; k < position.count; k += 1) {
      const [x, y, z] = [position.getX(k), position.getY(k), position.getZ(k)];
      top = Math.max(top, y);
      low = Math.min(low, y);
      nearest = Math.min(nearest, Math.hypot(x, z));
      sumZ += z;
    }
    assert.ok(top <= 2.3, `${id} is ${top.toFixed(2)} m tall`);
    assert.ok(low >= -0.01, `${id} does not go under the ground`);
    // The character stands on the origin, its body within 0.3 m of the axis: the prop keeps out of it.
    assert.ok(nearest >= 0.3, `${id} comes ${nearest.toFixed(2)} m from the character's axis`);
    // On the left (-z): the right (+z) is the duel's sword hand (client/src/scene/duel.js).
    assert.ok(sumZ / position.count < -0.4, `${id} stands on the character's left (-z)`);
  }
  assert.equal(createProp(materials, 'piano'), null);
});

test('a prop\'s triangles face out after the mirroring: each normal agrees with its corners\' winding', () => {
  for (const id of Object.keys(PROPS)) {
    const geometry = createProp(materials, id).group.children[0].geometry;
    const [p, n] = [geometry.attributes.position, geometry.attributes.normal];
    for (let k = 0; k < p.count; k += 3) {
      const a = [p.getX(k), p.getY(k), p.getZ(k)], b = [p.getX(k + 1), p.getY(k + 1), p.getZ(k + 1)], c = [p.getX(k + 2), p.getY(k + 2), p.getZ(k + 2)];
      const [u, v] = [b.map((x, i) => x - a[i]), c.map((x, i) => x - a[i])];
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const dot = cross[0] * n.getX(k) + cross[1] * n.getY(k) + cross[2] * n.getZ(k);
      if (Math.hypot(...cross) > 1e-9) assert.ok(dot > 0, `${id}: triangle ${k / 3} faces in`);
    }
  }
});

test('the same prop is built the same each time', () => {
  for (const id of Object.keys(PROPS)) {
    const [a, b] = [createProp(materials, id), createProp(materials, id)];
    assert.deepEqual([...a.group.children[0].geometry.attributes.position.array], [...b.group.children[0].geometry.attributes.position.array]);
  }
});
