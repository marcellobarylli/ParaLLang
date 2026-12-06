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
  assert.deepEqual(signLines('good morning', 7), ['good', 'morning']); // 2026-12-06: the placard splits sooner
  assert.deepEqual(signLines('good morning'), ['good morning']);
});

// The owner (later on 2026-12-05): the words legible first. The face is kept out of the world's 240-line pass.
test('the painted face is on its own layer, unlit and smoothly filtered, and is drawn only while a sign is about', async () => {
  const { SIGN, renderSignFaces } = await import('../src/index.js');
  const canvas = { width: 0, height: 0, getContext: () => null };
  const sign = createSign(materials, { text: 'ciao', width: 0.5, document: { createElement: () => canvas } });
  assert.equal(SIGN.pixelsWide, 512);
  assert.equal(canvas.width, 512);
  assert.ok(sign.face.layers.isEnabled(SIGN.layer));
  assert.ok(!sign.face.layers.isEnabled(0), 'not drawn with the world');
  assert.equal(sign.face.material.type, 'MeshBasicMaterial');
  assert.equal(sign.face.material.map.magFilter, 1006); // LinearFilter
  const calls = [];
  const renderer = { autoClear: true, setRenderTarget: () => calls.push('target'), clearDepth: () => calls.push('depth'), render: (scene, camera) => calls.push(`render:${camera.layers.mask}`) };
  const camera = { layers: { mask: 1, set(layer) { this.mask = 1 << layer; } } };
  const scene = { background: 'sky' };
  assert.equal(renderSignFaces(renderer, scene, camera), true);
  assert.deepEqual(calls, ['target', 'depth', `render:${1 << SIGN.layer}`]);
  assert.equal(camera.layers.mask, 1);
  assert.equal(renderer.autoClear, true);
  assert.equal(scene.background, 'sky');
  sign.dispose();
  sign.dispose(); // twice is once
  assert.equal(renderSignFaces(renderer, scene, camera), false);
});
