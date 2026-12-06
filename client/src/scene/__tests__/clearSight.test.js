// 2026-12-06 (the owner): nothing of the world stands between the eye and the character while the Ninja is leapt back.
import { expect, test } from 'vitest';
import { Group, PerspectiveCamera } from 'three';
import { createPS1Material, createPS1Uniforms, keptInView } from '@parallang/aesthetic';
import { clearSight } from '../clearSight.js';

const scene = () => {
  const uniforms = createPS1Uniforms();
  const camera = new PerspectiveCamera();
  camera.position.set(0, 2, 9);
  const group = new Group();
  group.position.set(0, 0.5, 0);
  return { uniforms, camera, foe: { group }, heightAt: () => 0.2 };
};

test('the view is cleared from the eye to the character for as long as the leap lasts, and no longer', () => {
  const { uniforms, ...view } = scene();
  clearSight(uniforms, { ...view, back: 0.01 });
  expect(uniforms.uClearWay.value.toArray()).toEqual([0, 9, 0, -1]);
  expect(uniforms.uClearHeights.value.toArray()).toEqual([9, 2, 0.2, 0.5]); // how far, the eye, the ground under it, the feet
  clearSight(uniforms, { ...view, back: 0 });
  expect(uniforms.uClearHeights.value.x).toBe(0);
  clearSight(uniforms, { ...view, back: 1, foe: null });
  expect(uniforms.uClearHeights.value.x).toBe(0);
});

test('walls are cleared, the ground is ground, and what is fought with is kept; all by the same uniforms', () => {
  const { uniforms } = scene();
  const as = (name) => createPS1Material(uniforms, { name }).uniforms.uClearAs.value;
  expect(['stone', 'bark', 'plain', 'roof'].map(as)).toEqual([0, 0, 0, 0]);
  expect(['ground', 'litter', 'kiln-floor', 'snow', 'road3', 'cobble'].map(as)).toEqual([1, 1, 1, 1, 1, 1]);
  const materials = { plain: createPS1Material(uniforms, { name: 'plain' }) };
  const kept = keptInView(materials);
  expect([kept.plain.uniforms.uClearAs.value, materials.plain.uniforms.uClearAs.value]).toEqual([2, 0]);
  expect(kept.plain.uniforms.uTime).toBe(uniforms.uTime);
  expect(kept.plain.uniforms.uClearHeights).toBe(uniforms.uClearHeights);
});
