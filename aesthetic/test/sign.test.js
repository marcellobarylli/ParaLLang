// 2026-12-05 (the owner): the painted signs of the 3D Word Pop (scene/sign.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, MeshBasicMaterial, Vector3 } from 'three';
import { createSign, signLines } from '../src/index.js';

const materials = { plain: new MeshBasicMaterial() };

test('a thrown board: as wide as asked, its face towards +z, a few dozen triangles', () => {
  const sign = createSign(materials, { text: 'ciao', width: 0.3 });
  const size = new Box3().setFromObject(sign.group).getSize(new Vector3());
  assert.ok(Math.abs(size.x - 0.3) < 0.04, `width ${size.x}`);
  assert.ok(size.y > 0.1 && size.y < 0.16, `height ${size.y}`);
  assert.ok(sign.face.position.z > 0);
  assert.ok(sign.triangles > 20 && sign.triangles < 200, `${sign.triangles} triangles`);
  assert.equal(sign.text, 'ciao');
  sign.setText('buongiorno');
  assert.equal(sign.text, 'buongiorno');
  sign.dispose();
});

test('the placard hangs on a cord above it', () => {
  const placard = createSign(materials, { text: 'how are you', width: 0.7, kind: 'target' });
  const box = new Box3().setFromObject(placard.group);
  assert.ok(box.max.y > placard.height / 2 + 0.2, 'the cord rises above the board');
});

test('a long text is painted on two lines split at the most even space', () => {
  assert.deepEqual(signLines('ciao'), ['ciao']);
  assert.deepEqual(signLines('come ti chiami'), ['come ti', 'chiami']);
  assert.deepEqual(signLines('what are you called'), ['what are', 'you called']);
});
